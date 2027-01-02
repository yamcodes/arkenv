/**
 * Known plugin option keys used to discriminate transform-mode calls from schemas.
 *
 * Runtime validation fields (`coerce`, `onUndeclaredKey`, and the rest of
 * {@link RUNTIME_ONLY_OPTION_KEYS}) are intentionally absent. Those belong on
 * `arkenv()` in `env.ts`.
 */
export const TRANSFORM_OPTION_KEYS = new Set([
	"schemaPath",
	"clientPrefix",
	"precompile",
	"logger",
	"logLevel",
]);

/**
 * Runtime `arkenv()` fields that bundler plugins must not accept.
 *
 * Mirrors the validation options on `ArkEnvConfig` / `StandardEnvConfig`,
 * including `env` (the runtime parse source). The build reads the loaded
 * environment instead.
 */
export const RUNTIME_ONLY_OPTION_KEYS = new Set([
	"env",
	"onUndeclaredKey",
	"coerce",
	"toJsonSchema",
	"arrayFormat",
	"emptyAsUndefined",
	"debugSecrets",
]);

/**
 * Options for the env-module transform mode.
 */
export type TransformOptions = {
	/**
	 * Path to the env module file (`env.ts`), relative to the project root.
	 *
	 * When omitted, ArkEnv auto-discovers `src/env.ts` or `env.ts`.
	 */
	schemaPath?: string;
	/**
	 * Prefix(es) that mark client-exposed environment variables.
	 *
	 * Defaults to framework-specific prefix (e.g. `"VITE_"` or `"BUN_PUBLIC_"`).
	 */
	clientPrefix?: string | string[];
};

/**
 * The option of the plugins that can precompile the env module.
 */
export type PrecompileOptions = {
	/**
	 * Compile the ArkType schema in your env module as you build, so that
	 * server bundles leave out ArkType's parser and start faster.
	 *
	 * Needs ArkType 3, `@arkenv/core`, Node.js 22.13 or later, and `@ark/aot` as
	 * a dev dependency. With ArkType 2, the build fails and says so.
	 *
	 * @default false
	 * @see https://arkenv.js.org/docs/validators/arktype#precompiled-mode
	 */
	precompile?: boolean;
};

/** Thrown when a caller still uses the removed schema/`define` plugin signature. */
export const SCHEMA_DEFINE_REMOVED =
	'The schema/define plugin API was removed in v1. Use `arkenv()` or `arkenv({ schemaPath, clientPrefix })` and `import { env } from "./env"`.';

/** Thrown when `precompile` is passed to a plugin that can't do it. */
export const PRECOMPILE_NOT_SUPPORTED =
	"This plugin has no `precompile` option. It needs `@arkenv/core` with `@arkenv/vite-plugin` or `@arkenv/bun-plugin`, and not their `/standard` path.";

/**
 * Build the error for runtime validation keys passed to a bundler plugin.
 *
 * @param keys Runtime-only option names found on the plugin argument
 * @returns The error message naming those keys
 */
export function pluginOptionNotSupportedMessage(
	keys: readonly string[],
): string {
	const listed = keys.map((key) => `\`${key}\``).join(", ");
	const phrase =
		keys.length === 1 ? "is not a plugin option" : "are not plugin options";
	return `${listed} ${phrase}. Set runtime validation options on \`arkenv()\` in \`env.ts\`.`;
}

/**
 * Decide whether the first plugin argument is transform-mode options.
 *
 * Transform mode: `arkenv()`, `arkenv({})`, `arkenv({ schemaPath })`, or other
 * options-only bags (`clientPrefix`, `precompile`, `logger`, `logLevel`). A schema
 * object, a runtime-only validation key, or a second argument is rejected.
 *
 * @param first The first argument passed to the plugin factory
 * @param second The optional second argument (legacy schema/`define` config)
 * @returns Whether the call is transform-mode options
 */
export function isTransformModeCall(
	first: unknown,
	second: unknown,
): first is TransformOptions | undefined {
	if (second !== undefined) return false;
	if (first === undefined) return true;
	if (typeof first !== "object" || first === null) return false;
	const keys = Object.keys(first);
	if (keys.length === 0) return true;
	return keys.every((key) => TRANSFORM_OPTION_KEYS.has(key));
}

/**
 * Return runtime-only option names present on a plugin argument.
 *
 * @param value The first argument passed to the plugin factory
 * @returns Matching keys, in enumeration order
 */
function runtimeOnlyOptionKeys(value: unknown): string[] {
	if (typeof value !== "object" || value === null) return [];
	return Object.keys(value).filter((key) => RUNTIME_ONLY_OPTION_KEYS.has(key));
}

/**
 * Throw if the plugin was called with a runtime validation option or the removed schema/`define` signature.
 *
 * A single-argument bag that includes `coerce`, `toJsonSchema`, or another
 * {@link RUNTIME_ONLY_OPTION_KEYS} entry is rejected as not a plugin option.
 * A schema map or a second argument still uses the removed schema/`define` error.
 *
 * @param first The first argument passed to the plugin factory
 * @param second The optional second argument
 * @param canPrecompile Whether the plugin has the `precompile` option
 * @throws When `precompile` is on in a plugin without it
 * @throws When a runtime-only key is passed as a plugin option
 * @throws When the call is not transform-mode options
 */
export function assertTransformModeCall(
	first: unknown,
	second: unknown,
	canPrecompile = false,
): asserts first is TransformOptions | undefined {
	if (isTransformModeCall(first, second)) {
		if (!canPrecompile && (first as PrecompileOptions)?.precompile) {
			throw new Error(PRECOMPILE_NOT_SUPPORTED);
		}
		return;
	}

	if (second === undefined) {
		const runtimeKeys = runtimeOnlyOptionKeys(first);
		if (runtimeKeys.length > 0) {
			throw new Error(pluginOptionNotSupportedMessage(runtimeKeys));
		}
	}

	throw new Error(SCHEMA_DEFINE_REMOVED);
}
