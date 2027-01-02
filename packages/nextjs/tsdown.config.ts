import { defineConfig } from "tsdown";

export default defineConfig({
	entry: [
		"src/index.ts",
		"src/react-server.ts",
		"src/config/index.ts",
		"src/mock-server-only.ts",
		"src/standard/index.ts",
		"src/standard/react-server.ts",
		"src/standard/config.ts",
		"src/precompiled/index.ts",
		"src/precompiled/react-server.ts",
	],
	format: ["esm"],
	minify: true,
	fixedExtension: false,
	sourcemap: false,
	deps: {
		alwaysBundle: ["@repo/log", "@repo/types", "@repo/utils"],
		neverBundle: ["arktype"],
	},
});
