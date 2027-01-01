import fsp from "node:fs/promises";
import { isBuiltin } from "node:module";
import path from "node:path";
import type { ParsedTsConfig } from "@/shared/ports";
import { stripComments } from "./comments";
import { walk } from "./env-scanner";
import { findTsConfig, loadTsConfig } from "./tsconfig";

const VITE_CONFIGS = [
	"vite.config.ts",
	"vite.config.js",
	"vite.config.mts",
	"vite.config.mjs",
];

const RSBUILD_CONFIGS = [
	"rsbuild.config.ts",
	"rsbuild.config.js",
	"rsbuild.config.mjs",
	"rsbuild.config.cjs",
	"rsbuild.config.mts",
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

const SERVER_PLUGINS = ["@cloudflare/vite-plugin", "nitro/vite"];

// Nitro renders pages from an `entry-server` file without an `index.html`, and also
// looks for both files in its server folder.
const FRONTEND_FILES = ["", "server/"].flatMap((base) => [
	`${base}index.html`,
	...["", "app/", "src/"].flatMap((dir) =>
		["ts", "tsx", "js", "jsx", "mts", "mjs"].map(
			(extension) => `${base}${dir}entry-server.${extension}`,
		),
	),
]);

/**
 * Check whether a Vite config names a frontend's entry, as
 * `environments: { client: { build: { rollupOptions: { input } } } }` does.
 *
 * @param config The source of the Vite config
 * @returns Whether a `client` or `ssr` object contains an `input`
 */
function hasFrontendEntry(config: string): boolean {
	for (const match of config.matchAll(/\b(?:client|ssr)["']?\s*:\s*\{/g)) {
		const start = match.index + match[0].length;
		let end = start;
		for (let depth = 1; depth > 0 && end < config.length; end++) {
			if (config[end] === "{") depth++;
			if (config[end] === "}") depth--;
		}
		if (/\binput\b/.test(config.slice(start, end))) return true;
	}
	return false;
}

/**
 * Check whether Vite only builds a server here, without a frontend.
 *
 * Some frontend frameworks have no `index.html`, but they do bring their own Vite
 * plugin. So any import that isn't a server plugin, Vite or Node.js counts as a
 * frontend.
 *
 * @param cwd The target directory path
 * @returns Whether the project is a Cloudflare Worker or a Nitro server without a frontend
 */
async function isServerWithoutFrontend(cwd: string): Promise<boolean> {
	if (await hasConfig(cwd, FRONTEND_FILES)) return false;

	for (const file of VITE_CONFIGS) {
		let config: string;
		try {
			config = await fsp.readFile(path.join(cwd, file), "utf-8");
		} catch {
			continue;
		}
		if (hasFrontendEntry(config)) return false;

		const imports = [
			...config.matchAll(/(?:from|import|import\()\s*["']([^"']+)["']/g),
		].map(([, name]) => name);
		return (
			imports.some((name) => SERVER_PLUGINS.includes(name)) &&
			imports.every(
				(name) =>
					[...SERVER_PLUGINS, "vite", "vitest/config"].includes(name) ||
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
	// The Vite plugin validates during the build, but a server only gets its secrets
	// when it starts.
	if (await isServerWithoutFrontend(cwd)) return "vanilla";

	// vinext runs Next.js apps on Vite, with or without `next` installed. Their
	// `tsconfig.json` can list Vite's types too, so this comes before that check.
	if (await hasDependency(cwd, "vinext")) return "nextjs";

	// TanStack Start runs on Vite or Rsbuild. Vite is its default, so an app only
	// counts as Rsbuild when it has that config and no Vite config. Its `tsconfig.json`
	// can still list Vite's types after a move to Rsbuild.
	if (
		(await hasDependency(cwd, "@tanstack/react-start")) ||
		(await hasDependency(cwd, "@tanstack/start"))
	) {
		return (await hasConfig(cwd, RSBUILD_CONFIGS)) &&
			!(await hasConfig(cwd, VITE_CONFIGS))
			? "rsbuild"
			: "vite";
	}

	if (tsConfig?.compilerOptions?.types) {
		const types = tsConfig.compilerOptions.types;
		if (types.includes("vite") || types.includes("vite/client")) return "vite";
	}

	try {
		const pkgJsonPath = path.join(cwd, "package.json");
		const content = await fsp.readFile(pkgJsonPath, "utf-8");
		const pkg = JSON.parse(content);
		const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };

		// Without one of these files, `vite` is probably only there for Vitest.
		if (
			allDeps.vite &&
			(await hasConfig(cwd, [...VITE_CONFIGS, "index.html"]))
		) {
			return "vite";
		}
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
	if (await hasConfig(cwd, RSBUILD_CONFIGS)) {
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

/**
 * Crude check for a `Bun.build` call, or for `build` imported from `bun`.
 *
 * @param content Source code to check, without comments
 * @returns Whether the code seems to build with Bun
 */
export function usesBunBuild(content: string): boolean {
	return (
		content.includes("Bun.build") ||
		(content.includes("build(") && /from\s+['"]bun['"]/.test(content))
	);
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
			const content = stripComments(await fsp.readFile(file, "utf-8"));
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
			if (!foundBuild && usesBunBuild(content)) {
				foundBuild = true;
				features.push("build");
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
