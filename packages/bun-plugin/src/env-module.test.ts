import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ArkEnvError } from "@arkenv/core";
import { SCHEMA_LOAD_TEST_TIMEOUT_MS } from "@repo/log/vitest-timeouts";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	classifyEnvKeys,
	generateClientEnvModule,
	isEnvModuleId,
	isTransformModeCall,
} from "./env-module.js";
import arkenvPlugin from "./index.js";

describe("transform mode helpers", () => {
	it("detects transform-mode calls", () => {
		expect(isTransformModeCall(undefined, undefined)).toBe(true);
		expect(isTransformModeCall({ schemaPath: "src/env.ts" }, undefined)).toBe(
			true,
		);
		expect(
			isTransformModeCall({ clientPrefix: "BUN_PUBLIC_" }, undefined),
		).toBe(true);
		expect(isTransformModeCall({}, undefined)).toBe(true);
		expect(isTransformModeCall({ BUN_PUBLIC_FOO: "string" }, undefined)).toBe(
			false,
		);
		expect(
			isTransformModeCall({ BUN_PUBLIC_FOO: "string" }, { coerce: true }),
		).toBe(false);
		expect(
			isTransformModeCall({ env: { BUN_PUBLIC_FOO: "override" } }, undefined),
		).toBe(false);
		expect(isTransformModeCall({ coerce: true }, undefined)).toBe(false);
	});

	it("classifies flat-layout keys by client prefix", () => {
		const content = `
			export const env = arkenv({
				DATABASE_URL: "string",
				BUN_PUBLIC_API_URL: "string",
				NODE_ENV: "'development' | 'production'",
			});
		`;
		const keys = classifyEnvKeys(content, ["BUN_PUBLIC_"]);
		expect(keys.clientKeys).toContain("BUN_PUBLIC_API_URL");
		expect(keys.sharedKeys).toContain("NODE_ENV");
		expect(keys.serverKeys).toContain("DATABASE_URL");
	});

	it("generates inlined literals and throwing server-key getters", () => {
		const code = generateClientEnvModule(
			{ BUN_PUBLIC_API_URL: "https://api.example.com", BUN_PUBLIC_PORT: 8080 },
			["DATABASE_URL"],
		);

		expect(code).toContain('"BUN_PUBLIC_API_URL": "https://api.example.com"');
		expect(code).toContain('"BUN_PUBLIC_PORT": 8080');
		expect(code).toContain('get ["DATABASE_URL"]()');
		expect(code).toContain(
			"Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)",
		);
		expect(code).not.toContain("error.name");
		expect(code).not.toContain("ArkEnvAccessError");
		expect(code).not.toContain("ArkEnv Error:");
		expect(code).not.toMatch(/import\b.*ArkEnvError/);
		expect(code).not.toContain("arkenv");
		expect(code).not.toContain("arktype");
	});

	it("matches env module ids with query suffixes", () => {
		const schemaPath = "/proj/src/env.ts";
		expect(isEnvModuleId("/proj/src/env.ts", schemaPath)).toBe(true);
		expect(isEnvModuleId("/proj/src/env.ts?t=123", schemaPath)).toBe(true);
		expect(isEnvModuleId("/proj/src/other.ts", schemaPath)).toBe(false);
	});
});

