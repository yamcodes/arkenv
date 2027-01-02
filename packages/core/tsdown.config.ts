import { defineConfig } from "tsdown";

export default defineConfig({
	entry: [
		"src/index.ts",
		"src/issues.ts",
		"src/safe.ts",
		"src/aot/index.ts",
		"src/aot/runtime.ts",
		"src/aot/safe.ts",
	],
	format: ["esm"],
	platform: "node",
	minify: false,
	fixedExtension: false,
	sourcemap: false,
	deps: {
		alwaysBundle: ["@repo/scope", "@repo/types", "@repo/utils"],
		neverBundle: [
			/^@ark\/aot/,
			"arktype",
			"@ark/util",
			"@ark/schema",
			"arkregex",
		],
	},
	outputOptions: {
		exports: "named",
	},
});
