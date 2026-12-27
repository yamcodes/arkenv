import { execSync } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", async (importOriginal) => {
	const mod = (await importOriginal()) as typeof import("node:child_process");
	return {
		...mod,
		execSync: vi.fn(mod.execSync),
	};
});

import { NodeProjectScannerAdapter } from "./node-project-scanner.adapter";

describe("NodeProjectScannerAdapter", () => {
	let tempDir: string;
	let scanner: NodeProjectScannerAdapter;

	beforeEach(async () => {
		tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "scanner-test-"));
		scanner = new NodeProjectScannerAdapter();
	});

	afterEach(async () => {
		await fsp.rm(tempDir, { recursive: true, force: true });
	});

	describe("env parsing", () => {
		it("should extract keys from a standard .env.example", async () => {
			const content = `
PORT=3000
DATABASE_URL=postgres://localhost:5432/db
# This is a comment
API_KEY=
      `;
			await fsp.writeFile(path.join(tempDir, ".env.example"), content);
			const result = await scanner.getEnvExampleKeys(tempDir);
			expect(result?.keys).toEqual(["PORT", "DATABASE_URL", "API_KEY"]);
			expect(result?.source).toBe(".env.example");
		});

		it("should fall back to scanning project files", async () => {
			await fsp.writeFile(
				path.join(tempDir, "index.ts"),
				`
				const port = process.env.PORT;
				const apiUrl = import.meta.env.VITE_API_URL;
				`,
			);

			const result = await scanner.getEnvExampleKeys(tempDir);
			expect(result?.keys).toEqual(["PORT", "VITE_API_URL"]);
			expect(result?.source).toBe("project");
		});

		it.each([
			".next/server/chunk.js",
			".nuxt/dist/server.js",
			".output/server/index.js",
		])("should ignore build output in %s", async (file) => {
			const output = path.join(tempDir, file);
			await fsp.mkdir(path.dirname(output), { recursive: true });
			await fsp.writeFile(output, "process.env.NEXT_PRIVATE_DEBUG");

			expect(await scanner.getEnvExampleKeys(tempDir)).toBeNull();
		});
	});

	describe("checkTsConfig", () => {
		it("returns not_found when no tsconfig exists", async () => {
			const result = await scanner.checkTsConfig(tempDir);
			expect(result.status).toBe("not_found");
		});

		it("returns strict when tsconfig has strict: true", async () => {
			await fsp.writeFile(
				path.join(tempDir, "tsconfig.json"),
				JSON.stringify({ compilerOptions: { strict: true } }),
			);
			const result = await scanner.checkTsConfig(tempDir);
			expect(result.status).toBe("strict");
		});
	});

	describe("tsconfig requirements of new apps", () => {
		const check = async (
			typescript: string | undefined,
			files: Record<string, unknown>,
		) => {
			const manifest = { devDependencies: { typescript } };
			for (const [name, content] of Object.entries({
				"package.json": manifest,
				...files,
			})) {
				const file = path.join(tempDir, name);
				await fsp.mkdir(path.dirname(file), { recursive: true });
				await fsp.writeFile(file, JSON.stringify(content));
			}
			const results = await scanner.checkRequirements(tempDir);
			return {
				failed: results
					.filter((r) => r.status === "fail")
					.map((r) => r.requirement),
				status: (await scanner.checkTsConfig(tempDir)).status,
			};
		};
		const nuxtRoot = {
			files: [],
			references: [
				{ path: "./.nuxt/tsconfig.app.json" },
				{ path: "./.nuxt/tsconfig.node.json" },
			],
		};

		it.each([
			"^7.0.2",
			"~7.1.2",
			"^6",
			">=6.0.0",
		])("relies on the TypeScript %s defaults", async (typescript) => {
			expect(
				await check(typescript, { "tsconfig.json": { compilerOptions: {} } }),
			).toEqual({ failed: [], status: "strict" });
		});

		it.each([
			"^5",
			">=5.1.0",
			"^5 || ^6",
			"latest",
			undefined,
		])("requires both options on TypeScript %s", async (typescript) => {
			expect(
				await check(typescript, { "tsconfig.json": { compilerOptions: {} } }),
			).toEqual({
				failed: ["TypeScript Strict Mode", "TypeScript moduleResolution"],
				status: "not_strict",
			});
		});

		it("refuses explicit unsupported options on TypeScript 7", async () => {
			expect(
				await check("^7.0.0", {
					"tsconfig.json": {
						compilerOptions: { strict: false, moduleResolution: "classic" },
					},
				}),
			).toEqual({
				failed: ["TypeScript Strict Mode", "TypeScript moduleResolution"],
				status: "not_strict",
			});
		});

		it.each([
			"^5",
			"^7.0.0",
		])("accepts Node module modes on TypeScript %s", async (typescript) => {
			for (const module of ["node16", "node18", "node20", "nodenext"]) {
				expect
					.soft(
						await check(typescript, {
							"tsconfig.json": { compilerOptions: { strict: true, module } },
						}),
						module,
					)
					.toEqual({ failed: [], status: "strict" });
			}
		});

		it("leaves moduleResolution to TypeScript 7 in Node module modes", async () => {
			for (const module of ["node16", "node18", "node20", "nodenext"]) {
				await check("^7.0.0", {
					"tsconfig.json": { compilerOptions: { strict: true, module } },
				});
				const { parsed } = await scanner.checkTsConfig(tempDir);
				expect
					.soft(parsed?.compilerOptions?.moduleResolution, module)
					.toBeUndefined();
			}
		});

		it("keeps the root options when the referenced config is missing", async () => {
			expect(
				await check("^5", {
					"tsconfig.json": {
						...nuxtRoot,
						compilerOptions: { strict: true, moduleResolution: "bundler" },
					},
				}),
			).toEqual({ failed: [], status: "strict" });
		});

		it("reads the referenced app config of a Nuxt app", async () => {
			expect(
				await check(undefined, {
					"tsconfig.json": nuxtRoot,
					".nuxt/tsconfig.app.json": {
						compilerOptions: { strict: true, moduleResolution: "Bundler" },
					},
				}),
			).toEqual({ failed: [], status: "strict" });
		});

		it("refuses a referenced app config that turns strict off", async () => {
			expect(
				await check("^7.0.0", {
					"tsconfig.json": nuxtRoot,
					".nuxt/tsconfig.app.json": {
						compilerOptions: { strict: false, moduleResolution: "Bundler" },
					},
				}),
			).toEqual({
				failed: ["TypeScript Strict Mode"],
				status: "not_strict",
			});
		});
	});

	describe("getDependencyVersion", () => {
		const writeJson = async (file: string, value: unknown) => {
			const target = path.join(tempDir, file);
			await fsp.mkdir(path.dirname(target), { recursive: true });
			await fsp.writeFile(target, JSON.stringify(value));
		};

		it.each([
			"dependencies",
			"devDependencies",
		])("reads an exact version from %s", async (field) => {
			await writeJson("package.json", { [field]: { next: "14.2.4" } });
			expect(await scanner.getDependencyVersion("next", tempDir)).toBe(
				"14.2.4",
			);
		});

		it("prefers an exact declared version over a stale install", async () => {
			await writeJson("package.json", { dependencies: { next: "14.2.35" } });
			await writeJson("node_modules/next/package.json", { version: "14.2.4" });
			expect(await scanner.getDependencyVersion("next", tempDir)).toBe(
				"14.2.35",
			);
		});

		it("resolves a range from a hoisted install", async () => {
			await writeJson("node_modules/next/package.json", { version: "14.2.4" });
			await writeJson("apps/web/package.json", {
				dependencies: { next: "^14.2.0" },
			});
			expect(
				await scanner.getDependencyVersion(
					"next",
					path.join(tempDir, "apps/web"),
				),
			).toBe("14.2.4");
		});

		it("returns the declared range when the installed major is stale", async () => {
			await writeJson("package.json", { dependencies: { arktype: "^3.0.0" } });
			await writeJson("node_modules/arktype/package.json", {
				version: "2.1.20",
			});
			expect(await scanner.getDependencyVersion("arktype", tempDir)).toBe(
				"^3.0.0",
			);
		});

		it("returns the declared range when nothing is installed", async () => {
			await writeJson("package.json", { dependencies: { next: "^14.2.0" } });
			expect(await scanner.getDependencyVersion("next", tempDir)).toBe(
				"^14.2.0",
			);
		});

		it("returns null when the package isn't listed or package.json is unreadable", async () => {
			expect(await scanner.getDependencyVersion("next", tempDir)).toBeNull();
			await writeJson("package.json", { dependencies: {} });
			expect(await scanner.getDependencyVersion("next", tempDir)).toBeNull();
			await fsp.writeFile(path.join(tempDir, "package.json"), "{");
			expect(await scanner.getDependencyVersion("next", tempDir)).toBeNull();
		});
	});

	describe("detectFramework", () => {
		it("defaults to vanilla when no signals are found", async () => {
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("vanilla");
		});

		it("detects vite from vite.config.ts", async () => {
			await fsp.writeFile(path.join(tempDir, "vite.config.ts"), "");
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("vite");
		});

		it("detects framework from tsconfig types", async () => {
			const tsConfig = {
				path: path.join(tempDir, "tsconfig.json"),
				compilerOptions: { types: ["vite/client"] },
			};
			const result = await scanner.detectFramework(tempDir, tsConfig);
			expect(result).toBe("vite");
		});

		it("detects nextjs from package.json dependencies", async () => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({ dependencies: { next: "^14.0.0" } }),
			);
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("nextjs");
		});

		it("detects nextjs from next.config.ts", async () => {
			await fsp.writeFile(path.join(tempDir, "next.config.ts"), "");
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("nextjs");
		});

		it("detects vite from @tanstack/react-start dependencies", async () => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({
					dependencies: { "@tanstack/react-start": "^1.168.0" },
				}),
			);
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("vite");
		});

		it("detects vite from @tanstack/start dependencies", async () => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({ devDependencies: { "@tanstack/start": "^1.168.0" } }),
			);
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("vite");
		});

		it("detects rsbuild from package.json dependencies", async () => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({ dependencies: { "@rsbuild/core": "^1.0.0" } }),
			);
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("rsbuild");
		});

		it("detects rsbuild from rsbuild.config.ts", async () => {
			await fsp.writeFile(path.join(tempDir, "rsbuild.config.ts"), "");
			const result = await scanner.detectFramework(tempDir);
			expect(result).toBe("rsbuild");
		});

		it("detects bun-fullstack from tsconfig types and feature presence", async () => {
			await fsp.writeFile(
				path.join(tempDir, "server.ts"),
				'import { serve } from "bun"; serve({});',
			);
			const tsConfig = {
				path: path.join(tempDir, "tsconfig.json"),
				compilerOptions: { types: ["bun"] },
			};
			const result = await scanner.detectFramework(tempDir, tsConfig);
			expect(result).toBe("bun-fullstack");
		});

		it("detects vanilla even if bun types exist but no features found", async () => {
			const tsConfig = {
				path: path.join(tempDir, "tsconfig.json"),
				compilerOptions: { types: ["bun"] },
			};
			const result = await scanner.detectFramework(tempDir, tsConfig);
			expect(result).toBe("vanilla");
		});
	});

	describe("detectBunFeatures", () => {
		it("detects serve feature from bunfig.toml", async () => {
			await fsp.writeFile(
				path.join(tempDir, "bunfig.toml"),
				"[serve.static]\n",
			);
			const result = await scanner.detectBunFeatures(tempDir);
			expect(result).toContain("serve");
		});

		it("detects serve and build features", async () => {
			await fsp.writeFile(
				path.join(tempDir, "server.ts"),
				'import { serve } from "bun"; serve({});',
			);
			await fsp.writeFile(
				path.join(tempDir, "build.ts"),
				"Bun.build({ entrypoints: [] });",
			);

			const result = await scanner.detectBunFeatures(tempDir);
			expect(result).toContain("serve");
			expect(result).toContain("build");
		});

		it("returns empty array when no bun features are used", async () => {
			await fsp.writeFile(
				path.join(tempDir, "index.ts"),
				"console.log('hello')",
			);
			const result = await scanner.detectBunFeatures(tempDir);
			expect(result).toEqual([]);
		});
	});

	describe("checkRequirements", () => {
		it("passes when all requirements are met", async () => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({ devDependencies: { typescript: "^5.1.0" } }),
			);
			await fsp.writeFile(
				path.join(tempDir, "tsconfig.json"),
				JSON.stringify({
					compilerOptions: { strict: true, moduleResolution: "bundler" },
				}),
			);

			const results = await scanner.checkRequirements(tempDir);
			expect(results.every((r) => r.status === "pass")).toBe(true);
		});

		it("fails when node version is too low", async () => {
			// Mock process.version
			const originalVersion = process.version;
			Object.defineProperty(process, "version", {
				value: "v20.0.0",
				configurable: true,
			});

			try {
				const results = await scanner.checkRequirements(tempDir);
				const nodeCheck = results.find(
					(r) => r.requirement === "Node.js Version",
				);
				expect(nodeCheck?.status).toBe("fail");
			} finally {
				Object.defineProperty(process, "version", {
					value: originalVersion,
					configurable: true,
				});
			}
		});

		it("warns when package.json is missing", async () => {
			const results = await scanner.checkRequirements(tempDir);
			const pkgCheck = results.find((r) => r.requirement === "package.json");
			expect(pkgCheck?.status).toBe("warn");
		});

		const checkTypescript = async (typescript: string) => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({ devDependencies: { typescript } }),
			);
			const results = await scanner.checkRequirements(tempDir);
			return results.find((r) => r.requirement === "TypeScript Version")
				?.status;
		};

		it.each([
			"^5",
			"5",
			"~5",
			"5.x",
			"^5.0.0",
			"^5.1.0",
			"~5.1",
			"5.9.3",
			"^7.0.2",
			"*",
			">=4.7",
			">=5 <7",
			"4.9 - 5.4",
			"^4.9.0 || ^5.0.0",
			"5.2.0-beta",
		])("passes when typescript %s allows a supported version", async (range) => {
			expect(await checkTypescript(range)).toBe("pass");
		});

		it.each([
			"4.9.5",
			"^4.9.0",
			"5.0.4",
			"~5.0",
			"~5.0.0",
			"<=5.0.0",
			">=4.7 <5.1",
			"^3 || ^4",
		])("fails when typescript %s only allows unsupported versions", async (range) => {
			expect(await checkTypescript(range)).toBe("fail");
		});

		it.each([
			"latest",
			"catalog:",
			"workspace:*",
			"npm:typescript@^5",
		])("warns when typescript %s isn't a version range", async (specifier) => {
			expect(await checkTypescript(specifier)).toBe("warn");
		});

		it("fails when strict mode is disabled", async () => {
			await fsp.writeFile(
				path.join(tempDir, "tsconfig.json"),
				JSON.stringify({ compilerOptions: { strict: false } }),
			);
			const results = await scanner.checkRequirements(tempDir);
			const strictCheck = results.find(
				(r) => r.requirement === "TypeScript Strict Mode",
			);
			expect(strictCheck?.status).toBe("fail");
		});

		it("fails when moduleResolution is incompatible", async () => {
			await fsp.writeFile(
				path.join(tempDir, "tsconfig.json"),
				JSON.stringify({ compilerOptions: { moduleResolution: "node" } }),
			);
			const results = await scanner.checkRequirements(tempDir);
			const modResCheck = results.find(
				(r) => r.requirement === "TypeScript moduleResolution",
			);
			expect(modResCheck?.status).toBe("fail");
		});

		it("passes when moduleResolution is implicitly valid", async () => {
			await fsp.writeFile(
				path.join(tempDir, "tsconfig.json"),
				JSON.stringify({ compilerOptions: { module: "node16", strict: true } }),
			);
			const results = await scanner.checkRequirements(tempDir);
			const modResCheck = results.find(
				(r) => r.requirement === "TypeScript moduleResolution",
			);
			expect(modResCheck?.status).toBe("pass");
		});
	});

	describe("suggestDefaultEnvPath", () => {
		it("suggests path based on rootDir in tsconfig", async () => {
			const tsConfig = {
				path: path.join(tempDir, "tsconfig.json"),
				compilerOptions: { rootDir: path.join(tempDir, "lib") },
			};
			const result = await scanner.suggestDefaultEnvPath(tempDir, tsConfig);
			expect(result).toBe("./lib/env.ts");
		});

		it("suggests ./src/env.ts if src directory exists", async () => {
			await fsp.mkdir(path.join(tempDir, "src"));
			const result = await scanner.suggestDefaultEnvPath(tempDir, null);
			expect(result).toBe("./src/env.ts");
		});

		it("fallbacks to ./env.ts if no src exists", async () => {
			const result = await scanner.suggestDefaultEnvPath(tempDir, null);
			expect(result).toBe("./env.ts");
		});
	});

	describe("hasSkill", () => {
		it("returns true if skills-lock.json contains arkenv skill", async () => {
			await fsp.writeFile(
				path.join(tempDir, "skills-lock.json"),
				JSON.stringify({
					skills: {
						arkenv: {
							version: "1.0.0",
						},
					},
				}),
			);
			const result = await scanner.hasSkill(tempDir);
			expect(result).toBe(true);
		});

		it("returns false if skills-lock.json does not contain arkenv skill", async () => {
			await fsp.writeFile(
				path.join(tempDir, "skills-lock.json"),
				JSON.stringify({
					skills: {
						other: {},
					},
				}),
			);
			const result = await scanner.hasSkill(tempDir);
			expect(result).toBe(false);
		});

		it("returns true if skills/arkenv/SKILL.md exists", async () => {
			await fsp.mkdir(path.join(tempDir, "skills", "arkenv"), {
				recursive: true,
			});
			await fsp.writeFile(
				path.join(tempDir, "skills", "arkenv", "SKILL.md"),
				"hello",
			);
			const result = await scanner.hasSkill(tempDir);
			expect(result).toBe(true);
		});

		it("returns true if .agent/skills/arkenv/SKILL.md exists", async () => {
			await fsp.mkdir(path.join(tempDir, ".agent", "skills", "arkenv"), {
				recursive: true,
			});
			await fsp.writeFile(
				path.join(tempDir, ".agent", "skills", "arkenv", "SKILL.md"),
				"hello",
			);
			const result = await scanner.hasSkill(tempDir);
			expect(result).toBe(true);
		});

		it("returns true if .agents/skills/arkenv/SKILL.md exists", async () => {
			await fsp.mkdir(path.join(tempDir, ".agents", "skills", "arkenv"), {
				recursive: true,
			});
			await fsp.writeFile(
				path.join(tempDir, ".agents", "skills", "arkenv", "SKILL.md"),
				"hello",
			);
			const result = await scanner.hasSkill(tempDir);
			expect(result).toBe(true);
		});

		it("returns false if no skill indicators exist", async () => {
			const result = await scanner.hasSkill(tempDir);
			expect(result).toBe(false);
		});
	});

	describe("checkGitStatus", () => {
		it("returns not_a_repo when directory is not a git repository", async () => {
			const result = await scanner.checkGitStatus(tempDir);
			expect(result.status).toBe("not_a_repo");
		});

		it("returns clean when git repository has no changes", async () => {
			execSync("git init", { cwd: tempDir });
			execSync('git config user.email "test@test.com"', { cwd: tempDir });
			execSync('git config user.name "Test"', { cwd: tempDir });
			await fsp.writeFile(path.join(tempDir, "README.md"), "# test");
			execSync("git add .", { cwd: tempDir });
			execSync("git commit -m 'initial'", { cwd: tempDir });

			const result = await scanner.checkGitStatus(tempDir);
			expect(result.status).toBe("clean");
		});

		it("returns not_a_repo when git is not installed (ENOENT)", async () => {
			vi.mocked(execSync).mockImplementationOnce(() => {
				const err = new Error("spawn git ENOENT");
				(err as NodeJS.ErrnoException).code = "ENOENT";
				throw err;
			});
			const result = await scanner.checkGitStatus(tempDir);
			expect(result.status).toBe("not_a_repo");
		});

		it("returns unknown when git returns an unexpected error", async () => {
			vi.mocked(execSync).mockImplementationOnce(() => {
				const err = new Error("git error");
				(err as any).stderr = "fatal: some unexpected error";
				throw err;
			});
			const result = await scanner.checkGitStatus(tempDir);
			expect(result.status).toBe("unknown");
		});

		it("returns dirty when git repository has uncommitted changes", async () => {
			execSync("git init", { cwd: tempDir });
			execSync('git config user.email "test@test.com"', { cwd: tempDir });
			execSync('git config user.name "Test"', { cwd: tempDir });
			await fsp.writeFile(path.join(tempDir, "README.md"), "# test");
			execSync("git add .", { cwd: tempDir });
			execSync("git commit -m 'initial'", { cwd: tempDir });
			await fsp.writeFile(path.join(tempDir, "new-file.txt"), "dirty");

			const result = await scanner.checkGitStatus(tempDir);
			expect(result.status).toBe("dirty");
		});
	});

	describe("detectPackageManager", () => {
		const NPM_AGENT = "npm/10.9.9 node/v22.0.0 linux x64";
		const NUB_AGENT = "nub/0.9.3 npm/? node/v22.0.0 linux x64";

		afterEach(() => {
			vi.unstubAllEnvs();
		});

		/** Write a `package.json` with an optional `packageManager` field. */
		async function writePackageJson(packageManager?: string) {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({ name: "app", packageManager }),
			);
		}

		it.each([
			["pnpm/10.0.0 npm/? node/v22.0.0 linux x64", "pnpm"],
			["yarn/4.0.0 npm/? node/v22.0.0 linux x64", "yarn"],
			["bun/1.3.0 npm/? node/v22.0.0 linux x64", "bun"],
			[NUB_AGENT, "nub"],
			[NPM_AGENT, "npm"],
		])("reads the user agent %s", async (userAgent, expected) => {
			vi.stubEnv("npm_config_user_agent", userAgent);
			expect(await scanner.detectPackageManager(tempDir)).toBe(expected);
		});

		it.each([
			["pnpm@10.0.0", "pnpm"],
			["yarn@4.0.0", "yarn"],
			["bun@1.3.0", "bun"],
			["nub@0.9.3", "nub"],
		])("reads packageManager %s without a user agent", async (field, expected) => {
			vi.stubEnv("npm_config_user_agent", "");
			await writePackageJson(field);
			expect(await scanner.detectPackageManager(tempDir)).toBe(expected);
		});

		it.each([
			["pnpm-lock.yaml", "pnpm"],
			["yarn.lock", "yarn"],
			["bun.lock", "bun"],
			["bun.lockb", "bun"],
			["nub.lock", "nub"],
			["package-lock.json", "npm"],
		])("reads %s without a user agent", async (lockfile, expected) => {
			vi.stubEnv("npm_config_user_agent", "");
			await writePackageJson();
			await fsp.writeFile(path.join(tempDir, lockfile), "");
			expect(await scanner.detectPackageManager(tempDir)).toBe(expected);
		});

		it("uses Nub in a Nub project when the CLI runs through npx", async () => {
			vi.stubEnv("npm_config_user_agent", NPM_AGENT);
			await writePackageJson();
			await fsp.writeFile(path.join(tempDir, "nub.lock"), "");
			expect(await scanner.detectPackageManager(tempDir)).toBe("nub");
		});

		describe("when the CLI runs through npx", () => {
			/** Create empty files, with their directories, inside the project. */
			async function createFiles(...files: string[]) {
				for (const file of files) {
					const filePath = path.join(tempDir, file);
					await fsp.mkdir(path.dirname(filePath), { recursive: true });
					await fsp.writeFile(filePath, "");
				}
			}

			/** Write the `.modules.yaml` that pnpm and Nub leave in `node_modules`. */
			async function writeModulesYaml(content: string) {
				await createFiles("node_modules/.modules.yaml");
				await fsp.writeFile(
					path.join(tempDir, "node_modules/.modules.yaml"),
					content,
				);
			}

			beforeEach(async () => {
				vi.stubEnv("npm_config_user_agent", NPM_AGENT);
				await writePackageJson();
			});

			it("uses pnpm in a project installed with pnpm", async () => {
				await createFiles("pnpm-lock.yaml");
				await writeModulesYaml("packageManager: pnpm@10.28.0");
				expect(await scanner.detectPackageManager(tempDir)).toBe("pnpm");
			});

			it("uses Nub when Nub installed a project that keeps its npm lockfile", async () => {
				await createFiles("package-lock.json");
				await writeModulesYaml('  "packageManager": "nub@0.11.8",');
				expect(await scanner.detectPackageManager(tempDir)).toBe("nub");
			});

			it("uses pnpm in a package of an installed pnpm workspace", async () => {
				await createFiles("pnpm-workspace.yaml", "packages/app/package.json");
				await writeModulesYaml('  "packageManager": "pnpm@12.31.0",');
				expect(
					await scanner.detectPackageManager(
						path.join(tempDir, "packages/app"),
					),
				).toBe("pnpm");
			});

			it.each([
				["a leftover pnpm lockfile", ["pnpm-lock.yaml", "package-lock.json"]],
				["a leftover Yarn lockfile", ["yarn.lock", "package-lock.json"]],
				["a pnpm lockfile and no node_modules", ["pnpm-lock.yaml"]],
			])("keeps npm in a project with %s", async (_, files) => {
				await createFiles(...files);
				expect(await scanner.detectPackageManager(tempDir)).toBe("npm");
			});

			it.each([
				["keeps npm when npm installed after pnpm", 2, 1, "npm"],
				["uses pnpm when pnpm installed after npm", 1, 2, "pnpm"],
			])("%s", async (_, npmTime, pnpmTime, expected) => {
				await createFiles("node_modules/.package-lock.json");
				await writeModulesYaml("packageManager: pnpm@10.28.0");
				const nodeModules = path.join(tempDir, "node_modules");
				await fsp.utimes(
					path.join(nodeModules, ".package-lock.json"),
					npmTime,
					npmTime,
				);
				await fsp.utimes(
					path.join(nodeModules, ".modules.yaml"),
					pnpmTime,
					pnpmTime,
				);
				expect(await scanner.detectPackageManager(tempDir)).toBe(expected);
			});

			it.each([
				["an unrelated parent was installed with pnpm", []],
				[
					"it has its own npm lockfile inside a pnpm workspace",
					["pnpm-workspace.yaml", "app/package-lock.json"],
				],
			])("keeps npm in a project when %s", async (_, files) => {
				await writePackageJson("pnpm@10.0.0");
				await createFiles("app/package.json", ...files);
				await writeModulesYaml("packageManager: pnpm@10.28.0");
				expect(
					await scanner.detectPackageManager(path.join(tempDir, "app")),
				).toBe("npm");
			});
		});
	});
});