describe("transform mode plugin", {
	timeout: SCHEMA_LOAD_TEST_TIMEOUT_MS,
}, () => {
	const temps: string[] = [];

	afterEach(() => {
		for (const dir of temps.splice(0)) {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("returns a browser-targeted plugin for transform calls", () => {
		const plugin = arkenvPlugin();
		expect(plugin).toHaveProperty("name", "@arkenv/bun-plugin");
		expect(plugin).toHaveProperty("target", "browser");
		expect(plugin).toHaveProperty("setup");
		expect(typeof plugin.setup).toBe("function");
	});

	it("exposes arkenvPlugin as a zero-config browser transform plugin", () => {
		expect(arkenvPlugin).toHaveProperty("name", "@arkenv/bun-plugin");
		expect(arkenvPlugin).toHaveProperty("target", "browser");
		expect(arkenvPlugin).toHaveProperty("setup");
	});

	it("rewrites the env module via onLoad with coerced literals", async () => {
		const fixtureDir = join(__dirname, "__fixtures__", "transform-env");
		const previous = { ...process.env };
		Object.assign(process.env, {
			BUN_PUBLIC_API_URL: "https://fixture.example.com",
			BUN_PUBLIC_DEBUG: "true",
			BUN_PUBLIC_PORT: "8080",
			DATABASE_URL: "postgres://fixture:5432/db",
			NODE_ENV: "test",
		});

		try {
			const plugin = arkenvPlugin({ schemaPath: join(fixtureDir, "env.ts") });

			let onStart: (() => void | Promise<void>) | undefined;
			let onLoad:
				| ((args: {
						path: string;
				  }) =>
						| { contents?: string; loader?: string }
						| undefined
						| Promise<{ contents?: string; loader?: string } | undefined>)
				| undefined;

			const mockBuild = {
				onStart(cb: () => void | Promise<void>) {
					onStart = cb;
				},
				onLoad(
					_opts: { filter: RegExp },
					cb: typeof onLoad extends infer T ? T : never,
				) {
					onLoad = cb;
				},
			};

			plugin.setup(mockBuild as any);
			await onStart?.();

			const result = await onLoad?.({
				path: join(fixtureDir, "env.ts"),
			});
			expect(result?.contents).toBeDefined();
			const code = result?.contents ?? "";

			expect(code).toContain("https://fixture.example.com");
			expect(code).toContain("8080");
			expect(code).toContain("BUN_PUBLIC_DEBUG");
			expect(code).toContain(
				"Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)",
			);
			expect(code).not.toContain("error.name");
			expect(code).not.toContain("ArkEnvAccessError");
			expect(code).not.toContain("ArkEnv Error:");
			expect(code).not.toContain("@arkenv/core");
			expect(code).not.toContain("arktype");
			expect(code).not.toContain("postgres://fixture:5432/db");
		} finally {
			process.env = previous;
		}
	});

	describe("in a server build", () => {
		/** Load the env module as `Bun.build({ target: "bun" })` does. */
		const load = async (
			options: { precompile?: boolean },
			side: "client" | "server",
		) => {
			const root = mkdtempSync(join(__dirname, "../node_modules/.server-"));
			temps.push(root);
			const path = join(root, "env.ts");
			writeFileSync(
				path,
				`import arkenv from "@arkenv/core";
export const env = arkenv({ HOST: "string.host", BUN_PUBLIC_ID: "number" });`,
			);
			type Result = { contents: string; loader: string } | undefined;
			let onStart = () => {};
			let onLoad = async (_: object): Promise<Result> => undefined;
			arkenvPlugin({ schemaPath: path, ...options }).setup({
				config: { target: "bun" },
				onStart: (callback: typeof onStart) => {
					onStart = callback;
				},
				onLoad: (_: object, callback: typeof onLoad) => {
					onLoad = callback;
				},
			} as any);
			onStart();
			return onLoad({ path, side });
		};

		it("leaves the env module as it is, and needs no environment", async () => {
			expect(await load({}, "server")).toBeUndefined();
		});

		it("precompiles the env module, and needs no environment", async () => {
			const result = await load({ precompile: true }, "server");
			expect(result?.contents).toContain(`from "arktype/runtime"`);
			expect(result?.contents).not.toMatch(/"(arktype|@arkenv\/core)"/);
		});

		it("rewrites the env module for the pages it bundles", async () => {
			vi.stubEnv("HOST", "localhost");
			vi.stubEnv("BUN_PUBLIC_ID", "42");
			const result = await load({ precompile: true }, "client");
			expect(result?.contents).toContain(`"BUN_PUBLIC_ID": 42`);
			expect(result?.contents).not.toContain("localhost");
		});
	});

	it("does not rewrite non-env modules", async () => {
		const fixtureDir = join(__dirname, "__fixtures__", "transform-env");
		const previous = { ...process.env };
		Object.assign(process.env, {
			BUN_PUBLIC_API_URL: "https://fixture.example.com",
			BUN_PUBLIC_DEBUG: "true",
			BUN_PUBLIC_PORT: "8080",
			DATABASE_URL: "postgres://fixture:5432/db",
			NODE_ENV: "test",
		});

		try {
			const plugin = arkenvPlugin({ schemaPath: join(fixtureDir, "env.ts") });
			let onStart: (() => void | Promise<void>) | undefined;
			let onLoad:
				| ((args: {
						path: string;
				  }) =>
						| { contents?: string }
						| undefined
						| Promise<{ contents?: string } | undefined>)
				| undefined;

			plugin.setup({
				onStart(cb: () => void | Promise<void>) {
					onStart = cb;
				},
				onLoad(_opts: { filter: RegExp }, cb: NonNullable<typeof onLoad>) {
					onLoad = cb;
				},
			} as any);

			await onStart?.();
			const result = await onLoad?.({
				path: join(fixtureDir, "index.ts"),
			});
			expect(result).toBeUndefined();
		} finally {
			process.env = previous;
		}
	});

	it("throws when a server-only key is read from the transformed module", async () => {
		const fixtureDir = join(__dirname, "__fixtures__", "transform-env");
		const previous = { ...process.env };
		Object.assign(process.env, {
			BUN_PUBLIC_API_URL: "https://fixture.example.com",
			BUN_PUBLIC_DEBUG: "true",
			BUN_PUBLIC_PORT: "8080",
			DATABASE_URL: "postgres://fixture:5432/db",
			NODE_ENV: "test",
		});

		try {
			const plugin = arkenvPlugin({ schemaPath: join(fixtureDir, "env.ts") });
			let onStart: (() => void | Promise<void>) | undefined;
			let onLoad:
				| ((args: {
						path: string;
				  }) =>
						| { contents?: string }
						| undefined
						| Promise<{ contents?: string } | undefined>)
				| undefined;

			plugin.setup({
				onStart(cb: () => void | Promise<void>) {
					onStart = cb;
				},
				onLoad(_opts: { filter: RegExp }, cb: NonNullable<typeof onLoad>) {
					onLoad = cb;
				},
			} as any);

			await onStart?.();
			const result = await onLoad?.({
				path: join(fixtureDir, "env.ts"),
			});
			expect(result?.contents).toBeDefined();

			const outDir = mkdtempSync(join(tmpdir(), "arkenv-bun-transform-"));
			temps.push(outDir);
			const outFile = join(outDir, "env.mjs");
			writeFileSync(outFile, result?.contents ?? "");

			const mod = await import(`${outFile}?t=${Date.now()}`);
			expect(mod.env.BUN_PUBLIC_API_URL).toBe("https://fixture.example.com");
			expect(mod.env.BUN_PUBLIC_DEBUG).toBe(true);
			expect(mod.env.BUN_PUBLIC_PORT).toBe(8080);
			try {
				void mod.env.DATABASE_URL;
				expect.fail("Expected boundary access error");
			} catch (error) {
				expect(error).toBeInstanceOf(Error);
				expect(error).not.toBeInstanceOf(ArkEnvError);
				expect((error as Error).name).toBe("Error");
				expect((error as Error).message).toBe(
					"Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)",
				);
				expect(String(error)).toBe(
					"Error: Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)",
				);
			}
		} finally {
			process.env = previous;
		}
	});

	it("fails fast when required env is missing at transform setup", async () => {
		const previous = { ...process.env };
		delete process.env.BUN_PUBLIC_API_URL;
		delete process.env.DATABASE_URL;

		const strictDir = mkdtempSync(join(tmpdir(), "arkenv-bun-strict-"));
		temps.push(strictDir);
		writeFileSync(
			join(strictDir, "env.ts"),
			`import arkenv from "@arkenv/core";
export const env = arkenv({
  DATABASE_URL: "string",
  BUN_PUBLIC_API_URL: "string",
});
export default env;
`,
		);

		try {
			const plugin = arkenvPlugin({ schemaPath: join(strictDir, "env.ts") });
			let onStart: (() => void | Promise<void>) | undefined;
			plugin.setup({
				onStart(cb: () => void | Promise<void>) {
					onStart = cb;
				},
				onLoad() {},
			} as any);

			await expect(Promise.resolve().then(() => onStart?.())).rejects.toThrow();
		} finally {
			process.env = previous;
		}
	});
});

describe("schema/define removal", () => {
	it("rejects schema calls", () => {
		expect(() =>
			(arkenvPlugin as (a?: unknown) => unknown)({
				BUN_PUBLIC_TEST: "string",
			}),
		).toThrow(/schema\/define plugin API was removed/);
	});
});

describe("missing-schema errors", () => {
	const temps: string[] = [];

	afterEach(() => {
		for (const dir of temps.splice(0)) {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("throws a short discovery error without an env.ts starter", async () => {
		const { resolveEnvModulePath } = await import("./env-module.js");
		const root = mkdtempSync(join(tmpdir(), "arkenv-bun-missing-schema-"));
		temps.push(root);

		let message = "";
		try {
			resolveEnvModulePath(root);
		} catch (error) {
			message = error instanceof Error ? error.message : String(error);
		}

		expect(message).toMatch(/Could not find schema file/);
		expect(message).toMatch(/npx arkenv init/);
		expect(message).toMatch(/Checked paths:/);
		expect(message).not.toMatch(/Example `src\/env\.ts`/);
		expect(message).not.toMatch(/```/);
		expect(message).not.toMatch(/import \{ type \} from "arktype"/);
		expect(message).not.toMatch(/from "zod"/);
	});

	it("rejects a schema directory instead of discovering strict layout", async () => {
		const { resolveEnvModulePath } = await import("./env-module.js");
		const root = mkdtempSync(join(tmpdir(), "arkenv-bun-schema-dir-"));
		temps.push(root);
		const envDir = join(root, "env");
		mkdirSync(envDir, { recursive: true });
		writeFileSync(join(envDir, "client.ts"), "export const env = {}");
		writeFileSync(join(envDir, "server.ts"), "export const env = {}");

		expect(() => resolveEnvModulePath(root)).toThrow(
			/Could not find schema file/,
		);
		expect(() => resolveEnvModulePath(root, "env")).toThrow(
			/only supports a flat env module file/,
		);
	});
});
