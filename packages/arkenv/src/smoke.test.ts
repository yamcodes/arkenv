import { exec as execCallback, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { version } from "../package.json";

const exec = promisify(execCallback);
const require = createRequire(import.meta.url);

const cliPath = path.resolve(__dirname, "../bin.mjs");
const esmIndexPath = path.resolve(__dirname, "../dist/index.js");

const MIGRATION_GUIDE_URL = "https://arkenv.js.org/docs/guides/migrating-to-v1";

describe("library import guard", () => {
	it("importing ESM entry throws migration error", async () => {
		const error = await import(pathToFileURL(esmIndexPath).href).catch(
			(err: unknown) => err,
		);
		expect(error).toBeInstanceOf(Error);
		expect((error as Error).message).toContain(
			"You imported the 'arkenv' package as a library",
		);
		expect((error as Error).message).toContain(MIGRATION_GUIDE_URL);
	});

	it("requiring the ESM entry via native require(esm) throws migration error", () => {
		expect(() => require(esmIndexPath)).toThrow(
			"You imported the 'arkenv' package as a library",
		);
		expect(() => require(esmIndexPath)).toThrow(MIGRATION_GUIDE_URL);
	});

	it("running node with ESM import throws migration error", async () => {
		const result = await exec(
			`node --input-type=module -e "import '${pathToFileURL(esmIndexPath).href}'"`,
		).catch((err: unknown) => err);
		expect(result).toMatchObject({
			stderr: expect.stringContaining(
				"You imported the 'arkenv' package as a library",
			),
		});
		expect(result).toMatchObject({
			stderr: expect.stringContaining(MIGRATION_GUIDE_URL),
		});
	});

	it("running node with CJS require throws migration error", async () => {
		const result = await exec(
			`node -e "require('${esmIndexPath.replace(/\\/g, "\\\\")}')"`,
		).catch((err: unknown) => err);
		expect(result).toMatchObject({
			stderr: expect.stringContaining(
				"You imported the 'arkenv' package as a library",
			),
		});
		expect(result).toMatchObject({
			stderr: expect.stringContaining(MIGRATION_GUIDE_URL),
		});
	});
});

describe("cli smoke tests", () => {
	it.each([
		"--version",
		"-v",
		"check --version",
		"check -v",
		"--quiet --version",
		"--version --json",
		"--agent -v",
		"-qv",
	])("%s prints only the CLI version and exits 0", async (args) => {
		const { stdout, stderr } = await exec(
			`${JSON.stringify(process.execPath)} ${JSON.stringify(cliPath)} ${args}`,
		);
		expect(stdout).toBe(`${version}\n`);
		expect(stderr).toBe("");
	});

	it("shows help when both --help and --version are given", async () => {
		const { stdout } = await exec(
			`node ${JSON.stringify(cliPath)} --version --help`,
		);
		expect(stdout).toContain("Usage:");
	});

	it.each(["--unknown --version", "--version --unknown"])(
		"rejects unknown flags in %s",
		async (args) => {
			await expect(
				exec(`node ${JSON.stringify(cliPath)} ${args}`),
			).rejects.toMatchObject({
				code: 2,
			});
		},
	);

	it("--help prints usage and exits 0", async () => {
		const { stdout, stderr } = await exec(
			`${JSON.stringify(process.execPath)} ${JSON.stringify(cliPath)} --help`,
		);
		expect(stdout).toContain("Usage:");
		expect(stdout).toContain("arkenv init");
		expect(stdout).toContain("arkenv check");
		expect(stdout).toContain("--verify-example");
		expect(stdout).not.toContain("arkenv example");
		expect(stderr).toBe("");
	});

	it("-h prints usage and exits 0", async () => {
		const { stdout } = await exec(`node ${cliPath} -h`);
		expect(stdout).toContain("Usage:");
	});

	it("unknown command prints usage and exits 2", async () => {
		await expect(exec(`node ${cliPath} unknown`)).rejects.toMatchObject({
			code: 2,
			stdout: expect.stringContaining("Usage:"),
		});
	});

	it("running without arguments prints usage and exits 2", async () => {
		await expect(exec(`node ${cliPath}`)).rejects.toMatchObject({
			code: 2,
			stdout: expect.stringContaining("Usage:"),
		});
	});

	describe("when the output is cut off", () => {
		// The timeout kills a CLI that hangs, before it can use up the memory.
		const limits = { timeout: 4_000, killSignal: "SIGKILL" } as const;

		it.each([
			{ closed: ["stdout"], args: ["--help"], code: 0 },
			{ closed: ["stdout", "stderr"], args: ["--help"], code: 0 },
			{ closed: ["stdout", "stderr"], args: ["unknown"], code: 2 },
		] as const)(
			"$args exits with $code when nothing reads $closed",
			async ({ closed, args, code }) => {
				const child = spawn(process.execPath, [cliPath, ...args], limits);
				let stderr = "";
				child.stderr.on("data", (chunk) => {
					stderr += chunk;
				});
				for (const stream of closed) child[stream].destroy();

				expect(await once(child, "close")).toEqual([code, null]);
				expect(stderr).toBe("");
			},
		);

		it.runIf(process.platform === "linux")(
			"exits with 1 when the output can't be written",
			async () => {
				const full = await fs.open("/dev/full", "w");
				try {
					const child = spawn(process.execPath, [cliPath, "--help"], {
						...limits,
						stdio: ["ignore", full.fd, full.fd],
					});
					expect(await once(child, "close")).toEqual([1, null]);
				} finally {
					await full.close();
				}
			},
		);
	});

	it("--yes works with --help", async () => {
		const { stdout, stderr } = await exec(`node ${cliPath} --help --yes`);
		expect(stdout + stderr).toContain("Usage:");
	});

	it("--json works with --help", async () => {
		const { stdout, stderr } = await exec(`node ${cliPath} --help --json`);
		expect(stdout + stderr).toContain("Usage:");
	});

	it("--quiet works with --help", async () => {
		const { stdout, stderr } = await exec(`node ${cliPath} --help --quiet`);
		expect(stdout + stderr).toContain("Usage:");
	});

	it("--agent works with --help", async () => {
		const { stdout, stderr } = await exec(`node ${cliPath} --help --agent`);
		expect(stdout + stderr).toContain("Usage:");
	});

	it("respects INIT_CWD environment variable for execution directory", async () => {
		const uuid = Math.random().toString(36).substring(7);
		const tempDir = path.resolve(__dirname, `../tmp-smoke-${uuid}`);
		await fs.mkdir(tempDir, { recursive: true });
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify({ name: `temp-pkg-${uuid}`, private: true }, null, 2),
		);

		try {
			const { stdout } = await exec(
				`node ${cliPath} init --agent --yes --force`,
				{
					env: {
						...process.env,
						INIT_CWD: tempDir,
						SKIP_INSTALL: "true",
					},
				},
			);

			const envelope = JSON.parse(stdout);
			expect(envelope).toMatchObject({
				ok: true,
				commandId: "init",
				exitCode: 0,
				diagnostics: [],
				nextActions: [],
			});

			const envFileExists = await fs
				.access(path.join(tempDir, "env.ts"))
				.then(() => true)
				.catch(() => false);
			expect(envFileExists).toBe(true);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	it("uses the working directory in yarn dlx, which sets INIT_CWD to a temporary project", async () => {
		const root = await fs.mkdtemp(path.join(os.tmpdir(), "arkenv-yarn-dlx-"));
		const project = path.join(root, "project");
		const dlx = path.join(root, "dlx");
		for (const dir of [project, dlx]) {
			await fs.mkdir(dir);
			await fs.writeFile(path.join(dir, "package.json"), "{}");
		}

		try {
			await exec(`node ${cliPath} init --agent --yes --force`, {
				cwd: project,
				env: {
					...process.env,
					INIT_CWD: dlx,
					PROJECT_CWD: dlx,
					SKIP_INSTALL: "true",
				},
			});

			expect(await fs.readdir(project)).toContain("env.ts");
			expect(await fs.readdir(dlx)).toEqual(["package.json"]);
		} finally {
			await fs.rm(root, { recursive: true, force: true });
		}
	});

	it("check --json emits structured missing schema error when no env.ts exists", async () => {
		const uuid = Math.random().toString(36).substring(7);
		const tempDir = path.resolve(__dirname, `../tmp-smoke-check-${uuid}`);
		await fs.mkdir(tempDir, { recursive: true });

		try {
			await expect(
				exec(`node ${cliPath} check --json`, {
					cwd: tempDir,
				}),
			).rejects.toMatchObject({
				code: 2,
				stdout: expect.stringContaining('"code": "CLI.SCHEMA_NOT_FOUND"'),
			});
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	it("check --agent returns structured CLI.SCHEMA_NOT_FOUND error on missing schema", async () => {
		const uuid = Math.random().toString(36).substring(7);
		const tempDir = path.resolve(__dirname, `../tmp-smoke-check-${uuid}`);
		await fs.mkdir(tempDir, { recursive: true });

		try {
			const res = await exec(`node ${cliPath} check --agent`, {
				cwd: tempDir,
			}).catch((err) => err);

			expect(res.code).toBe(2);
			expect(res.stdout).toContain('"code": "CLI.SCHEMA_NOT_FOUND"');
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	it("scaffolds Vite projects without generating ambient d.ts files", async () => {
		const uuid = Math.random().toString(36).substring(7);
		const tempDir = path.resolve(__dirname, `../tmp-smoke-vite-${uuid}`);
		await fs.mkdir(tempDir, { recursive: true });
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify(
				{
					name: `temp-vite-pkg-${uuid}`,
					private: true,
					dependencies: { vite: "^5.0.0" },
				},
				null,
				2,
			),
		);
		await fs.writeFile(
			path.join(tempDir, "vite.config.ts"),
			"import { defineConfig } from 'vite';\nexport default defineConfig({});\n",
		);

		try {
			const { stdout } = await exec(
				`node ${cliPath} init --agent --yes --force`,
				{
					env: {
						...process.env,
						INIT_CWD: tempDir,
						SKIP_INSTALL: "true",
					},
				},
			);

			const envelope = JSON.parse(stdout);
			expect(envelope.ok).toBe(true);
			expect(envelope.diagnostics).toEqual([]);
			expect(envelope.nextActions).toEqual([]);

			const envFileExists = await fs
				.access(path.join(tempDir, "env.ts"))
				.then(() => true)
				.catch(() => false);
			expect(envFileExists).toBe(true);

			const viteEnvExists = await fs
				.access(path.join(tempDir, "vite-env.d.ts"))
				.then(() => true)
				.catch(() => false);
			expect(viteEnvExists).toBe(false);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	it("init --agent reports the plugin it could not add to a Vite config callback", async () => {
		const tempDir = await fs.mkdtemp(
			path.resolve(__dirname, "../tmp-smoke-vite-callback-"),
		);
		const viteConfig =
			"import { defineConfig } from 'vite';\nexport default defineConfig(() => ({ plugins: [] }));\n";
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify({
				name: "temp-vite-callback",
				private: true,
				dependencies: { vite: "^5.0.0" },
			}),
		);
		await fs.writeFile(path.join(tempDir, "vite.config.ts"), viteConfig);

		try {
			const { stdout } = await exec(
				`node ${cliPath} init --agent --yes --force`,
				{
					env: {
						...process.env,
						INIT_CWD: tempDir,
						SKIP_INSTALL: "true",
					},
				},
			);

			const envelope = JSON.parse(stdout);
			expect(envelope).toMatchObject({
				ok: true,
				exitCode: 0,
				diagnostics: [
					{
						code: "CLI.PLUGIN_NOT_REGISTERED",
						severity: "warn",
						why: expect.stringContaining("callback form"),
						where: { path: "vite.config.ts" },
					},
				],
				nextActions: [
					{
						kind: "edit-file",
						label: expect.stringContaining("@arkenv/vite-plugin"),
						where: { path: "vite.config.ts" },
					},
				],
			});
			expect(
				await fs.readFile(path.join(tempDir, "vite.config.ts"), "utf8"),
			).toBe(viteConfig);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});

	describe("Bun plugin registration", () => {
		const server = `import page from "./index.html";
Bun.serve({ routes: { "/": page } });
`;
		const build = `await Bun.build({ entrypoints: ["./index.html"], outdir: "dist" });
`;
		const bunfig = `[serve.static]
plugins = ["@arkenv/bun-plugin"]
`;
		const edit = (path: string, ...words: string[]) => ({
			kind: "edit-file",
			label: expect.stringMatching(new RegExp(words.join(".*"))),
			where: { path },
		});

		it.each([
			{
				name: "asks for the bunfig.toml entry in a Bun.serve project",
				files: { "index.ts": server },
				edits: [
					edit("bunfig.toml", "@arkenv/bun-plugin", "\\[serve\\.static\\]"),
				],
			},
			{
				name: "asks for nothing when bunfig.toml has the plugin",
				files: { "index.ts": server, "bunfig.toml": bunfig },
				edits: [],
			},
			{
				name: "asks for the plugins option in a Bun.build project",
				files: { "build.ts": build, "bunfig.toml": bunfig },
				edits: [edit("build.ts", "@arkenv/bun-plugin", "plugins")],
			},
		])("$name", async ({ files, edits }) => {
			const tempDir = await fs.mkdtemp(
				path.resolve(__dirname, "../tmp-smoke-bun-plugin-"),
			);
			const projectFiles = {
				"package.json": JSON.stringify({
					name: "temp-bun-plugin",
					private: true,
					devDependencies: { "@types/bun": "^1.0.0" },
				}),
				...files,
			};

			try {
				for (const [name, content] of Object.entries(projectFiles)) {
					await fs.writeFile(path.join(tempDir, name), content);
				}

				const { stdout } = await exec(
					`node ${cliPath} init --agent --yes --force`,
					{
						env: {
							...process.env,
							INIT_CWD: tempDir,
							SKIP_INSTALL: "true",
						},
					},
				);

				const envelope = JSON.parse(stdout);
				expect(envelope).toMatchObject({ ok: true, exitCode: 0 });
				expect(envelope.nextActions).toEqual(edits);
				expect(
					envelope.diagnostics.map((d: { code: string }) => d.code),
				).toEqual(edits.map(() => "CLI.PLUGIN_NOT_REGISTERED"));
			} finally {
				await fs.rm(tempDir, { recursive: true, force: true });
			}
		});
	});

	it("scaffolds Bun projects without generating ambient d.ts files", async () => {
		const uuid = Math.random().toString(36).substring(7);
		const tempDir = path.resolve(__dirname, `../tmp-smoke-bun-${uuid}`);
		await fs.mkdir(tempDir, { recursive: true });
		await fs.writeFile(
			path.join(tempDir, "package.json"),
			JSON.stringify(
				{
					name: `temp-bun-pkg-${uuid}`,
					private: true,
					devDependencies: { "@types/bun": "^1.0.0" },
				},
				null,
				2,
			),
		);
		await fs.writeFile(
			path.join(tempDir, "bunfig.toml"),
			"[serve]\nport = 3000\n",
		);

		try {
			const { stdout } = await exec(
				`node ${cliPath} init --agent --yes --force`,
				{
					env: {
						...process.env,
						INIT_CWD: tempDir,
						SKIP_INSTALL: "true",
					},
				},
			);

			const envelope = JSON.parse(stdout);
			expect(envelope.ok).toBe(true);

			const envFileExists = await fs
				.access(path.join(tempDir, "env.ts"))
				.then(() => true)
				.catch(() => false);
			expect(envFileExists).toBe(true);

			const bunEnvExists = await fs
				.access(path.join(tempDir, "bun-env.d.ts"))
				.then(() => true)
				.catch(() => false);
			expect(bunEnvExists).toBe(false);
		} finally {
			await fs.rm(tempDir, { recursive: true, force: true });
		}
	});
});
