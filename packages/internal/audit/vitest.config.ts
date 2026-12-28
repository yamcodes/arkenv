import { defineProject } from "vitest/config";

export default defineProject({
	test: {
		name: "@repo/audit",
		unstubEnvs: true,
		restoreMocks: true,
		unstubGlobals: true,
	},
});
