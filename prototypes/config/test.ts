import assert from "node:assert/strict";
import { test } from "node:test";
import arkenv, { type } from "@arkenv/core";
import standardEnv from "@arkenv/standard";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";
import { defineConfig } from "./lib/define-config.ts";
import { sharedWordConfig } from "./lib/shared-word.ts";

/** Fails to compile unless both types are the same. */
type Same<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
type Plain<T> = T extends string | number | boolean | undefined
	? T
	: { -readonly [K in keyof T]: Plain<T[K]> };
const same = <A, B>(_: Same<Plain<A>, Plain<B>>) => {};

const input = {
	DB_URL: "postgres://localhost/app",
	DB_POOL_SIZE: "5",
	LOG_LEVEL: "info",
};

test("ArkEnv in, nested config out", () => {
	const env = arkenv(
		{
			PORT: "number.port = 3000",
			DB_URL: "string.url",
			DB_POOL_SIZE: "number = 10",
			LOG_LEVEL: "'info' | 'debug'",
			"SMTP_HOST?": "string",
			"SMTP_PASS?": "string",
		},
		{ env: input },
	);
	const config = defineConfig(env);
	assert.deepEqual(config, {
		port: 3000,
		db: { url: "postgres://localhost/app", poolSize: 5 },
		log: { level: "info" },
	});
	same<
		typeof config,
		{
			port: number;
			db: { url: string; poolSize: number };
			log: { level: "info" | "debug" };
			smtp?: { host?: string; pass?: string };
		}
	>(true);
	// @ts-expect-error there is no such key
	config.db.nope;
});

test("sections can be renamed, merged or kept flat", () => {
	const env = arkenv(
		{
			DATABASE_URL: "string",
			BETTER_AUTH_SECRET: "string",
			BETTER_AUTH_URL: "string",
			MAX_RETRIES: "number",
		},
		{
			env: {
				DATABASE_URL: "a",
				BETTER_AUTH_SECRET: "b",
				BETTER_AUTH_URL: "c",
				MAX_RETRIES: "3",
			},
		},
	);
	const config = defineConfig(env, {
		DATABASE: "db",
		BETTER_AUTH: "auth",
		MAX: false,
	});
	assert.deepEqual(config, {
		db: { url: "a" },
		auth: { secret: "b", url: "c" },
		maxRetries: 3,
	});
	same<
		typeof config,
		{
			db: { url: string };
			auth: { secret: string; url: string };
			maxRetries: number;
		}
	>(true);
});

test("public variables get their own section", () => {
	const config = defineConfig({
		NEXT_PUBLIC_STRIPE_KEY: "pk",
		STRIPE_SECRET_KEY: "sk",
	});
	assert.deepEqual(config, {
		public: { stripeKey: "pk" },
		stripe: { secretKey: "sk" },
	});
	same<
		typeof config,
		{ public: { stripeKey: string }; stripe: { secretKey: string } }
	>(true);
});

test("a clash is an error at runtime", () => {
	assert.throws(
		() => defineConfig({ DEBUG: "1", DEBUG_LEVEL: "2" }),
		/DEBUG and DEBUG_LEVEL both map to config\.debug/,
	);
});

test("works with @arkenv/standard and T3 Env", () => {
	const shape = {
		DB_URL: z.url(),
		DB_POOL_SIZE: z.coerce.number(),
		LOG_LEVEL: z.string(),
		SMTP_HOST: z.string().optional(),
	};
	const expected = {
		db: { url: "postgres://localhost/app", poolSize: 5 },
		log: { level: "info" },
	};
	const a = defineConfig(standardEnv(shape, { env: input }));
	const t3 = createEnv({ server: shape, runtimeEnv: input });
	const b = defineConfig(t3);
	assert.deepEqual(a, expected);
	assert.deepEqual(b, expected);
	const url: string = b.db.url;
	const size: number = b.db.poolSize;
	// @ts-expect-error not a number
	const wrong: number = b.log.level;
	void [url, size, wrong];
});

test("union schemas still narrow", () => {
	const env = arkenv(
		type({ STORAGE: "'local'" }).or({
			STORAGE: "'s3'",
			S3_BUCKET: "string",
		}),
		{ env: { STORAGE: "s3", S3_BUCKET: "b" } },
	);
	const config = defineConfig(env);
	if (config.storage === "s3") {
		const bucket: string = config.s3.bucket;
		assert.equal(bucket, "b");
	} else assert.fail();
});

test("half an optional section can't be noticed from the output alone", () => {
	const env = arkenv(
		{
			"SMTP_HOST?": "string",
			"SMTP_PASS?": "string",
			SMTP_PORT: "number = 587",
		},
		{ env: { SMTP_HOST: "mail" } },
	);
	assert.deepEqual(Object.keys(env).sort(), ["SMTP_HOST", "SMTP_PORT"]);
	assert.deepEqual(defineConfig(env), { smtp: { host: "mail", port: 587 } });
});

test("the shared-word rule disagrees with its own types", () => {
	const env = arkenv(
		{ DATABASE_URL: "string", "DATABASE_REPLICA_URL?": "string" },
		{ env: { DATABASE_URL: "x" } },
	);
	const config = sharedWordConfig(env);
	const typed: () => string = () => config.database.url; // compiles
	assert.throws(typed, TypeError); // the unset variable moved the set one
	assert.deepEqual(config, { databaseUrl: "x" });
	assert.equal(defineConfig(env).database.url, "x");
});
