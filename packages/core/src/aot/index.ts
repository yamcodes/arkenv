import { createRequire } from "node:module";
import {
	type PrecompileUnpluginOptions,
	precompile as precompileArkType,
} from "@ark/aot/unplugin";
import { type TransformTools, transform } from "./transform";

// `@ark/aot` depends on both, so resolving them from there needs no install of
// their own, under any package manager
const requireFromCompiler = createRequire(
	createRequire(import.meta.url).resolve("@ark/aot/package.json"),
);
const tools: TransformTools = {
	MagicString: requireFromCompiler("magic-string"),
	parseSync: requireFromCompiler("oxc-parser").parseSync,
};

const SCRIPT = /\.[cm]?[jt]sx?$/;

const rewriteCalls = () => ({
	name: "@arkenv/core/aot",
	// Ahead of ArkType's plugin, which reads what this writes
	enforce: "pre" as const,
	transform(code: string, id: string) {
		const file = id.replace(/[?#].*$/, "");
		if (!SCRIPT.test(file)) return undefined;
		return transform(code, file, tools);
	},
});

const withCore = (
	options: PrecompileUnpluginOptions = {},
): PrecompileUnpluginOptions => ({
	// To prune, ArkType's plugin reads each module from disk, so it would miss
	// the calls rewritten here, warn, and not prune
	prune: false,
	...options,
	dependencies: { "@arkenv/core": "aot", ...options.dependencies },
});

/**
 * ArkType's `precompile` bundler plugin, set up for ArkEnv: schemas passed to
 * `arkenv()` are compiled as you build, so ArkType isn't in the bundle and
 * nothing is compiled at startup.
 *
 * Takes the same options as `precompile` from `@ark/aot/unplugin`, and
 * precompiles your other ArkType types too, so use it in place of that one.
 *
 * @example
 * ```ts
 * // vite.config.ts
 * import { precompile } from "@arkenv/core/aot";
 *
 * export default {
 *   plugins: [precompile.vite()],
 * };
 * ```
 *
 * @see https://arktype.io/docs/precompile
 */
export const precompile: Pick<
	typeof precompileArkType,
	"vite" | "rolldown" | "rollup"
> = {
	vite: (options) => [
		rewriteCalls(),
		...precompileArkType.vite(withCore(options)),
	],
	rolldown: (options) => [
		rewriteCalls(),
		...precompileArkType.rolldown(withCore(options)),
	],
	rollup: (options) => [
		rewriteCalls(),
		...precompileArkType.rollup(withCore(options)),
	],
};
