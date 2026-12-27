import fsp from "node:fs/promises";
import path from "node:path";
import { type PackageManager, parseUserAgent } from "@/shared/package-manager";
import type { ParsedTsConfig } from "@/shared/ports";
import { walk } from "./env-scanner";
import { findTsConfig, loadTsConfig } from "./tsconfig";

async function hasConfig(cwd: string, files: string[]): Promise<boolean> {
	for (const file of files) {
		try {
			await fsp.access(path.join(cwd, file));
			return true;
		} catch {}
	}
	return false;
}

/**
 * Detect the build or runtime framework used by the project at the target directory.
 *
 * @param cwd The target directory path
 * @param tsConfig The parsed tsconfig details
 * @returns The detected framework name
 */
export async function detectFramework(
	cwd = process.cwd(),
	tsConfig?: ParsedTsConfig | null,
): Promise<
	"vite" | "bun-fullstack" | "vanilla" | "nextjs" | "nuxt" | "rsbuild"
> {
	if (tsConfig?.compilerOptions?.types) {
		const types = tsConfig.compilerOptions.types;
		if (types.includes("vite") || types.includes("vite/client")) return "vite";
	}

	try {
		const pkgJsonPath = path.join(cwd, "package.json");
		const content = await fsp.readFile(pkgJsonPath, "utf-8");
		const pkg = JSON.parse(content);
		const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };

		// TanStack Start runs on native Vite, so `arkenv init` recommends
		// `@arkenv/vite-plugin` the same way it does for plain Vite projects.
		if (allDeps["@tanstack/react-start"] || allDeps["@tanstack/start"]) {
			return "vite";
		}
		if (allDeps.vite) return "vite";
		if (allDeps.next) return "nextjs";
		if (allDeps.nuxt) return "nuxt";
		if (allDeps["@rsbuild/core"]) return "rsbuild";
	} catch {
		// ignore missing or invalid package.json
	}

	// Check for config files
	if (await hasConfig(cwd, ["vite.config.ts", "vite.config.js"])) {
		return "vite";
	}
	if (
		await hasConfig(cwd, [
			"next.config.ts",
			"next.config.js",
			"next.config.mjs",
			"next.config.cjs",
		])
	) {
		return "nextjs";
	}
	if (
		await hasConfig(cwd, [
			"nuxt.config.ts",
			"nuxt.config.js",
			"nuxt.config.mts",
			"nuxt.config.mjs",
			"nuxt.config.cjs",
		])
	) {
		return "nuxt";
	}
	if (
		await hasConfig(cwd, [
			"rsbuild.config.ts",
			"rsbuild.config.js",
			"rsbuild.config.mjs",
			"rsbuild.config.cjs",
			"rsbuild.config.mts",
		])
	) {
		return "rsbuild";
	}

	// Bun Detection
	const features = await detectBunFeatures(cwd, tsConfig);
	if (features.length > 0) return "bun-fullstack";

	return "vanilla";
}

