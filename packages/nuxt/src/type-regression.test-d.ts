import type { NuxtConfig, NuxtOptions } from "@nuxt/schema";
import { describe, expectTypeOf, it } from "vitest";
import type { ArkEnvConfigOptions } from "./config";
// Regression guard: `Infer` must NOT be re-exported from @arkenv/nuxt.
// The type binding is referenced so @ts-expect-error is only satisfied by a missing
// export (not by noUnusedLocals / TS6133). If the directive ever becomes unused, the
// re-export was accidentally re-introduced.
// @ts-expect-error `Infer` is not exported from @arkenv/nuxt root — import from @arkenv/core
import type { Infer as InferFromRoot } from "./index";
import { arkenv } from "./index";
import type { ModuleOptions } from "./module";
import arkenvStandard from "./standard";

type _InferFromRootGuard = InferFromRoot<Record<string, never>>;

export type { _InferFromRootGuard };

const createMockStandardSchema = <TOutput>(outputValue: TOutput) => ({
	"~standard": {
		version: 1 as const,
		vendor: "mock",
		types: {} as { input: unknown; output: TOutput },
		validate: (_value: unknown) => ({ value: outputValue }),
	},
});

describe("@arkenv/nuxt type regression", () => {
	it("infers client variables as their validated type", () => {
		const env = arkenv(
			{
				DATABASE_URL: "string",
				NUXT_PUBLIC_API_URL: "string",
			},
			{
				runtimeEnv: {
					NUXT_PUBLIC_API_URL: "https://api.example.com",
				},
			},
		);

		expectTypeOf(env.NUXT_PUBLIC_API_URL).toBeString();
	});

	it("infers docs-style imports as string values", () => {
		const env = arkenv(
			{
				NUXT_PUBLIC_API_URL: "string",
			},
			{
				runtimeEnv: {
					NUXT_PUBLIC_API_URL: "https://api.example.com",
				},
			},
		);

		const apiUrl = env.NUXT_PUBLIC_API_URL;

		expectTypeOf(apiUrl).toBeString();
	});

	it("validates ArkType schema strings in flat layout", () => {
		arkenv(
			{
				DATABASE_URL: "string.url",
				PORT: "number.port = 3000",
				NUXT_PUBLIC_API_URL: "string.url",
				NODE_ENV: "'development' | 'production' | 'test' = 'development'",
			},
			{
				runtimeEnv: {
					NUXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
				},
			},
		);
	});

	it("infers the types of ArkEnv keywords", () => {
		const env = arkenv(
			{
				NUXT_PUBLIC_HOST: "string.host",
				NUXT_PUBLIC_PORT: "number.port = 3000",
			},
			{ runtimeEnv: { NUXT_PUBLIC_HOST: "localhost" } },
		);

		expectTypeOf(env.NUXT_PUBLIC_HOST).toEqualTypeOf<string>();
		expectTypeOf(env.NUXT_PUBLIC_PORT).toEqualTypeOf<number>();
	});

	it("rejects invalid ArkType schema strings in flat layout", () => {
		arkenv(
			{
				// @ts-expect-error invalid ArkType schema string
				DATABASE_URL: "not-a-valid-type",
				// @ts-expect-error invalid ArkType schema string
				PORT: "not-a-valid-type",
				// @ts-expect-error invalid ArkType schema string
				NUXT_PUBLIC_API_URL: "not-a-valid-type",
				// @ts-expect-error invalid ArkType schema string
				NODE_ENV: "not-a-valid-type",
			},
			{
				runtimeEnv: {
					NUXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
				},
			},
		);
	});

	it("correctly types flat layout environment variables", () => {
		const env = arkenv(
			{
				DATABASE_URL: "string",
				NUXT_PUBLIC_API_URL: "string",
				NODE_ENV: "'development' | 'production' | 'test' = 'development'",
				CUSTOM_VAR: "string",
			},
			{
				exposeToClient: ["CUSTOM_VAR"],
				runtimeEnv: {
					NUXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
					CUSTOM_VAR: "custom_val",
				},
			},
		);

		expectTypeOf(env.DATABASE_URL).toBeString();
		expectTypeOf(env.NUXT_PUBLIC_API_URL).toBeString();
		expectTypeOf(env.NODE_ENV).toBeString();
		expectTypeOf(env.CUSTOM_VAR).toBeString();
	});

	it("types every Standard Mode key as its validated output", () => {
		const env = arkenvStandard(
			{
				DATABASE_URL: createMockStandardSchema(""),
				PORT: createMockStandardSchema(3000),
				NUXT_PUBLIC_API_URL: createMockStandardSchema(""),
				NODE_ENV: createMockStandardSchema("development"),
				CUSTOM_VAR: createMockStandardSchema(""),
			},
			{
				exposeToClient: ["CUSTOM_VAR"],
				runtimeEnv: {
					NUXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
					CUSTOM_VAR: "custom_val",
				},
			},
		);

		expectTypeOf(env.DATABASE_URL).toBeString();
		expectTypeOf(env.PORT).toBeNumber();
		expectTypeOf(env.NUXT_PUBLIC_API_URL).toBeString();
		expectTypeOf(env.NODE_ENV).toBeString();
		expectTypeOf(env.CUSTOM_VAR).toBeString();

		// @ts-expect-error a key outside the schema is not typed
		env.UNKNOWN_KEY;
	});

	it("types own and inherited Standard Mode keys with extends", () => {
		const base = arkenvStandard({
			BASE_SECRET: createMockStandardSchema(""),
			NUXT_PUBLIC_BASE_PORT: createMockStandardSchema(3000),
		});
		const env = arkenvStandard(
			{
				DATABASE_URL: createMockStandardSchema(""),
			},
			{ extends: [base] },
		);

		expectTypeOf(env.DATABASE_URL).toBeString();
		expectTypeOf(env.BASE_SECRET).toBeString();
		expectTypeOf(env.NUXT_PUBLIC_BASE_PORT).toBeNumber();
	});
});

describe("@arkenv/nuxt module options augmentation", () => {
	it("aliases ModuleOptions to the documented ArkEnvConfigOptions", () => {
		expectTypeOf<ModuleOptions>().toEqualTypeOf<ArkEnvConfigOptions>();
	});

	it("types the arkenv config key on NuxtConfig and NuxtOptions", () => {
		expectTypeOf<NuxtConfig["arkenv"]>().toEqualTypeOf<
			ModuleOptions | undefined
		>();
		expectTypeOf<NuxtOptions["arkenv"]>().toEqualTypeOf<
			ModuleOptions | undefined
		>();
	});

	it("accepts known arkenv options in a nuxt config", () => {
		const config = {
			arkenv: {
				schemaPath: "src/env.ts",
				validate: true,
			},
		} satisfies NuxtConfig;

		expectTypeOf(config.arkenv).toMatchTypeOf<ModuleOptions>();
	});

	it("rejects unknown keys in the arkenv config block", () => {
		const config: NuxtConfig = {
			arkenv: {
				// @ts-expect-error unknown option is not part of ModuleOptions
				unknownOption: true,
			},
		};

		expectTypeOf(config.arkenv).toEqualTypeOf<ModuleOptions | undefined>();
	});
});
