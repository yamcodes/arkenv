import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
	findSchemaPath,
	formatMissingSchemaError,
	watchSchema,
} from "@arkenv/build";
import {
	formatBuildError,
	resolveBuildLog,
	resolveLoggerFromOptions,
} from "@repo/log";
import { createJiti } from "jiti";
import { runCodegen } from "./codegen";
import { writePrecompiledFactory } from "./precompile";
import type {
	ArkEnvConfigOptions,
	NextConfigContext,
	NextConfigFactory,
} from "./types";

function resolveMockServerOnlyPath(moduleDir: string): string {
	for (const base of [moduleDir, path.join(moduleDir, "..")]) {
		const tsPath = path.join(base, "mock-server-only.ts");
		if (fs.existsSync(tsPath)) {
			return tsPath;
		}
		const jsPath = path.join(base, "mock-server-only.js");
		if (fs.existsSync(jsPath)) {
			return jsPath;
		}
	}

	return path.join(moduleDir, "mock-server-only.js");
}

function schemaPathExists(schemaPath: string): boolean {
	if (fs.existsSync(schemaPath)) return true;

	const ext = path.extname(schemaPath);
	if (!ext) return false;

	const baseWithoutExt = schemaPath.slice(0, -ext.length);
	return fs.existsSync(baseWithoutExt);
}

type SetupResult = {
	outputPath: string;
	schemaPath: string;
	/**
	 * Files that webpack loads `outputPath` in place of, once tsconfig `paths`
	 * have resolved an import to them
	 */
	replaces?: string[];
};

/**
 * Non-public hooks for tests and the Standard Schema config entry.
 */
type ArkEnvInternalOptions = {
	_jitiAliases?: Record<string, string>;
	/**
	 * Force generated `env.gen.ts` to import `@arkenv/nextjs/standard`.
	 * Set only by `@arkenv/nextjs/standard/config`.
	 */
	_forceStandard?: boolean;
};

/**
 * Infer the app root from a flat schema path (`env.ts` or `src/env.ts`).
 */
function resolveProjectRoot(schema: string): string {
	let dir = path.dirname(schema);
	if (path.basename(dir) === "src") {
		dir = path.dirname(dir);
	}
	return dir;
}

/**
 * Run ArkEnv codegen and setup without wrapping nextConfig.
 *
 * @param options Optional configuration paths for schema and output files
 * @param internalOptions Optional configuration for internal testing hooks and Standard Schema codegen
 * @returns Resolved output path used by `withArkEnv` for alias registration
 * @throws An error if the schema file cannot be found or if code generation fails
 */
export function setupArkEnv(
	options?: ArkEnvConfigOptions,
	internalOptions?: ArkEnvInternalOptions,
): SetupResult {
	const buildLog = resolveBuildLog(options);

	const schemaPath = options?.schemaPath
		? path.resolve(options.schemaPath)
		: findSchemaPath();

	if (!schemaPath || !schemaPathExists(schemaPath)) {
		throw new Error(
			formatMissingSchemaError({
				schemaPath: options?.schemaPath,
				optionsHint: "setupArkEnv options",
			}),
		);
	}

	const projectRoot = resolveProjectRoot(schemaPath);
	const defaultOutputPath = path.join(projectRoot, ".arkenv", "env.gen.ts");
	const outputPath = options?.outputPath
		? path.resolve(options.outputPath)
		: defaultOutputPath;

	const codegen = options?.codegen ?? true;
	if (codegen) {
		try {
			runCodegen(
				schemaPath,
				outputPath,
				internalOptions?._forceStandard,
				options,
				projectRoot,
			);
		} catch (error: unknown) {
			const message = error instanceof Error ? error.message : String(error);
			throw new Error(
				formatBuildError(`Failed to generate env.gen.ts: ${message}`),
			);
		}
	}

	const runValidation = options?.validate ?? true;
	if (runValidation) {
		const g = globalThis as {
			__arkenv_force_server__?: boolean;
		};
		try {
			g.__arkenv_force_server__ = true;

			const filenameForJiti =
				typeof __filename !== "undefined"
					? __filename
					: typeof import.meta !== "undefined" && import.meta.url
						? fileURLToPath(import.meta.url)
						: "";
			const dir = path.dirname(filenameForJiti);
			const mockServerOnlyPath = resolveMockServerOnlyPath(dir);

			const aliases: Record<string, string> = {
				"server-only": mockServerOnlyPath,
				...internalOptions?._jitiAliases,
			};

			const jiti = createJiti(schemaPath, {
				moduleCache: false,
				fsCache: false,
				tsconfigPaths: true,
				alias: aliases,
			});

			jiti(schemaPath);
		} catch (error: unknown) {
			buildLog.logBuildError("Environment validation failed:");
			buildLog.logBuildErrorDetail(
				error instanceof Error ? error.message : String(error),
			);
			buildLog.logBuildErrorBlankLine();
			process.exit(1);
		} finally {
			delete g.__arkenv_force_server__;
		}
	}

	const isDev =
		process.env.NODE_ENV === "development" ||
		process.env.NEXT_PHASE === "phase-development-server";
	if (isDev && codegen) {
		watchSchema(
			[schemaPath],
			() => {
				runCodegen(
					schemaPath,
					outputPath,
					internalOptions?._forceStandard,
					options,
					projectRoot,
				);
			},
			resolveLoggerFromOptions(options),
		);
	}

	return {
		outputPath,
		schemaPath,
	};
}

