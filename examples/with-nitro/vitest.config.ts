import { nitro } from "nitro/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [nitro()],
	test: { env: { API_TOKEN: "token-for-the-tests", MAX_ITEMS: "2" } },
});
