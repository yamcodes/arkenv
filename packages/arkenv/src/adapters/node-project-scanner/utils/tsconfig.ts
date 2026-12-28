import fsp from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { parse } from "jsonc-parser";
import { shake } from "radashi";
import { gte, minVersion, validRange } from "semver";
import type { ParsedTsConfig } from "@/shared/ports";

const requireResolve = createRequire(import.meta.url).resolve;

export async function findTsConfig(
	startDir = process.cwd(),
): Promise<string | null> {
	const filenames = [
		"tsconfig.app.json",
		"tsconfig.json",
		"tsconfig.base.json",
		"tsconfig.node.json",
	];
	let currentDir = startDir;

	while (currentDir !== path.parse(currentDir).root) {
		for (const file of filenames) {
			const fullPath = path.join(currentDir, file);
			try {
				await fsp.access(fullPath);
				return fullPath;
			} catch {
				// intentionally ignore missing file
			}
		}
		currentDir = path.dirname(currentDir);
	}
	return null;
}

export async function loadTsConfig(
	configPath: string,
	visited = new Set<string>(),
): Promise<ParsedTsConfig> {
	const absConfigPath = path.resolve(configPath);
	if (visited.has(absConfigPath)) {
		throw new Error(
			`Circular extends dependency detected in tsconfig.json: ${absConfigPath}`,
		);
	}
	visited.add(absConfigPath);

	let content = "";
	try {
		content = await fsp.readFile(configPath, "utf-8");
	} catch {
		return { path: configPath, compilerOptions: {} };
	}

	const parsed = parse(content) || {};
	const compilerOptions = parsed.compilerOptions || {};

	let mergedCompilerOptions: Record<string, any> = {};

	if (parsed.extends) {
		const extendsArr = Array.isArray(parsed.extends)
			? parsed.extends
			: [parsed.extends];
		for (const ext of extendsArr) {
			let extPath: string;
			if (ext.startsWith(".") || path.isAbsolute(ext)) {
				extPath = path.resolve(path.dirname(configPath), ext);
			} else {
				try {
					extPath = requireResolve(ext, {
						paths: [path.dirname(configPath)],
					});
				} catch {
					extPath = path.resolve(path.dirname(configPath), "node_modules", ext);
				}
			}

			const baseConfig = await loadTsConfig(extPath, visited);
			const baseOptions = { ...baseConfig.compilerOptions };

			// Resolve base baseUrl and rootDir relative to extPath
			if (baseOptions.baseUrl) {
				baseOptions.baseUrl = path.resolve(
					path.dirname(extPath),
					baseOptions.baseUrl,
				);
			}
			if (baseOptions.rootDir) {
				baseOptions.rootDir = path.resolve(
					path.dirname(extPath),
					baseOptions.rootDir,
				);
			}

			mergedCompilerOptions = { ...mergedCompilerOptions, ...baseOptions };
		}
	}

	// Resolve current baseUrl and rootDir relative to configPath
	const currentOptions = { ...compilerOptions };
	if (currentOptions.baseUrl) {
		currentOptions.baseUrl = path.resolve(
			path.dirname(configPath),
			currentOptions.baseUrl,
		);
	}
	if (currentOptions.rootDir) {
		currentOptions.rootDir = path.resolve(
			path.dirname(configPath),
			currentOptions.rootDir,
		);
	}

	mergedCompilerOptions = { ...mergedCompilerOptions, ...currentOptions };

	return {
		...parsed,
		path: configPath,
		compilerOptions: mergedCompilerOptions,
	};
}

/**
 * Report whether a `module` setting implies a Node.js `moduleResolution`.
 *
 * @param module The `module` compiler option.
 * @returns Whether TypeScript picks `node16` or `nodenext` by itself.
 */
export function impliesNodeResolution(module: string | undefined): boolean {
	return /^node(16|18|20|next)$/i.test(module ?? "");
}

/**
 * Read the TypeScript specifier declared in the package.json of a directory.
 *
 * @param cwd Directory that contains the package.json.
 * @returns The specifier, or undefined when TypeScript isn't listed.
 */
async function readTypescriptSpecifier(
	cwd: string,
): Promise<string | undefined> {
	try {
		const content = await fsp.readFile(path.join(cwd, "package.json"), "utf-8");
		const pkg = JSON.parse(content);
		return { ...pkg.dependencies, ...pkg.devDependencies }.typescript;
	} catch {
		return undefined;
	}
}

/**
 * Fill in the options the requirements depend on when the root config leaves
 * them out.
 *
 * A config that only lists `references` (Nuxt) takes them from the first
 * referenced config. TypeScript 6 and later turn `strict` on and resolve
 * modules as `bundler` by default. When TypeScript isn't listed, only
 * `moduleResolution` gets that default: `strict` stays the user's choice.
 *
 * @param config The loaded root config.
 * @param typescript The TypeScript specifier from package.json.
 * @returns The config with its effective compiler options.
 */
async function withEffectiveOptions(
	config: ParsedTsConfig,
	typescript: string | undefined,
): Promise<ParsedTsConfig> {
	const compilerOptions = { ...config.compilerOptions };

	const isSolutionConfig =
		Array.isArray(config.files) && config.files.length === 0 && !config.include;
	const reference = isSolutionConfig ? config.references?.[0]?.path : undefined;
	if (typeof reference === "string") {
		const target = path.resolve(path.dirname(config.path), reference);
		const referenced = await loadTsConfig(
			target.endsWith(".json") ? target : path.join(target, "tsconfig.json"),
		);
		// Other options, such as `paths`, are relative to the referenced file.
		const { strict, module, moduleResolution } = referenced.compilerOptions;
		Object.assign(compilerOptions, shake({ strict, module, moduleResolution }));
	}

	const lowest =
		typescript !== undefined && validRange(typescript) !== null
			? minVersion(typescript)
			: null;
	const hasModernDefaults = lowest !== null && gte(lowest, "6.0.0-0");
	if (hasModernDefaults) compilerOptions.strict ??= true;
	if (
		(hasModernDefaults || typescript === undefined) &&
		!impliesNodeResolution(compilerOptions.module)
	) {
		compilerOptions.moduleResolution ??= "bundler";
	}

	return { ...config, compilerOptions };
}

export async function checkTsConfig(cwd = process.cwd()): Promise<{
	status: "strict" | "not_strict" | "not_found";
	file?: string;
	parsed?: ParsedTsConfig;
}> {
	const tsConfigPath = await findTsConfig(cwd);
	if (!tsConfigPath) return { status: "not_found" };
	const fileName = path.basename(tsConfigPath);

	try {
		const parsed = await withEffectiveOptions(
			await loadTsConfig(tsConfigPath),
			await readTypescriptSpecifier(cwd),
		);
		if (parsed?.compilerOptions?.strict === true) {
			return { status: "strict", file: fileName, parsed };
		}
		return { status: "not_strict", file: fileName, parsed };
	} catch {
		return { status: "not_found" };
	}
}
