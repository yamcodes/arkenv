import path from "node:path";
import { shake } from "radashi";
import { describe, expect, it } from "vitest";
import { exampleEnvDefaults } from "./frameworks/example-env-defaults";
import type { CollectedState } from "./plan";
import { createPlan } from "./planner";

describe("Planner", () => {
	const defaultState: CollectedState = {
		mode: "existing",
		cwd: "/test",
		options: {
			validator: "arktype",
			framework: "vanilla",
			path: "env.ts",
			language: "ts",
		},
		detectedFramework: "vanilla",
		packageManager: "pnpm",
		tsConfig: { status: "strict", file: "tsconfig.json" },
		shouldUpdateTsConfig: false,
		existingFiles: ["/test/.env", "/test/.env.example", "/test/.gitignore"],
		isYes: false,
	};

	it("creates a basic plan", () => {
		const plan = createPlan(defaultState);
		expect(plan.files).toHaveLength(1);
		expect(plan.files[0].path).toBe(path.resolve("/test", "env.ts"));
		expect(plan.files[0].action).toBe("create");
		expect(plan.files[0].content).toContain("export");
		// Strict linting and `noUnusedLocals` reject imports the schema never uses.
		expect(plan.files[0].content).not.toContain("{ type }");
		expect(plan.install?.dependencies).toContain("@arkenv/core@1");
		expect(plan.install?.dependencies).toContain("arktype");
	});

	it("plans for vite framework", () => {
		const state: CollectedState = {
			...defaultState,
			options: { ...defaultState.options, framework: "vite" },
			detectedFramework: "vite",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/vite-plugin@1");
		expect(plan.files.some((f) => f.path.endsWith("vite-env.d.ts"))).toBe(
			false,
		);
		expect(plan.bootstrap?.framework).toBe("vite");
	});

	it("plans for rsbuild framework", () => {
		const state: CollectedState = {
			...defaultState,
			options: { ...defaultState.options, framework: "rsbuild" },
			detectedFramework: "rsbuild",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/rsbuild-plugin@1");
		expect(plan.install?.dependencies).toContain("@arkenv/core@1");
		expect(plan.install?.dependencies).toContain("arktype");
		expect(plan.bootstrap?.framework).toBe("rsbuild");
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain('import arkenv from "@arkenv/core";');
	});

	it("plans for nextjs framework", () => {
		const state: CollectedState = {
			...defaultState,
			options: { ...defaultState.options, framework: "nextjs" },
			detectedFramework: "nextjs",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/nextjs@1");
		expect(plan.files.some((f) => f.path.endsWith("env.d.ts"))).toBe(false);
		expect(plan.bootstrap).toBeDefined();
		expect(plan.bootstrap?.framework).toBe("nextjs");
	});

	it("plans for nextjs framework with disableCodegen", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "nextjs",
				disableCodegen: true,
			},
			detectedFramework: "nextjs",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/nextjs@1");
		expect(plan.bootstrap).toBeDefined();
		expect(plan.bootstrap?.disableCodegen).toBe(true);
		expect(plan.metadata.disableCodegen).toBe(true);
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain('import arkenv from "@arkenv/nextjs";');
		expect(envFile?.content).toContain("runtimeEnv:");
	});

	it("plans for nuxt framework", () => {
		const state: CollectedState = {
			...defaultState,
			options: { ...defaultState.options, framework: "nuxt" },
			detectedFramework: "nuxt",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/nuxt@1");
		expect(plan.bootstrap).toBeDefined();
		expect(plan.bootstrap?.framework).toBe("nuxt");
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain('import arkenv from "@arkenv/nuxt";');
		expect(envFile?.content).not.toContain("runtimeEnv:");
	});

	it("plans wrapNextjsConfig as true by default for nextjs", () => {
		const state: CollectedState = {
			...defaultState,
			options: { ...defaultState.options, framework: "nextjs" },
			detectedFramework: "nextjs",
		};
		const plan = createPlan(state);
		expect(plan.bootstrap?.wrapNextjsConfig).toBe(true);
	});

	it("plans wrapNextjsConfig as false when opted out", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "nextjs",
				wrapNextjsConfig: false,
			},
			detectedFramework: "nextjs",
		};
		const plan = createPlan(state);
		expect(plan.bootstrap?.wrapNextjsConfig).toBe(false);
	});

	it("plans for nextjs framework with zod validator", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "nextjs",
				validator: "zod",
			},
			detectedFramework: "nextjs",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/nextjs@1");
		expect(plan.install?.dependencies).toContain("@arkenv/standard@1");
		expect(plan.install?.dependencies).toContain("zod");
		expect(plan.install?.dependencies).not.toContain("arktype");
		expect(plan.install?.dependencies).not.toContain("@arkenv/core@1");
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain('import arkenv from "@/.arkenv"');
		expect(envFile?.content).toContain('import * as z from "zod"');
	});

	it("plans nextjs zod without codegen on the standard entry", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "nextjs",
				validator: "zod",
				disableCodegen: true,
			},
			detectedFramework: "nextjs",
		};
		const plan = createPlan(state);
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain(
			'import arkenv from "@arkenv/nextjs/standard"',
		);
		expect(plan.install?.dependencies).not.toContain("arktype");
	});

	it("plans nuxt zod on the standard entry without arktype", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "nuxt",
				validator: "zod",
			},
			detectedFramework: "nuxt",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/nuxt@1");
		expect(plan.install?.dependencies).toContain("@arkenv/standard@1");
		expect(plan.install?.dependencies).toContain("zod");
		expect(plan.install?.dependencies).not.toContain("arktype");
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain(
			'import arkenv from "@arkenv/nuxt/standard"',
		);
	});

	it("plans vite and rsbuild zod without arktype", () => {
		for (const framework of ["vite", "rsbuild"] as const) {
			const plan = createPlan({
				...defaultState,
				options: { ...defaultState.options, framework, validator: "zod" },
				detectedFramework: framework,
			});
			expect(plan.install?.dependencies).toContain("@arkenv/standard@1");
			expect(plan.install?.dependencies).toContain("zod");
			expect(plan.install?.dependencies).not.toContain("arktype");
			expect(plan.install?.dependencies).not.toContain("@arkenv/core@1");
		}
	});

	it.each([
		"vanilla",
		"vite",
		"nextjs",
		"nuxt",
		"rsbuild",
		"bun-fullstack",
	] as const)("installs the matching engine directly on %s", (framework) => {
		for (const [validator, engine, otherEngine] of [
			["arktype", "@arkenv/core@1", "@arkenv/standard@1"],
			["zod", "@arkenv/standard@1", "@arkenv/core@1"],
			["valibot", "@arkenv/standard@1", "@arkenv/core@1"],
		] as const) {
			const deps = createPlan({
				...defaultState,
				options: { ...defaultState.options, framework, validator },
				detectedFramework: framework,
			}).install?.dependencies;
			expect.soft(deps, validator).toContain(engine);
			expect.soft(deps, validator).toContain(validator);
			expect.soft(deps, validator).not.toContain(otherEngine);
		}
	});

	describe("ArkType version on Next.js", () => {
		const planDependencies = (
			state: Partial<CollectedState>,
			options: Partial<CollectedState["options"]> = {},
		) =>
			createPlan({
				...defaultState,
				...state,
				options: { ...defaultState.options, framework: "nextjs", ...options },
			}).install?.dependencies;

		it.each([
			"13.4.9",
			"13.5.11",
			"14.0.0",
			"14.1.4",
			"14.2.0",
			"14.2.4",
			"14.2.5-canary.1",
		])("installs ArkType 2 on Next.js %s", (nextVersion) => {
			const deps = planDependencies({ nextVersion });
			expect(deps).toContain("arktype@2");
			expect(deps).not.toContain("arktype");
		});

		it.each([
			"14.2.5",
			"14.2.35",
			"15.0.0",
			"16.0.0",
			"^14.2.0",
			"14.2",
			"14",
			"latest",
			"workspace:*",
			undefined,
		])("installs the latest ArkType on Next.js %s", (nextVersion) => {
			const deps = planDependencies(shake({ nextVersion }));
			expect(deps).toContain("arktype");
			expect(deps).not.toContain("arktype@2");
		});

		it.each([
			"2.1.20",
			"^2.1.0",
			"~2.1.0",
			"2",
		])("stays on ArkType 2 when the app has arktype %s", (arktypeVersion) => {
			expect(
				planDependencies({ nextVersion: "14.2.4", arktypeVersion }),
			).toContain("arktype@2");
		});

		it.each([
			"3.0.0",
			"^3.0.0",
			"latest",
			"catalog:",
		])("does not downgrade an app that has arktype %s", (arktypeVersion) => {
			const deps = planDependencies({
				nextVersion: "14.2.4",
				arktypeVersion,
			});
			expect(deps).toContain("arktype");
			expect(deps).not.toContain("arktype@2");
		});

		it("ignores the Next.js version for other validators and frameworks", () => {
			const nextVersion = "14.2.4";
			for (const options of [
				{ validator: "zod" },
				{ validator: "valibot" },
				{ framework: "vite" },
				{ framework: "vanilla" },
			] as const) {
				expect(planDependencies({ nextVersion }, options)).toEqual(
					planDependencies({}, options),
				);
			}
		});
	});

	it.each([
		"vanilla",
		"vite",
		"nextjs",
		"nuxt",
		"rsbuild",
		"bun-fullstack",
	] as const)("leaves NODE_ENV out of the env files on %s", (framework) => {
		for (const envKeys of [undefined, ["NODE_ENV", "PORT"]]) {
			const { files } = createPlan({
				...defaultState,
				existingFiles: [],
				options: shake({ ...defaultState.options, framework, envKeys }),
				detectedFramework: framework,
			});
			for (const name of [".env", ".env.example"]) {
				const file = files.find((f) => path.basename(f.path) === name);
				expect.soft(file?.content, name).toMatch(/^[A-Z_]+=/);
				expect.soft(file?.content, name).not.toContain("NODE_ENV");
			}
		}
	});

	describe.each([
		"vanilla",
		"vite",
		"nextjs",
		"nuxt",
		"rsbuild",
		"bun-fullstack",
	] as const)("variables generated for %s", (framework) => {
		it.each([
			{ validator: "arktype" },
			{ validator: "zod" },
			{ validator: "valibot" },
			{ validator: "arktype", hostPreset: "vercel" },
			{ validator: "arktype", hostPreset: "vercel", envKeys: ["VERCEL"] },
		] as const)("match between the schema and env files with %o", (options) => {
			const { files } = createPlan({
				...defaultState,
				existingFiles: [],
				options: {
					...defaultState.options,
					...options,
					framework,
				} as CollectedState["options"],
				detectedFramework: framework,
			});
			const keysOf = (name: string, pattern: RegExp) => {
				const file = files.find((f) => path.basename(f.path) === name);
				return Array.from(
					file?.content.matchAll(pattern) ?? [],
					([, key]) => key,
				)
					.filter((key) => key !== "NODE_ENV")
					.sort();
			};
			const schemaKeys = keysOf("env.ts", /^\s*([A-Z][A-Z0-9_]*):/gm);

			expect(schemaKeys).not.toHaveLength(0);
			for (const name of [".env", ".env.example"]) {
				expect.soft(keysOf(name, /^([A-Z][A-Z0-9_]*)=/gm)).toEqual(schemaKeys);
			}
		});
	});

	it("leaves NODE_ENV out of the env files of every example", () => {
		for (const [example, defaults] of Object.entries(exampleEnvDefaults)) {
			expect.soft(defaults, example).not.toHaveProperty("NODE_ENV");
		}
	});

	it("does not install arktype for Zod or Valibot", () => {
		const cases = [
			{ framework: "nextjs", validator: "zod" },
			{ framework: "nextjs", validator: "valibot" },
			{ framework: "nuxt", validator: "zod" },
			{ framework: "nuxt", validator: "valibot" },
			{ framework: "vite", validator: "zod" },
			{ framework: "vite", validator: "valibot" },
			{ framework: "rsbuild", validator: "zod" },
			{ framework: "rsbuild", validator: "valibot" },
			{
				framework: "bun-fullstack",
				validator: "zod",
				bunFeatures: ["serve"],
			},
			{
				framework: "bun-fullstack",
				validator: "valibot",
				bunFeatures: ["serve"],
			},
		] satisfies Pick<
			CollectedState["options"],
			"framework" | "validator" | "bunFeatures"
		>[];

		for (const { framework, validator, ...rest } of cases) {
			const plan = createPlan({
				...defaultState,
				options: {
					...defaultState.options,
					framework,
					validator,
					...rest,
				},
				detectedFramework: framework,
			});
			expect
				.soft(
					plan.install?.dependencies,
					`${framework} + ${validator} install list`,
				)
				.not.toContain("arktype");
		}
	});

	it("plans vanilla valibot with the JSON Schema converter peer", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				validator: "valibot",
			},
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/standard@1");
		expect(plan.install?.dependencies).toContain("valibot");
		expect(plan.install?.dependencies).toContain("@valibot/to-json-schema");
		expect(plan.files[0]?.content).toContain(
			'import { arkenv } from "@arkenv/standard/valibot"',
		);
		expect(plan.files[0]?.content).not.toContain("toJsonSchema");
	});

	it("plans for bun-fullstack framework with features", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "bun-fullstack",
				bunFeatures: ["serve"],
			},
			detectedFramework: "bun-fullstack",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).toContain("@arkenv/bun-plugin@1");
		expect(plan.files.some((f) => f.path.endsWith("bun-env.d.ts"))).toBe(false);
		expect(plan.bootstrap?.framework).toBe("bun-fullstack");
		expect(plan.bootstrap?.bunFeatures).toContain("serve");
	});

	it("plans for bun-fullstack framework without features", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "bun-fullstack",
				bunFeatures: [],
			},
			detectedFramework: "bun-fullstack",
		};
		const plan = createPlan(state);
		expect(plan.install?.dependencies).not.toContain("@arkenv/bun-plugin@1");
		expect(plan.files.some((f) => f.path.endsWith("bun-env.d.ts"))).toBe(false);
		expect(plan.bootstrap?.framework).toBe("bun-fullstack");
	});

	it("plans tsconfig update when requested", () => {
		const state: CollectedState = {
			...defaultState,
			tsConfig: { status: "not_strict", file: "tsconfig.json" },
			shouldUpdateTsConfig: true,
		};
		const plan = createPlan(state);
		expect(plan.tsConfig?.action).toBe("strict");
		expect(plan.tsConfig?.path).toBe(path.resolve("/test", "tsconfig.json"));
	});

	it("plans overwrite when file exists and allowed", () => {
		const targetPath = path.resolve("/test", "env.ts");
		const state: CollectedState = {
			...defaultState,
			existingFiles: [targetPath],
			options: { ...defaultState.options, overwriteEnvSchemaFile: true },
		};
		const plan = createPlan(state);
		expect(plan.files[0].action).toBe("overwrite");
	});

	it("plans without type definition files", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "vite",
			},
		};
		const plan = createPlan(state);
		expect(plan.files.some((f) => f.path.endsWith(".d.ts"))).toBe(false);
	});

	it("does not plan a skill install when --yes is set", () => {
		const state: CollectedState = {
			...defaultState,
			isYes: true,
			options: { ...defaultState.options, skillDetected: false },
		};
		const plan = createPlan(state);
		expect(plan).not.toHaveProperty("skill");
		expect(JSON.stringify(plan)).not.toContain("skills add");
		expect(plan.metadata.skillDetected).toBe(false);
	});

	it("normalizes metadata paths", () => {
		const state: CollectedState = {
			...defaultState,
			options: { ...defaultState.options, path: "src/env.ts" },
		};
		const plan = createPlan(state);
		// path.relative will use forward slashes on POSIX, but we want to ensure
		// our normalization handles the output regardless of platform.
		expect(plan.metadata.displayPath).toBe("./src/env.ts");
		expect(plan.metadata.importPath).toBe("./src/env");
	});

	it("sets targetDir to a named subdirectory when name is not '.'", () => {
		const state: CollectedState = {
			...defaultState,
			mode: "new",
			cwd: "/parent",
			options: {
				...defaultState.options,
				mode: "new",
				example: "basic",
				name: "my-app",
				path: "./src/env.ts",
			},
		};
		const plan = createPlan(state);
		expect(plan.clone).toBeDefined();
		expect(plan.clone?.targetDir).toBe(path.join("/parent", "my-app"));
		expect(plan.clone?.targetName).toBe("my-app");
		expect(plan.install?.cwd).toBe(path.join("/parent", "my-app"));
	});

	it("omits targetDir when name is '.' so cloner falls back to cwd", () => {
		const state: CollectedState = {
			...defaultState,
			mode: "new",
			cwd: "/parent",
			options: {
				...defaultState.options,
				mode: "new",
				example: "basic",
				name: ".",
				path: "./src/env.ts",
			},
		};
		const plan = createPlan(state);
		expect(plan.clone).toBeDefined();
		expect(plan.clone?.targetDir).toBeUndefined();
		expect(plan.clone?.targetName).toBe("parent");
		expect(plan.install?.cwd).toBeUndefined();
	});

	it("extracts basename for targetName in new project mode", () => {
		const state: CollectedState = {
			mode: "new",
			cwd: "/test/yo/my-project",
			options: {
				mode: "new",
				example: "basic",
				name: "yo/my-project",
				framework: "vanilla",
				path: "./src/env.ts",
				validator: "arktype",
				language: "ts",
			},
			detectedFramework: "vanilla",
			packageManager: "pnpm",
			tsConfig: { status: "not_found" },
			shouldUpdateTsConfig: false,
			existingFiles: [],
			isYes: false,
		};
		const plan = createPlan(state);
		expect(plan.clone?.targetName).toBe("my-project");
	});

	it("uses @/.arkenv for Next.js codegen regardless of tsconfig path aliases", () => {
		const state: CollectedState = {
			...defaultState,
			cwd: "/test",
			options: {
				...defaultState.options,
				framework: "nextjs",
				path: "src/env.ts",
			},
			tsConfig: {
				status: "strict",
				file: "tsconfig.json",
				parsed: {
					path: "/test/tsconfig.json",
					compilerOptions: {
						paths: {
							"@/*": ["./src/*"],
						},
					},
				},
			},
		};
		const plan = createPlan(state);
		const envFile = plan.files.find((f) => f.path.endsWith("env.ts"));
		expect(envFile?.content).toContain('import arkenv from "@/.arkenv"');
	});

	it("adds .arkenv/ to .gitignore for Next.js when env files are already ignored", () => {
		const state: CollectedState = {
			...defaultState,
			options: {
				...defaultState.options,
				framework: "nextjs",
				gitignoreContent: "node_modules/\n.env\n.env.local\n",
			},
			existingFiles: ["/test/.env", "/test/.env.example", "/test/.gitignore"],
		};
		const plan = createPlan(state);
		const gitignoreFile = plan.files.find(
			(f) => path.basename(f.path) === ".gitignore",
		);
		expect(gitignoreFile).toBeDefined();
		expect(gitignoreFile?.content).toContain(".arkenv/");
	});

	describe("env and env.example generation", () => {
		it("generates .env and .env.example with defaults in new project mode", () => {
			const state: CollectedState = {
				...defaultState,
				mode: "new",
				existingFiles: [],
				options: {
					...defaultState.options,
					mode: "new",
					example: "basic",
					framework: "vanilla",
				},
			};
			const plan = createPlan(state);
			const envFile = plan.files.find((f) => path.basename(f.path) === ".env");
			const envExampleFile = plan.files.find(
				(f) => path.basename(f.path) === ".env.example",
			);

			expect(envFile).toBeDefined();
			expect(envFile?.action).toBe("create");
			expect(envFile?.content).toContain("HOST=localhost");
			expect(envFile?.content).toContain("PORT=3000");

			expect(envExampleFile).toBeDefined();
			expect(envExampleFile?.action).toBe("create");
			expect(envExampleFile?.content).toContain("HOST=localhost");
			expect(envExampleFile?.content).toContain("PORT=3000");
		});

		it("generates .env and .env.example from keys in existing project mode if both are missing", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: [],
				options: {
					...defaultState.options,
					envKeys: ["API_KEY", "PORT"],
					framework: "vanilla",
				},
			};
			const plan = createPlan(state);
			const envFile = plan.files.find((f) => path.basename(f.path) === ".env");
			const envExampleFile = plan.files.find(
				(f) => path.basename(f.path) === ".env.example",
			);

			expect(envFile).toBeDefined();
			expect(envFile?.content).toContain("API_KEY=");
			expect(envFile?.content).toContain("PORT=3000");

			expect(envExampleFile).toBeDefined();
			expect(envExampleFile?.content).toContain("API_KEY=");
			expect(envExampleFile?.content).toContain("PORT=3000");
		});

		it("copies .env.example to .env in existing project mode if .env is missing", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: ["/test/.env.example"],
				options: {
					...defaultState.options,
					envExampleContent: "SUPER_SECRET_KEY=12345\n",
				},
			};
			const plan = createPlan(state);
			const envFile = plan.files.find((f) => path.basename(f.path) === ".env");
			const envExampleFile = plan.files.find(
				(f) => path.basename(f.path) === ".env.example",
			);

			expect(envFile).toBeDefined();
			expect(envFile?.action).toBe("create");
			expect(envFile?.content).toBe("SUPER_SECRET_KEY=12345\n");

			// .env.example already exists, so it shouldn't be planned for creation
			expect(envExampleFile).toBeUndefined();
		});

		it("generates .env.example from detected keys when .env exists and .env.example is missing", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: ["/test/.env"],
				options: {
					...defaultState.options,
					envKeys: ["DATABASE_URL", "API_KEY"],
					framework: "vanilla",
				},
			};
			const plan = createPlan(state);
			const envFile = plan.files.find((f) => path.basename(f.path) === ".env");
			const envExampleFile = plan.files.find(
				(f) => path.basename(f.path) === ".env.example",
			);

			// .env already exists, so it shouldn't be planned for creation
			expect(envFile).toBeUndefined();

			expect(envExampleFile).toBeDefined();
			expect(envExampleFile?.action).toBe("create");
			expect(envExampleFile?.content).toContain("DATABASE_URL=");
			expect(envExampleFile?.content).toContain("API_KEY=");
		});

		describe("gitignore checks", () => {
			it("scaffolds .gitignore if it does not exist in existing project mode", () => {
				const state: CollectedState = {
					...defaultState,
					existingFiles: ["/test/.env", "/test/.env.example"], // only gitignore is missing
				};
				const plan = createPlan(state);
				const gitignoreFile = plan.files.find(
					(f) => path.basename(f.path) === ".gitignore",
				);

				expect(gitignoreFile).toBeDefined();
				expect(gitignoreFile?.action).toBe("create");
				expect(gitignoreFile?.content).toContain(".env");
				expect(gitignoreFile?.content).toContain(".env.local");
			});

			it("appends .env and .env.local to existing .gitignore if not ignored", () => {
				const state: CollectedState = {
					...defaultState,
					existingFiles: [
						"/test/.env",
						"/test/.env.example",
						"/test/.gitignore",
					],
					options: {
						...defaultState.options,
						gitignoreContent: "node_modules/\ndist/\n",
					},
				};
				const plan = createPlan(state);
				const gitignoreFile = plan.files.find(
					(f) => path.basename(f.path) === ".gitignore",
				);

				expect(gitignoreFile).toBeDefined();
				expect(gitignoreFile?.action).toBe("overwrite");
				expect(gitignoreFile?.content).toContain("node_modules/");
				expect(gitignoreFile?.content).toContain(".env");
				expect(gitignoreFile?.content).toContain(".env.local");
			});

			it("does not update .gitignore if both .env and .env.local are ignored", () => {
				const state: CollectedState = {
					...defaultState,
					existingFiles: [
						"/test/.env",
						"/test/.env.example",
						"/test/.gitignore",
					],
					options: {
						...defaultState.options,
						gitignoreContent: "node_modules/\n.env\n.env.local\n",
					},
				};
				const plan = createPlan(state);
				const gitignoreFile = plan.files.find(
					(f) => path.basename(f.path) === ".gitignore",
				);

				expect(gitignoreFile).toBeUndefined();
			});

			it("does not update .gitignore if .env* is already ignored", () => {
				const state: CollectedState = {
					...defaultState,
					existingFiles: [
						"/test/.env",
						"/test/.env.example",
						"/test/.gitignore",
					],
					options: {
						...defaultState.options,
						gitignoreContent: "node_modules/\n.env*\n",
					},
				};
				const plan = createPlan(state);
				const gitignoreFile = plan.files.find(
					(f) => path.basename(f.path) === ".gitignore",
				);

				expect(gitignoreFile).toBeUndefined();
			});
		});
	});

	describe("gitignore check independent matching", () => {
		it("updates gitignore with .env.local if only .env is ignored", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: ["/test/.env", "/test/.env.example", "/test/.gitignore"],
				options: {
					...defaultState.options,
					gitignoreContent: "node_modules/\n.env\n",
				},
			};
			const plan = createPlan(state);
			const gitignoreFile = plan.files.find(
				(f) => path.basename(f.path) === ".gitignore",
			);
			expect(gitignoreFile).toBeDefined();
			expect(gitignoreFile?.content).toContain(".env.local");
			const parts = gitignoreFile?.content.split("\n# Environment variables\n");
			expect(parts?.[1]).toBe(".env.local\n");
		});

		it("updates gitignore with .env if only .env.local is ignored", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: ["/test/.env", "/test/.env.example", "/test/.gitignore"],
				options: {
					...defaultState.options,
					gitignoreContent: "node_modules/\n.env.local\n",
				},
			};
			const plan = createPlan(state);
			const gitignoreFile = plan.files.find(
				(f) => path.basename(f.path) === ".gitignore",
			);
			expect(gitignoreFile).toBeDefined();
			expect(gitignoreFile?.content).toContain(".env\n");
			const parts = gitignoreFile?.content.split("\n# Environment variables\n");
			expect(parts?.[1]).toBe(".env\n");
		});

		it("does not update gitignore if both are matched by wildcard .env*", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: ["/test/.env", "/test/.env.example", "/test/.gitignore"],
				options: {
					...defaultState.options,
					gitignoreContent: "node_modules/\n.env*\n",
				},
			};
			const plan = createPlan(state);
			const gitignoreFile = plan.files.find(
				(f) => path.basename(f.path) === ".gitignore",
			);
			expect(gitignoreFile).toBeUndefined();
		});
	});

	describe("hostPresets planning", () => {
		it("includes hosting preset keys in generated config and .env templates", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: [],
				options: {
					...defaultState.options,
					hostPreset: "vercel",
				},
			};
			const plan = createPlan(state);

			const envTs = plan.files.find((f) => f.path.endsWith("env.ts"));
			const dotenv = plan.files.find((f) => f.path.endsWith(".env"));
			const dotenvExample = plan.files.find((f) =>
				f.path.endsWith(".env.example"),
			);

			expect(envTs).toBeDefined();
			expect(envTs?.content).toContain("VERCEL_URL");
			expect(envTs?.content).toContain("VERCEL_ENV");

			expect(dotenv).toBeDefined();
			expect(dotenv?.content).toContain("VERCEL_ENV=development");
			expect(dotenv?.content).toContain("VERCEL_URL=");

			expect(dotenvExample).toBeDefined();
			expect(dotenvExample?.content).toContain("VERCEL_ENV=development");
			expect(dotenvExample?.content).toContain("VERCEL_URL=");
		});

		it("writes the local Netlify context to the env files", () => {
			const plan = createPlan({
				...defaultState,
				existingFiles: [],
				options: { ...defaultState.options, hostPreset: "netlify" },
			});

			for (const name of [".env", ".env.example"]) {
				const file = plan.files.find((f) => path.basename(f.path) === name);
				expect.soft(file?.content, name).toContain("CONTEXT=dev\n");
			}
		});

		it("includes cloudflare preset keys in generated config and .env templates", () => {
			const state: CollectedState = {
				...defaultState,
				existingFiles: [],
				options: {
					...defaultState.options,
					hostPreset: "cloudflare",
				},
			};
			const plan = createPlan(state);

			const envTs = plan.files.find((f) => f.path.endsWith("env.ts"));
			const dotenv = plan.files.find((f) => f.path.endsWith(".env"));
			const dotenvExample = plan.files.find((f) =>
				f.path.endsWith(".env.example"),
			);

			expect(envTs).toBeDefined();
			expect(envTs?.content).toContain("CF_PAGES");
			expect(envTs?.content).toContain("CF_PAGES_URL");

			expect(dotenv).toBeDefined();
			expect(dotenv?.content).toContain("CF_PAGES=");
			expect(dotenv?.content).toContain("CF_PAGES_URL=");

			expect(dotenvExample).toBeDefined();
			expect(dotenvExample?.content).toContain("CF_PAGES=");
			expect(dotenvExample?.content).toContain("CF_PAGES_URL=");
		});
	});
});
