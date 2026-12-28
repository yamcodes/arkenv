import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "arkenv-with-hono",
		compatibilityDate: "2026-12-17",
		entrypoint,
		env: {
			API_TOKEN: bindings.secret(),
			MAX_ITEMS: bindings.text("2"),
		},
	},
});
