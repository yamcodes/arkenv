import fsp from "node:fs/promises";
import { isBuiltin } from "node:module";
import path from "node:path";
import type { ParsedTsConfig } from "@/shared/ports";
import { walk } from "./env-scanner";
import { findTsConfig, loadTsConfig } from "./tsconfig";

const VITE_CONFIGS = [
	"vite.config.ts",
	"vite.config.js",
	"vite.config.mts",
	"vite.config.mjs",
];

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
 * Check whether Vite only builds a Cloudflare Worker here, without a frontend.
 *
 * Some frontend frameworks have no `index.html`, but they do bring their own Vite
 * plugin. So any import that isn't Cloudflare's plugin, Vite or Node.js counts as
 * a frontend.
 *
 * @param cwd The target directory path
 * @returns Whether the project is a Worker without a frontend
 */
async function isWorkerWithoutFrontend(cwd: string): Promise<boolean> {
	if (await hasConfig(cwd, ["index.html"])) return false;

	for (const file of VITE_CONFIGS) {
		let config: string;
		try {
			config = await fsp.readFile(path.join(cwd, file), "utf-8");
		} catch {
			continue;
		}
		const imports = [
			...config.matchAll(/(?:from|import|import\()\s*["']([^"']+)["']/g),
		].map(([, name]) => name);
		return (
			imports.includes("@cloudflare/vite-plugin") &&
			imports.every(
				(name) =>
					["@cloudflare/vite-plugin", "vite", "vitest/config"].includes(name) ||
					isBuiltin(name),
			)
		);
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
	// The Vite plugin validates during the build, but a Worker only gets its secrets
	// when it starts.
	if (await isWorkerWithoutFrontend(cwd)) return "vanilla";

	// vinext runs Next.js apps on Vite, with or without `next` installed. Their
	// `tsconfig.json` can list Vite's types too, so this comes before that check.
	if (await hasDependency(cwd, "vinext")) return "nextjs";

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
		// New NestJS apps have `vite` only to run their tests with Vitest.
		const onlyTestsUseVite =
			allDeps["@nestjs/core"] && !(await hasConfig(cwd, VITE_CONFIGS));
		if (allDeps.vite && !onlyTestsUseVite) return "vite";
		if (allDeps.next) return "nextjs";
		if (allDeps.nuxt) return "nuxt";
		if (allDeps["@rsbuild/core"]) return "rsbuild";
	} catch {
		// ignore missing or invalid package.json
	}

	// Check for config files
	if (await hasConfig(cwd, VITE_CONFIGS)) {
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

/**
 * Check whether the project's `package.json` lists a package.
 *
 * @param cwd The target directory path
 * @param name The package name
 * @returns Whether it's a dependency or a dev dependency
 */
async function hasDependency(cwd: string, name: string): Promise<boolean> {
	try {
		const pkg = JSON.parse(
			await fsp.readFile(path.join(cwd, "package.json"), "utf-8"),
		);
		return name in { ...pkg.dependencies, ...pkg.devDependencies };
	} catch {
		return false;
	}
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
	}

	try {
		await fsp.access(path.join(cwd, "src"));
		return "./src/env.ts";
	} catch {
		return "./env.ts";
	}
}