type AliasableNextConfig = Record<string, unknown> & {
	turbopack?: {
		resolveAlias?: Record<string, unknown>;
		[key: string]: unknown;
	};
	webpack?: (webpackConfig: never, context: never) => unknown;
};

/**
 * Apply virtual `.arkenv/` aliases to a resolved Next.js config object.
 *
 * @param configObj The resolved Next.js configuration object
 * @param options Optional configuration paths for schema and output files
 * @param setup Result of `setupArkEnv` for the current invocation
 * @returns The configuration object with webpack and Turbopack aliases
 */
function applyArkEnvAliases<T extends object>(
	configObj: T,
	options: ArkEnvConfigOptions | undefined,
	setup: SetupResult,
): T {
	const { outputPath: targetGenPath } = setup;
	const currentConfig = configObj as AliasableNextConfig;

	const rootDir = process.cwd();
	const targetGenPathToUse =
		targetGenPath ??
		(options?.outputPath
			? path.resolve(options.outputPath)
			: path.join(rootDir, ".arkenv", "env.gen.ts"));
	const relativeGenPath = `./${path.relative(rootDir, targetGenPathToUse).replace(/\\/g, "/")}`;

	const turbopack = {
		...currentConfig.turbopack,
		resolveAlias: {
			".arkenv/env.gen": relativeGenPath,
			".arkenv/env.gen.ts": relativeGenPath,
			".arkenv": relativeGenPath,
			".arkenv/index": relativeGenPath,
			".arkenv/index.ts": relativeGenPath,
			"#arkenv/env": relativeGenPath,
			"@/.arkenv": relativeGenPath,
			"@/.arkenv/env.gen": relativeGenPath,
			...currentConfig.turbopack?.resolveAlias,
		},
	};

	const previousWebpack = currentConfig.webpack;
	const webpack = (webpackConfig: never, context: never) => {
		const resolvedConfig = webpackConfig as {
			resolve?: { alias?: Record<string, unknown> };
		};
		resolvedConfig.resolve = resolvedConfig.resolve ?? {};
		resolvedConfig.resolve.alias = {
			...resolvedConfig.resolve.alias,
			".arkenv/env.gen": targetGenPathToUse,
			".arkenv/env.gen.ts": targetGenPathToUse,
			".arkenv": targetGenPathToUse,
			".arkenv/index": targetGenPathToUse,
			".arkenv/index.ts": targetGenPathToUse,
			"#arkenv/env": targetGenPathToUse,
			"@/.arkenv": targetGenPathToUse,
			"@/.arkenv/env.gen": targetGenPathToUse,
			...Object.fromEntries(
				(setup.replaces ?? []).map((file) => [file, targetGenPathToUse]),
			),
		};
		if (typeof previousWebpack === "function") {
			return previousWebpack(resolvedConfig as never, context);
		}
		return resolvedConfig;
	};

	return {
		...currentConfig,
		turbopack,
		webpack,
	} as unknown as T;
}

const PRODUCTION_BUILD = "phase-production-build";

/** Thrown when `precompile` is on with Standard Schema. */
const PRECOMPILE_NEEDS_ARKTYPE =
	"`precompile` needs an ArkType schema. Import `withArkEnv` from `@arkenv/nextjs/config`, not `@arkenv/nextjs/standard/config`, and define the schema with ArkType.";

/**
 * Write the precompiled factory for `next build`.
 *
 * @returns Where the aliases lead: the precompiled factory
 * @throws An error naming what can't be precompiled, and where
 */
