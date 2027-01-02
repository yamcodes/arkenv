import { type as arktype } from "arktype";
import { describe, expectTypeOf, it } from "vitest";
// Regression guards: `type` and `Infer` must NOT be re-exported from @arkenv/nextjs.
// Bindings are referenced so @ts-expect-error is only satisfied by a missing export
// (not by noUnusedLocals / TS6133). If a directive ever becomes unused, a re-export
// was accidentally re-introduced.
import { withArkEnv } from "./config";
// @ts-expect-error `Infer` is not exported from @arkenv/nextjs root — import from @arkenv/core
import type { Infer as InferFromRoot } from "./index";
// @ts-expect-error `type` is not exported from @arkenv/nextjs root — import from @arkenv/core
import { arkenv, type as typeFromRoot } from "./index";
// @ts-expect-error `Infer` is not exported from @arkenv/nextjs/react-server — import from @arkenv/core
import type { Infer as InferFromReactServer } from "./react-server";
// @ts-expect-error `type` is not exported from @arkenv/nextjs/react-server — import from @arkenv/core
import { type as typeFromReactServer } from "./react-server";
import arkenvStandard from "./standard";
import { withArkEnv as withArkEnvStandard } from "./standard/config";
import { arkenv as arkenvStandardServer } from "./standard/react-server";

void typeFromRoot;
void typeFromReactServer;

type _InferFromRootGuard = InferFromRoot<Record<string, never>>;
type _InferFromReactServerGuard = InferFromReactServer<Record<string, never>>;

export type { _InferFromReactServerGuard, _InferFromRootGuard };

const createMockStandardSchema = <TOutput>(outputValue: TOutput) => ({
	"~standard": {
		version: 1 as const,
		vendor: "mock",
		types: {} as { input: unknown; output: TOutput },
		validate: (_value: unknown) => ({ value: outputValue }),
	},
});

describe("@arkenv/nextjs type regression", () => {
	it("types inherited keys from an env object and from an ArkType schema", () => {
		const base = arkenv({ NEXT_PUBLIC_BASE: "string" });
		const env = arkenv(
			{ NEXT_PUBLIC_OWN: "string" },
			{ extends: [base, arktype({ PORT: "number" })] },
		);

		expectTypeOf(env.NEXT_PUBLIC_OWN).toBeString();
		expectTypeOf(env.NEXT_PUBLIC_BASE).toBeString();
		expectTypeOf(env.PORT).toBeNumber();
	});

	it("types inherited Standard Mode keys on both entries", () => {
		const base = arkenvStandard({
			NEXT_PUBLIC_BASE: createMockStandardSchema(3000),
		});
		const options = { extends: [base] as [typeof base] };
		const schema = { NEXT_PUBLIC_OWN: createMockStandardSchema("") };
		const client = arkenvStandard(schema, options);
		const server = arkenvStandardServer(schema, options);

		expectTypeOf(client.NEXT_PUBLIC_OWN).toBeString();
		expectTypeOf(client.NEXT_PUBLIC_BASE).toBeNumber();
		expectTypeOf(server.NEXT_PUBLIC_OWN).toBeString();
		expectTypeOf(server.NEXT_PUBLIC_BASE).toBeNumber();
	});

	it("infers client variables as their validated type", () => {
		const env = arkenv(
			{
				DATABASE_URL: "string",
				NEXT_PUBLIC_API_URL: "string",
			},
			{
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
				},
			},
		);

		expectTypeOf(env.NEXT_PUBLIC_API_URL).toBeString();
	});

	it("infers docs-style imports as string values", () => {
		const env = arkenv(
			{
				NEXT_PUBLIC_API_URL: "string",
			},
			{
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
				},
			},
		);

		const apiUrl = env.NEXT_PUBLIC_API_URL;

		expectTypeOf(apiUrl).toBeString();
	});

	it("validates ArkType schema strings in flat layout", () => {
		arkenv(
			{
				DATABASE_URL: "string.url",
				PORT: "number.port = 3000",
				NEXT_PUBLIC_API_URL: "string.url",
				NODE_ENV: "'development' | 'production' | 'test' = 'development'",
			},
			{
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
				},
			},
		);
	});

	it("infers the types of ArkEnv keywords", () => {
		const env = arkenv(
			{
				NEXT_PUBLIC_HOST: "string.host",
				NEXT_PUBLIC_PORT: "number.port = 3000",
			},
			{ runtimeEnv: { NEXT_PUBLIC_HOST: "localhost" } },
		);

		expectTypeOf(env.NEXT_PUBLIC_HOST).toEqualTypeOf<string>();
		expectTypeOf(env.NEXT_PUBLIC_PORT).toEqualTypeOf<number>();
	});

	it("rejects invalid ArkType schema strings in flat layout", () => {
		arkenv(
			{
				// @ts-expect-error invalid ArkType schema string
				DATABASE_URL: "not-a-valid-type",
				// @ts-expect-error invalid ArkType schema string
				PORT: "not-a-valid-type",
				// @ts-expect-error invalid ArkType schema string
				NEXT_PUBLIC_API_URL: "not-a-valid-type",
				// @ts-expect-error invalid ArkType schema string
				NODE_ENV: "not-a-valid-type",
			},
			{
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
				},
			},
		);
	});

	it("correctly types Flat Mode environment variables and filters them on client", () => {
		const env = arkenv(
			{
				DATABASE_URL: "string",
				NEXT_PUBLIC_API_URL: "string",
				NODE_ENV: "'development' | 'production' | 'test' = 'development'",
				CUSTOM_VAR: "string",
			},
			{
				exposeToClient: ["CUSTOM_VAR"],
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
					CUSTOM_VAR: "custom_val",
				},
			},
		);

		expectTypeOf(env.NEXT_PUBLIC_API_URL).toBeString();
		expectTypeOf(env.NODE_ENV).toBeString();
		expectTypeOf(env.CUSTOM_VAR).toBeString();

		// @ts-expect-error server-only variable is omitted/never on the client
		env.DATABASE_URL;
	});

	it("correctly types Standard Mode Flat Mode environment variables and filters them on client", () => {
		const env = arkenvStandard(
			{
				DATABASE_URL: createMockStandardSchema(""),
				NEXT_PUBLIC_API_URL: createMockStandardSchema(""),
				NODE_ENV: createMockStandardSchema("development"),
				CUSTOM_VAR: createMockStandardSchema(""),
			},
			{
				exposeToClient: ["CUSTOM_VAR"],
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
					NODE_ENV: "development",
					CUSTOM_VAR: "custom_val",
				},
			},
		);

		expectTypeOf(env.NEXT_PUBLIC_API_URL).toBeString();
		expectTypeOf(env.NODE_ENV).toBeString();
		expectTypeOf(env.CUSTOM_VAR).toBeString();

		// @ts-expect-error server-only variable is omitted/never on the client
		env.DATABASE_URL;
	});

	it("exposes the full schema on the Standard react-server entry", () => {
		const env = arkenvStandardServer(
			{
				DATABASE_URL: createMockStandardSchema("postgres://localhost/db"),
				NEXT_PUBLIC_API_URL: createMockStandardSchema(""),
			},
			{
				runtimeEnv: {
					NEXT_PUBLIC_API_URL: "https://api.example.com",
				},
			},
		);

		expectTypeOf(env.DATABASE_URL).toBeString();
		expectTypeOf(env.NEXT_PUBLIC_API_URL).toBeString();
	});
});

