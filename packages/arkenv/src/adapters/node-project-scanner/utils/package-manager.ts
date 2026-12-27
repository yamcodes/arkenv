import { exec } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import semver from "semver";
import { type PackageManager, parseUserAgent } from "@/shared/package-manager";
import type { PackageManagerDetection } from "@/shared/ports";
import { findWorkspaceRoot, readWorkspacePatterns } from "./workspace-root";

/**
 * How a project shows which package manager it uses.
 */
type Evidence = {
	name: PackageManager;
	/** The directory that holds the lockfile, `package.json` or `node_modules`. */
	dir: string;
	/** Whether pnpm or Nub created `node_modules`, where npm can't install. */
	installed: boolean;
	/** The version in the `packageManager` field. */
	version?: string | undefined;
};

/**
 * Read the version of a package manager as it runs in a directory.
 *
 * @returns The version, or `null` when the package manager doesn't run there
 */
export type VersionReader = (
	name: PackageManager,
	cwd: string,
) => Promise<string | null>;

const LOCKFILES: [file: string, name: PackageManager][] = [
	// npm comes first, so that a leftover lockfile doesn't change an npm project.
	["package-lock.json", "npm"],
	["npm-shrinkwrap.json", "npm"],
	["pnpm-lock.yaml", "pnpm"],
	["yarn.lock", "yarn"],
	["bun.lock", "bun"],
	["bun.lockb", "bun"],
	["nub.lock", "nub"],
];

/**
 * Detect the package manager to install dependencies with.
 *
 * The package manager that launched the CLI wins, except for npm: people run
 * `npx arkenv init` in any project, so there the project decides. npm stays the
 * fallback when the project's package manager can't install.
 *
 * @param cwd The project directory
 * @param readVersion Reads the version of an installed package manager
 * @returns The package manager, and why it isn't the project's own if so
 */
export async function detectPackageManager(
	cwd = process.cwd(),
	readVersion: VersionReader = runVersionCommand,
): Promise<PackageManagerDetection> {
	const runner = parseUserAgent();
	if (runner && runner !== "npm") return { packageManager: runner };

	const evidence = await findEvidence(cwd);
	if (!evidence || evidence.name === "npm") return { packageManager: "npm" };

	const reason = await findProblem(evidence, cwd, readVersion);
	if (!reason) return { packageManager: evidence.name };

	return {
		packageManager: "npm",
		skipped: {
			packageManager: evidence.name,
			reason,
			npmCanInstall: !evidence.installed,
		},
	};
}

/**
 * Find evidence of a package manager in the project, then in its workspace root.
 *
 * Other parent directories don't count, because they can belong to something else.
 *
 * @param projectDir The project directory
 * @returns The closest evidence, or `null` when there is none
 */
async function findEvidence(projectDir: string): Promise<Evidence | null> {
	const evidence = await readEvidence(projectDir);
	if (evidence) return evidence;

	const root = await findWorkspaceRoot(projectDir);
	return root ? readEvidence(root) : null;
}

/**
 * Read which package manager one directory uses.
 *
 * The last install counts most, then the `packageManager` field, then lockfiles.
 *
 * @param dir The directory to read
 * @returns The evidence, or `null` when the directory names no package manager
 */
async function readEvidence(dir: string): Promise<Evidence | null> {
	const [installer, field, files] = await Promise.all([
		readInstaller(dir),
		readPackageManagerField(dir),
		fsp.readdir(dir).catch((): string[] => []),
	]);
	const [, fieldName, version] =
		field.match(/^(npm|pnpm|yarn|bun|nub)(?:@(.+))?$/) ?? [];
	const lockfile = LOCKFILES.find(([file]) => files.includes(file))?.[1];
	const named = (fieldName as PackageManager | undefined) ?? lockfile;

	// Bun leaves npm's marker in `node_modules`, so after a switch from npm to
	// Bun the marker is out of date.
	const switchedToBun =
		installer === "npm" && named === "bun" && lockfile !== "npm";
	if (installer && !switchedToBun) {
		return { name: installer, dir, installed: installer !== "npm" };
	}

	return named ? { name: named, dir, installed: false, version } : null;
}

/**
 * Read which of npm, pnpm and Nub was the last to install into `node_modules`.
 *
 * pnpm and Nub record themselves in `.modules.yaml`, and npm writes
 * `.package-lock.json`. Switching package managers leaves the other file
 * behind, so the newer one counts.
 *
 * @param dir The directory that contains `node_modules`
 * @returns The package manager, or `null` when none of them installed there
 */
