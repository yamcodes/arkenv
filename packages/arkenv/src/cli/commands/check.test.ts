import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { SCHEMA_LOAD_TEST_TIMEOUT_MS } from "@repo/log/vitest-timeouts";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { JitiSchemaLoaderAdapter } from "@/adapters/jiti-schema-loader";
import { Logger } from "@/adapters/logger.adapter";
import { NodeProjectScannerAdapter } from "@/adapters/node-project-scanner";
import { NodeWorkspace } from "@/adapters/node-workspace";
import { MemoryReporter } from "@/adapters/reporters/memory.reporter";
import { type CheckInput, CheckUseCase } from "@/cli/commands/check";
import type { Framework, Validator } from "@/features/scaffold/plan";
import { createPlan } from "@/features/scaffold/planner";
import { type HostProvider, PRESETS } from "@/features/scaffold/presets";

describe("CheckUseCase", { timeout: SCHEMA_LOAD_TEST_TIMEOUT_MS }, () => {
	let tempDir: string;
	let memoryReporter: MemoryReporter;
	let logger: Logger;
	let workspace: NodeWorkspace;
	let scanner: NodeProjectScannerAdapter;
	let schemaLoader: JitiSchemaLoaderAdapter;
	let useCase: CheckUseCase;

	beforeEach(async () => {
		tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "arkenv-check-test-"));
		memoryReporter = new MemoryReporter();
		logger = new Logger({
			reporter: memoryReporter,
			isQuiet: false,
			isJson: false,
		});
		workspace = new NodeWorkspace(false, "pipe", logger);
		scanner = new NodeProjectScannerAdapter(logger);
		schemaLoader = new JitiSchemaLoaderAdapter({
			jitiAliases: {
				"@arkenv/core": path.resolve(
					__dirname,
					"../../../../core/src/index.ts",
				),
				"@arkenv/core/issues": path.resolve(
					__dirname,
					"../../../../core/src/issues.ts",
				),
				arkenv: path.resolve(__dirname, "../../../../core/src/index.ts"),
				"@arkenv/nextjs": path.resolve(
					__dirname,
					"../../../../nextjs/src/index.ts",
				),
				"@repo/utils/boundary-access-error": path.resolve(
					__dirname,
					"../../../../internal/utils/src/utils/boundary-access-error.ts",
				),
				"@repo/utils/nested-bag-migration-error": path.resolve(
					__dirname,
					"../../../../internal/utils/src/utils/nested-bag-migration-error.ts",
				),
				"@arkenv/standard/valibot": path.resolve(
					__dirname,
					"../../../../standard/src/valibot.ts",
				),
				"@arkenv/standard": path.resolve(
					__dirname,
					"../../../../standard/src/index.ts",
				),
				"@repo/utils": path.resolve(
					__dirname,
					"../../../../internal/utils/src/index.ts",
				),
			},
		});
		useCase = new CheckUseCase(logger, workspace, scanner, schemaLoader);
	});

	afterEach(async () => {
		await fs.rm(tempDir, { recursive: true, force: true });
	});

	it("returns exit code 2 when schema file cannot be found", async () => {
		const exitCode = await useCase.execute({ cwd: tempDir });
		expect(exitCode).toBe(2);
		expect(memoryReporter.logs.some((l) => l.type === "error")).toBe(true);
	});

	it("returns exit code 2 when only a leftover env/server.ts exists", async () => {
		await fs.mkdir(path.join(tempDir, "env"), { recursive: true });
		await fs.writeFile(
			path.join(tempDir, "env", "server.ts"),
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
		);

		(logger as any).options.isJson = true;
		const exitCode = await useCase.execute({ cwd: tempDir });
		expect(exitCode).toBe(2);

		const reports = memoryReporter.logs.filter(
			(l) => l.type === "reportErrored",
		);
		expect(reports).toHaveLength(1);
		expect(reports[0].data).toMatchObject({
			ok: false,
			commandId: "check",
			error: {
				code: "CLI.SCHEMA_NOT_FOUND",
			},
		});
	});

	it("emits CLI.SCHEMA_NOT_FOUND in JSON mode when schema file is missing", async () => {
		(logger as any).options.isJson = true;
		const exitCode = await useCase.execute({ cwd: tempDir });
		expect(exitCode).toBe(2);

		const reports = memoryReporter.logs.filter(
			(l) => l.type === "reportErrored",
		);
		expect(reports).toHaveLength(1);
		expect(reports[0].data).toMatchObject({
			ok: false,
			commandId: "check",
			error: {
				code: "CLI.SCHEMA_NOT_FOUND",
				severity: "error",
				summary: expect.stringContaining("Could not locate your schema file"),
				nextActions: [
					{
						kind: "run-command",
						label: "Initialize a new ArkEnv schema",
					},
				],
			},
		});
	});

	it("returns exit code 2 when --schema specifies a non-existent file", async () => {
		const exitCode = await useCase.execute({
			schema: "./non-existent.ts",
			cwd: tempDir,
		});
		expect(exitCode).toBe(2);
		expect(
			memoryReporter.logs.some(
				(l) => l.type === "error" && l.message.includes("not found"),
			),
		).toBe(true);
	});

	it("returns exit code 2 when --env-file specifies a non-existent file", async () => {
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
		);

		const exitCode = await useCase.execute({
			schema: envPath,
			envFiles: ["./missing.env"],
			cwd: tempDir,
		});
		expect(exitCode).toBe(2);
	});

	it("returns exit code 2 when schema file does not call arkenv()", async () => {
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(envPath, "export const foo = 123;\n");

		const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
		expect(exitCode).toBe(2);
		expect(
			memoryReporter.logs.some(
				(l) =>
					l.type === "error" &&
					l.message.includes("No arkenv() schema definition was found"),
			),
		).toBe(true);
	});

	it("ignores leftover package.json arkenv config and discovers via convention", async () => {
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
		);
		// Off-convention path pointed by a leftover package.json field — must not win.
		const schemaDir = path.join(tempDir, "config");
		await fs.mkdir(schemaDir);
		await fs.writeFile(
			path.join(schemaDir, "env.ts"),
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ HOST: "string" });\n`,
		);
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify({ name: "app", arkenv: { schema: "./config/env.ts" } }),
		);

		const originalEnv = { ...process.env };
		process.env.PORT = "3000";
		delete process.env.HOST;

		try {
			const exitCode = await useCase.execute({ cwd: tempDir });
			expect(exitCode).toBe(0);
		} finally {
			process.env = originalEnv;
		}
	});

	it("discovers schema via --schema when the file is off convention", async () => {
		const schemaDir = path.join(tempDir, "config");
		await fs.mkdir(schemaDir);
		const envPath = path.join(schemaDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		process.env.PORT = "3000";

		try {
			const exitCode = await useCase.execute({
				schema: "./config/env.ts",
				cwd: tempDir,
			});
			expect(exitCode).toBe(0);
		} finally {
			process.env = originalEnv;
		}
	});

	it("discovers schema via convention when package.json has no arkenv field", async () => {
		const envPath = path.join(tempDir, "src", "env.ts");
		await fs.mkdir(path.join(tempDir, "src"));
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
		);
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify({ name: "app" }),
		);

		const originalEnv = { ...process.env };
		process.env.PORT = "3000";

		try {
			const exitCode = await useCase.execute({ cwd: tempDir });
			expect(exitCode).toBe(0);
		} finally {
			process.env = originalEnv;
		}
	});

	it("returns exit code 0 when environment variables are valid", async () => {
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		process.env.PORT = "3000";

		try {
			const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
			expect(exitCode).toBe(0);
			expect(
				memoryReporter.logs.some(
					(l) =>
						l.type === "success" &&
						l.message.includes("your environment matches the schema"),
				),
			).toBe(true);
		} finally {
			process.env = originalEnv;
		}
	});

	it("loads and merges multiple --env-file parameters correctly", async () => {
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ HOST: "string", PORT: "number" });\n`,
		);

		const envFile1 = path.join(tempDir, ".env.base");
		const envFile2 = path.join(tempDir, ".env.override");
		await fs.writeFile(envFile1, "HOST=localhost\nPORT=3000\n");
		await fs.writeFile(envFile2, "PORT=8080\n");

		const originalEnv = { ...process.env };
		delete process.env.HOST;
		delete process.env.PORT;

		try {
			const exitCode = await useCase.execute({
				schema: envPath,
				envFiles: [envFile1, envFile2],
				cwd: tempDir,
			});
			expect(exitCode).toBe(0);
		} finally {
			process.env = originalEnv;
		}
	});

	it("returns exit code 4 with diagnostics and nextActions when validation fails", async () => {
		(logger as any).options.isJson = true;
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ DATABASE_URL: "string", PORT: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		delete process.env.DATABASE_URL;
		process.env.PORT = "invalid-number";

		try {
			const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
			expect(exitCode).toBe(4);

			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportCompleted",
			);
			expect(reports).toHaveLength(1);
			const envelope = reports[0].data as any;
			expect(envelope.ok).toBe(true);
			expect(envelope.commandId).toBe("check");
			expect(envelope.exitCode).toBe(4);
			expect(envelope.diagnostics).toHaveLength(2);

			const missingDiag = envelope.diagnostics.find(
				(d: any) => d.meta.key === "DATABASE_URL",
			);
			expect(missingDiag).toMatchObject({
				code: "ENV.MISSING_VARIABLE",
				severity: "error",
				meta: {
					key: "DATABASE_URL",
					received: "missing",
				},
				nextActions: [
					{
						kind: "edit-file",
						label: "Set DATABASE_URL in .env",
						where: { path: ".env" },
					},
				],
			});

			const invalidDiag = envelope.diagnostics.find(
				(d: any) => d.meta.key === "PORT",
			);
			expect(invalidDiag).toMatchObject({
				code: "ENV.INVALID_VALUE",
				severity: "error",
				meta: {
					key: "PORT",
					received: "invalid-number",
				},
				nextActions: [
					{
						kind: "edit-file",
						label: "Set PORT in .env",
						where: { path: ".env" },
					},
				],
			});
		} finally {
			process.env = originalEnv;
		}
	});

	it("strictly redacts sensitive variable values in diagnostics meta and summary", async () => {
		(logger as any).options.isJson = true;
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ API_SECRET_TOKEN: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		process.env.API_SECRET_TOKEN = "super-secret-token-value";

		try {
			const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
			expect(exitCode).toBe(4);

			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportCompleted",
			);
			const envelope = reports[0].data as any;
			const diag = envelope.diagnostics[0];

			expect(diag.meta.received).toBe("[REDACTED]");
			expect(diag.summary).toContain("(was [REDACTED])");
			expect(JSON.stringify(envelope)).not.toContain(
				"super-secret-token-value",
			);
		} finally {
			process.env = originalEnv;
		}
	});

	it("redacts common secret names and only the secrets in a URL", async () => {
		(logger as any).options.isJson = true;
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ DB_PWD: "number", dbPassword: "number", apiKey: "number", REDIS_URL: "number", CACHE_URL: "number", RPC_URL: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		process.env.DB_PWD = "made-up-1";
		process.env.dbPassword = "made-up-2";
		process.env.apiKey = "made-up-3";
		process.env.REDIS_URL = "redis://:made-up-4@localhost";
		process.env.CACHE_URL = "redis://user:made-up-5";
		process.env.RPC_URL = "https://rpc.dev/?sslmode=on&api-key=made-up-6";

		try {
			expect(await useCase.execute({ schema: envPath, cwd: tempDir })).toBe(4);

			const envelope = memoryReporter.logs.find(
				(l) => l.type === "reportCompleted",
			)?.data as any;
			const received = Object.fromEntries(
				envelope.diagnostics.map((d: any) => [d.meta.key, d.meta.received]),
			);

			expect(received).toEqual({
				DB_PWD: "[REDACTED]",
				dbPassword: "[REDACTED]",
				apiKey: "[REDACTED]",
				REDIS_URL: "redis://[REDACTED]@localhost",
				CACHE_URL: "redis://user:[REDACTED]",
				RPC_URL: "https://rpc.dev/?sslmode=on&api-key=[REDACTED]",
			});
			expect(JSON.stringify(envelope)).not.toContain("made-up");
		} finally {
			process.env = originalEnv;
		}
	});

	it("says a missing sensitive variable is missing, and redacts one set to that text", async () => {
		(logger as any).options.isJson = true;
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ MY_TOKEN: "number", OTHER_TOKEN: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		delete process.env.MY_TOKEN;
		process.env.OTHER_TOKEN = "missing";

		try {
			expect(await useCase.execute({ schema: envPath, cwd: tempDir })).toBe(4);

			const envelope = memoryReporter.logs.find(
				(l) => l.type === "reportCompleted",
			)?.data as any;
			const summaries = envelope.diagnostics.map((d: any) => d.summary);

			expect(summaries).toHaveLength(2);
			expect(summaries).toContain("MY_TOKEN must be a number (was missing)");
			expect(summaries).toContain(
				"OTHER_TOKEN must be a number (was [REDACTED])",
			);
		} finally {
			process.env = originalEnv;
		}
	});

	it("strictly redacts sensitive values containing closing parentheses", async () => {
		(logger as any).options.isJson = true;
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ DATABASE_URL: "number" });\n`,
		);

		const originalEnv = { ...process.env };
		process.env.DATABASE_URL = "postgres://user:p)ass@localhost:5432/db";

		try {
			const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
			expect(exitCode).toBe(4);

			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportCompleted",
			);
			const envelope = reports[0].data as any;
			const diag = envelope.diagnostics[0];

			expect(diag.meta.received).toBe("[REDACTED]");
			expect(diag.summary).toBe(
				"DATABASE_URL must be a number (was [REDACTED])",
			);
			expect(JSON.stringify(envelope)).not.toContain("p)ass");
		} finally {
			process.env = originalEnv;
		}
	});

	it("suggests .env.local for nextActions when Next.js framework is detected", async () => {
		(logger as any).options.isJson = true;
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify({
				name: "my-next-app",
				dependencies: { next: "15.0.0" },
			}),
		);
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ API_KEY: "string" });\n`,
		);

		const originalEnv = { ...process.env };
		delete process.env.API_KEY;

		try {
			const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
			expect(exitCode).toBe(4);

			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportCompleted",
			);
			const envelope = reports[0].data as any;
			expect(envelope.nextActions[0].where.path).toBe(".env.local");
			expect(envelope.nextActions[0].meta.targetFile).toBe(".env.local");
		} finally {
			process.env = originalEnv;
		}
	});

	it("returns exit code 1 when an unexpected runtime crash occurs during evaluation", async () => {
		(logger as any).options.isJson = true;
		const envPath = path.join(tempDir, "env.ts");
		await fs.writeFile(
			envPath,
			`import { arkenv } from "@arkenv/core";\nimport { isCapturingSchema } from "@repo/utils";\nexport const env = arkenv({ PORT: "number" });\nif (!isCapturingSchema()) { throw new Error("Unexpected native failure"); }\n`,
		);

		const originalEnv = { ...process.env };
		process.env.PORT = "3000";

		try {
			const exitCode = await useCase.execute({ schema: envPath, cwd: tempDir });
			expect(exitCode).toBe(1);

			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportErrored",
			);
			expect(reports).toHaveLength(1);
			expect(reports[0].data).toMatchObject({
				ok: false,
				commandId: "check",
				error: {
					code: "CLI.INTERNAL_ERROR",
					severity: "error",
					summary: expect.stringContaining("Unexpected native failure"),
				},
			});
		} finally {
			process.env = originalEnv;
		}
	});

	describe("--env-file advice", () => {
		async function check(
			files: Record<string, string>,
			envFiles: string[],
			shellPort?: string,
			schema = `{ PORT: "number" }`,
		) {
			(logger as any).options.isJson = true;
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv(${schema});\n`,
			);
			for (const [name, content] of Object.entries(files)) {
				await fs.writeFile(path.join(tempDir, name), content);
			}

			const originalEnv = { ...process.env };
			delete process.env.PORT;
			if (shellPort !== undefined) process.env.PORT = shellPort;

			try {
				expect(
					await useCase.execute({ schema: envPath, envFiles, cwd: tempDir }),
				).toBe(4);
			} finally {
				process.env = originalEnv;
			}
			return memoryReporter.logs.find((l) => l.type === "reportCompleted")
				?.data as any;
		}

		it.each([
			{
				name: "the file that overrides a valid value with an invalid one",
				files: { ".env": "PORT=3000\n", ".env.local": "PORT=abc\n" },
				envFiles: [".env", ".env.local"],
				expected: ".env.local",
			},
			{
				name: "the file that sets the value, not a later one that doesn't",
				files: { ".env.first": "PORT=abc\n", ".env.second": "OTHER=1\n" },
				envFiles: [".env.first", ".env.second"],
				expected: ".env.first",
			},
			{
				name: "a single file with an invalid value",
				files: { ".env.production": "PORT=abc\n" },
				envFiles: [".env.production"],
				expected: ".env.production",
			},
			{
				name: "a single file for a missing variable",
				files: { ".env.production": "" },
				envFiles: [".env.production"],
				expected: ".env.production",
			},
			{
				name: "the last file for an invalid value from the shell",
				files: { ".env.a": "", ".env.b": "" },
				envFiles: [".env.a", ".env.b"],
				shellPort: "abc",
				expected: ".env.b",
			},
			{
				name: "the path as the user wrote it",
				files: { ".env.odd": "PORT=abc\n" },
				envFiles: ["./.env.odd"],
				expected: "./.env.odd",
			},
		])("suggests $name", async ({ files, envFiles, shellPort, expected }) => {
			const envelope = await check(files, envFiles, shellPort);

			expect(envelope.nextActions).toEqual(envelope.diagnostics[0].nextActions);
			expect(envelope.nextActions).toMatchObject([
				{
					kind: "edit-file",
					label: `Set PORT in ${expected}`,
					where: { path: expected },
					meta: { targetFile: expected },
				},
			]);
		});

		it("suggests the file that sets an object with an invalid property", async () => {
			const envelope = await check(
				{ ".env.first": 'CONFIG={"port":"abc"}\n', ".env.second": "OTHER=1\n" },
				[".env.first", ".env.second"],
				undefined,
				`{ CONFIG: { port: "number" } }`,
			);

			expect(envelope.nextActions).toMatchObject([
				{
					label: "Set CONFIG.port in .env.first",
					where: { path: ".env.first" },
					meta: { targetFile: ".env.first" },
				},
			]);
		});
	});

	describe("--verify-example", () => {
		it("returns exit code 0 when .env.example contains all declared schema keys", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number", DATABASE_URL: "string" });\n`,
			);
			await fs.writeFile(
				path.join(tempDir, ".env.example"),
				"PORT=3000\nDATABASE_URL=postgres://localhost:5432/db\n",
			);

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(0);
			expect(
				memoryReporter.logs.some(
					(l) =>
						l.type === "success" &&
						l.message.includes(".env.example matches the schema"),
				),
			).toBe(true);
		});

		describe("right after init", () => {
			async function scaffold(options: {
				framework: Framework;
				validator?: Validator;
				hostPreset?: HostProvider;
			}) {
				const { files } = createPlan({
					mode: "existing",
					cwd: tempDir,
					options: {
						validator: "arktype",
						path: "env.ts",
						language: "ts",
						...options,
					},
					detectedFramework: options.framework,
					packageManager: "npm",
					tsConfig: { status: "strict", file: "tsconfig.json" },
					shouldUpdateTsConfig: false,
					existingFiles: [],
					isYes: true,
				});
				for (const file of files) await fs.writeFile(file.path, file.content);
			}

			it.each(["vite", "rsbuild"] as const)(
				"finds every variable in .env.example on %s",
				async (framework) => {
					await scaffold({ framework });

					expect(
						await useCase.execute({ verifyExample: true, cwd: tempDir }),
					).toBe(0);
				},
			);

			it.each([
				...(Object.keys(PRESETS) as HostProvider[]).flatMap((hostPreset) => [
					{ framework: "vite", validator: "zod", hostPreset } as const,
					{ framework: "rsbuild", validator: "valibot", hostPreset } as const,
				]),
				{ framework: "vite", validator: "arktype", hostPreset: "vercel" },
				{ framework: "rsbuild", validator: "arktype", hostPreset: "netlify" },
			] as const)(
				"accepts .env with $hostPreset, $validator and $framework",
				async (options) => {
					await scaffold(options);

					expect(
						await useCase.execute({ envFiles: [".env"], cwd: tempDir }),
					).toBe(0);
				},
			);
		});

		it("does not require NODE_ENV in .env.example", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ NODE_ENV: "string = 'development'", PORT: "number" });\n`,
			);
			await fs.writeFile(path.join(tempDir, ".env.example"), "PORT=3000\n");

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(0);
		});

		it("returns exit code 4 and lists missing keys when .env.example is missing declared keys", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number", DATABASE_URL: "string", REDIS_URL: "string" });\n`,
			);
			await fs.writeFile(path.join(tempDir, ".env.example"), "PORT=3000\n");

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(4);
			const errorLog = memoryReporter.logs.find((l) => l.type === "error");
			expect(errorLog).toBeDefined();
			expect(errorLog?.message).toContain("Missing 2 keys in .env.example");
			expect(errorLog?.message).toContain("DATABASE_URL");
			expect(errorLog?.message).toContain("REDIS_URL");
			expect(errorLog?.message).toContain(
				"Please add the missing keys to .env.example.",
			);
		});

		it("emits structured diagnostics in JSON mode when missing keys are found", async () => {
			(logger as any).options.isJson = true;
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ API_KEY: "string" });\n`,
			);
			await fs.writeFile(
				path.join(tempDir, ".env.example"),
				"# Empty example\n",
			);

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(4);
			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportCompleted",
			);
			expect(reports).toHaveLength(1);
			const envelope = reports[0].data as any;
			expect(envelope.ok).toBe(true);
			expect(envelope.commandId).toBe("check");
			expect(envelope.exitCode).toBe(4);
			expect(envelope.result.keys).toEqual({ declared: 1, missing: 1 });
			expect(envelope.diagnostics).toHaveLength(1);
			expect(envelope.diagnostics[0]).toMatchObject({
				code: "ENV.MISSING_VARIABLE",
				severity: "error",
				summary: "API_KEY is declared in schema but missing in .env.example",
				where: { path: ".env.example" },
				meta: { key: "API_KEY", targetFile: ".env.example" },
				nextActions: [
					{
						kind: "edit-file",
						label: "Add API_KEY to .env.example",
						where: { path: ".env.example" },
					},
				],
			});
		});

		it("emits clean completed envelope in JSON mode when .env.example is complete", async () => {
			(logger as any).options.isJson = true;
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ PORT: "number" });\n`,
			);
			await fs.writeFile(path.join(tempDir, ".env.example"), "PORT=3000\n");

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(0);
			const reports = memoryReporter.logs.filter(
				(l) => l.type === "reportCompleted",
			);
			expect(reports).toHaveLength(1);
			const envelope = reports[0].data as any;
			expect(envelope.ok).toBe(true);
			expect(envelope.exitCode).toBe(0);
			expect(envelope.result.keys).toEqual({ declared: 1, missing: 0 });
			expect(envelope.diagnostics).toEqual([]);
		});

		it("verifies the variables of every branch of an ArkType union", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv, type } from "@arkenv/core";\nexport const env = arkenv(type({ STORAGE: "'s3'", S3_BUCKET: "string" }).or({ STORAGE: "'local'", STORAGE_DIR: "string" }));\n`,
			);
			const examplePath = path.join(tempDir, ".env.example");
			const verify = () =>
				useCase.execute({
					schema: envPath,
					verifyExample: true,
					cwd: tempDir,
				});

			await fs.writeFile(examplePath, "STORAGE=s3\n");
			expect(await verify()).toBe(4);
			const errorLog = memoryReporter.logs.find((l) => l.type === "error");
			expect(errorLog?.message).toContain("Missing 2 keys in .env.example");
			expect(errorLog?.message).toContain("S3_BUCKET");
			expect(errorLog?.message).toContain("STORAGE_DIR");

			await fs.writeFile(
				examplePath,
				"STORAGE=s3\nS3_BUCKET=files\nSTORAGE_DIR=./files\n",
			);
			expect(await verify()).toBe(0);
		});

		it("supports custom example file path string in --verify-example <path>", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ HOST: "string" });\n`,
			);
			const customPath = path.join(tempDir, ".env.example.custom");
			await fs.writeFile(customPath, "HOST=localhost\n");

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: ".env.example.custom",
				cwd: tempDir,
			});

			expect(exitCode).toBe(0);
			expect(
				memoryReporter.logs.some(
					(l) =>
						l.type === "success" &&
						l.message.includes(".env.example.custom matches the schema"),
				),
			).toBe(true);
		});

		it("gracefully treats a non-existent .env.example as missing all declared keys", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({ SECRET_A: "string", SECRET_B: "string" });\n`,
			);

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(4);
			const errorLog = memoryReporter.logs.find((l) => l.type === "error");
			expect(errorLog?.message).toContain("Missing 2 keys in .env.example");
			expect(errorLog?.message).toContain("SECRET_A");
			expect(errorLog?.message).toContain("SECRET_B");
		});

		it("succeeds when schema has no keys (arkenv({}))", async () => {
			const envPath = path.join(tempDir, "env.ts");
			await fs.writeFile(
				envPath,
				`import { arkenv } from "@arkenv/core";\nexport const env = arkenv({});\n`,
			);

			const exitCode = await useCase.execute({
				schema: envPath,
				verifyExample: true,
				cwd: tempDir,
			});

			expect(exitCode).toBe(0);
		});
	});

	describe("Next.js project in a fresh clone, without the generated factory", () => {
		beforeEach(async () => {
			const files = {
				"package.json": JSON.stringify({ dependencies: { next: "16.0.0" } }),
				"tsconfig.json": JSON.stringify({
					compilerOptions: { paths: { "@/.arkenv": ["./.arkenv/index.ts"] } },
				}),
				"env.ts": `
					import arkenv from "@/.arkenv";
					export const env = arkenv({
						POOL_SIZE: "string.integer",
						NEXT_PUBLIC_API_URL: "string",
					});
				`,
				".env": "POOL_SIZE=5\nNEXT_PUBLIC_API_URL=https://example.com\n",
				".env.bad": "POOL_SIZE=abc\nNEXT_PUBLIC_API_URL=https://example.com\n",
				".env.example": "NEXT_PUBLIC_API_URL=\n",
			};
			for (const [name, content] of Object.entries(files)) {
				await fs.writeFile(path.join(tempDir, name), content);
			}
		});

		it("validates server-only variables", async () => {
			expect(await useCase.execute({ cwd: tempDir, envFiles: [".env"] })).toBe(
				0,
			);
			expect(
				await useCase.execute({ cwd: tempDir, envFiles: [".env.bad"] }),
			).toBe(4);
			expect(
				memoryReporter.logs.some((log) => log.message.includes("POOL_SIZE")),
			).toBe(true);
		});

		it("finds server-only keys missing from .env.example", async () => {
			const exitCode = await useCase.execute({
				cwd: tempDir,
				verifyExample: true,
			});

			expect(exitCode).toBe(4);
			const output = memoryReporter.logs.map((log) => log.message).join("\n");
			expect(output).toContain("POOL_SIZE");
			expect(output).not.toContain("NEXT_PUBLIC_API_URL");
		});
	});
});

describe("CheckInput", () => {
	it("does not accept a file field", () => {
		// @ts-expect-error CheckInput has no file field
		const input: CheckInput = { file: "./env.ts" };
		expect(input.schema).toBeUndefined();
	});
});