describe("withArkEnv config overloads", () => {
	it("returns a factory with precompile on, and the object with it off", () => {
		type Config = { reactStrictMode: boolean };
		type Factory = (
			phase: string,
			context: { defaultConfig: {} },
		) => Promise<Config>;
		const config: Config = { reactStrictMode: true };
		expectTypeOf(
			withArkEnv(config, { precompile: true }),
		).toEqualTypeOf<Factory>();
		expectTypeOf(
			withArkEnv(config, { precompile: false }),
		).toEqualTypeOf<Config>();
		const options = { precompile: Math.random() > 0.5 };
		expectTypeOf(withArkEnv(config, options)).toEqualTypeOf<Config | Factory>();
	});

	it("preserves object-form nextConfig fields", () => {
		const wrap = () => withArkEnv({ reactStrictMode: true as const });
		expectTypeOf(wrap).returns.toEqualTypeOf<{ reactStrictMode: true }>();
	});

	it("accepts Next.js NextConfig without a string index signature", () => {
		// Must be an interface: type aliases get an implicit index signature, so they
		// would not catch a `Record<string, unknown>` constraint the way Next 16's
		// bare `interface NextConfig` does.
		// biome-ignore lint/style/useConsistentTypeDefinitions: match NextConfig (interface, no index signature)
		interface NextConfigLike {
			reactStrictMode?: boolean;
			distDir?: string;
		}
		const wrap = () => withArkEnv({} as NextConfigLike);
		expectTypeOf(wrap).returns.toEqualTypeOf<NextConfigLike>();
	});

	it("returns an async factory for sync function-form nextConfig", () => {
		const wrap = () =>
			withArkEnv((phase: string) => ({
				reactStrictMode: phase !== "phase-test",
			}));
		expectTypeOf(wrap).returns.toMatchTypeOf<
			(
				phase: string,
				context: { defaultConfig: {} },
			) => Promise<{ reactStrictMode: boolean }>
		>();
	});

	it("returns an async factory for async function-form nextConfig", () => {
		const wrap = () =>
			withArkEnv(async (phase: string, { defaultConfig }) => ({
				...defaultConfig,
				reactStrictMode: phase !== "phase-test",
			}));
		expectTypeOf(wrap).returns.toMatchTypeOf<
			(
				phase: string,
				context: { defaultConfig: {} },
			) => Promise<{ reactStrictMode: boolean }>
		>();
	});

	it("typechecks the docs function-form snippet with a NextConfig-like return", () => {
		// biome-ignore lint/style/useConsistentTypeDefinitions: match NextConfig (interface, no index signature)
		interface NextConfigLike {
			reactStrictMode?: boolean;
		}
		const wrap = () =>
			withArkEnv(
				async (phase: string, { defaultConfig }): Promise<NextConfigLike> => ({
					...defaultConfig,
					reactStrictMode: phase !== "phase-test",
				}),
			);
		expectTypeOf(wrap).returns.toMatchTypeOf<
			(phase: string, context: { defaultConfig: {} }) => Promise<NextConfigLike>
		>();
	});

	it("rejects the removed standard option on the ArkType config entry", () => {
		withArkEnv(
			{ reactStrictMode: true },
			{
				// @ts-expect-error standard is not a public withArkEnv option
				standard: true,
			},
		);
	});

	it("matches overloads on the Standard config entry", () => {
		const wrapObject = () =>
			withArkEnvStandard({ reactStrictMode: true as const });
		expectTypeOf(wrapObject).returns.toEqualTypeOf<{
			reactStrictMode: true;
		}>();

		const wrapFunction = () =>
			withArkEnvStandard(async (phase: string) => ({
				reactStrictMode: phase !== "phase-test",
			}));
		expectTypeOf(wrapFunction).returns.toMatchTypeOf<
			(
				phase: string,
				context: { defaultConfig: {} },
			) => Promise<{ reactStrictMode: boolean }>
		>();
	});
});
