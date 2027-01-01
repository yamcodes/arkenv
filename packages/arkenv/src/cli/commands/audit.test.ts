import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { collectSourceFiles } from "@repo/audit";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Logger } from "@/adapters/logger.adapter";
import { NodeProjectScannerAdapter } from "@/adapters/node-project-scanner";
import { NodeWorkspace } from "@/adapters/node-workspace";
import { MemoryReporter } from "@/adapters/reporters/memory.reporter";
import type { SchemaLoaderPort } from "@/shared/ports";
import { stripAnsi } from "@/test/utils";
import { AuditUseCase } from "./audit";

describe("AuditUseCase", () => {
	let cwd: string;
	let reporter: MemoryReporter;

	beforeEach(async () => {
		cwd = await fs.mkdtemp(path.join(os.tmpdir(), "arkenv-audit-test-"));
		reporter = new MemoryReporter();
	});

	afterEach(async () => {
		await fs.rm(cwd, { recursive: true, force: true });
	});

	async function run(
		files: Record<string, string>,
		{ isJson = false, keys = ["PORT"] } = {},
	) {
		for (const [file, source] of Object.entries(files)) {
			await fs.writeFile(path.join(cwd, file), source);
		}
		const logger = new Logger({ reporter, isQuiet: false, isJson });
		const schemaLoader: SchemaLoaderPort = {
			load: async () => ({
				ok: true,
				keys: keys.map((name) => ({ name, schema: {}, hasDefault: false })),
				schema: {},
			}),
			validate: async () => ({ ok: true }),
		};
		return new AuditUseCase(
			logger,
			new NodeWorkspace(false, "pipe", logger),
			new NodeProjectScannerAdapter(logger),
			schemaLoader,
			collectSourceFiles,
		).execute({ cwd });
	}

	function output(type: string) {
		const log = reporter.logs.find((entry) => entry.type === type);
		return log && stripAnsi(log.message);
	}

	it("lists errors and warnings and exits with 4", async () => {
		const exitCode = await run({
			"env.ts": 'export const env = arkenv({ PORT: "number" });',
			"app.ts": "process.env.URL;\n",
			"longer.ts": "\nprocess.env.TOKEN;\nprocess.env.PORT;\n",
		});
		expect(exitCode).toBe(4);
		expect(output("error")).toBe(
			"2 errors\n  app.ts:1     URL isn't in env.ts\n  longer.ts:2  TOKEN isn't in env.ts",
		);
		expect(output("warn")).toBe(
			"1 warning\n  longer.ts:3  PORT is read directly, not from env",
		);
	});

	it("exits with 0 when there are only warnings", async () => {
		const exitCode = await run({
			"env.ts": 'export const env = arkenv({ PORT: "number" });',
		});
		expect(exitCode).toBe(0);
		expect(output("warn")).toBe("1 warning\n  env.ts:1  PORT is never used");
		expect(output("success")).toBeUndefined();
	});

	it("says so when nothing is wrong", async () => {
		const exitCode = await run({
			"env.ts": 'export const env = arkenv({ PORT: "number" });',
			"app.ts": 'import { env } from "./env";\nenv.PORT;',
		});
		expect(exitCode).toBe(0);
		expect(output("success")).toContain("No issues found");
	});

	it("reports findings as JSON", async () => {
		const exitCode = await run(
			{ "env.ts": "", "app.ts": "process.env.URL;" },
			{ isJson: true, keys: [] },
		);
		expect(exitCode).toBe(4);
		const report = reporter.logs.find((log) => log.type === "reportCompleted");
		expect(report?.data).toMatchObject({
			ok: true,
			commandId: "audit",
			exitCode: 4,
			result: { errors: 1, warnings: 0, files: 2 },
			diagnostics: [
				{
					code: "AUDIT.MISSING_FROM_SCHEMA",
					severity: "error",
					summary: "URL isn't in env.ts",
					where: { path: "app.ts", line: 1 },
				},
			],
		});
	});

	it("exits with 2 when there is no schema", async () => {
		expect(await run({ "app.ts": "process.env.URL;" })).toBe(2);
		expect(output("error")).toContain("Could not locate your schema file");
	});
});
