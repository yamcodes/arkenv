import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/shared/errors";
import type {
	LoggerPort,
	ProjectScannerPort,
	PromptPort,
	WorkspacePort,
} from "@/shared/ports";
import { InitUseCase } from "./init";

describe("InitUseCase", () => {
	let logger: LoggerPort;
	let workspace: WorkspacePort;
	let prompt: PromptPort;
	let scanner: ProjectScannerPort;
	let useCase: InitUseCase;

	beforeEach(() => {
		logger = {
			info: vi.fn(),
			warn: vi.fn(),
			error: vi.fn(),
			fatal: vi.fn(),
			refuse: vi.fn(),
			step: vi.fn(),
			success: vi.fn(),
			cancel: vi.fn(),
			note: vi.fn(),
			finish: vi.fn(),
			spinner: vi.fn().mockReturnValue({
				start: vi.fn(),
				stop: vi.fn(),
			}),
			interactiveStdout: vi.fn(),
		} as unknown as LoggerPort;

		workspace = {
			exists: vi.fn().mockImplementation(async (p: string) => {
				if (p.endsWith(".ts") || p.endsWith(".json") || p.endsWith(".yaml")) {
					return false;
				}
				return true;
			}),
			readFile: vi.fn(),
			writeFile: vi.fn(),
			mkdir: vi.fn(),
			execute: vi.fn(),
		} as unknown as WorkspacePort;

		prompt = {
			confirm: vi.fn(),
			runWizard: vi.fn(),
		} as unknown as PromptPort;

		scanner = {
			hasPackageJson: vi.fn().mockResolvedValue(true),
			isEmptyDirectory: vi.fn().mockResolvedValue(false),
			checkRequirements: vi.fn().mockResolvedValue([]),
			checkTsConfig: vi.fn().mockResolvedValue({ status: "strict" }),
			detectFramework: vi.fn().mockResolvedValue("vanilla"),
			getDependencyVersion: vi.fn().mockResolvedValue(null),
			suggestDefaultEnvPath: vi.fn().mockResolvedValue("./env.ts"),
			getEnvExampleKeys: vi.fn().mockResolvedValue(null),
			detectPackageManager: vi
				.fn()
				.mockResolvedValue({ packageManager: "pnpm" }),
			hasSkill: vi.fn().mockResolvedValue(false),
			checkGitStatus: vi.fn().mockResolvedValue({ status: "clean" }),
		} as unknown as ProjectScannerPort;

		const registry = {
			fetchRegistry: vi.fn().mockResolvedValue({
				examples: [
					{
						id: "basic",
						name: "Basic",
						description: "A minimal ArkEnv setup in Node.js",
						framework: "vanilla",
					},
				],
			}),
		};

		useCase = new InitUseCase(logger, workspace, prompt, scanner, registry);
	});

	it("should enter new project flow if no package.json and empty directory", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(true);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: "my-project",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result.mode).toBe("new");
		expect(prompt.runWizard).toHaveBeenCalledWith(
			expect.objectContaining({
				mode: "new",
				examples: expect.any(Array),
			}),
			false,
		);
	});

	it.each([
		["nub/0.9.3 npm/? node/v22.0.0 linux x64", "nub"],
		["npm/10.9.9 node/v22.0.0 linux x64", "npm"],
		["", "npm"],
	])(
		"installs a new project with the package manager in user agent '%s'",
		async (userAgent, expected) => {
			vi.stubEnv("npm_config_user_agent", userAgent);
			vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
			vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(true);
			vi.mocked(prompt.runWizard).mockResolvedValue({
				mode: "new",
				example: "basic",
				name: "my-project",
				path: "./src/env.ts",
				validator: "arktype",
				framework: "vanilla",
				language: "ts",
			});

			const result = await (useCase as any).collect({
				isYes: true,
				isForce: false,
				isQuiet: false,
				isAgent: false,
			});
			vi.unstubAllEnvs();

			expect(result.packageManager).toBe(expected);
		},
	);

	it("collects the next and arktype versions for Next.js apps using ArkType", async () => {
		const versions: Record<string, string> = {
			next: "14.2.4",
			arktype: "^2.1.0",
		};
		vi.mocked(scanner.getDependencyVersion).mockImplementation(
			async (name) => versions[name] ?? null,
		);
		const options = {
			mode: "existing",
			path: "./env.ts",
			validator: "arktype",
			framework: "nextjs",
			language: "ts",
			overwriteEnvSchemaFile: true,
		} as const;
		const input = {
			isYes: true,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		};

		vi.mocked(prompt.runWizard).mockResolvedValue({ ...options });
		const arktype = await (useCase as any).collect(input);
		expect(arktype.nextVersion).toBe("14.2.4");
		expect(arktype.arktypeVersion).toBe("^2.1.0");

		vi.mocked(prompt.runWizard).mockResolvedValue({
			...options,
			validator: "zod",
		});
		const zod = await (useCase as any).collect(input);
		expect(zod).not.toHaveProperty("nextVersion");
		expect(zod).not.toHaveProperty("arktypeVersion");
	});

	it("should error if no package.json and not empty directory and not forced", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(false);

		const result = await (useCase as any).collect({
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result).toBeNull();
		expect(logger.error).toHaveBeenCalledWith(
			expect.stringContaining("Directory is not empty and no"),
		);
		expect(logger.info).toHaveBeenCalledWith(
			expect.stringContaining("--force"),
		);
		expect(logger.refuse).toHaveBeenCalledWith(
			expect.objectContaining({
				code: ERROR_CODES.NON_EMPTY_DIR,
				nextActions: [
					expect.objectContaining({
						kind: "run-command",
						command: "{bin} init --force",
					}),
				],
			}),
			"init",
		);
	});

	it("should bypass empty check and enter new project flow if no package.json, not empty directory, and isForce is true", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(false);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: "my-project",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: false,
			isForce: true,
			isQuiet: false,
			isAgent: false,
		});

		expect(result.mode).toBe("new");
	});

	it("should force new project flow if --example is passed even in non-empty directory", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(false);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: "my-project",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
			example: "basic",
		});

		expect(result).not.toBeNull();
		expect(result.mode).toBe("new");
		expect(prompt.runWizard).toHaveBeenCalledWith(
			expect.objectContaining({ mode: "new", example: "basic" }),
			false,
		);
	});

	it("should force new project flow if --example is passed even when package.json exists", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(true);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(false);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: "my-project",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
			example: "basic",
		});

		expect(result).not.toBeNull();
		expect(result.mode).toBe("new");
		// collectExistingProject should never have been called (no requirement checks)
		expect(scanner.checkRequirements).not.toHaveBeenCalled();
	});

	it("should abort with non-empty error when --example and project-name '.' are used in a non-empty directory", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(false);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: ".",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: false,
			isAgent: false,
			example: "basic",
			name: ".",
		});

		expect(result).toBeNull();
		expect(logger.error).toHaveBeenCalledWith(
			expect.stringContaining("Cannot scaffold into"),
		);
		expect(logger.refuse).toHaveBeenCalledWith(
			expect.objectContaining({
				code: ERROR_CODES.NON_EMPTY_DIR,
				nextActions: [
					expect.objectContaining({
						kind: "run-command",
						command: "{bin} init --force",
					}),
				],
			}),
			"init",
		);
	});

	it("should allow scaffolding when --example, project-name '.', and --force are used in a non-empty directory", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(false);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: ".",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: true,
			isQuiet: false,
			isAgent: false,
			example: "basic",
			name: ".",
		});

		expect(result).not.toBeNull();
		expect(result.mode).toBe("new");
		expect(logger.error).not.toHaveBeenCalled();
	});

	it("should exit early if requirements fail", async () => {
		vi.mocked(scanner.checkRequirements).mockResolvedValue([
			{
				status: "fail",
				requirement: "Node.js Version",
				message: "Node.js version must be >= 22.0.0",
				current: "20.0.0",
				expected: ">= 22.0.0",
			},
		]);

		const result = await useCase.execute({
			isYes: true,
			isForce: false,
			isQuiet: true,
			isAgent: false,
		});

		expect(result).toBe(false);
		expect(logger.error).toHaveBeenCalledWith(
			"Technical requirements not met:",
		);
		expect(logger.info).toHaveBeenCalledWith(
			"Use --force to bypass these checks.",
		);
		expect(logger.refuse).toHaveBeenCalledWith(
			expect.objectContaining({
				code: ERROR_CODES.REQUIREMENTS_NOT_MET,
				message: "Technical requirements not met.",
				nextActions: [
					expect.objectContaining({
						kind: "run-command",
						command: "{bin} init --force",
					}),
				],
				details: {
					requirements: [
						{
							requirement: "Node.js Version",
							message: "Node.js version must be >= 22.0.0",
							current: "20.0.0",
							expected: ">= 22.0.0",
						},
					],
				},
			}),
			"init",
		);
	});

	it("should continue if requirements fail but --force is used", async () => {
		vi.mocked(scanner.checkRequirements).mockResolvedValue([
			{
				status: "fail",
				requirement: "Node.js Version",
				message: "Node.js version must be >= 22.0.0",
			},
		]);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: true,
			isQuiet: true,
			isAgent: false,
		});

		expect(result).not.toBeNull();
		expect(logger.warn).toHaveBeenCalledWith(
			"Technical requirements not met, but continuing due to --force flag.",
		);
		expect(logger.refuse).not.toHaveBeenCalled();
	});

	it("does not read .env contents when collecting an existing project", async () => {
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});
		vi.mocked(workspace.readFile).mockResolvedValue(
			"SECRET=should-not-be-read\n",
		);

		await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: true,
			isAgent: false,
		});

		const envReads = vi
			.mocked(workspace.readFile)
			.mock.calls.filter(
				([filePath]) => path.basename(String(filePath)) === ".env",
			);
		expect(envReads).toHaveLength(0);
	});

	it("should display warnings if requirements have warnings", async () => {
		vi.mocked(scanner.checkRequirements).mockResolvedValue([
			{
				status: "warn",
				requirement: "package.json",
				message: "package.json not found",
			},
		]);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: true,
			isAgent: false,
		});

		expect(logger.warn).toHaveBeenCalledWith(
			"package.json: package.json not found",
		);
	});

	it("should resolve target directory to subdirectory when project-name positional argument is provided", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(true);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			name: "my-project",
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result.cwd).toContain("my-project");
		expect(scanner.hasPackageJson).toHaveBeenCalledWith(
			expect.stringContaining("my-project"),
		);
		expect(scanner.checkTsConfig).toHaveBeenCalledWith(
			expect.stringContaining("my-project"),
		);
	});

	it("should resolve target directory to process.cwd() when project-name is '.'", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(true);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			name: ".",
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result.cwd).toBe(process.cwd());
		expect(scanner.hasPackageJson).toHaveBeenCalledWith(process.cwd());
	});

	it("should resolve target directory to process.cwd() and normalize input name to '.' when project-name resolves to current directory", async () => {
		vi.mocked(scanner.hasPackageJson).mockResolvedValue(false);
		vi.mocked(scanner.isEmptyDirectory).mockResolvedValue(true);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			mode: "new",
			example: "basic",
			name: ".",
			path: "./src/env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			name: "./",
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result.cwd).toBe(process.cwd());
		expect(prompt.runWizard).toHaveBeenCalledWith(
			expect.objectContaining({
				mode: "new",
				name: ".",
			}),
			false,
		);
	});

	it("should error when git working tree is dirty and --force is not set", async () => {
		vi.mocked(scanner.checkGitStatus).mockResolvedValue({
			status: "dirty",
		});

		const result = await (useCase as any).collect({
			isYes: false,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result).toBeNull();
		expect(logger.error).toHaveBeenCalledWith(
			expect.stringContaining("Git working tree is not clean"),
		);
		expect(logger.refuse).toHaveBeenCalledWith(
			expect.objectContaining({
				code: ERROR_CODES.GIT_TREE_DIRTY,
				message: "Git working tree is not clean.",
				nextActions: [
					expect.objectContaining({
						kind: "run-command",
						command: "{bin} init --force",
					}),
				],
			}),
			"init",
		);
	});

	it("should continue with a warning when git working tree is dirty and --force is set", async () => {
		vi.mocked(scanner.checkGitStatus).mockResolvedValue({
			status: "dirty",
		});
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: true,
			isQuiet: true,
			isAgent: false,
		});

		expect(result).not.toBeNull();
		expect(logger.warn).toHaveBeenCalledWith(
			expect.stringContaining("Git working tree is not clean"),
		);
		expect(logger.refuse).not.toHaveBeenCalled();
	});

	it("should proceed normally when git status is not_a_repo", async () => {
		vi.mocked(scanner.checkGitStatus).mockResolvedValue({
			status: "not_a_repo",
		});
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: true,
			isAgent: false,
		});

		expect(result).not.toBeNull();
	});

	it("should proceed normally when git working tree is clean", async () => {
		vi.mocked(scanner.checkGitStatus).mockResolvedValue({
			status: "clean",
		});
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: true,
			isAgent: false,
		});

		expect(result).not.toBeNull();
	});

	it("should warn and proceed when git status is unknown", async () => {
		vi.mocked(scanner.checkGitStatus).mockResolvedValue({
			status: "unknown",
		});
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: true,
			isAgent: false,
		});

		expect(result).not.toBeNull();
		expect(logger.warn).toHaveBeenCalledWith(
			expect.stringContaining("could not be determined"),
		);
	});

	it.each([
		{ isYes: false, isAgent: false, label: "interactive" },
		{ isYes: true, isAgent: false, label: "--yes" },
		{ isYes: false, isAgent: true, label: "--agent" },
	])(
		"does not prompt to install the skill ($label)",
		async ({ isYes, isAgent }) => {
			vi.mocked(scanner.hasSkill).mockResolvedValue(false);
			vi.mocked(prompt.runWizard).mockResolvedValue({
				path: "./env.ts",
				validator: "arktype",
				framework: "vanilla",
				language: "ts",
			});

			const result = await (useCase as any).collect({
				isYes,
				isForce: false,
				isQuiet: isAgent,
				isAgent,
			});

			expect(result).not.toBeNull();
			expect(result.options.skillDetected).toBe(false);
			expect(result.options).not.toHaveProperty("installSkill");
			expect(prompt.confirm).not.toHaveBeenCalledWith(
				expect.stringContaining("agent skill"),
				expect.anything(),
				expect.anything(),
			);
		},
	);

	describe("when the project's package manager can't install", () => {
		const input = {
			isYes: true,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		};

		beforeEach(() => {
			vi.mocked(scanner.hasPackageJson).mockResolvedValue(true);
			vi.mocked(prompt.runWizard).mockResolvedValue({
				mode: "existing",
				path: "./src/env.ts",
				validator: "arktype",
				framework: "vanilla",
				language: "ts",
			});
		});

		/** Pretend that pnpm is missing from a pnpm project. */
		function mockMissingPnpm(npmCanInstall: boolean) {
			vi.mocked(scanner.detectPackageManager).mockResolvedValue({
				packageManager: "npm",
				skipped: {
					packageManager: "pnpm",
					reason: "pnpm is not available",
					npmCanInstall,
				},
			});
		}

		it("warns and installs with npm when npm can install", async () => {
			mockMissingPnpm(true);
			const result = await (useCase as any).collect(input);
			expect(result.packageManager).toBe("npm");
			expect(logger.warn).toHaveBeenCalledWith(
				expect.stringContaining("pnpm is not available"),
			);
		});

		it("refuses when npm can't install", async () => {
			mockMissingPnpm(false);
			expect(await (useCase as any).collect(input)).toBeNull();
			expect(logger.refuse).toHaveBeenCalledWith(
				expect.objectContaining({ code: ERROR_CODES.REQUIREMENTS_NOT_MET }),
				"init",
			);
		});

		it("installs with npm anyway when forced", async () => {
			mockMissingPnpm(false);
			const result = await (useCase as any).collect({
				...input,
				isForce: true,
			});
			expect(result.packageManager).toBe("npm");
			expect(logger.refuse).not.toHaveBeenCalled();
		});
	});

	it("records a detected skill without prompting to install it", async () => {
		vi.mocked(scanner.hasSkill).mockResolvedValue(true);
		vi.mocked(prompt.runWizard).mockResolvedValue({
			path: "./env.ts",
			validator: "arktype",
			framework: "vanilla",
			language: "ts",
		});

		const result = await (useCase as any).collect({
			isYes: true,
			isForce: false,
			isQuiet: false,
			isAgent: false,
		});

		expect(result.options.skillDetected).toBe(true);
		expect(result.options).not.toHaveProperty("installSkill");
		expect(prompt.confirm).not.toHaveBeenCalledWith(
			expect.stringContaining("agent skill"),
			expect.anything(),
			expect.anything(),
		);
	});

	describe("version freshness pre-flight check", () => {
		let versionChecker: any;
		let spawner: any;
		let exit: any;
		let originalCI: string | undefined;
		let originalTTY: boolean | undefined;

		beforeEach(() => {
			originalCI = process.env.CI;
			originalTTY = process.stdout.isTTY;
			versionChecker = {
				checkFreshness: vi.fn().mockResolvedValue({ isOutdated: false }),
			};
			spawner = vi.fn().mockResolvedValue(0);
			exit = vi.fn();
		});

		afterEach(() => {
			if (originalCI !== undefined) {
				process.env.CI = originalCI;
			} else {
				delete process.env.CI;
			}
			process.stdout.isTTY = originalTTY as boolean;
		});

		it("prompts to run latest and spawns dlx runner when user confirms", async () => {
			delete process.env.CI;
			process.stdout.isTTY = true;

			versionChecker.checkFreshness.mockResolvedValue({
				isOutdated: true,
				latestVersion: "1.0.0-alpha.18",
				distTag: "alpha",
			});
			vi.mocked(prompt.confirm).mockResolvedValue(true);

			const customUseCase = new InitUseCase(
				logger,
				workspace,
				prompt,
				scanner,
				undefined,
				versionChecker,
				spawner,
				exit,
			);

			const success = await customUseCase.execute({
				isYes: false,
				isForce: false,
				isQuiet: false,
				isAgent: false,
			});

			expect(versionChecker.checkFreshness).toHaveBeenCalled();
			expect(prompt.confirm).toHaveBeenCalledWith(
				expect.stringContaining("Version 1.0.0-alpha.18 is available"),
				true,
				"Yes (Recommended)",
			);
			expect(spawner).toHaveBeenCalledWith(
				expect.objectContaining({
					packageName: "arkenv",
					args: expect.arrayContaining(["init"]),
					tag: "alpha",
				}),
			);
			expect(exit).toHaveBeenCalledWith(0);
			expect(success).toBe(true);
		});

		it("proceeds with current version when user declines upgrade prompt", async () => {
			delete process.env.CI;
			process.stdout.isTTY = true;

			versionChecker.checkFreshness.mockResolvedValue({
				isOutdated: true,
				latestVersion: "1.0.0-alpha.18",
			});
			vi.mocked(prompt.confirm).mockResolvedValue(false);
			vi.mocked(prompt.runWizard).mockResolvedValue({
				path: "./env.ts",
				validator: "arktype",
				framework: "vanilla",
				language: "ts",
			});

			const customUseCase = new InitUseCase(
				logger,
				workspace,
				prompt,
				scanner,
				undefined,
				versionChecker,
				spawner,
				exit,
			);

			const success = await customUseCase.execute({
				isYes: false,
				isForce: false,
				isQuiet: false,
				isAgent: false,
			});

			expect(versionChecker.checkFreshness).toHaveBeenCalled();
			expect(spawner).not.toHaveBeenCalled();
			expect(exit).not.toHaveBeenCalled();
			expect(success).toBe(true);
		});

		it("cancels operation cleanly when user aborts the prompt", async () => {
			delete process.env.CI;
			process.stdout.isTTY = true;

			versionChecker.checkFreshness.mockResolvedValue({
				isOutdated: true,
				latestVersion: "1.0.0-alpha.18",
			});
			vi.mocked(prompt.confirm).mockResolvedValue(null);

			const customUseCase = new InitUseCase(
				logger,
				workspace,
				prompt,
				scanner,
				undefined,
				versionChecker,
				spawner,
				exit,
			);

			const success = await customUseCase.execute({
				isYes: false,
				isForce: false,
				isQuiet: false,
				isAgent: false,
			});

			expect(logger.cancel).toHaveBeenCalledWith("Operation cancelled.");
			expect(spawner).not.toHaveBeenCalled();
			expect(exit).not.toHaveBeenCalled();
			expect(success).toBe(false);
		});

		it("skips check in CI environment", async () => {
			process.env.CI = "true";

			const customUseCase = new InitUseCase(
				logger,
				workspace,
				prompt,
				scanner,
				undefined,
				versionChecker,
				spawner,
				exit,
			);

			vi.mocked(prompt.runWizard).mockResolvedValue({
				path: "./env.ts",
				validator: "arktype",
				framework: "vanilla",
				language: "ts",
			});

			await customUseCase.execute({
				isYes: false,
				isForce: false,
				isQuiet: false,
				isAgent: false,
			});

			expect(versionChecker.checkFreshness).not.toHaveBeenCalled();
			expect(spawner).not.toHaveBeenCalled();
		});
	});
});
