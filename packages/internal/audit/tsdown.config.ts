import { defineConfig } from "tsdown";

export default defineConfig({
	format: ["esm"],
	platform: "node",
	// Unminified, because published packages bundle this package.
	minify: false,
	fixedExtension: false,
	sourcemap: false,
});
