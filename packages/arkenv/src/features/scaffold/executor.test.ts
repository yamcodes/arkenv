import fsp from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Executor } from "./executor";
import type { Reporter, ScaffoldingPlan, Workspace } from "./plan";

const mockExistingFiles = new Set<string>();

vi.mock("node:fs/promises", () => ({
	default: {
		readdir: vi.fn().mockResolvedValue(["package.json"]),
		cp: vi.fn().mockImplementation(async (_src, dest) => {
			mockExistingFiles.add(dest);
		}),
		rm: vi.fn().mockResolvedValue(undefined),
	},
}));

describe("Executor", () => {
	const mockWorkspace: Workspace = {
		exists: vi.fn().mockImplementation(async (p) => mockExistingFiles.has(p)),
		readFile: vi.fn().mockResolvedValue(""),
		writeFile: vi.fn(),
		mkdir: vi.fn(),
		execute: vi.fn(),
		updateTsConfigToStrict: vi
			.fn()
			.mockResolvedValue({ status: "updated", file: "tsconfig.json" }),
		ensureNextjsArkEnvTsConfig: vi
			.fn()
			.mockResolvedValue({ status: "updated", file: "tsconfig.json" }),
		findViteConfig: vi.fn().mockResolvedValue("vite.config.ts"),
		findBunConfig: vi.fn().mockResolvedValue("bunfig.toml"),
		findMissingBunPlugins: vi.fn().mockResolvedValue([]),
		findNextjsConfig: vi.fn().mockResolvedValue("next.config.ts"),
		findNuxtConfig: vi.fn().mockResolvedValue("nuxt.config.ts"),
		findRsbuildConfig: vi.fn().mockResolvedValue("rsbuild.config.ts"),
		bootstrapViteConfig: vi
			.fn()
			.mockResolvedValue({ success: true, updated: true }),
		bootstrapBunConfig: vi
			.fn()
			.mockResolvedValue({ success: true, instructions: "done" }),
		bootstrapNextjsConfig: vi
			.fn()
			.mockResolvedValue({ success: true, updated: true }),
		bootstrapNuxtConfig: vi
			.fn()
			.mockResolvedValue({ success: true, updated: true }),
		bootstrapRsbuildConfig: vi
			.fn()
			.mockResolvedValue({ success: true, updated: true }),
	};

	const mockReporter: Reporter = {
		interactiveStdout: vi.fn(),
		stdio: "inherit",
		spinner: vi.fn().mockReturnValue({ start: vi.fn(), stop: vi.fn() }),
		debug: vi.fn(),
		step: vi.fn(),
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn(),
		success: vi.fn(),
		log: vi.fn(),
		note: vi.fn(),
		json: vi.fn(),
		cancel: vi.fn(),
		fatal: vi.fn(() => {
			throw new Error("fatal");
		}),
		refuse: vi.fn(),
		finish: vi.fn(),
		reportCompleted: vi.fn(),
		reportErrored: vi.fn(),
		flush: vi.fn().mockResolvedValue(undefined),
	};

	let executor: Executor;

	beforeEach(() => {
		vi.clearAllMocks();
		delete process.env.SKIP_INSTALL;
		mockExistingFiles.clear();
		executor = new Executor(mockWorkspace, mockReporter);
	});

	const defaultPlan: ScaffoldingPlan = {
		cwd: ".",
		files: [
			{
				path: "env.ts",
				content: "env",
				action: "create",
				label: "environment schema",
			},
		],
		install: { packageManager: "pnpm", dependencies: ["arkenv"] },
		metadata: {
			displayPath: "env.ts",
			framework: "vanilla",
			validator: "arktype",
			packageManager: "pnpm",
			importPath: "./env",
			mode: "existing",
		},
	};

	it("executes a simple plan", async () => {
		await executor.execute(defaultPlan);

		expect(mockWorkspace.mkdir).toHaveBeenCalled();
		expect(mockWorkspace.writeFile).toHaveBeenCalledWith("env.ts", "env");
		expect(mockWorkspace.execute).toHaveBeenCalledWith(
			"pnpm",
			["add", "--ignore-workspace-root-check", "arkenv"],
			defaultPlan.cwd,
		);
		expect(mockReporter.finish).toHaveBeenCalled();
	});

	it("does not write an arkenv schema pointer to package.json", async () => {
		const packageJsonPath = "package.json";
		mockExistingFiles.add(packageJsonPath);
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({ name: "app" }),
		);

		// Use npm so configurePnpmBuilds is skipped entirely.
		await executor.execute({
			...defaultPlan,
			install: { packageManager: "npm", dependencies: [] },
		});

		const packageJsonWrites = vi
			.mocked(mockWorkspace.writeFile)
			.mock.calls.filter(([filePath]) => filePath === packageJsonPath);
		expect(packageJsonWrites).toHaveLength(0);
	});

	it("skips files with create action if they already exist", async () => {
		mockExistingFiles.add("env.ts");
		await executor.execute(defaultPlan);

		expect(mockWorkspace.writeFile).not.toHaveBeenCalledWith("env.ts", "env");
	});

	it("executes a plan for a new project (cloned example) into a named subdirectory", async () => {
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({ name: "old-name", packageManager: "npm@11.9.0" }),
		);

		const newProjectPlan: ScaffoldingPlan = {
			...defaultPlan,
			install: {
				packageManager: "bun",
				dependencies: [],
				cwd: "/some/parent/my-project",
			},
			metadata: {
				...defaultPlan.metadata,
				mode: "new",
				packageManager: "bun",
			},
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "basic",
				targetName: "my-project",
				targetDir: "/some/parent/my-project",
			},
		};
		await executor.execute(newProjectPlan);

		// Assert git sparse-checkout and clone operations
		expect(mockWorkspace.execute).toHaveBeenCalledWith("git", [
			"clone",
			"--filter=blob:none",
			"--sparse",
			"https://github.com/yamcodes/arkenv.git",
			expect.stringContaining(".arkenv-temp"),
		]);

		expect(mockWorkspace.execute).toHaveBeenCalledWith("git", [
			"-C",
			expect.stringContaining(".arkenv-temp"),
			"sparse-checkout",
			"set",
			"examples/basic",
		]);

		// Assert the destination directory was created
		expect(mockWorkspace.mkdir).toHaveBeenCalledWith(
			"/some/parent/my-project",
			true,
		);

		// Assert file copy lands in the named subdirectory, not cwd
		expect(fsp.readdir).toHaveBeenCalledWith(
			expect.stringContaining(path.join(".arkenv-temp", "examples", "basic")),
		);
		expect(fsp.cp).toHaveBeenCalledWith(
			expect.stringContaining(
				path.join(".arkenv-temp", "examples", "basic", "package.json"),
			),
			expect.stringContaining(
				path.join("/some/parent/my-project", "package.json"),
			),
			expect.any(Object),
		);
		expect(fsp.rm).toHaveBeenCalledWith(
			expect.stringContaining(".arkenv-temp"),
			expect.any(Object),
		);

		// Assert package.json rewrite in the subdirectory
		expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
			path.join("/some/parent/my-project", "package.json"),
			expect.stringContaining('"name": "my-project"'),
		);
		expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
			path.join("/some/parent/my-project", "package.json"),
			expect.not.stringContaining("packageManager"),
		);

		// Assert dependency installation
		expect(mockWorkspace.execute).toHaveBeenCalledWith(
			"bun",
			["install"],
			"/some/parent/my-project",
		);
	});

	it("names root ./env.ts in next steps when a cloned example has env.ts in the root", async () => {
		const targetDir = path.resolve("/some/parent/with-nitro-app");
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({ name: "old-name" }),
		);
		vi.mocked(fsp.readdir).mockResolvedValue([
			"package.json",
			"env.ts",
		] as never);

		await executor.execute({
			...defaultPlan,
			files: [],
			install: { packageManager: "pnpm", dependencies: [], cwd: targetDir },
			metadata: {
				framework: "vanilla",
				validator: "arktype",
				packageManager: "pnpm",
				mode: "new",
				example: "with-nitro",
			},
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "with-nitro",
				targetName: "with-nitro-app",
				targetDir,
			},
		});

		const [noteMessage] = vi.mocked(mockReporter.note).mock.calls[0] ?? [];
		expect(noteMessage).toContain("./env.ts");
		expect(noteMessage).toContain('import { env } from "./env"');
		expect(noteMessage).not.toContain("./src/env");
		expect(mockReporter.finish).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({ path: "./env.ts" }),
			"init",
			[],
		);
	});

	it("names ./src/env.ts in next steps when a cloned example has src/env.ts", async () => {
		const targetDir = path.resolve("/some/parent/basic-app");
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({ name: "old-name" }),
		);
		vi.mocked(fsp.readdir).mockResolvedValue(["package.json"] as never);
		mockExistingFiles.add(path.resolve(targetDir, "src/env.ts"));

		await executor.execute({
			...defaultPlan,
			files: [],
			install: { packageManager: "pnpm", dependencies: [], cwd: targetDir },
			metadata: {
				framework: "vanilla",
				validator: "arktype",
				packageManager: "pnpm",
				mode: "new",
				example: "basic",
			},
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "basic",
				targetName: "basic-app",
				targetDir,
			},
		});

		const [noteMessage] = vi.mocked(mockReporter.note).mock.calls[0] ?? [];
		expect(noteMessage).toContain("./src/env.ts");
		expect(noteMessage).toContain('import { env } from "./src/env"');
		expect(mockReporter.finish).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({ path: "./src/env.ts" }),
			"init",
			[],
		);
	});

	it("omits schema and import steps when a cloned example has no flat schema file", async () => {
		const targetDir = path.resolve("/some/parent/with-bun-app");
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({ name: "old-name" }),
		);
		vi.mocked(fsp.readdir).mockResolvedValue(["package.json"] as never);
		mockExistingFiles.add(path.resolve(targetDir, "server/plugins/env.ts"));

		await executor.execute({
			...defaultPlan,
			files: [],
			install: { packageManager: "pnpm", dependencies: [], cwd: targetDir },
			metadata: {
				framework: "vanilla",
				validator: "arktype",
				packageManager: "pnpm",
				mode: "new",
				example: "with-bun",
			},
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "with-bun",
				targetName: "with-bun-app",
				targetDir,
			},
		});

		const [noteMessage] = vi.mocked(mockReporter.note).mock.calls[0] ?? [];
		expect(noteMessage).not.toContain("refine your environment schema");
		expect(noteMessage).not.toContain("Import and use");
		expect(noteMessage).toMatch(/^1\. \(Recommended\) Install the AI skill:/);

		const finishDetails = vi.mocked(mockReporter.finish).mock.calls[0]?.[1];
		expect(finishDetails).not.toHaveProperty("path");
	});

	it.each([
		{
			name: "ArkType wrapper",
			example: "with-nextjs",
			validator: "arktype",
			config:
				'import { withArkEnv } from "@arkenv/nextjs/config"; export default withArkEnv({});',
			wrapped: true,
		},
		{
			name: "an ArkType wrapper assigned to a const",
			example: "with-nextjs",
			validator: "arktype",
			config:
				'import { withArkEnv } from "@arkenv/nextjs/config"; const nextConfig = {}; const config = withArkEnv(nextConfig); export default config;',
			wrapped: true,
		},
		{
			name: "Zod wrapper",
			example: "with-nextjs-zod",
			validator: "zod",
			config:
				'import { withArkEnv } from "@arkenv/nextjs/standard/config"; export default withArkEnv({});',
			wrapped: true,
		},
		{
			name: "unwrapped config",
			example: "with-nextjs",
			validator: "arktype",
			config: "// Set up withArkEnv later.\nexport default {};",
			wrapped: false,
		},
		{
			name: "missing config",
			example: "with-nextjs",
			validator: "arktype",
			config: null,
			wrapped: false,
		},
	] as const)(
		"reports the Next.js wrapping step correctly for a copied example with $name",
		async ({ example, validator, config, wrapped }) => {
			const targetDir = path.resolve("/some/parent/next-app");
			const configPath = path.join(targetDir, "next.config.ts");
			const files = [
				"package.json",
				"env.ts",
				...(config ? ["next.config.ts"] : []),
			];
			vi.mocked(fsp.readdir)
				.mockResolvedValueOnce(files as never)
				.mockResolvedValueOnce(files as never);
			const plan: ScaffoldingPlan = {
				cwd: "/some/parent",
				files: [],
				metadata: {
					framework: "nextjs",
					validator,
					packageManager: "npm",
					mode: "new",
				},
				clone: {
					repository: "https://github.com/yamcodes/arkenv.git",
					example,
					targetName: "next-app",
					targetDir,
				},
			};
			await vi.mocked(mockWorkspace.findNextjsConfig).withImplementation(
				async () => (config ? configPath : null),
				() =>
					vi.mocked(mockWorkspace.readFile).withImplementation(
						async (file) =>
							file === configPath && config ? config : '{"name":"example"}',
						() => executor.execute(plan),
					),
			);

			const [noteMessage] = vi.mocked(mockReporter.note).mock.calls[0] ?? [];
			expect(noteMessage).toContain("1. Check");
			if (wrapped) {
				expect(noteMessage).not.toContain("Wrap your Next.js config");
				expect(noteMessage).toContain("2. Import and use");
				expect(noteMessage).toContain("3. (Recommended) Install the AI skill");
			} else {
				expect(noteMessage).toContain("2. Wrap your Next.js config");
				expect(noteMessage).toContain("3. Import and use");
				expect(noteMessage).toContain("4. (Recommended) Install the AI skill");
			}
			expect(mockWorkspace.writeFile).not.toHaveBeenCalledWith(
				configPath,
				expect.any(String),
			);
		},
	);

	it.each([
		{ packageManager: "pnpm", inExample: true, removed: false },
		{ packageManager: "nub", inExample: true, removed: true },
		{ packageManager: "nub", inExample: false, removed: false },
	] as const)(
		"handles an example's pnpm-workspace.yaml: $packageManager, in example: $inExample",
		async ({ packageManager, inExample, removed }) => {
			vi.mocked(mockWorkspace.readFile).mockResolvedValue(
				JSON.stringify({ name: "old-name" }),
			);
			vi.mocked(fsp.readdir).mockResolvedValue(
				(inExample
					? ["package.json", "pnpm-workspace.yaml"]
					: ["package.json"]) as never,
			);

			await executor.execute({
				...defaultPlan,
				metadata: { ...defaultPlan.metadata, mode: "new", packageManager },
				clone: {
					repository: "https://github.com/yamcodes/arkenv.git",
					example: "basic",
					targetName: "my-project",
					targetDir: "/some/parent/my-project",
				},
			});

			const removedPaths = vi.mocked(fsp.rm).mock.calls.map(([file]) => file);
			expect(
				removedPaths.includes(
					path.join("/some/parent/my-project", "pnpm-workspace.yaml"),
				),
			).toBe(removed);
		},
	);

	it("lets a cloned example install older ArkEnv versions of the same major", async () => {
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({
				name: "old-name",
				dependencies: {
					"@arkenv/core": "^1.0.4",
					"@arkenv/standard": "^2.0.0-rc.1",
					arktype: "^2.1.0",
				},
				devDependencies: { "@arkenv/vite-plugin": "^2.3.1" },
			}),
		);

		await executor.execute({
			...defaultPlan,
			metadata: { ...defaultPlan.metadata, mode: "new" },
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "basic",
				targetName: "my-project",
				targetDir: "/some/parent/my-project",
			},
		});

		const [, content] = vi
			.mocked(mockWorkspace.writeFile)
			.mock.calls.find(
				([file]) =>
					file === path.join("/some/parent/my-project", "package.json"),
			)!;
		expect(JSON.parse(content)).toMatchObject({
			dependencies: {
				"@arkenv/core": "^1.0.0",
				"@arkenv/standard": "^2.0.0-rc.1",
				arktype: "^2.1.0",
			},
			devDependencies: { "@arkenv/vite-plugin": "^2.0.0" },
		});
	});

	it("executes a plan for a new project with name '.' (cloned into cwd)", async () => {
		vi.mocked(mockWorkspace.readFile).mockResolvedValue(
			JSON.stringify({ name: "old-name" }),
		);

		const cwdBefore = process.cwd();

		const dotPlan: ScaffoldingPlan = {
			...defaultPlan,
			install: { packageManager: "npm", dependencies: [] },
			metadata: { ...defaultPlan.metadata, mode: "new", packageManager: "npm" },
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "basic",
				targetName: "my-dir-name",
				// No targetDir - "." case, scaffold into cwd
			},
		};
		await executor.execute(dotPlan);

		// mkdir should NOT have been called with a new subdirectory path
		// (only the temp dir mkdir matters here)
		const mkdirCalls = vi.mocked(mockWorkspace.mkdir).mock.calls;
		const subDirCall = mkdirCalls.find(
			([p]) => p === path.join(cwdBefore, "my-dir-name"),
		);
		expect(subDirCall).toBeUndefined();

		// Copy goes into cwd, not a named subdir
		expect(fsp.cp).toHaveBeenCalledWith(
			expect.stringContaining(
				path.join(".arkenv-temp", "examples", "basic", "package.json"),
			),
			expect.stringContaining("package.json"),
			expect.any(Object),
		);
		// The destination should NOT include a my-dir-name path segment
		const cpDest = vi.mocked(fsp.cp).mock.calls[0][1] as string;
		expect(cpDest).not.toContain(`${path.sep}my-dir-name${path.sep}`);
	});

	it("updates tsconfig when planned", async () => {
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			tsConfig: { path: "tsconfig.json", action: "strict" },
		};
		await executor.execute(plan);
		expect(mockWorkspace.updateTsConfigToStrict).toHaveBeenCalled();
	});

	it("bootstraps vite when planned", async () => {
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			metadata: { ...defaultPlan.metadata, framework: "vite" },
			bootstrap: { framework: "vite", importPath: "./env" },
		};
		await executor.execute(plan);
		expect(mockWorkspace.findViteConfig).toHaveBeenCalled();
		expect(mockWorkspace.bootstrapViteConfig).toHaveBeenCalledWith(
			"vite.config.ts",
			"./env",
			{ standard: false },
		);
	});

	it("bootstraps rsbuild when planned", async () => {
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			metadata: { ...defaultPlan.metadata, framework: "rsbuild" },
			bootstrap: { framework: "rsbuild", importPath: "./env" },
		};
		await executor.execute(plan);
		expect(mockWorkspace.findRsbuildConfig).toHaveBeenCalled();
		expect(mockWorkspace.bootstrapRsbuildConfig).toHaveBeenCalledWith(
			"rsbuild.config.ts",
			{ standard: false },
		);
	});

	describe("steps left to the user", () => {
		const error = "callback form";
		const failed = { success: false as const, error };

		const planFor = (
			framework: NonNullable<ScaffoldingPlan["bootstrap"]>["framework"],
			validator: "arktype" | "zod" = "arktype",
		): ScaffoldingPlan => ({
			...defaultPlan,
			cwd: path.resolve("/app"),
			bootstrap: { framework, disableCodegen: true },
			metadata: { ...defaultPlan.metadata, framework, validator },
		});

		const reported = () => vi.mocked(mockReporter.finish).mock.calls[0]?.[3];

		it.each([
			["vite", "Vite", "@arkenv/vite-plugin"],
			["rsbuild", "Rsbuild", "@arkenv/rsbuild-plugin"],
			["nextjs", "Nextjs", "@arkenv/nextjs/config"],
			["nuxt", "Nuxt", "@arkenv/nuxt/module"],
		] as const)(
			"reports a %s config it could not edit or find",
			async (framework, name, plugin) => {
				const find = vi.mocked(mockWorkspace[`find${name}Config`]);
				const bootstrap = vi.mocked(mockWorkspace[`bootstrap${name}Config`]);
				const file = `${name.toLowerCase()}.config.mjs`;
				find.mockResolvedValueOnce(path.resolve("/app/web", file));
				bootstrap.mockResolvedValueOnce(failed);

				await executor.execute(planFor(framework));

				const where = { path: `web/${file}` };
				expect(reported()).toEqual([
					{
						code: "CLI.PLUGIN_NOT_REGISTERED",
						severity: "warn",
						summary: `Could not add ${plugin} to web/${file}.`,
						why: error,
						where,
						meta: { framework, plugin },
						nextActions: [
							{
								kind: "edit-file",
								label: expect.stringContaining(`"${plugin}"`),
								where,
							},
						],
					},
				]);

				vi.mocked(mockReporter.finish).mockClear();
				find.mockResolvedValueOnce(null);

				await executor.execute(planFor(framework));

				expect(reported()).toMatchObject([
					{
						code: "CLI.PLUGIN_NOT_REGISTERED",
						summary: expect.stringContaining("config found"),
						where: { path: expect.stringMatching(/^\w+\.config\.ts$/) },
					},
				]);
			},
		);

		it("names the standard entry for Zod", async () => {
			vi.mocked(mockWorkspace.bootstrapViteConfig).mockResolvedValueOnce(
				failed,
			);

			await executor.execute(planFor("vite", "zod"));

			expect(reported()?.[0]?.nextActions[0]?.label).toContain(
				'"@arkenv/vite-plugin/standard"',
			);
		});

		it.each([
			["arktype", "@arkenv/bun-plugin"],
			["zod", "@arkenv/bun-plugin/standard"],
		] as const)(
			"reports where a Bun project with %s needs the plugin",
			async (validator, plugin) => {
				vi.mocked(mockWorkspace.findMissingBunPlugins).mockResolvedValueOnce([
					{ feature: "serve", path: path.resolve("/app/bunfig.toml") },
					{ feature: "build", path: path.resolve("/app/bin/build.ts") },
					{ feature: "build" },
				]);

				await executor.execute(planFor("bun-fullstack", validator));

				expect(reported()?.flatMap((d) => d.nextActions)).toEqual([
					{
						kind: "edit-file",
						label: expect.stringContaining(`"${plugin}"`),
						where: { path: "bunfig.toml" },
					},
					{
						kind: "edit-file",
						label: expect.stringContaining(`"${plugin}"`),
						where: { path: "bin/build.ts" },
					},
					{
						kind: "edit-file",
						label: expect.stringContaining(`"${plugin}"`),
					},
				]);
			},
		);

		it("reports a tsconfig.json it could not update", async () => {
			vi.mocked(mockWorkspace.updateTsConfigToStrict).mockResolvedValueOnce({
				status: "error",
				file: "tsconfig.json",
			});

			await executor.execute({
				...defaultPlan,
				cwd: path.resolve("/app"),
				tsConfig: {
					path: path.resolve("/app/tsconfig.json"),
					action: "strict",
				},
			});

			expect(reported()).toMatchObject([
				{
					code: "CLI.TSCONFIG_NOT_UPDATED",
					where: { path: "tsconfig.json" },
					nextActions: [{ kind: "edit-file" }],
				},
			]);
		});
	});

	it("does not spawn skills add", async () => {
		await executor.execute(defaultPlan);
		const calls = vi.mocked(mockWorkspace.execute).mock.calls;
		expect(
			calls.some(
				(call) => call[1]?.includes("skills") && call[1]?.includes("add"),
			),
		).toBe(false);
	});

	it("bootstraps nextjs config when planned", async () => {
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			metadata: { ...defaultPlan.metadata, framework: "nextjs" },
			bootstrap: { framework: "nextjs", importPath: "./env" },
		};
		await executor.execute(plan);
		expect(mockWorkspace.findNextjsConfig).toHaveBeenCalled();
		expect(mockWorkspace.bootstrapNextjsConfig).toHaveBeenCalledWith(
			"next.config.ts",
			undefined,
			{ standard: false },
		);
	});

	it("bootstraps Zod Next.js on the standard entry", async () => {
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			metadata: {
				...defaultPlan.metadata,
				framework: "nextjs",
				validator: "zod",
			},
			bootstrap: { framework: "nextjs", importPath: "./env" },
		};
		await executor.execute(plan);
		expect(mockWorkspace.bootstrapNextjsConfig).toHaveBeenCalledWith(
			"next.config.ts",
			undefined,
			{ standard: true },
		);
		const script = vi
			.mocked(mockWorkspace.execute)
			.mock.calls.find((call) => call[0] === "node")?.[1]?.[1];
		expect(script).toContain("runCodegen(schemaPath, outputPath, true)");
	});

	it("bootstraps nextjs but skips config if no config file found", async () => {
		vi.mocked(mockWorkspace.findNextjsConfig).mockResolvedValue(null);
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			metadata: { ...defaultPlan.metadata, framework: "nextjs" },
			bootstrap: { framework: "nextjs", importPath: "./env" },
		};
		await executor.execute(plan);
		expect(mockWorkspace.findNextjsConfig).toHaveBeenCalled();
		expect(mockWorkspace.bootstrapNextjsConfig).not.toHaveBeenCalled();
		expect(mockReporter.note).toHaveBeenCalledWith(
			expect.stringContaining("Wrap your Next.js config"),
			"Next steps",
		);
	});

	it("skips nextjs config bootstrap when wrapNextjsConfig is false", async () => {
		const plan: ScaffoldingPlan = {
			...defaultPlan,
			metadata: { ...defaultPlan.metadata, framework: "nextjs" },
			bootstrap: {
				framework: "nextjs",
				importPath: "./env",
				wrapNextjsConfig: false,
			},
		};
		await executor.execute(plan);
		expect(mockWorkspace.findNextjsConfig).not.toHaveBeenCalled();
		expect(mockWorkspace.bootstrapNextjsConfig).not.toHaveBeenCalled();
	});

	it("fails scaffolding when example files collide with existing files in destination", async () => {
		const newProjectPlan: ScaffoldingPlan = {
			...defaultPlan,
			install: {
				packageManager: "bun",
				dependencies: [],
				cwd: "/some/parent/my-project",
			},
			metadata: {
				...defaultPlan.metadata,
				mode: "new",
				packageManager: "bun",
			},
			clone: {
				repository: "https://github.com/yamcodes/arkenv.git",
				example: "basic",
				targetName: "my-project",
				targetDir: "/some/parent/my-project",
			},
		};

		// Seed a file collision
		mockExistingFiles.add(path.join("/some/parent/my-project", "package.json"));

		await expect(executor.execute(newProjectPlan)).rejects.toThrow(
			"Scaffolding into a non-empty directory failed. The following paths already exist: package.json",
		);

		// Verify fsp.cp was NOT called
		expect(fsp.cp).not.toHaveBeenCalled();
	});

	describe("pnpm build whitelisting", () => {
		beforeEach(() => {
			vi.mocked(mockWorkspace.exists).mockReset();
			vi.mocked(mockWorkspace.readFile).mockReset();
			vi.mocked(mockWorkspace.writeFile).mockReset();
		});

		it("should configure pnpm whitelisting when packageManager is pnpm", async () => {
			const plan: ScaffoldingPlan = {
				...defaultPlan,
				install: { packageManager: "pnpm", dependencies: [] },
			};

			vi.mocked(mockWorkspace.exists).mockImplementation(async (p) => {
				if (p.endsWith("package.json")) return true;
				if (p.endsWith("pnpm-workspace.yaml")) return false;
				return false;
			});

			vi.mocked(mockWorkspace.readFile).mockImplementation(async (p) => {
				if (p.endsWith("package.json")) {
					return JSON.stringify({ name: "test-pkg" });
				}
				return "";
			});

			await executor.execute(plan);

			// pnpm 11+ ignores package.json#pnpm settings; do not mutate package.json
			expect(mockWorkspace.writeFile).not.toHaveBeenCalledWith(
				expect.stringContaining("package.json"),
				expect.any(String),
			);

			// Should create pnpm-workspace.yaml with allowBuilds
			expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.stringContaining("allowBuilds:\n  esbuild: true"),
			);
		});

		it("should not configure pnpm whitelisting when packageManager is not pnpm", async () => {
			const plan: ScaffoldingPlan = {
				...defaultPlan,
				install: { packageManager: "npm", dependencies: [] },
			};

			vi.mocked(mockWorkspace.exists).mockResolvedValue(true);
			vi.mocked(mockWorkspace.readFile).mockResolvedValue(
				JSON.stringify({ name: "test-pkg" }),
			);

			await executor.execute(plan);

			// Should not write to package.json for npm
			expect(mockWorkspace.writeFile).not.toHaveBeenCalledWith(
				expect.stringContaining("package.json"),
				expect.any(String),
			);

			// Should not write to pnpm-workspace.yaml
			expect(mockWorkspace.writeFile).not.toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.any(String),
			);
		});

		it("should update existing pnpm-workspace.yaml containing allowBuilds", async () => {
			const plan: ScaffoldingPlan = {
				...defaultPlan,
				install: { packageManager: "pnpm", dependencies: [] },
			};

			vi.mocked(mockWorkspace.exists).mockImplementation(async (p) => {
				if (p.endsWith("package.json")) return false;
				if (p.endsWith("pnpm-workspace.yaml")) return true;
				return false;
			});

			vi.mocked(mockWorkspace.readFile).mockImplementation(async (p) => {
				if (p.endsWith("pnpm-workspace.yaml")) {
					return "allowBuilds:\n  foo: true\n";
				}
				return "";
			});

			await executor.execute(plan);

			expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.stringContaining("esbuild: true"),
			);
			expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.stringContaining("foo: true"),
			);
		});

		it("should override existing esbuild: false to true", async () => {
			const plan: ScaffoldingPlan = {
				...defaultPlan,
				install: { packageManager: "pnpm", dependencies: [] },
			};

			vi.mocked(mockWorkspace.exists).mockImplementation(async (p) => {
				if (p.endsWith("package.json")) return false;
				if (p.endsWith("pnpm-workspace.yaml")) return true;
				return false;
			});

			vi.mocked(mockWorkspace.readFile).mockImplementation(async (p) => {
				if (p.endsWith("pnpm-workspace.yaml")) {
					return "allowBuilds:\n  esbuild: false\n";
				}
				return "";
			});

			await executor.execute(plan);

			expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.stringContaining("esbuild: true"),
			);
		});

		it("should support existing quoted keys, comments, and allowBuilds: ~ in pnpm-workspace.yaml", async () => {
			const plan: ScaffoldingPlan = {
				...defaultPlan,
				install: { packageManager: "pnpm", dependencies: [] },
			};

			vi.mocked(mockWorkspace.exists).mockImplementation(async (p) => {
				if (p.endsWith("package.json")) return false;
				if (p.endsWith("pnpm-workspace.yaml")) return true;
				return false;
			});

			vi.mocked(mockWorkspace.readFile).mockImplementation(async (p) => {
				if (p.endsWith("pnpm-workspace.yaml")) {
					return "# Some comments\nallowBuilds: ~\n";
				}
				return "";
			});

			await executor.execute(plan);

			expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.stringContaining("esbuild: true"),
			);
			expect(mockWorkspace.writeFile).toHaveBeenCalledWith(
				expect.stringContaining("pnpm-workspace.yaml"),
				expect.stringContaining("# Some comments"),
			);
		});
	});
});
