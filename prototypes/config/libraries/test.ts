// Can existing config libraries take ArkEnv's output as their input?
import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import arkenv from "@arkenv/core";
import { ConfigModule, type ConfigType, registerAs } from "@nestjs/config";
import { loadConfig as loadC12 } from "c12";
import convict from "convict";
import { Config, ConfigProvider, Effect } from "effect";
import { z } from "zod";
import { loadConfigSync } from "zod-config";
import { envAdapter } from "zod-config/env-adapter";

const env = arkenv(
	{ DB_URL: "string.url", DB_POOL_SIZE: "number = 10" },
	{ env: { DB_URL: "postgres://localhost/app" } },
);
const url = "postgres://localhost/app";

test("zod-config: nested, but the schema is written again", () => {
	const config = loadConfigSync({
		schema: z.object({ db: z.object({ url: z.string() }) }),
		adapters: envAdapter({
			customEnv: env,
			nestingSeparator: "_",
			keyMatching: "lenient",
		}),
	});
	assert.deepEqual(config, { db: { url } });
});

test("zod-config: DB_POOL_SIZE is db.pool.size, not db.poolSize", () => {
	const load = (db: z.ZodType) =>
		loadConfigSync({
			schema: z.object({ db }),
			adapters: envAdapter({
				customEnv: env,
				nestingSeparator: "_",
				keyMatching: "lenient",
			}),
		});
	assert.throws(() => load(z.object({ poolSize: z.number() })));
	assert.deepEqual(load(z.object({ pool: z.object({ size: z.number() }) })), {
		db: { pool: { size: 10 } },
	});
});

test("Effect: finds the names itself, but the schema is written again", () => {
	const strings = Object.fromEntries(
		Object.entries(env).map(([k, v]) => [k, String(v)]),
	);
	const provider = ConfigProvider.fromEnv({ env: strings }).pipe(
		ConfigProvider.constantCase,
	);
	const config = Config.all({
		url: Config.String("url"),
		poolSize: Config.Number("poolSize"),
	}).pipe(Config.nested("db"));
	assert.deepEqual(Effect.runSync(config.parse(provider)), {
		url,
		poolSize: 10,
	});
});

test("convict: the object is written by hand, and the schema again", () => {
	const config = convict({
		db: { url: { format: String, default: "" }, poolSize: { default: 0 } },
	});
	config.load({ db: { url: env.DB_URL, poolSize: env.DB_POOL_SIZE } });
	assert.equal(config.get("db.url"), url);
});

test("c12: the object is written by hand", async () => {
	const { config } = await loadC12({
		cwd: import.meta.dirname,
		rcFile: false,
		defaults: { db: { url: env.DB_URL, poolSize: env.DB_POOL_SIZE } },
	});
	const typed: string | undefined = config?.db.url;
	assert.equal(typed, url);
});

test("NestJS: the object is written by hand, and typed from it", async () => {
	const db = registerAs("db", () => ({
		url: env.DB_URL,
		poolSize: env.DB_POOL_SIZE,
	}));
	const value: ConfigType<typeof db> = await db();
	const size: number = value.poolSize;
	assert.equal(size, 10);
	assert.ok(ConfigModule.forFeature(db));
});
