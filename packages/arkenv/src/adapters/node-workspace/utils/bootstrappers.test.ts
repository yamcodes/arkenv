import dedent from "dedent";
import { describe, expect, it } from "vitest";
import {
	bootstrapBunConfig,
	transformNextjsConfig,
	transformNuxtConfig,
	transformRsbuildConfig,
	transformViteConfig,
} from "./bootstrappers";

describe("bootstrappers", () => {
	describe("transformViteConfig", () => {
		it("injects plugin into a standard vite.config.ts", async () => {
			const initialContent = dedent`
				import { defineConfig } from "vite"
				export default defineConfig({
					plugins: []
				})
			`;

			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);

			expect(result.code).toContain(
				'import arkenvPlugin from "@arkenv/vite-plugin"',
			);
			expect(result.code).toContain("arkenvPlugin()");
		});

		it("injects the standard vite plugin for Zod and Valibot", async () => {
			const initialContent = dedent`
				import { defineConfig } from "vite"
				export default defineConfig({
					plugins: []
				})
			`;

			const result = transformViteConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.code).toContain(
				'import arkenvPlugin from "@arkenv/vite-plugin/standard"',
			);
		});

		it("injects plugin into a simple object export", async () => {
			const initialContent = dedent`
				export default {
					plugins: []
				}
			`;

			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("arkenvPlugin()");
		});

		it("handles missing plugins array", async () => {
			const initialContent = dedent`
				export default {
					build: {}
				}
			`;

			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("plugins: [");
			expect(result.code).toContain("arkenvPlugin()");
		});

		it("preserves space indentation format", () => {
			const initialContent =
				'import { defineConfig } from "vite";\n\nexport default defineConfig({\n  plugins: [],\n});\n';
			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("  plugins: [arkenvPlugin()]");
			expect(result.code?.endsWith("\n")).toBe(true);
		});

		it("preserves tab indentation format", () => {
			const initialContent =
				'import { defineConfig } from "vite";\n\nexport default defineConfig({\n\tplugins: [],\n});\n';
			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("\tplugins: [arkenvPlugin()]");
		});

		it("keeps one tab per level in an existing config", () => {
			const initialContent =
				'import { defineConfig } from "vite";\n\nexport default defineConfig({\n\tserver: {\n\t\tport: 3000,\n\t},\n});\n';

			const result = transformViteConfig({ code: initialContent });
			expect(result.code).toContain("\n\tserver: {\n\t\tport: 3000,\n\t},\n");
		});

		it("adds the import without a semicolon when the config has none", () => {
			const initialContent =
				'import { defineConfig } from "vite"\n\nexport default defineConfig({\n  plugins: [],\n})\n';
			const result = transformViteConfig({ code: initialContent });
			expect(result.code).toContain("@arkenv/vite-plugin");
			expect(result.code).not.toContain(";");
		});

		it("preserves absence of trailing newline", () => {
			const initialContent = "export default { plugins: [] }";
			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code?.endsWith("\n")).toBe(false);
		});

		it("refuses defineConfig callback form with an actionable message", () => {
			const initialContent =
				'import { defineConfig } from "vite";\nexport default defineConfig((env) => ({\n  plugins: [],\n}));';
			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"The 'defineConfig' callback form is currently not supported",
				);
			}
		});

		it("fails when default export is not an object", () => {
			const initialContent = "export default 123;";
			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"Could not find default export object in Vite config",
				);
			}
		});

		it("fails when plugins property is not an array", () => {
			const initialContent = 'export default { plugins: "not-an-array" };';
			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"The 'plugins' property in your Vite config is not an array",
				);
			}
		});

		it("fails gracefully on invalid syntax", () => {
			const result = transformViteConfig({ code: "const invalid = {" });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain("Failed to parse Vite config");
			}
		});

		it("does not duplicate plugin if already exists and returns updated: false", async () => {
			const initialContent = dedent`
				import arkenvPlugin from "@arkenv/vite-plugin"
				export default {
					plugins: [arkenvPlugin()]
				}
			`;

			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("switches an existing Vite plugin import to the standard entry", () => {
			const initialContent = dedent`
				import arkenvPlugin from "@arkenv/vite-plugin"
				export default {
					plugins: [arkenvPlugin()]
				}
			`;

			const result = transformViteConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain(
				'import arkenvPlugin from "@arkenv/vite-plugin/standard"',
			);
			expect(result.code?.match(/arkenvPlugin\(\)/g)).toHaveLength(1);
		});

		it("switches a standard Vite plugin import back to the ArkType entry", () => {
			const initialContent = dedent`
				import arkenvPlugin from "@arkenv/vite-plugin/standard"
				export default {
					plugins: [arkenvPlugin()]
				}
			`;

			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain(
				'import arkenvPlugin from "@arkenv/vite-plugin"',
			);
			expect(result.code).not.toContain("@arkenv/vite-plugin/standard");
		});

		it("returns updated: true when plugin is injected", async () => {
			const initialContent = dedent`
				export default {
					plugins: []
				}
			`;

			const result = transformViteConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
		});
	});

	describe("transformNextjsConfig", () => {
		it("wraps default export with withArkEnv", async () => {
			const initialContent = dedent`
				const nextConfig = {
					reactStrictMode: true
				}
				export default nextConfig
			`;

			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain(
				'import { withArkEnv } from "@arkenv/nextjs/config"',
			);
			expect(result.code).toContain("export default withArkEnv(nextConfig)");
		});

		it("wraps a config initialized by a conditional expression", () => {
			const initialContent = dedent`
				const nextConfig = process.env.NODE_ENV === "production"
					? { output: "standalone" }
					: {};
				export default nextConfig;
			`;

			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("export default withArkEnv(nextConfig)");
		});

		it("wraps Next.js config with the standard entry", async () => {
			const initialContent = dedent`
				const nextConfig = {
					reactStrictMode: true
				}
				export default nextConfig
			`;

			const result = transformNextjsConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.code).toContain(
				'import { withArkEnv } from "@arkenv/nextjs/standard/config"',
			);
		});

		it("supports disableCodegen option", async () => {
			const initialContent = dedent`
				export default {
					reactStrictMode: true
				}
			`;

			const result = transformNextjsConfig({
				code: initialContent,
				disableCodegen: true,
			});
			expect(result.success).toBe(true);
			expect(result.code).toContain(
				'import { withArkEnv } from "@arkenv/nextjs/config"',
			);
			expect(result.code).toContain("withArkEnv({");
			expect(result.code).toContain("codegen: false");
		});

		it("refuses CommonJS module.exports", () => {
			const initialContent = "module.exports = { reactStrictMode: true };";
			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"CommonJS is not supported for automatic mutation",
				);
			}
		});

		it("fails when missing default export", () => {
			const initialContent = "export const foo = 123;";
			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"Could not find default export in Next.js config",
				);
			}
		});

		it("does not duplicate if already wrapped with withArkEnv AST", async () => {
			const initialContent = dedent`
				import { withArkEnv } from "@arkenv/nextjs/config"
				export default withArkEnv({
					reactStrictMode: true
				})
			`;

			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("switches an existing withArkEnv import to the standard config", () => {
			const initialContent = dedent`
				import { withArkEnv } from "@arkenv/nextjs/config"
				export default withArkEnv({
					reactStrictMode: true
				})
			`;

			const result = transformNextjsConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain(
				'import { withArkEnv } from "@arkenv/nextjs/standard/config"',
			);
			expect(result.code?.match(/withArkEnv\(/g)).toHaveLength(1);
		});

		it("does not duplicate if withArkEnv is referenced inline or elsewhere", () => {
			const initialContent =
				"const wrapped = withArkEnv(config);\nexport default wrapped;";
			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("preserves trailing newline", () => {
			const initialContent = "export default {};\n";
			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code?.endsWith("\n")).toBe(true);
		});

		it("preserves absence of trailing newline", () => {
			const initialContent = "export default {}";
			const result = transformNextjsConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code?.endsWith("\n")).toBe(false);
		});

		it("fails gracefully on invalid syntax", () => {
			const result = transformNextjsConfig({ code: "export default {" });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain("Failed to parse Next.js config");
			}
		});
	});

	describe("transformNuxtConfig", () => {
		it("adds nuxt module to defineNuxtConfig", async () => {
			const initialContent = dedent`
				export default defineNuxtConfig({
					modules: []
				})
			`;

			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain('"@arkenv/nuxt/module"');
		});

		it("adds the standard nuxt module for Zod and Valibot", async () => {
			const initialContent = dedent`
				export default defineNuxtConfig({
					modules: []
				})
			`;

			const result = transformNuxtConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.code).toContain('"@arkenv/nuxt/standard/module"');
		});

		it("replaces the standard nuxt module when ArkType is selected", () => {
			const initialContent = dedent`
				export default defineNuxtConfig({
					modules: ["@arkenv/nuxt/standard/module"]
				})
			`;
			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain('"@arkenv/nuxt/module"');
			expect(result.code).not.toContain("@arkenv/nuxt/standard/module");
		});

		it("replaces the ArkType nuxt module when Zod or Valibot is selected", () => {
			const initialContent = dedent`
				export default defineNuxtConfig({
					modules: ["@nuxt/eslint", "@arkenv/nuxt/module"]
				})
			`;
			const result = transformNuxtConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain('"@arkenv/nuxt/standard/module"');
			expect(result.code).not.toContain('"@arkenv/nuxt/module"');
			expect(result.code).toContain('"@nuxt/eslint"');
		});

		it("keeps the standard nuxt module when it is already selected", () => {
			const initialContent = dedent`
				export default defineNuxtConfig({
					modules: ["@arkenv/nuxt/standard/module"]
				})
			`;
			const result = transformNuxtConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("creates modules array if missing in defineNuxtConfig", () => {
			const initialContent =
				"export default defineNuxtConfig({\n  ssr: true,\n});\n";
			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain('"@arkenv/nuxt/module"');
		});

		it("adds nuxt module to simple object export", () => {
			const initialContent = "export default { ssr: true };";
			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain('"@arkenv/nuxt/module"');
		});

		it("does not duplicate nuxt module if already present", async () => {
			const initialContent = dedent`
				export default defineNuxtConfig({
					modules: ["@arkenv/nuxt/module"]
				})
			`;

			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("fails when modules is not an array", () => {
			const initialContent =
				'export default defineNuxtConfig({ modules: "invalid" });';
			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"The 'modules' property in your Nuxt config is not an array",
				);
			}
		});

		it("fails when default export is not an object", () => {
			const initialContent = "export default 42;";
			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"Could not find default export object in Nuxt config",
				);
			}
		});

		it("fails gracefully on invalid syntax", () => {
			const result = transformNuxtConfig({
				code: "export default defineNuxtConfig({",
			});
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain("Failed to parse Nuxt config");
			}
		});

		it("preserves trailing newline", () => {
			const initialContent = "export default defineNuxtConfig({});\n";
			const result = transformNuxtConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code?.endsWith("\n")).toBe(true);
		});

		it("adds the module to a defineNuxtConfig() call stored in a const", () => {
			const result = transformNuxtConfig({
				code: dedent`
					const config = defineNuxtConfig({
					  modules: ["@nuxt/eslint"],
					});

					export default config;
				`,
			});

			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain("const config = defineNuxtConfig(");
			expect(result.code).toMatch(
				/modules: \[\s*"@nuxt\/eslint",\s*"@arkenv\/nuxt\/module",?\s*\]/,
			);
			expect(result.code).toContain("export default config;");
			expect(transformNuxtConfig({ code: result.code ?? "" })).toEqual({
				success: true,
				updated: false,
			});
		});

		it("adds the module to a plain object stored in a const", () => {
			const result = transformNuxtConfig({
				code: "const config = { modules: [] };\nexport default config;\n",
			});

			expect(result).toEqual({
				success: true,
				updated: true,
				code: 'const config = { modules: ["@arkenv/nuxt/module"] };\nexport default config;\n',
			});
		});

		it.each([
			["is imported", 'import config from "./base";'],
			[
				"can be reassigned with let",
				"let config = {};\nconfig = { modules: [] };",
			],
			["can be reassigned with var", "var config = { modules: [] };"],
			["holds another call", "const config = createConfig({ modules: [] });"],
		])("asks for a manual change when the variable %s", (_, code) => {
			expect(
				transformNuxtConfig({ code: `${code}\nexport default config;` }),
			).toEqual({
				success: false,
				updated: false,
				error: "Could not find default export object in Nuxt config",
			});
		});
	});

	describe("transformRsbuildConfig", () => {
		it("injects plugin into a standard rsbuild.config.ts", async () => {
			const initialContent = dedent`
				import { defineConfig } from "@rsbuild/core"
				export default defineConfig({
					plugins: []
				})
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);

			expect(result.code).toContain(
				'import { arkenvPlugin } from "@arkenv/rsbuild-plugin"',
			);
			expect(result.code).toContain("arkenvPlugin()");
		});

		it("injects the standard rsbuild plugin for Zod and Valibot", async () => {
			const initialContent = dedent`
				import { defineConfig } from "@rsbuild/core"
				export default defineConfig({
					plugins: []
				})
			`;

			const result = transformRsbuildConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.code).toContain(
				'import { arkenvPlugin } from "@arkenv/rsbuild-plugin/standard"',
			);
		});

		it("injects plugin into a simple object export", async () => {
			const initialContent = dedent`
				export default {
					plugins: []
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("arkenvPlugin()");
		});

		it("handles missing plugins array", async () => {
			const initialContent = dedent`
				export default {
					server: {}
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("plugins: [");
			expect(result.code).toContain("arkenvPlugin()");
		});

		it("preserves space indentation format", () => {
			const initialContent =
				'import { defineConfig } from "@rsbuild/core";\n\nexport default defineConfig({\n  plugins: [],\n});\n';
			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("  plugins: [arkenvPlugin()]");
			expect(result.code?.endsWith("\n")).toBe(true);
		});

		it("preserves tab indentation format", () => {
			const initialContent =
				'import { defineConfig } from "@rsbuild/core";\n\nexport default defineConfig({\n\tplugins: [],\n});\n';
			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code).toContain("\tplugins: [arkenvPlugin()]");
		});

		it("preserves absence of trailing newline", () => {
			const initialContent = "export default { plugins: [] }";
			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.code?.endsWith("\n")).toBe(false);
		});

		it("refuses defineConfig callback form with an actionable message", () => {
			const initialContent =
				'import { defineConfig } from "@rsbuild/core";\nexport default defineConfig((env) => ({\n  plugins: [],\n}));';
			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"The 'defineConfig' callback form is currently not supported",
				);
			}
		});

		it("fails when default export is not an object", () => {
			const initialContent = "export default 123;";
			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"Could not find default export object in Rsbuild config",
				);
			}
		});

		it("fails when plugins property is not an array", () => {
			const initialContent = "export default { plugins: 123 };";
			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error).toContain(
					"The 'plugins' property in your Rsbuild config is not an array",
				);
			}
		});

		it("does not duplicate plugin if already exists and returns updated: false", async () => {
			const initialContent = dedent`
				import { arkenvRsbuildPlugin } from "@arkenv/rsbuild-plugin"
				export default {
					plugins: [arkenvRsbuildPlugin()]
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("switches an existing Rsbuild plugin import to the standard entry", () => {
			const initialContent = dedent`
				import { arkenvRsbuildPlugin } from "@arkenv/rsbuild-plugin"
				export default {
					plugins: [arkenvRsbuildPlugin()]
				}
			`;

			const result = transformRsbuildConfig({
				code: initialContent,
				standard: true,
			});
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain(
				'import { arkenvRsbuildPlugin } from "@arkenv/rsbuild-plugin/standard"',
			);
			expect(result.code?.match(/arkenvRsbuildPlugin\(\)/g)).toHaveLength(1);
		});

		it("is idempotent when arkenvRsbuildPlugin is aliased in the import", async () => {
			const initialContent = dedent`
				import { arkenvRsbuildPlugin as myPlugin } from "@arkenv/rsbuild-plugin"
				export default {
					plugins: [myPlugin()]
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(false);
		});

		it("returns updated: true when plugin is injected", async () => {
			const initialContent = dedent`
				export default {
					plugins: []
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
		});

		it("injects plugin into plugins array even if import already exists but is unregistered", async () => {
			const initialContent = dedent`
				import { arkenvRsbuildPlugin } from "@arkenv/rsbuild-plugin"
				export default {
					plugins: []
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain("plugins: [arkenvRsbuildPlugin()]");
		});

		it("injects aliased plugin call when an unregistered aliased import exists", async () => {
			const initialContent = dedent`
				import { arkenvRsbuildPlugin as customPlugin } from "@arkenv/rsbuild-plugin"
				export default {
					plugins: []
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain("plugins: [customPlugin()]");
			expect(result.code).not.toContain("arkenvRsbuildPlugin()");
		});

		it("prefers the plugin function when options type is imported before it", async () => {
			const initialContent = dedent`
				import { type RsbuildTransformOptions, arkenvRsbuildPlugin } from "@arkenv/rsbuild-plugin"
				export default {
					plugins: []
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain("plugins: [arkenvRsbuildPlugin()]");
			expect(result.code).not.toContain("RsbuildTransformOptions()");
		});

		it("injects plugin into a non-empty plugins array preserving existing entries", async () => {
			const initialContent = dedent`
				import { pluginReact } from "@rsbuild/plugin-react"
				export default {
					plugins: [pluginReact()]
				}
			`;

			const result = transformRsbuildConfig({ code: initialContent });
			expect(result.success).toBe(true);
			expect(result.updated).toBe(true);
			expect(result.code).toContain("pluginReact()");
			expect(result.code).toContain("arkenvPlugin()");
		});
	});

	describe.each([
		{
			framework: "Vite",
			transform: transformViteConfig,
			from: "vite",
			pluginImport: 'import arkenvPlugin from "@arkenv/vite-plugin";',
		},
		{
			framework: "Rsbuild",
			transform: transformRsbuildConfig,
			from: "@rsbuild/core",
			pluginImport: 'import { arkenvPlugin } from "@arkenv/rsbuild-plugin";',
		},
	])(
		"$framework config exported through a variable",
		({ framework, transform, from, pluginImport }) => {
			it("adds the plugin to a defineConfig() call", () => {
				const result = transform({
					code: dedent`
					import { defineConfig } from "${from}";

					const config = defineConfig({
					  resolve: { tsconfigPaths: true },
					  plugins: [react()],
					});

					export default config;
				`,
				});

				expect(result.code).toContain(pluginImport);
				expect(result.code).toContain(
					"const config = defineConfig({\n  resolve: { tsconfigPaths: true },\n",
				);
				// Whether the array stays on one line is up to the code printer.
				expect(result.code).toMatch(
					/plugins: \[\s*react\(\),\s*arkenvPlugin\(\),?\s*\]/,
				);
				expect(result.code).toContain("export default config;");
				expect(transform({ code: result.code ?? "" })).toEqual({
					success: true,
					updated: false,
				});
			});

			it("adds the plugin to a plain object", () => {
				const result = transform({
					code: "const config = { plugins: [] };\nexport default config;\n",
				});

				expect(result.code).toBe(
					`${pluginImport}\nconst config = { plugins: [arkenvPlugin()] };\nexport default config;\n`,
				);
			});

			it.each([
				["is imported", 'import config from "./base";'],
				["can be reassigned", "let config = {};\nconfig = { plugins: [] };"],
				["holds another call", "const config = createConfig({ plugins: [] });"],
			])("asks for a manual change when the variable %s", (_, code) => {
				expect(transform({ code: `${code}\nexport default config;` })).toEqual({
					success: false,
					updated: false,
					error: `Could not find default export object in ${framework} config`,
				});
			});

			it("refuses the defineConfig callback form", () => {
				const result = transform({
					code: "const config = defineConfig(() => ({ plugins: [] }));\nexport default config;",
				});

				expect(result).toMatchObject({
					success: false,
					error: expect.stringContaining("callback form"),
				});
			});
		},
	);

	describe("bootstrapBunConfig", () => {
		it("points serve instructions at the standard plugin", async () => {
			const result = await bootstrapBunConfig(null, ["serve"], {
				standard: true,
			});
			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.instructions).toContain(
					'plugins = ["@arkenv/bun-plugin/standard"]',
				);
			}
		});
	});
});