async function precompile(
	setup: SetupResult,
	options: ArkEnvConfigOptions,
): Promise<SetupResult> {
	const content = fs.readFileSync(setup.schemaPath, "utf-8");
	if (content.includes("@arkenv/standard")) {
		throw new Error(PRECOMPILE_NEEDS_ARKTYPE);
	}
	try {
		return {
			...setup,
			outputPath: await writePrecompiledFactory(
				setup.schemaPath,
				setup.outputPath,
			),
			replaces: [
				setup.outputPath,
				path.join(resolveProjectRoot(setup.schemaPath), ".arkenv", "index.ts"),
			],
		};
	} catch (error: unknown) {
		const buildLog = resolveBuildLog(options);
		buildLog.logBuildErrorWithCause("Precompiling failed", error);
		throw error;
	}
}

/**
 * Apply ArkEnv codegen and aliases, including non-public hooks.
 *
 * Not exported from `@arkenv/nextjs/config`. The Standard Schema entry uses
 * `internalOptions._forceStandard` so callers cannot turn that mode off.
 *
 * @param nextConfig The Next.js configuration object or `(phase, context)` factory
 * @param options Optional configuration paths for schema and output files
 * @param internalOptions Non-public hooks
 * @returns The Next.js configuration object, or an async factory that resolves to it
 * @throws An error if the schema file cannot be found or if code generation fails
 */
export function withArkEnvInternal<T extends object>(
	nextConfig: T | NextConfigFactory<T>,
	options?: ArkEnvConfigOptions,
	internalOptions?: ArkEnvInternalOptions,
): T | ((phase: string, context: NextConfigContext) => Promise<T>) {
	if (options?.precompile) {
		if (internalOptions?._forceStandard) {
			throw new Error(PRECOMPILE_NEEDS_ARKTYPE);
		}
		return async (phase: string, context: NextConfigContext) => {
			const setup = setupArkEnv(options, internalOptions);
			// Written before the app's own config runs, so that a wrapper it
			// returns finds the factory
			const target =
				phase === PRODUCTION_BUILD ? await precompile(setup, options) : setup;
			const resolved =
				typeof nextConfig === "function"
					? await nextConfig(phase, context)
					: nextConfig;
			return applyArkEnvAliases(resolved, options, target);
		};
	}

	if (typeof nextConfig === "function") {
		return async (phase: string, context: NextConfigContext) => {
			const setup = setupArkEnv(options, internalOptions);
			const resolved = await nextConfig(phase, context);
			return applyArkEnvAliases(resolved, options, setup);
		};
	}

	if (nextConfig && typeof nextConfig === "object") {
		const setup = setupArkEnv(options, internalOptions);
		return applyArkEnvAliases(nextConfig, options, setup);
	}

	return nextConfig;
}

/**
 * Wrap a Next.js configuration object or function to generate `runtimeEnv` in
 * `env.gen.ts` and configure Turbopack/Webpack aliases for virtualized
 * `.arkenv/` placement.
 *
 * Function-form configs (sync or async) are preserved: ArkEnv awaits the user's
 * factory, then applies aliases to the resolved object.
 *
 * Standard Schema codegen is selected by importing `withArkEnv` from
 * `@arkenv/nextjs/standard/config`, not by an options field.
 *
 * @param nextConfig The Next.js configuration object or `(phase, context)` factory
 * @param options Optional configuration paths for schema and output files
 * @returns The Next.js configuration object, or an async factory that resolves to it
 * @throws An error if the schema file cannot be found or if code generation fails
 *
 * @example
 * ```ts
 * export default withArkEnv({ reactStrictMode: true });
 *
 * export default withArkEnv(async (phase, { defaultConfig }) => ({
 *   ...defaultConfig,
 *   reactStrictMode: phase !== "phase-test",
 * }));
 * ```
 */
export function withArkEnv<T extends object>(
	nextConfig: T | NextConfigFactory<T>,
	options: ArkEnvConfigOptions & { precompile: true },
): (phase: string, context: NextConfigContext) => Promise<T>;
export function withArkEnv<T extends object>(
	nextConfig: NextConfigFactory<T>,
	options?: ArkEnvConfigOptions & { precompile?: false },
): (phase: string, context: NextConfigContext) => Promise<T>;
export function withArkEnv<T extends object>(
	nextConfig: T,
	options?: ArkEnvConfigOptions & { precompile?: false },
): T;
export function withArkEnv<T extends object>(
	nextConfig: T | NextConfigFactory<T>,
	options?: ArkEnvConfigOptions,
): T | ((phase: string, context: NextConfigContext) => Promise<T>);
export function withArkEnv<T extends object>(
	nextConfig: T | NextConfigFactory<T>,
	options?: ArkEnvConfigOptions,
): T | ((phase: string, context: NextConfigContext) => Promise<T>) {
	return withArkEnvInternal(nextConfig, options);
}