async function readInstaller(
	dir: string,
): Promise<"npm" | "pnpm" | "nub" | null> {
	const modulesYaml = path.join(dir, "node_modules/.modules.yaml");
	const [installedAt, npmInstalledAt] = await Promise.all([
		getModifiedTime(modulesYaml),
		getModifiedTime(path.join(dir, "node_modules/.package-lock.json")),
	]);

	if (installedAt > npmInstalledAt) {
		const content = await fsp.readFile(modulesYaml, "utf-8").catch(() => "");
		const name = content.match(/packageManager"?:\s*["']?(pnpm|nub)@/)?.[1];
		if (name === "pnpm" || name === "nub") return name;
	}

	return npmInstalledAt > 0 ? "npm" : null;
}

/**
 * Get the time a file was last modified.
 *
 * @param file The file path
 * @returns The time in milliseconds, or 0 when the file does not exist
 */
async function getModifiedTime(file: string): Promise<number> {
	try {
		return (await fsp.stat(file)).mtimeMs;
	} catch {
		return 0;
	}
}

/**
 * Read the `packageManager` field of a `package.json`.
 *
 * @param dir The directory that contains `package.json`
 * @returns The field, or an empty string when it is missing or invalid
 */
async function readPackageManagerField(dir: string): Promise<string> {
	try {
		const content = await fsp.readFile(path.join(dir, "package.json"), "utf-8");
		const { packageManager } = JSON.parse(content);
		return typeof packageManager === "string" ? packageManager : "";
	} catch {
		return "";
	}
}

/**
 * Find out why the project's package manager can't install dependencies.
 *
 * @param evidence The package manager the project uses
 * @param cwd The directory to install in
 * @param readVersion Reads the version of an installed package manager
 * @returns The reason, or `null` when the package manager can install
 */
async function findProblem(
	evidence: Evidence,
	cwd: string,
	readVersion: VersionReader,
): Promise<string | null> {
	const version = await readVersion(evidence.name, cwd);
	if (!version) return `${evidence.name} is not available`;
	if (evidence.name !== "yarn") return null;

	// Yarn 1 refuses projects made for later versions, or rewrites their
	// lockfile in the old format. Later versions convert Yarn 1 lockfiles.
	const isClassic = semver.lt(semver.coerce(version) ?? "0.0.0", "2.0.0");
	const needsClassic = await isYarnClassicProject(evidence);
	if (needsClassic !== null && needsClassic !== isClassic) {
		return `Yarn ${version} is installed and it needs Yarn ${needsClassic ? "1" : "2 or later"}`;
	}
	if (isClassic && (await readWorkspacePatterns(cwd))) {
		return "Yarn 1 doesn't add dependencies to a workspace root";
	}
	return null;
}

/**
 * Check whether a Yarn project was made for Yarn 1.
 *
 * @param evidence The evidence that names Yarn
 * @returns The answer, or `null` when the project doesn't say
 */
async function isYarnClassicProject(
	evidence: Evidence,
): Promise<boolean | null> {
	const version = semver.coerce(evidence.version);
	if (version) return version.major < 2;

	const lockfile = await fsp
		.readFile(path.join(evidence.dir, "yarn.lock"), "utf-8")
		.catch(() => "");
	if (lockfile.includes("__metadata:")) return false;
	return lockfile.includes("# yarn lockfile v1") ? true : null;
}

/**
 * Run a package manager's `--version` command.
 *
 * It runs in the project, because Corepack and pnpm can switch to the version
 * that the project asks for.
 *
 * @param name The package manager
 * @param cwd The directory to run in
 * @returns The version, or `null` when the command fails
 */
function runVersionCommand(
	name: PackageManager,
	cwd: string,
): Promise<string | null> {
	return new Promise((resolve) => {
		// Most package managers are `.cmd` files on Windows, which need a shell.
		const child = exec(
			`${name} --version`,
			{ cwd, timeout: 30_000 },
			(error, stdout) => {
				resolve(error ? null : (stdout.match(/\d+\.\d+\.\d+\S*/)?.[0] ?? null));
			},
		);
		// Corepack asks before it downloads. Without input it can't wait forever.
		child.stdin?.end();
	});
}
