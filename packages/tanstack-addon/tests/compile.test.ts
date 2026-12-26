import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AddOnCompiledSchema } from "@tanstack/create";
import { describe, expect, it } from "vitest";
import {
	applyValidatorRanges,
	catalogVersionToRange,
	checkAddonSync,
	compileAddon,
	gatherFilesRecursively,
	readTextFile,
	readWorkspaceCatalog,
	resolveValidatorRanges,
	VALIDATOR_PLACEHOLDERS,
} from "../scripts/build";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageRoot = resolve(__dirname, "..");
const repoRoot = resolve(packageRoot, "../..");

describe("Catalog Range Helpers", () => {
	it("adds a caret for stable versions and pins prereleases exactly", () => {
		expect(catalogVersionToRange("3.0.6")).toBe("^3.0.6");
		expect(catalogVersionToRange("4.4.1")).toBe("^4.4.1");
		expect(catalogVersionToRange("1.3.1")).toBe("^1.3.1");
		expect(catalogVersionToRange("3.0.0-rc.1")).toBe("3.0.0-rc.1");
		expect(catalogVersionToRange("4.0.0-alpha.0")).toBe("4.0.0-alpha.0");
		expect(catalogVersionToRange("^2.2.5")).toBe("^2.2.5");
		expect(() => catalogVersionToRange("   ")).toThrow(/non-empty/);
	});

	it("resolves arktype, zod, and valibot ranges from a catalog", () => {
		expect(
			resolveValidatorRanges({
				arktype: "3.0.6",
				zod: "4.5.0-beta.1",
				valibot: "1.3.1",
			}),
		).toEqual({
			arktype: "^3.0.6",
			zod: "4.5.0-beta.1",
			valibot: "^1.3.1",
		});
	});

	it("throws a clear error when a required validator is missing from the catalog", () => {
		expect(() =>
			resolveValidatorRanges({
				arktype: "3.0.6",
				valibot: "1.3.1",
			}),
		).toThrow(/Missing "zod" in root package\.json workspaces\.catalog/);
	});

	it("throws when an expected placeholder is missing from package.json.ejs", () => {
		expect(() =>
			applyValidatorRanges("{}", {
				arktype: "^3.0.6",
				zod: "^4.4.1",
				valibot: "^1.3.1",
			}),
		).toThrow(/Missing placeholder/);
	});
});

describe("TanStack Add-on Compilation", () => {
	it("compiles a schema-valid add-on bundle in memory without disk side-effects", () => {
		const compiled = compileAddon();

		// Validate against TanStack CLI's AddOnCompiledSchema
		const parsed = AddOnCompiledSchema.safeParse(compiled);
		expect(parsed.error).toBeUndefined();
		expect(parsed.success).toBe(true);

		// Assert key fields
		expect(compiled.id).toBe("arkenv");
		expect(compiled.name).toBe("ArkEnv");
		expect(compiled.category).toBe("tooling");
		expect(compiled.phase).toBe("add-on");
		expect(compiled.modes).toContain("file-router");

		// Assert files dictionary
		expect(compiled.files).toHaveProperty("src/env.ts.ejs");
		expect(compiled.files).toHaveProperty("src/routes/demo/arkenv.tsx.ejs");
		expect(compiled.files).toHaveProperty("_dot_env.example");

		// Assert integrations
		expect(compiled.integrations).toEqual([
			{
				type: "vite-plugin",
				import: "import arkenvPlugin from '@arkenv/vite-plugin'",
				code: "arkenvPlugin()",
			},
		]);

		// Assert routes
		expect(compiled.routes).toEqual([
			{
				url: "/demo/arkenv",
				name: "ArkEnv Demo",
				path: "src/routes/demo/arkenv.tsx",
				jsName: "ArkEnvDemo",
			},
		]);

		// Assert options
		expect(compiled.options?.validator).toBeDefined();
		expect(compiled.options?.validator.default).toBe("arktype");
		expect(compiled.options?.demo).toBeDefined();
		expect(compiled.options?.demo.default).toBe("true");
	});

	it("substitutes validator ranges from the workspace catalog without leaving placeholders", () => {
		const catalog = readWorkspaceCatalog();
		const expectedRanges = resolveValidatorRanges(catalog);
		const compiled = compileAddon(catalog);

		for (const placeholder of Object.values(VALIDATOR_PLACEHOLDERS)) {
			expect(compiled.packageTemplate).not.toContain(placeholder);
		}
		expect(compiled.packageTemplate).toContain(
			`"arktype": "${expectedRanges.arktype}"`,
		);
		expect(compiled.packageTemplate).toContain(
			`"zod": "${expectedRanges.zod}"`,
		);
		expect(compiled.packageTemplate).toContain(
			`"valibot": "${expectedRanges.valibot}"`,
		);
	});

	it("substitutes prerelease catalog versions as exact pins when compiling", () => {
		const compiled = compileAddon({
			arktype: "3.1.0-rc.1",
			zod: "4.5.0",
			valibot: "2.0.0-alpha.2",
		});

		expect(compiled.packageTemplate).toContain('"arktype": "3.1.0-rc.1"');
		expect(compiled.packageTemplate).toContain('"zod": "^4.5.0"');
		expect(compiled.packageTemplate).toContain('"valibot": "2.0.0-alpha.2"');
	});

	it("ensures committed public bundles match source templates without drift", () => {
		const freshCompiled = compileAddon();

		const publicDir = resolve(repoRoot, "apps/www/public/tanstack");
		const publicInfo = resolve(publicDir, "info.json");
		const publicAddon = resolve(publicDir, "add-on.json");
		const publicPackageTemplate = resolve(publicDir, "package.json.ejs");
		const publicAssets = resolve(publicDir, "assets");

		expect(existsSync(publicInfo)).toBe(true);
		expect(existsSync(publicAddon)).toBe(true);
		expect(existsSync(publicPackageTemplate)).toBe(true);
		expect(existsSync(publicAssets)).toBe(true);

		const committedInfo = JSON.parse(readTextFile(publicInfo));
		const committedAddon = JSON.parse(readTextFile(publicAddon));
		const committedPackageTemplate = readTextFile(publicPackageTemplate);
		const committedAssets = gatherFilesRecursively(publicAssets, publicAssets);

		expect(committedInfo).toEqual(freshCompiled);
		expect(committedAddon).toEqual(freshCompiled);
		expect(committedPackageTemplate).toBe(freshCompiled.packageTemplate);
		expect(committedAssets).toEqual(freshCompiled.files);
		expect(checkAddonSync(freshCompiled, publicDir)).toEqual([]);
	});
});
