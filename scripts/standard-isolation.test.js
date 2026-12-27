import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
	assertPackagesStandardIsolation,
	assertStandardPackageIsolated,
	assertTypeGraphIsolated,
	FORBIDDEN_STANDARD_DEPS,
	findForbiddenTypeSpecifiers,
	getStandardExportEntries,
	getStandardTypeEntries,
	isForbiddenStandardDep,
	resolvePackageDirs,
} from "./standard-isolation.js";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

const integrationPackages = resolvePackageDirs(rootDir, [
	"packages/vite-plugin",
	"packages/bun-plugin",
	"packages/rsbuild-plugin",
	"packages/nextjs",
	"packages/nuxt",
]);

describe("standard-isolation helpers", () => {
	it("treats arktype and @arkenv/core as forbidden", () => {
		expect([...FORBIDDEN_STANDARD_DEPS]).toEqual(["arktype", "@arkenv/core"]);
		expect(isForbiddenStandardDep("arktype")).toBe(true);
		expect(isForbiddenStandardDep("@arkenv/core")).toBe(true);
		expect(isForbiddenStandardDep("@arkenv/core/utils")).toBe(true);
		expect(isForbiddenStandardDep("@arkenv/standard")).toBe(false);
	});

	it("discovers nested /standard exports from package.json", () => {
		const nextEntries = getStandardExportEntries(
			join(rootDir, "packages/nextjs"),
		);
		const exportPaths = nextEntries.map((entry) => entry.exportPath).sort();

		expect(exportPaths).toEqual(["./standard", "./standard/config"]);
	});

	it("keeps Nuxt Standard exports to the runtime and module", () => {
		const nuxtEntries = getStandardExportEntries(
			join(rootDir, "packages/nuxt"),
		);
		const exportPaths = nuxtEntries.map((entry) => entry.exportPath).sort();

		expect(exportPaths).toEqual(["./standard", "./standard/module"]);
	});
});

describe("@arkenv/standard isolation", () => {
	it.each([
		'import "arktype";',
		'import { Type } from "arktype";',
		"export type * from 'arktype';",
		'type A = import("arktype").Type;',
		'/// <reference types="arktype" />',
		'import { arkenv } from "@arkenv/core/safe";',
	])("finds the forbidden specifier in %s", (content) => {
		expect(findForbiddenTypeSpecifiers(content)).toHaveLength(1);
	});

	it("ignores JSDoc examples, other string literals and allowed packages", () => {
		const content = `/** import { type } from "arktype"; */
import { z } from "zod";
type Engine = "arktype" | "standard";`;
		expect(findForbiddenTypeSpecifiers(content)).toEqual([]);
	});

	it("keeps every published entry and type file free of arktype and @arkenv/core", async () => {
		const { declarations } = await assertStandardPackageIsolated(
			join(rootDir, "packages/standard"),
		);
		expect(declarations).toContain("index.d.ts");
	}, 60_000);
});

describe("integration /standard isolation", () => {
	it("discovers type files of every condition", () => {
		const packageDir = join(rootDir, "packages/nextjs");
		expect(getStandardTypeEntries(packageDir)).toEqual(
			["react-server", "index", "config"].map((name) =>
				join(packageDir, `dist/standard/${name}.d.ts`),
			),
		);
	});

	it("follows shared type files", () => {
		const dir = mkdtempSync(join(tmpdir(), "arkenv-types-"));
		try {
			const entry = join(dir, "index.d.ts");
			const chunk = join(dir, "types-1a2b.d.ts");
			writeFileSync(entry, 'import { A } from "./types-1a2b.js";');
			writeFileSync(chunk, "export type A = string;");
			expect(assertTypeGraphIsolated([entry])).toEqual([entry, chunk]);

			writeFileSync(chunk, 'export type { Type as A } from "arktype";');
			expect(() => assertTypeGraphIsolated([entry])).toThrow(/types-1a2b/);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("keeps every published /standard export free of arktype and @arkenv/core", async () => {
		await assertPackagesStandardIsolation(integrationPackages);
	}, 60_000);
});

describe("standard examples isolation", () => {
	it("verifies with-nextjs-zod and with-vite-react-zod never depend on or import arktype / @arkenv/core", () => {
		const standardExamples = [
			"examples/with-nextjs-zod",
			"examples/with-vite-react-zod",
		];

		for (const relDir of standardExamples) {
			const dir = join(rootDir, relDir);
			expect(existsSync(join(dir, "package.json"))).toBe(true);
			expect(existsSync(join(dir, "README.md"))).toBe(true);

			const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
			const allDeps = {
				...pkg.dependencies,
				...pkg.devDependencies,
				...pkg.peerDependencies,
			};

			expect(allDeps).not.toHaveProperty("arktype");
			expect(allDeps).not.toHaveProperty("@arkenv/core");
			expect(allDeps).toHaveProperty("@arkenv/standard");

			// Scan all source files in the example directory
			const files = readdirSync(dir, { recursive: true, withFileTypes: true })
				.filter((dirent) => dirent.isFile())
				.map((dirent) =>
					join(dirent.parentPath ?? dirent.path ?? dir, dirent.name),
				)
				.filter(
					(file) =>
						/\.(ts|tsx|js|mjs|cjs)$/.test(file) &&
						!file.includes("node_modules") &&
						!file.includes(".next") &&
						!file.includes("dist"),
				);

			expect(files.length).toBeGreaterThan(0);

			for (const file of files) {
				const content = readFileSync(file, "utf8");
				expect(content).not.toMatch(/from\s+['"]arktype['"]/);
				expect(content).not.toMatch(/from\s+['"]@arkenv\/core/);
				expect(content).not.toMatch(/import\(\s*['"]arktype['"]/);
				expect(content).not.toMatch(/import\(\s*['"]@arkenv\/core/);
			}
		}
	});
});