export async function detectBunFeatures(
	cwd = process.cwd(),
	_tsConfig?: ParsedTsConfig | null,
): Promise<("serve" | "build")[]> {
	const features: ("serve" | "build")[] = [];

	// Check bunfig.toml first as it's a high-signal indicator
	try {
		const bunfigPath = path.join(cwd, "bunfig.toml");
		const content = await fsp.readFile(bunfigPath, "utf-8");
		if (content.includes("[serve]") || content.includes("[serve.static]")) {
			features.push("serve");
		}
		// Bun doesn't have a standard [build] section in bunfig.toml yet,
		// but checking for it doesn't hurt.
		if (content.includes("[build]")) {
			features.push("build");
		}
	} catch {
		// ignore missing or unreadable bunfig.toml
	}

	if (features.includes("serve") && features.includes("build")) return features;

	const files = await walk(cwd);
	let foundServe = features.includes("serve");
	let foundBuild = features.includes("build");

	for (const file of files) {
		try {
			const content = await fsp.readFile(file, "utf-8");
			if (
				!foundServe &&
				(content.includes("Bun.serve") || content.includes("serve("))
			) {
				// Crude check for serve import from bun
				if (
					/from\s+['"]bun['"]/.test(content) ||
					content.includes("Bun.serve")
				) {
					foundServe = true;
					features.push("serve");
				}
			}
			if (
				!foundBuild &&
				(content.includes("Bun.build") || content.includes("build("))
			) {
				if (
					/from\s+['"]bun['"]/.test(content) ||
					content.includes("Bun.build")
				) {
					foundBuild = true;
					features.push("build");
				}
			}
			if (foundServe && foundBuild) break;
		} catch {
			// ignore unreadable files
		}
	}

	return features;
}

/**
 * Detect the package manager to install dependencies with.
 *
 * The package manager that launched the CLI wins, except for npm in a project
 * that uses Nub or was installed with pnpm: npm can't install into the
 * `node_modules` that those create.
 *
 * @param cwd The project directory
 * @param tsConfig The parsed tsconfig details
 * @returns The detected package manager, or npm when nothing names one
 */
export async function detectPackageManager(
	cwd = process.cwd(),
	tsConfig?: ParsedTsConfig | null,
): Promise<PackageManager> {
	const runner = parseUserAgent();
	if (runner && runner !== "npm") return runner;

	const projectDir = tsConfig?.path ? path.dirname(tsConfig.path) : cwd;
	const projectManager = await findProjectPackageManager(projectDir);
	if (runner === "npm") {
		if (projectManager === "nub") return "nub";
		return (await findNonNpmInstaller(projectDir)) ?? "npm";
	}

	return projectManager ?? "npm";
}

/**
 * Find out whether pnpm or Nub created the `node_modules` that npm would install into.
 *
 * A lockfile alone doesn't count, because npm can install in a project that has
 * no `node_modules` yet.
 *
 * @param projectDir The project directory
 * @returns The package manager that installed the project or the pnpm workspace
 * around it, or `null` when npm can install there
 */
async function findNonNpmInstaller(
	projectDir: string,
): Promise<"pnpm" | "nub" | null> {
	let currentDir = projectDir;

	while (currentDir !== path.parse(currentDir).root) {
		const isRelated =
			currentDir === projectDir ||
			(await hasConfig(currentDir, ["pnpm-workspace.yaml"]));
		const installer = isRelated ? await readInstaller(currentDir) : null;
		if (installer) return installer;

		const usesNpm = await hasConfig(currentDir, [
			"node_modules/.package-lock.json",
			"package-lock.json",
		]);
		if (usesNpm) return null;

		currentDir = path.dirname(currentDir);
	}

	return null;
}

/**
 * Read whether pnpm or Nub was the last to install into `node_modules`.
 *
 * Both record themselves in `.modules.yaml`, and npm writes
 * `.package-lock.json`. Switching package managers leaves the other file
 * behind, so the newer one counts.
 *
 * @param dir The directory that contains `node_modules`
 * @returns The package manager, or `null` when neither was the last to install
 */
async function readInstaller(dir: string): Promise<"pnpm" | "nub" | null> {
	const modulesYaml = path.join(dir, "node_modules/.modules.yaml");

	try {
		const content = await fsp.readFile(modulesYaml, "utf-8");
		const name = content.match(/packageManager"?:\s*["']?(pnpm|nub)@/)?.[1];
		if (name !== "pnpm" && name !== "nub") return null;

		const [installedAt, npmInstalledAt] = await Promise.all([
			getModifiedTime(modulesYaml),
			getModifiedTime(path.join(dir, "node_modules/.package-lock.json")),
		]);
		return installedAt > npmInstalledAt ? name : null;
	} catch {
		return null;
	}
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
 * Find the package manager named by the closest `packageManager` field or lockfile.
 *
 * @param startDir The directory to start from before walking up
 * @returns The package manager, or `null` when no directory names one
 */
async function findProjectPackageManager(
	startDir: string,
): Promise<PackageManager | null> {
	let currentDir = startDir;

	while (currentDir !== path.parse(currentDir).root) {
		try {
			const pkgJsonPath = path.join(currentDir, "package.json");
			const pkgJsonContent = await fsp.readFile(pkgJsonPath, "utf-8");
			const pkgJson = JSON.parse(pkgJsonContent);

			if (pkgJson.packageManager) {
				if (pkgJson.packageManager.startsWith("pnpm")) return "pnpm";
				if (pkgJson.packageManager.startsWith("yarn")) return "yarn";
				if (pkgJson.packageManager.startsWith("bun")) return "bun";
				if (pkgJson.packageManager.startsWith("nub")) return "nub";
			}
		} catch {
			// ignore missing or invalid package.json in parent directories
		}

		let files: string[] = [];
		try {
			files = await fsp.readdir(currentDir);
		} catch {
			// ignore inaccessible directories
		}

		if (files.includes("pnpm-lock.yaml")) return "pnpm";
		if (files.includes("yarn.lock")) return "yarn";
		if (files.includes("bun.lock") || files.includes("bun.lockb")) return "bun";
		if (files.includes("nub.lock")) return "nub";
		if (files.includes("package-lock.json")) return "npm";

		currentDir = path.dirname(currentDir);
	}

	return null;
}

export async function suggestDefaultEnvPath(
	cwd = process.cwd(),
	tsConfig?: ParsedTsConfig | null,
): Promise<string> {
	let currentTsConfig = tsConfig;
	if (!currentTsConfig) {
		const tsConfigPath = await findTsConfig(cwd);
		if (tsConfigPath) {
			currentTsConfig = await loadTsConfig(tsConfigPath);
		}
	}

	if (currentTsConfig?.compilerOptions?.rootDir) {
		const rootDir = currentTsConfig.compilerOptions.rootDir;
		const rel = path.relative(cwd, rootDir);
		if (rel && rel !== "." && !rel.startsWith("..") && !path.isAbsolute(rel)) {
			return `./${rel}/env.ts`;
		}
		return "./env.ts";
	}

	try {
		await fsp.access(path.join(cwd, "src"));
		return "./src/env.ts";
	} catch {
		return "./env.ts";
	}
}
