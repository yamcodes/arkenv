import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ModuleOptions } from "./module";

vi.mock("@nuxt/kit", () => ({
	defineNuxtModule: (config: unknown) => config,
	createResolver: () => ({
		resolve: (p: string) => path.resolve(__dirname, p),
	}),
	addServerPlugin: vi.fn(),
}));

const entries = [
	{
		entry: "@arkenv/nuxt/module",
		engine: "arktype",
		load: () => import("./module"),
		schema: `
			import arkenv from "@arkenv/nuxt";
			export const env = arkenv({ MODULE_LOGGER_PORT: "number.port" });
		`,
	},
	{
		entry: "@arkenv/nuxt/standard/module",
		engine: "standard",
		load: () => import("./standard/module"),
		schema: `
			import arkenv from "@arkenv/nuxt/standard";
			const port = {
				"~standard": {
					version: 1,
					vendor: "test",
					validate: () => ({ issues: [{ message: "must be a port" }] }),
				},
			};
			export const env = arkenv({ MODULE_LOGGER_PORT: port });
		`,
	},
];

describe.each(entries)("$entry logging", ({ engine, load, schema }) => {
	let tempDir: string;

	beforeEach(() => {
		// The Standard entry pins its engine in shared module state on import.
		vi.resetModules();
		vi.stubEnv("MODULE_LOGGER_PORT", "not-a-port");
		vi.spyOn(console, "error").mockImplementation(() => {});
		tempDir = fs.mkdtempSync(path.join(__dirname, "temp-module-logger-"));
		fs.writeFileSync(path.join(tempDir, "env.ts"), schema);
	});

	afterEach(() => {
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	/**
	 * Run module setup against an invalid environment and return the thrown message.
	 */
	async function failSetup(options: ModuleOptions): Promise<string> {
		const { default: nuxtModule } = await load();
		const { getDefaultBootGateEngine } = await import("./module-engine");
		expect(getDefaultBootGateEngine()).toBe(engine);

		const nuxt = {
			options: { dev: false, rootDir: tempDir, runtimeConfig: { public: {} } },
			hook: vi.fn(),
		};
		try {
			await (nuxtModule as any).setup(options, nuxt);
		} catch (error) {
			return (error as Error).message;
		}
		throw new Error("Expected module setup to fail");
	}

	it("sends diagnostics to a custom logger", async () => {
		const logger = {
			debug: vi.fn(),
			info: vi.fn(),
			warn: vi.fn(),
			error: vi.fn(),
		};

		const thrown = await failSetup({ logger });

		expect(logger.error).toHaveBeenCalledWith(
			"❌ [ArkEnv] Environment validation failed:",
		);
		expect(logger.error).toHaveBeenCalledWith(
			expect.stringContaining("MODULE_LOGGER_PORT"),
		);
		expect(console.error).not.toHaveBeenCalled();
		expect(thrown).toBe("[ArkEnv] Environment validation failed");
	});

	it("prints diagnostics that logLevel allows", async () => {
		const thrown = await failSetup({ logLevel: "error" });

		expect(console.error).toHaveBeenCalledWith(
			expect.stringContaining("MODULE_LOGGER_PORT"),
		);
		expect(thrown).toBe("[ArkEnv] Environment validation failed");
	});

	it("filters diagnostics with logLevel and still fails", async () => {
		const thrown = await failSetup({ logLevel: "silent" });

		expect(console.error).not.toHaveBeenCalled();
		expect(thrown).toBe("[ArkEnv] Environment validation failed");
	});

	it("keeps the details in the thrown error without logging options", async () => {
		const thrown = await failSetup({});

		expect(console.error).not.toHaveBeenCalled();
		expect(thrown).toMatch(/^\[ArkEnv\] Environment validation failed: /);
		expect(thrown).toContain("MODULE_LOGGER_PORT");
	});
});
