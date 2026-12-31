import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";
import { ArkEnvError } from "@arkenv/core";
import arkenv, { group, type } from "./lib/arkenv";

type Equal<A, B> =
	(<X>() => X extends A ? 1 : 2) extends <X>() => X extends B ? 1 : 2
		? true
		: false;
const typed = <_T extends true>() => {};

const app = (env: Record<string, string>) =>
	arkenv(
		{
			PORT: "number = 3000",
			"stripe?": group({
				secretKey: "string",
				webhookSecret: "string",
				limit: "number = 5",
				"note?": "string",
			}),
			storage: group(
				type({ type: "'s3'", bucket: "string", parts: "number" }).or({
					type: "'local'",
					dir: "string",
				}),
				{ names: { bucket: "S3_BUCKET" } },
			),
		},
		{ env },
	);
const local = { STORAGE_TYPE: "local", STORAGE_DIR: "/d" };

const messages = (run: () => unknown) => {
	try {
		run();
	} catch (error) {
		assert(error instanceof ArkEnvError);
		return error.issues
			.map((i) => stripVTControlCharacters(`${i.path} ${i.message}`))
			.sort();
	}
	return assert.fail("expected an error");
};

test("types", () => {
	type Env = ReturnType<typeof app>;
	typed<Equal<Env["PORT"], number>>();
	typed<Equal<NonNullable<Env["stripe"]>["limit"], number>>();
	typed<Equal<undefined extends Env["stripe"] ? true : false, true>>();
	const { storage } = app(local);
	if (storage.type === "s3") typed<Equal<typeof storage.parts, number>>();
	else typed<Equal<typeof storage.dir, string>>();
	const badType = { a: "strin" } as const;
	// @ts-expect-error not a type ArkType knows
	group(badType);
	const badName = { names: { nope: "X" } };
	// @ts-expect-error not a key of the group
	group({ "url?": "string" }, badName);
	group({ "url?": "string" }, { names: { url: "X" } });
});

test("an optional group that isn't set", () => {
	assert.deepEqual(app(local), {
		PORT: 3000,
		storage: { type: "local", dir: "/d" },
	});
});

test("a complete group, coerced and with a default", () => {
	assert.deepEqual(
		app({
			...local,
			STRIPE_SECRET_KEY: "k",
			STRIPE_WEBHOOK_SECRET: "h",
			PORT: "1",
		}),
		{
			PORT: 1,
			stripe: { secretKey: "k", webhookSecret: "h", limit: 5 },
			storage: { type: "local", dir: "/d" },
		},
	);
});

test("half a group, reported with the other errors and both names", () => {
	assert.deepEqual(
		messages(() => app({ ...local, STRIPE_SECRET_KEY: "k", PORT: "x" })),
		[
			"PORT must be a number (was a string)",
			"STRIPE_WEBHOOK_SECRET must be a string (was missing), needed because STRIPE_SECRET_KEY is set → env.stripe.webhookSecret",
		],
	);
});

test("pick one", () => {
	assert.deepEqual(
		app({ STORAGE_TYPE: "s3", S3_BUCKET: "b", STORAGE_PARTS: "2" }).storage,
		{
			type: "s3",
			bucket: "b",
			parts: 2,
		},
	);
	assert.deepEqual(
		messages(() => app({ STORAGE_TYPE: "s3", STORAGE_PARTS: "2" })),
		["S3_BUCKET must be a string (was missing) → env.storage.bucket"],
	);
	assert.match(
		messages(() => app({ STORAGE_TYPE: "ftp" }))[0],
		/^STORAGE_TYPE must be "(s3|local)" or/,
	);
	assert.match(messages(() => app({}))[0], /^STORAGE_TYPE must be .*missing/);
});

test("names from the path, with a prefix and overrides", () => {
	const env = {
		PG_POOL_SIZE: "3",
		PG_CALLBACK_URL: "c",
		DATABASE_URL: "u",
		PG_S3_BUCKET: "b",
	};
	assert.deepEqual(
		arkenv(
			{
				db: group(
					{
						url: "string",
						poolSize: "number",
						callbackURL: "string",
						s3Bucket: "string",
					},
					{ prefix: "PG_", names: { url: "DATABASE_URL" } },
				),
			},
			{ env },
		),
		{ db: { url: "u", poolSize: 3, callbackURL: "c", s3Bucket: "b" } },
	);
});

test("the prefix is used as written", () => {
	assert.deepEqual(
		arkenv(
			{
				pg: group({ host: "string" }, { prefix: "PG" }),
				stripe: group({ secretKey: "string" }, { prefix: "STRIPE__" }),
			},
			{ env: { PGHOST: "h", STRIPE__SECRET_KEY: "k" } },
		),
		{ pg: { host: "h" }, stripe: { secretKey: "k" } },
	);
});

test("the same shape in two groups", () => {
	const shape = { url: "string" } as const;
	assert.deepEqual(
		arkenv(
			{ main: group(shape), replica: group(shape, { prefix: "DB2_" }) },
			{ env: { MAIN_URL: "1", DB2_URL: "2" } },
		),
		{ main: { url: "1" }, replica: { url: "2" } },
	);
});

test("two values that read the same variable", () => {
	assert.throws(
		() =>
			arkenv({ DB_URL: "string", db: group({ url: "string" }) }, { env: {} }),
		/env\.DB_URL and env\.db\.url both read DB_URL/,
	);
	assert.throws(
		() =>
			arkenv(
				{ db: group({ apiKey: "string", api_key: "string" }) },
				{ env: {} },
			),
		/env\.db\.apiKey and env\.db\.api_key both read DB_API_KEY/,
	);
	// On purpose, by name
	assert.deepEqual(
		arkenv(
			{
				AWS_REGION: "string",
				s3: group({ region: "string" }, { names: { region: "AWS_REGION" } }),
			},
			{ env: { AWS_REGION: "eu" } },
		),
		{ AWS_REGION: "eu", s3: { region: "eu" } },
	);
});

test("secrets stay hidden, also when only the variable name says so", () => {
	const text = messages(() =>
		arkenv(
			{ secrets: group({ value: "string.url" }) },
			{ env: { SECRETS_VALUE: "hunter2" } },
		),
	).join("\n");
	assert.doesNotMatch(text, /hunter2/);
	assert.match(text, /SECRETS_VALUE .*REDACTED/);
});

test("plain objects still mean JSON in one variable", () => {
	assert.deepEqual(
		arkenv({ LIMITS: { max: "number" } }, { env: { LIMITS: '{"max":3}' } }),
		{
			LIMITS: { max: 3 },
		},
	);
});
