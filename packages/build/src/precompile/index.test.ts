import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
});
