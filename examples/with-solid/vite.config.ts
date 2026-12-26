import arkenvPlugin from "@arkenv/vite-plugin";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [solid({ start: true, ssr: true }), arkenvPlugin()],
});
