import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ejs from "ejs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	compileAddon,
	readWorkspaceCatalog,
	resolveValidatorRanges,
} from "../scripts/build";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageRoot = resolve(__dirname, "..");

const envTemplate = readFileSync(
	resolve(packageRoot, ".add-on/assets/src/env.ts.ejs"),
	"utf-8",
);
const compiledAddon = compileAddon();
const packageTemplate = compiledAddon.packageTemplate;
const expectedValidatorRanges = resolveValidatorRanges(readWorkspaceCatalog());
const demoRouteTemplate = readFileSync(
	resolve(packageRoot, ".add-on/assets/src/routes/demo/arkenv.tsx.ejs"),
	"utf-8",
);

/** Range emitted for `@arkenv/core`, `@arkenv/standard`, and `@arkenv/vite-plugin`. */
const ARKENV_RANGE = "^1.0.0";

describe("Template Rendering", () => {
	describe("src/env.ts.ejs", () => {
		it("renders ArkType syntax by default when no options provided", () => {
			const rendered = ejs.render(envTemplate, { addOnOption: {} });
			expect(rendered).toContain('import arkenv from "@arkenv/core";');
			expect(rendered).toContain('PORT: "number.port = 3000"');
			expect(rendered).toContain(
				"DATABASE_URL: \"string = 'postgresql://postgres:postgres@localhost:5432/db'\"",
			);
			expect(rendered).not.toContain("@arkenv/standard");
		});

		it("renders ArkType syntax when explicitly selected", () => {
			const rendered = ejs.render(envTemplate, {
				addOnOption: { arkenv: { validator: "arktype" } },
			});
			expect(rendered).toContain('import arkenv from "@arkenv/core";');
			expect(rendered).toContain('PORT: "number.port = 3000"');
		});

		it("renders Zod 4 syntax in v1 docs style when validator is zod", () => {
			const rendered = ejs.render(envTemplate, {
				addOnOption: { arkenv: { validator: "zod" } },
			});
			expect(rendered).toContain('import arkenv from "@arkenv/standard";');
			expect(rendered).toContain('import * as z from "zod";');
			expect(rendered).toContain(
				"PORT: z.int().min(1).max(65535).default(3000),",
			);
			expect(rendered).toContain(
				'VITE_API_URL: z.url().default("https://api.example.com"),',
			);
			expect(rendered).toContain(
				'DATABASE_URL: z.url().default("postgresql://postgres:postgres@localhost:5432/db"),',
			);
			expect(rendered).toContain(
				'NODE_ENV: z.enum(["development", "production", "test"]).default("development"),',
			);
			expect(rendered).not.toContain("z.coerce");
			expect(rendered).not.toContain("z.string().url()");
			expect(rendered).not.toContain("@arkenv/core");
		});

		it("renders Valibot syntax when validator is valibot", () => {
			const rendered = ejs.render(envTemplate, {
				addOnOption: { arkenv: { validator: "valibot" } },
			});
			expect(rendered).toContain(
				'import arkenv from "@arkenv/standard/valibot";',
			);
			expect(rendered).toContain('import * as v from "valibot";');
			expect(rendered).toContain(
				"v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65535)), 3000)",
			);
			expect(rendered).not.toContain("@arkenv/core");
		});

		it("handles remote URL add-on ID fallback correctly", () => {
			const rendered = ejs.render(envTemplate, {
				addOnOption: {
					"https://arkenv.js.org/tanstack/info.json": { validator: "zod" },
				},
			});
			expect(rendered).toContain('import arkenv from "@arkenv/standard";');
			expect(rendered).toContain('import * as z from "zod";');
		});

		it("handles preview URL add-on ID fallback correctly", () => {
			const rendered = ejs.render(envTemplate, {
				addOnOption: {
					"https://arkenv-v1.vercel.app/tanstack/info.json": {
						validator: "valibot",
					},
				},
			});
			expect(rendered).toContain(
				'import arkenv from "@arkenv/standard/valibot";',
			);
			expect(rendered).toContain('import * as v from "valibot";');
		});
	});

	describe("generated src/env.ts at runtime", () => {
		const fixtureDir = resolve(__dirname, ".generated");

		afterEach(() => {
			rmSync(fixtureDir, { recursive: true, force: true });
		});

		it.each([
			{ validator: "arktype", keys: 'RETRIES: "number", DEBUG: "boolean",' },
			{ validator: "zod", keys: "RETRIES: z.number(), DEBUG: z.boolean()," },
			{
				validator: "valibot",
				keys: "RETRIES: v.number(), DEBUG: v.boolean(),",
			},
		])(
			"coerces number and boolean keys added to the $validator schema",
			async ({ validator, keys }) => {
				const rendered = ejs
					.render(envTemplate, { addOnOption: { arkenv: { validator } } })
					.replace("arkenv({", `arkenv({ ${keys}`);
				const envFile = resolve(fixtureDir, `${validator}.ts`);
				mkdirSync(fixtureDir, { recursive: true });
				writeFileSync(envFile, rendered);
				vi.stubEnv("PORT", "4000");
				vi.stubEnv("RETRIES", "3");
				vi.stubEnv("DEBUG", "true");

				const { env } = await import(envFile);

				expect(env).toMatchObject({ PORT: 4000, RETRIES: 3, DEBUG: true });
			},
		);
	});

	describe("package.json.ejs", () => {
		it("renders valid JSON with catalog-derived ArkType dependencies by default", () => {
			const rendered = ejs.render(packageTemplate, { addOnOption: {} });
			const parsed = JSON.parse(rendered);

			expect(parsed.dependencies["@arkenv/core"]).toBe(ARKENV_RANGE);
			expect(parsed.dependencies.arktype).toBe(expectedValidatorRanges.arktype);
			expect(parsed.dependencies["@arkenv/standard"]).toBeUndefined();
			expect(parsed.devDependencies["@arkenv/vite-plugin"]).toBe(ARKENV_RANGE);
		});

		it("renders valid JSON with catalog-derived Zod dependencies", () => {
			const rendered = ejs.render(packageTemplate, {
				addOnOption: { arkenv: { validator: "zod" } },
			});
			const parsed = JSON.parse(rendered);

			expect(parsed.dependencies["@arkenv/standard"]).toBe(ARKENV_RANGE);
			expect(parsed.dependencies.zod).toBe(expectedValidatorRanges.zod);
			expect(parsed.dependencies["@arkenv/core"]).toBeUndefined();
			expect(parsed.devDependencies["@arkenv/vite-plugin"]).toBe(ARKENV_RANGE);
		});

		it("renders valid JSON with catalog-derived Valibot dependencies", () => {
			const rendered = ejs.render(packageTemplate, {
				addOnOption: { arkenv: { validator: "valibot" } },
			});
			const parsed = JSON.parse(rendered);

			expect(parsed.dependencies["@arkenv/standard"]).toBe(ARKENV_RANGE);
			expect(parsed.dependencies.valibot).toBe(expectedValidatorRanges.valibot);
			expect(parsed.dependencies["@valibot/to-json-schema"]).toBe("^1.6.0");
			expect(parsed.dependencies["@arkenv/core"]).toBeUndefined();
			expect(parsed.devDependencies["@arkenv/vite-plugin"]).toBe(ARKENV_RANGE);
		});

		it("renders valid JSON when keyed by remote URL ID", () => {
			const rendered = ejs.render(packageTemplate, {
				addOnOption: {
					"https://arkenv.js.org/tanstack/info.json": { validator: "zod" },
				},
			});
			const parsed = JSON.parse(rendered);

			expect(parsed.dependencies["@arkenv/standard"]).toBe(ARKENV_RANGE);
			expect(parsed.dependencies.zod).toBe(expectedValidatorRanges.zod);
			expect(parsed.devDependencies["@arkenv/vite-plugin"]).toBe(ARKENV_RANGE);
		});
	});

	describe("src/routes/demo/arkenv.tsx.ejs", () => {
		it("renders demo route by default", () => {
			const rendered = ejs.render(demoRouteTemplate, {
				addOnOption: {},
				includeExamples: true,
			});
			expect(rendered).toContain('createFileRoute("/demo/arkenv")');
			expect(rendered).toContain("LeakedSecret");
			expect(rendered).toContain("DATABASE_URL");
		});

		it("calls ignoreFile when demo option is false", () => {
			let ignored = false;
			ejs.render(demoRouteTemplate, {
				addOnOption: { arkenv: { demo: "false" } },
				ignoreFile: () => {
					ignored = true;
				},
			});
			expect(ignored).toBe(true);
		});

		it("calls ignoreFile when includeExamples is false", () => {
			let ignored = false;
			ejs.render(demoRouteTemplate, {
				addOnOption: { arkenv: { demo: "true" } },
				includeExamples: false,
				ignoreFile: () => {
					ignored = true;
				},
			});
			expect(ignored).toBe(true);
		});

		it("calls ignoreFile when demo option is false via URL ID", () => {
			let ignored = false;
			ejs.render(demoRouteTemplate, {
				addOnOption: {
					"https://arkenv.js.org/tanstack/info.json": { demo: "false" },
				},
				ignoreFile: () => {
					ignored = true;
				},
			});
			expect(ignored).toBe(true);
		});
	});
});
