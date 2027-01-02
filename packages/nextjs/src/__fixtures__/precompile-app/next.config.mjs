import path from "node:path";
import { fileURLToPath } from "node:url";
import { withPrecompile } from "@ark/aot/turbopack";
import { withArkEnv } from "@arkenv/nextjs/config";

const root = path.dirname(fileURLToPath(import.meta.url));
// Turbopack refuses packages outside its root, and the workspace's are symlinks
const workspace = path.join(root, "../../../../..");

const config = {
	distDir: process.env.DIST_DIR ?? ".next",
	outputFileTracingRoot: workspace,
	turbopack: { root: workspace },
};

// ArkType's own compiler, which reads the project after ArkEnv writes to it
const loader = { loader: "@ark/aot/turbopack", options: { prune: false } };
const withArkTypeCompiler = (config) =>
	withPrecompile({
		...config,
		turbopack: {
			...config.turbopack,
			rules: Object.fromEntries(
				["*.js", "*.jsx", "*.mjs"].map((glob) => [glob, { loaders: [loader] }]),
			),
			resolveAlias: {
				arktype: "arktype/runtime",
				"arktype/schema/runtime": "@ark/aot/turbopack/runtime",
			},
		},
	});

export default withArkEnv(
	process.env.ARKTYPE_COMPILER ? withArkTypeCompiler(config) : config,
	// Validating at config time would need tsconfig `paths`, which Next.js rewrites
	{ schemaPath: "./env.js", precompile: true, validate: false },
);
