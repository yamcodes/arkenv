import { describe, expect, it } from "vitest";
import { type EnvRead, scanSource } from "./scan-source";

function reads(file: string, source: string): Partial<EnvRead>[] {
	return scanSource(`/repo/${file}`, source).reads.map(
		({ key, via, line }) => ({
			key,
			via,
			line,
		}),
	);
}

describe("scanSource", () => {
	it.each([
		["process.env.A", "process.env"],
		["process.env?.A", "process.env"],
		['process.env["A"]', "process.env"],
		["process.env.A!", "process.env"],
		["(process.env as Env).A", "process.env"],
		["import.meta.env.A", "import.meta.env"],
		["Bun.env.A", "Bun.env"],
	])("finds %s", (code, via) => {
		expect(reads("a.ts", `use(${code});`)).toEqual([
			{ key: "A", via, line: 1 },
		]);
	});

	it("finds each destructured variable", () => {
		expect(
			reads("a.ts", 'const { A, B: b = "x", ...rest } = process.env;'),
		).toEqual([
			{ key: "A", via: "process.env", line: 1 },
			{ key: "B", via: "process.env", line: 1 },
			{ key: undefined, via: "process.env", line: 1 },
		]);
	});

	it("finds env imported from the runtime", () => {
		expect(
			reads("a.ts", 'import { env as e } from "node:process";\ne.A;'),
		).toEqual([{ key: "A", via: "process.env", line: 2 }]);
	});

	it("ignores comments, strings, and types", () => {
		const source = [
			'import { env } from "./env";',
			"// process.env.A",
			'const text = "process.env.B";',
			"type Env = typeof env;",
		].join("\n");
		const scan = scanSource("/repo/a.ts", source);
		expect(scan.reads).toEqual([]);
		expect(scan.usesWholeEnv).toBe(false);
	});

	it("marks assignments", () => {
		const { reads } = scanSource(
			"/repo/a.ts",
			'process.env.A = "1"; delete process.env.B; process.env.C ??= "1";',
		);
		expect(reads.map(({ key, isWrite }) => [key, isWrite])).toEqual([
			["A", true],
			["B", true],
			["C", undefined],
		]);
	});

	it.each([
		"./env",
		"@/env",
		"~~/env",
		"@repo/env",
		"./env.js",
	])("follows env imported from %s", (specifier) => {
		expect(
			reads("a.ts", `import { env } from "${specifier}";\nenv.A;`),
		).toEqual([{ key: "A", via: "env", line: 2 }]);
	});

	it("doesn't mistake another env object for the validated one", () => {
		expect(
			reads("a.ts", 'import { env } from "cloudflare:workers";\nenv.A;'),
		).toEqual([]);
	});

	it("follows a schema that isn't in a file named env", () => {
		const { reads } = scanSource(
			"/repo/src/a.ts",
			'import { config } from "./settings/variables";\nconfig.A;',
			{ schemaPath: "/repo/src/settings/variables.ts" },
		);
		expect(reads).toMatchObject([{ key: "A", via: "env" }]);
	});

	it.each([
		'import { env } from "./env"; start(env);',
		'import { env } from "./env"; env[name];',
		'import { env } from "./env"; export const context = { env };',
		'import * as all from "./env";',
		'export { env } from "./env";',
		'const { env } = await import("./env");',
	])("notices when reads can't be followed: %s", (source) => {
		expect(scanSource("/repo/a.ts", source).usesWholeEnv).toBe(true);
	});

	it.each([
		'export { type Env } from "./env";',
		'export type { Env } from "./env";',
	])("doesn't count a type export as passing env on: %s", (source) => {
		expect(scanSource("/repo/a.ts", source).usesWholeEnv).toBe(false);
	});

	it("collects the keys of an env module", () => {
		const scan = scanSource(
			"/repo/env.ts",
			`export const env = arkenv(
	{ A: "string", nested: "string" },
	{ exposeToClient: ["A"] },
);
export type Env = typeof env;
export default env;`,
		);
		expect(scan).toMatchObject({
			isEnvModule: true,
			usesWholeEnv: false,
			schemaKeys: [{ key: "A", line: 2 }],
			exposedKeys: ["A"],
		});
	});

	it("reads scripts and templates of Vue files", () => {
		const source = `<script setup lang="ts">
import { env } from "~~/env";
const url = env.A as string;
</script>

<template>
  <!-- env.HIDDEN -->
  <p>{{ env.B }}</p>
</template>`;
		expect(reads("app.vue", source)).toEqual([
			{ key: "A", via: "env", line: 3 },
			{ key: "B", via: "env", line: 8 },
		]);
	});

	it("reads the frontmatter and markup of Astro files", () => {
		const source = `---
import { env } from "../env";
const url = env.A;
---
<p>{import.meta.env.B}</p>`;
		expect(reads("page.astro", source)).toEqual([
			{ key: "A", via: "env", line: 3 },
			{ key: "B", via: "import.meta.env", line: 5 },
		]);
	});

	it("parses JSX, generics, and parameter decorators", () => {
		expect(reads("a.tsx", "<p>{process.env.A}</p>;")).toHaveLength(1);
		expect(reads("a.js", "<p>{process.env.A}</p>;")).toHaveLength(1);
		expect(reads("a.ts", "<string>process.env.A;")).toHaveLength(1);
		expect(
			reads("a.ts", "class A { constructor(@Inject() a = process.env.A) {} }"),
		).toHaveLength(1);
	});

	it("reports a file that it can't parse", () => {
		expect(scanSource("/repo/a.ts", "const = = ;").parseError).toBeDefined();
	});
});
