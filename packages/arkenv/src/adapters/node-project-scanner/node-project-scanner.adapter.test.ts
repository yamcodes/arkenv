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

		it.each(["^7.0.2", "~7.1.2", "^6", ">=6.0.0"])(
			"relies on the TypeScript %s defaults",
			async (typescript) => {
				expect(
					await check(typescript, { "tsconfig.json": { compilerOptions: {} } }),
				).toEqual({ failed: [], status: "strict" });
			},
		);

		it.each(["^5", ">=5.1.0", "^5 || ^6", "latest"])(
			"requires both options on TypeScript %s",
			async (typescript) => {
				expect(
					await check(typescript, { "tsconfig.json": { compilerOptions: {} } }),
				).toEqual({
					failed: ["TypeScript Strict Mode", "TypeScript moduleResolution"],
					status: "not_strict",
				});
			},
		);

		// Bun runs TypeScript itself, so its templates don't always list it.
		it("accepts a new Hono app on Bun, which doesn't list TypeScript", async () => {
			expect(
				await check(undefined, {
					"tsconfig.json": {
						compilerOptions: {
							strict: true,
							types: ["bun"],
							jsx: "react-jsx",
							jsxImportSource: "hono/jsx",
						},
					},
				}),
			).toEqual({ failed: [], status: "strict" });
		});

		it("still requires strict when TypeScript isn't listed", async () => {
			expect(
				await check(undefined, { "tsconfig.json": { compilerOptions: {} } }),
			).toEqual({ failed: ["TypeScript Strict Mode"], status: "not_strict" });
		});

		it("refuses an explicit unsupported moduleResolution when TypeScript isn't listed", async () => {
			for (const moduleResolution of ["node", "classic"]) {
				expect
					.soft(
						await check(undefined, {
							"tsconfig.json": {
								compilerOptions: { strict: true, moduleResolution },
							},
						}),
						moduleResolution,
					)
					.toEqual({
						failed: ["TypeScript moduleResolution"],
						status: "strict",
					});
			}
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

		it.each(["^5", "^7.0.0"])(
			"accepts Node module modes on TypeScript %s",
			async (typescript) => {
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
			},
		);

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

		it.each(["dependencies", "devDependencies"])(
			"reads an exact version from %s",
			async (field) => {
				await writeJson("package.json", { [field]: { next: "14.2.4" } });
				expect(await scanner.getDependencyVersion("next", tempDir)).toBe(
					"14.2.4",
				);
			},
		);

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

		it("doesn't detect vite in an app that only tests with it", async () => {
			await fsp.writeFile(
				path.join(tempDir, "package.json"),
				JSON.stringify({
					devDependencies: { vite: "^8.0.0", vitest: "^5.1.2" },
				}),
			);
			await fsp.writeFile(path.join(tempDir, "vitest.config.ts"), "");
			expect(await scanner.detectFramework(tempDir)).toBe("vanilla");
		});

		// The `vanilla-ts` template of create-vite has no Vite config.
		it.each(["index.html", "vite.config.mts"])(
			"detects vite from the dependency and %s",
			async (file) => {
				await fsp.writeFile(
					path.join(tempDir, "package.json"),
					JSON.stringify({ devDependencies: { vite: "^8.0.0" } }),
				);
				await fsp.writeFile(path.join(tempDir, file), "");
				expect(await scanner.detectFramework(tempDir)).toBe("vite");
			},
		);

		describe("with Cloudflare's Vite plugin", () => {
			const viteTypes = {
				path: "tsconfig.json",
				compilerOptions: { types: ["vite/client"] },
			};

			async function writeWorker(viteConfig: string) {
				await fsp.writeFile(
					path.join(tempDir, "package.json"),
					JSON.stringify({
						devDependencies: {
							"@cloudflare/vite-plugin": "^2.2.3",
							vite: "^8.3.0",
						},
					}),
				);
				await fsp.writeFile(path.join(tempDir, "vite.config.ts"), viteConfig);
			}

			const workerConfig = `import { resolve } from "node:path";
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [cloudflare()] })
`;

			it("doesn't detect vite in a Worker without a frontend", async () => {
				await writeWorker(workerConfig);

				expect(await scanner.detectFramework(tempDir)).toBe("vanilla");
				expect(await scanner.detectFramework(tempDir, viteTypes)).toBe(
					"vanilla",
				);
			});

			it("detects vite in a Worker with an index.html", async () => {
				await writeWorker(workerConfig);
				await fsp.writeFile(path.join(tempDir, "index.html"), "");

				expect(await scanner.detectFramework(tempDir)).toBe("vite");
			});

			// React Router apps have a frontend, but no index.html.
			it("detects vite in a Worker that uses other Vite plugins", async () => {
				await writeWorker(`import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [cloudflare(), reactRouter()] });
`);

				expect(await scanner.detectFramework(tempDir)).toBe("vite");
			});
		});

		describe("with Nitro's Vite plugin", () => {
			async function writeNitro(options = "") {
				await fsp.writeFile(
					path.join(tempDir, "package.json"),
					JSON.stringify({
						dependencies: { nitro: "^3.0.0" },
						devDependencies: { vite: "^8.4.6", vitest: "^5.1.2" },
					}),
				);
				await fsp.writeFile(
					path.join(tempDir, "vite.config.ts"),
					`import { defineConfig } from "vite";
import { nitro } from "nitro/vite";

export default defineConfig({ plugins: [nitro()], ${options} });
`,
				);
			}

			it("doesn't detect vite in an API server", async () => {
				await writeNitro();

				expect(await scanner.detectFramework(tempDir)).toBe("vanilla");
			});

			it.each([
				"index.html",
				"server/index.html",
				"entry-server.js",
				"app/entry-server.ts",
				"src/entry-server.tsx",
			])("detects vite in an app with %s", async (file) => {
				await writeNitro();
				await fsp.mkdir(path.dirname(path.join(tempDir, file)), {
					recursive: true,
				});
				await fsp.writeFile(path.join(tempDir, file), "");

				expect(await scanner.detectFramework(tempDir)).toBe("vite");
			});

			it.each([
				`client: { build: { rollupOptions: { input: "./web/main.ts" } } }`,
				`"ssr": { build: { rollupOptions: { output: {}, input: "./web/main.ts" } } }`,
			])(
				"detects vite in an app with %s in its environments",
				async (entry) => {
					await writeNitro(`environments: { ${entry} }`);

					expect(await scanner.detectFramework(tempDir)).toBe("vite");
				},
			);

			it("doesn't take the server's own input for a frontend", async () => {
				await writeNitro(
					`ssr: { noExternal: true }, build: { rollupOptions: { input: "./server.ts" } }`,
				);

				expect(await scanner.detectFramework(tempDir)).toBe("vanilla");
			});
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

		// vinext runs Next.js apps on Vite. Its new apps don't have `next`.
		it.each([{ vinext: "^1.4.9" }, { vinext: "^1.4.9", next: "^16.5.3" }])(
			"detects nextjs in a vinext app with %o",
			async (dependencies) => {
				await fsp.writeFile(
					path.join(tempDir, "package.json"),
					JSON.stringify({ dependencies, devDependencies: { vite: "^8.4.6" } }),
				);
				await fsp.writeFile(
					path.join(tempDir, "vite.config.ts"),
					`import vinext from "vinext";`,
				);

				expect(await scanner.detectFramework(tempDir)).toBe("nextjs");
				expect(
					await scanner.detectFramework(tempDir, {
						path: "tsconfig.json",
						compilerOptions: { types: ["vinext/types", "vite/client"] },
					}),
				).toBe("nextjs");
			},
		);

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

		it.each([
			["rsbuild", ["rsbuild.config.ts"]],
			["vite", ["vite.config.ts"]],
			["vite", ["vite.config.ts", "rsbuild.config.ts"]],
		])(
			"detects %s in a TanStack Start app with %j",
			async (expected, configs) => {
				await fsp.writeFile(
					path.join(tempDir, "package.json"),
					JSON.stringify({
						dependencies: { "@tanstack/react-start": "^1.170.3" },
						devDependencies: { "@rsbuild/core": "^2.1.13" },
					}),
				);
				for (const config of configs) {
					await fsp.writeFile(path.join(tempDir, config), "");
				}
				expect(await scanner.detectFramework(tempDir)).toBe(expected);
				// An app that moved from Vite can still list Vite's types.
				expect(
					await scanner.detectFramework(tempDir, {
						path: "tsconfig.json",
						compilerOptions: { types: ["vite/client"] },
					}),
				).toBe(expected);
			},
		);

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

		it("ignores Bun APIs that are only mentioned in comments", async () => {
			await fsp.writeFile(
				path.join(tempDir, "server.ts"),
				"// Bundle with Bun.build later\n/* or\nBun.build */\nBun.serve({});",
			);

			expect(await scanner.detectBunFeatures(tempDir)).toEqual(["serve"]);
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
		])(
			"passes when typescript %s allows a supported version",
			async (range) => {
				expect(await checkTypescript(range)).toBe("pass");
			},
		);

		it.each([
			"4.9.5",
			"^4.9.0",
			"5.0.4",
			"~5.0",
			"~5.0.0",
			"<=5.0.0",
			">=4.7 <5.1",
			"^3 || ^4",
		])(
			"fails when typescript %s only allows unsupported versions",
			async (range) => {
				expect(await checkTypescript(range)).toBe("fail");
			},
		);

		it.each(["latest", "catalog:", "workspace:*", "npm:typescript@^5"])(
			"warns when typescript %s isn't a version range",
			async (specifier) => {
				expect(await checkTypescript(specifier)).toBe("warn");
			},
		);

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

		it("suggests ./src/env.ts if rootDir is the project directory", async () => {
			const tsConfig = {
				path: path.join(tempDir, "tsconfig.json"),
				compilerOptions: { rootDir: tempDir },
			};
			expect(await scanner.suggestDefaultEnvPath(tempDir, tsConfig)).toBe(
				"./env.ts",
			);

			await fsp.mkdir(path.join(tempDir, "src"));
			expect(await scanner.suggestDefaultEnvPath(tempDir, tsConfig)).toBe(
				"./src/env.ts",
			);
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
});
