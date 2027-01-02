import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Logger } from "@/adapters/logger.adapter";
import { NodeProjectScannerAdapter } from "@/adapters/node-project-scanner";
import { NodeWorkspace } from "@/adapters/node-workspace";
import { MemoryReporter } from "@/adapters/reporters/memory.reporter";
import { type CompileInput, CompileUseCase } from "./compile";

describe("CompileUseCase", () => {
	let cwd: string;
	let reporter: MemoryReporter;

	beforeEach(() => {
		// Inside the package, so that ArkType and its compiler resolve from there
		cwd = fs.mkdtempSync(
			path.resolve(__dirname, "../../../node_modules/.compile-"),
		);
		reporter = new MemoryReporter();
	});

	afterEach(() => fs.rmSync(cwd, { recursive: true, force: true }));

	const compile = (schema: string, input: CompileInput) => {
		fs.mkdirSync(path.join(cwd, "src"), { recursive: true });
		fs.writeFileSync(path.join(cwd, "src/env.ts"), schema);
		const logger = new Logger({ reporter, isQuiet: false, isJson: false });
		return new CompileUseCase(
			logger,
			new NodeWorkspace(false, "pipe", logger),
			new NodeProjectScannerAdapter(logger),
		).execute({ cwd, ...input });
	};

	const schema = `import arkenv from "@arkenv/core";
const max: number = 65535;
export const env = arkenv({ PORT: \`0 < number.integer <= \${max}\` } as const);`;

	it("finds the schema and writes JavaScript without ArkType's parser", async () => {
		expect(await compile(schema, { out: "dist/env.js" })).toBe(0);
		const code = fs.readFileSync(path.join(cwd, "dist/env.js"), "utf8");
		expect(code).toContain(`from "arktype/runtime"`);
		expect(code).not.toMatch(/"(arktype|@arkenv\/core)"/);
		expect(code).not.toMatch(/max: number|as const/);
	});

	it("writes nothing and says why if the schema can't be compiled", async () => {
		const typo = schema.replace("number.integer", "number.integr");
		expect(await compile(typo, { out: "dist/env.js" })).toBe(1);
		expect(fs.existsSync(path.join(cwd, "dist"))).toBe(false);
		expect(JSON.stringify(reporter.logs)).toContain("number.integr");
	});

	it.each([
		["no --out", {}],
		["an --out that isn't JavaScript", { out: "src/env.gen.ts" }],
		["a schema that doesn't exist", { schema: "nope.ts", out: "env.js" }],
	])("fails for %s", async (_, input) => {
		expect(await compile(schema, input)).toBe(2);
	});
});
