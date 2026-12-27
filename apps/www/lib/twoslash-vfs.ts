import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(currentDir, "../../..");
export const wwwRoot = path.join(root, "apps/www");

/** Compiler VFS for Twoslash — no arkdark, safe to import from RSC. */
export const arktypeTwoslashVfs = {
	customTags: ["annotate", "log", "warn", "error"],
	cwd: wwwRoot,
	compilerOptions: {
		module: "esnext",
		moduleResolution: "bundler",
		target: "es2022",
		baseUrl: wwwRoot,
		paths: {
			"@arkenv/core": [path.join(root, "packages/core/src/index.ts")],
			"@arkenv/core/safe": [path.join(root, "packages/core/src/safe.ts")],
			"@arkenv/standard": [path.join(root, "packages/standard/src/index.ts")],
			"@arkenv/standard/safe": [
				path.join(root, "packages/standard/src/safe.ts"),
			],
			"@arkenv/standard/valibot": [
				path.join(root, "packages/standard/src/valibot.ts"),
			],
			"@arkenv/standard/zod-mini": [
				path.join(root, "packages/standard/src/zod-mini.ts"),
			],
			"@arkenv/nextjs": [path.join(root, "packages/nextjs/src/index.ts")],
			"@arkenv/nextjs/config": [
				path.join(root, "packages/nextjs/src/config/index.ts"),
			],
			"@arkenv/nextjs/standard": [
				path.join(root, "packages/nextjs/src/standard/index.ts"),
			],
			"@arkenv/nextjs/standard/config": [
				path.join(root, "packages/nextjs/src/standard/config.ts"),
			],
			"@/.arkenv": [path.join(root, "packages/nextjs/src/index.ts")],
			"@/generated/env.gen": [path.join(root, "packages/nextjs/src/index.ts")],
			"@arkenv/vite-plugin": [
				path.join(root, "packages/vite-plugin/src/index.ts"),
			],
			"@arkenv/vite-plugin/standard": [
				path.join(root, "packages/vite-plugin/src/standard.ts"),
			],
			"@arkenv/rsbuild-plugin": [
				path.join(root, "packages/rsbuild-plugin/src/index.ts"),
			],
			"@arkenv/rsbuild-plugin/standard": [
				path.join(root, "packages/rsbuild-plugin/src/standard.ts"),
			],
			"@arkenv/bun-plugin": [
				path.join(root, "packages/bun-plugin/src/index.ts"),
			],
			"@arkenv/bun-plugin/standard": [
				path.join(root, "packages/bun-plugin/src/standard.ts"),
			],
			"@arkenv/nuxt": [path.join(root, "packages/nuxt/src/index.ts")],
			"@arkenv/nuxt/standard": [
				path.join(root, "packages/nuxt/src/standard/index.ts"),
			],
			"@arkenv/nuxt/standard/module": [
				path.join(root, "packages/nuxt/src/standard/module.ts"),
			],
			"@repo/types": [path.join(root, "packages/internal/types/src/index.ts")],
			"@repo/types/arktype": [
				path.join(root, "packages/internal/types/src/arktype.ts"),
			],
			"@repo/utils": [path.join(root, "packages/internal/utils/src/index.ts")],
			"@repo/log": [path.join(root, "packages/internal/log/src/index.ts")],
			"@repo/scope": [path.join(root, "packages/internal/scope/src/index.ts")],
			"@repo/keywords": [
				path.join(root, "packages/internal/keywords/src/index.ts"),
			],
			"@/*": [path.join(root, "packages/arkenv/src/*"), "./*"],
			zod: [
				"node_modules/zod/index.d.ts",
				"node_modules/zod/index.d.cts",
				"../../node_modules/zod/index.d.ts",
			],
			valibot: [
				"node_modules/valibot/dist/index.d.mts",
				"node_modules/valibot/dist/index.d.cts",
				"../../node_modules/valibot/dist/index.d.mts",
			],
		},
		types: ["node"],
	},
	extraFiles: {
		// Next.js provides this module at build time, without types.
		"server-only.d.ts": `declare module "server-only";`,
		"global.d.ts": `import type * as a from "arktype"

declare global {
	const type: typeof a.type
	namespace type {
		export type cast<t> = {
			[a.inferred]?: t
		}

		export type errors = a.ArkErrors

		export type validate<def, $ = {}, args = a.bindThis<def>> = a.validateDefinition<
			def,
			$,
			args
		>
	
		export type instantiate<def, $ = {}, args = a.bindThis<def>> = type<
			a.inferDefinition<def, $, args>,
			$
		>
	
		export type infer<def, $ = {}, args = a.bindThis<def>> = a.inferDefinition<
			def,
			$,
			args
		>

		/**
		 * @ts-ignore cast variance
		 */
		export interface Any<out t = any, $ = any> extends a.BaseType<t, $> {}
	}

	type type<t = unknown, $ = {}> = a.Type<t, $>
	const scope: typeof a.scope
	const match: typeof a.match

	type Prettify<t> = t extends infer o ? { [K in keyof o]: o[K] } & {} : never
}`,
	},
};
