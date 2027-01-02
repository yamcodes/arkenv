import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { precompileEnvModule } from ".";

// Inside the package, so that ArkType and its compiler resolve from there
const folder = mkdtempSync(
	join(fileURLToPath(import.meta.url), "../../../node_modules/.precompile-"),
);
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const precompile = (code: string) => {
	const file = join(folder, "env.ts");
	writeFileSync(file, code);
	return precompileEnvModule(file);
};

describe("precompileEnvModule", () => {
	it("returns a module that doesn't load ArkType's parser", async () => {
		const { code, dependencies } = await precompile(
			`import arkenv from "@arkenv/core";
import { type } from "arktype";
const Port = type("number.integer > 0");
export const env = arkenv({ HOST: "string.host", PORT: Port });`,
		);
		expect(code).toContain(`from "@arkenv/core/precompiled"`);
		expect(code).toContain(`from "arktype/runtime"`);
		expect(code).not.toMatch(/"(arktype|@arkenv\/core)"/);
		expect(dependencies).toContain(join(folder, "env.ts"));
	});

	it("compiles a source that isn't on disk, naming its own path", async () => {
		const file = join(folder, "written-later.mjs");
		const { code } = await precompileEnvModule(file, {
			code: `import arkenv from "@arkenv/core";\nexport const env = arkenv({ HOST: "string.host" });`,
			name: "src/env.ts",
		});
		expect(code).toContain(`from "@arkenv/core/precompiled"`);
		await expect(
			precompileEnvModule(file, {
				code: `import arkenv from "@arkenv/core";\n\nexport const env = arkenv({ A: "strin" });`,
				name: "src/env.ts",
			}),
		).rejects.toThrow("src/env.ts:3 This can't be precompiled:");
	});

	it.each([
		[
			"a definition that depends on the environment",
			`import arkenv from "@arkenv/core";

export const env = arkenv({
	A: process.env.A,
});`,
			"env.ts:4 This can't be precompiled:\n  `process` is a global the build does not read",
		],
		[
			"a typo in a definition",
			`import arkenv from "@arkenv/core";
export const first = arkenv({
	A: "string",
});
export const second = arkenv(
	{
		B: "string",
		C: "strin",
	},
	{ coerce: true },
);`,
			"env.ts:8 This can't be precompiled:\n  'strin' is unresolvable. Did you mean 'string'?",
		],
		[
			"a syntax error",
			`import arkenv from "@arkenv/core";
export const env = arkenv({
	A: "string" "x",
});`,
			"env.ts:3 has a syntax error: Expected",
		],
		[
			"another engine",
			`import arkenv from "@arkenv/standard";
export const env = arkenv({});`,
			"doesn't import arkenv from @arkenv/core",
		],
	])("fails, saying why and where, for %s", async (_, code, message) => {
		await expect(precompile(code)).rejects.toThrow(message);
	});

	it.each([
		[
			"ArkType 2",
			{ arktype: "2.2.5" },
			"Precompiling needs ArkType 3, and this project has 2.2.5. Update arktype, or build without precompiling.",
		],
		["no compiler", { arktype: "3.0.0" }, "Install @ark/aot@3.0.0"],
		[
			"a compiler for another ArkType version",
			{ arktype: "3.0.1", "@ark/aot": "3.0.0" },
			"Install @ark/aot@3.0.1",
		],
	])(
		"says what to change in a project with %s",
		async (_, versions, message) => {
			const project = mkdtempSync(join(tmpdir(), "arkenv-precompile-"));
			for (const [name, version] of Object.entries(versions)) {
				const directory = join(project, "node_modules", name);
				mkdirSync(directory, { recursive: true });
				writeFileSync(
					join(directory, "package.json"),
					JSON.stringify({ name, version }),
				);
			}
			try {
				await expect(
					precompileEnvModule(join(project, "env.ts")),
				).rejects.toThrow(message);
			} finally {
				rmSync(project, { recursive: true, force: true });
			}
		},
	);
});
