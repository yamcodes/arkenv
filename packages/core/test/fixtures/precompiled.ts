import arkenv, { ArkEnvError, type } from "@arkenv/core";
import safeArkenv from "@arkenv/core/safe";

type Env = Record<string, string>;

const attempt = (parse: () => unknown) => {
	try {
		return parse();
	} catch (error) {
		if (!(error instanceof ArkEnvError)) throw error;
		return { message: error.message, issues: error.issues };
	}
};

const Port = type("number.port");

/** Each way of calling ArkEnv whose result must not depend on precompiling. */
export const run = (env: Env) => ({
	app: attempt(() =>
		arkenv(
			{
				HOST: "string.host",
				PORT: Port,
				ADMIN_PORT: "number.port = 3001",
				DEBUG: "boolean = false",
				NODE_ENV: "'development' | 'production'",
				DATABASE_URL: "string.url",
				EMAIL: "string.email",
				API_KEY: "string >= 8",
				WORKERS: "1 <= number.integer <= 10",
				NAME: "string <= 5",
				VERSION: "string.semver",
				SLUG: "/^[a-z]+$/",
				ORIGINS: "string[]",
				RATIOS: type("number[] >= 1").default(() => [1]),
				EVEN: type(
					"number",
					":",
					(n, ctx) => n % 2 === 0 || ctx.mustBe("even"),
				),
				"REGION?": type("string").pipe((region) => region.toUpperCase()),
			},
			{ env },
		),
	),
	json: safeArkenv(
		{
			LIMITS: { CPU: "number", NAME: "string" },
			RULES: type({ ID: "number" }).array(),
		},
		{ env, arrayFormat: "json", emptyAsUndefined: true },
	),
	compiled: attempt(() => arkenv(type({ HOST: "string" }), { env })),
	reject: attempt(() =>
		arkenv({ HOST: "string" }, { env, onUndeclaredKey: "reject" }),
	),
	ignore: attempt(() =>
		arkenv(
			{ HOST: "string" },
			{ env, onUndeclaredKey: "ignore", coerce: false },
		),
	),
});
