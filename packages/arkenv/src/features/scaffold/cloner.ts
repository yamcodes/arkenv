import fsp from "node:fs/promises";
import path from "node:path";
import type { PackageManager, Workspace } from "./plan";

/** A caret range on a stable release, such as `^1.0.4`. */
const STABLE_CARET_RANGE = /^\^([1-9]\d*)\.\d+\.\d+$/;

/**
 * Clones a example example into the target directory and rewrites its package name.
 * When `cloneInfo.targetDir` is set the files are placed there; otherwise they
 * land in the current working directory (the `name: "."` case).
 */
export async function cloneExample(
	workspace: Workspace,
	cloneInfo: {
		repository: string;
		example: string;
		targetName: string;
		targetDir?: string;
	},
	packageManager: PackageManager,
): Promise<void> {
	const destDir = cloneInfo.targetDir ?? process.cwd();
	const tempDir = path.join(process.cwd(), ".arkenv-temp");
	await workspace.mkdir(tempDir, true);

	// Ensure destination directory exists (a no-op when targeting cwd).
	if (cloneInfo.targetDir) {
		await workspace.mkdir(destDir, true);
	}

	try {
		// Clone sparsely
		await workspace.execute("git", [
			"clone",
			"--filter=blob:none",
			"--sparse",
			cloneInfo.repository,
			tempDir,
		]);

		// Checkout the specific example
		const examplePath = `examples/${cloneInfo.example}`;
		await workspace.execute("git", [
			"-C",
			tempDir,
			"sparse-checkout",
			"set",
			examplePath,
		]);

		// Move files to destination directory
		const fullExamplePath = path.join(tempDir, examplePath);

		// Preflight check: check if any files/directories from the example collide with existing ones in the destination
		const entries = await fsp.readdir(fullExamplePath);
		const collisions: string[] = [];
		for (const entry of entries) {
			const destPath = path.join(destDir, entry);
			if (await workspace.exists(destPath)) {
				collisions.push(entry);
			}
		}
		if (collisions.length > 0) {
			throw new Error(
				`Scaffolding into a non-empty directory failed. The following paths already exist: ${collisions.join(", ")}`,
			);
		}

		await copyDirectoryContents(fullExamplePath, destDir);

		// Remove any copied lockfiles to ensure clean install with target package manager
		const lockfiles = [
			"package-lock.json",
			"pnpm-lock.yaml",
			"yarn.lock",
			"bun.lockb",
			"bun.lock",
			"nub.lock",
		];
		for (const lockfile of lockfiles) {
			await fsp.rm(path.join(destDir, lockfile), { force: true });
		}

		// Nub treats a project with this file as a pnpm project
		if (packageManager !== "pnpm" && entries.includes("pnpm-workspace.yaml")) {
			await fsp.rm(path.join(destDir, "pnpm-workspace.yaml"), { force: true });
		}

		// Update package.json name
		const pkgPath = path.join(destDir, "package.json");
		if (await workspace.exists(pkgPath)) {
			const pkgContent = await workspace.readFile(pkgPath);
			const pkg = JSON.parse(pkgContent);
			pkg.name = cloneInfo.targetName;
			delete pkg.packageManager;
			allowOlderArkEnvVersions(pkg.dependencies);
			allowOlderArkEnvVersions(pkg.devDependencies);
			await workspace.writeFile(pkgPath, JSON.stringify(pkg, null, 2));
		}
	} finally {
		// Cleanup temp dir
		await fsp.rm(tempDir, { recursive: true, force: true });
	}
}

/**
 * Lowers the ArkEnv ranges of an example to the start of their major version.
 *
 * The examples ask for the newest release. While that release is under a day
 * old, package managers with a release age limit can't install it.
 */
function allowOlderArkEnvVersions(dependencies: Record<string, string> = {}) {
	for (const [name, range] of Object.entries(dependencies)) {
		if (name.startsWith("@arkenv/")) {
			dependencies[name] = range.replace(STABLE_CARET_RANGE, "^$1.0.0");
		}
	}
}

/**
 * Copies the direct contents of a source directory into a destination directory.
 */
async function copyDirectoryContents(source: string, destination: string) {
	const entries = await fsp.readdir(source);
	await Promise.all(
		entries.map((entry) =>
			fsp.cp(path.join(source, entry), path.join(destination, entry), {
				recursive: true,
				force: false,
			}),
		),
	);
}
