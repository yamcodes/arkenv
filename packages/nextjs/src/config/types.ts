import type { Logger, LogLevel } from "@repo/log";

/**
 * Context object Next.js passes to a function-form `next.config`.
 *
 * `defaultConfig` is `{}` so callers can spread it while remaining a
 * supertype of Next.js's `NextConfig` interface.
 */
export type NextConfigContext = {
	defaultConfig: {};
};

/**
 * Function-form Next.js config: sync or async, receiving the current phase.
 */
export type NextConfigFactory<T extends object = object> = (
	phase: string,
	context: NextConfigContext,
) => T | Promise<T>;

/**
 * Configuration options for the ArkEnv Next.js integration.
 *
 * @example
 * ```ts
 * const configOptions: ArkEnvConfigOptions = {
 *   schemaPath: "./src/env.ts",
 * };
 * ```
 */
export type ArkEnvConfigOptions = {
	/**
	 * Specify the path to the schema definition file.
	 *
	 * Defaults to searching for `"src/env.ts"` or `"env.ts"` in the project root.
	 *
	 * @default "src/env.ts"
	 * @example
	 * ```ts
	 * export default withArkEnv(nextConfig, {
	 *   schemaPath: "./src/env.ts"
	 * });
	 * ```
	 */
	schemaPath?: string;

	/**
	 * Specify the path where the generated file (`env.gen.ts`) should be written.
	 *
	 * Defaults to `.arkenv/env.gen.ts` at the project root. Import the factory
	 * via `@/.arkenv`. Bundlers resolve that specifier through `withArkEnv`.
	 * `tsc --noEmit` resolves it through `.arkenv/index.ts`, which re-exports
	 * this file when it lives outside `.arkenv/`.
	 *
	 * @default "[projectRoot]/.arkenv/env.gen.ts"
	 * @example
	 * ```ts
	 * export default withArkEnv(nextConfig, {
	 *   outputPath: "src/generated/env.gen.ts",
	 * });
	 * ```
	 */
	outputPath?: string;

	/**
	 * Enable or disable build-time environment variable validation during build/dev startup.
	 *
	 * @default true
	 */
	validate?: boolean;

	/**
	 * Enable or disable automatic code generation of the `env.gen.ts` file.
	 *
	 * @default true
	 */
	codegen?: boolean;

	/**
	 * Compile the ArkType schema in your env module during `next build`, so that
	 * server and client bundles leave out ArkType's parser and start faster.
	 *
	 * `withArkEnv` then returns a `(phase, context)` function. Needs ArkType 3,
	 * `@arkenv/core`, Node.js 22.13 or later, `@ark/aot` as a dev dependency,
	 * and a schema written with strings only. `next dev` doesn't precompile.
	 *
	 * @default false
	 * @see https://arkenv.js.org/docs/validators/arktype#precompiled-mode
	 */
	precompile?: boolean;

	/**
	 * Custom logger instance for build-time messages.
	 *
	 * When omitted, ArkEnv uses a console logger respecting `ARKENV_LOG_LEVEL`.
	 */
	logger?: Logger;

	/**
	 * Minimum log level for build-time messages.
	 *
	 * Programmatic `logger` takes precedence over `logLevel`.
	 */
	logLevel?: LogLevel;
};
