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
				STRIPE_KEY: "string",
				STRIPE_HOOK: "string",
				STRIPE_LIMIT: "number = 5",
			}),
			storage: group(
				type({ STORAGE: "'s3'", S3_BUCKET: "string", S3_PARTS: "number" }).or({
					STORAGE: "'local'",
					STORAGE_DIR: "string",
				}),
			),
		},
		{ env },
	);
const local = { STORAGE: "local", STORAGE_DIR: "/d" };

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
	typed<Equal<NonNullable<Env["stripe"]>["STRIPE_LIMIT"], number>>();
	typed<Equal<undefined extends Env["stripe"] ? true : false, true>>();
	const { storage } = app(local);
	if (storage.STORAGE === "s3") typed<Equal<typeof storage.S3_PARTS, number>>();
	else typed<Equal<typeof storage.STORAGE_DIR, string>>();
	// @ts-expect-error not a type ArkType knows
	assert.throws(() => group({ A: "strin" }));
});

test("an optional group that isn't set", () => {
	assert.deepEqual(app(local), { PORT: 3000, storage: local });
});

test("a complete group, coerced and with a default", () => {
	assert.deepEqual(
		app({ ...local, STRIPE_KEY: "k", STRIPE_HOOK: "h", PORT: "1" }),
		{
			PORT: 1,
			stripe: { STRIPE_KEY: "k", STRIPE_HOOK: "h", STRIPE_LIMIT: 5 },
			storage: local,
		},
	);
});

test("half a group, reported with the other errors", () => {
	assert.deepEqual(
		messages(() => app({ ...local, STRIPE_KEY: "k", PORT: "x" })),
		[
			"PORT must be a number (was a string)",
			"STRIPE_HOOK must be a string (was missing), needed because STRIPE_KEY is set",
		],
	);
});

test("pick one", () => {
	assert.deepEqual(
		app({ STORAGE: "s3", S3_BUCKET: "b", S3_PARTS: "2" }).storage,
		{
			STORAGE: "s3",
			S3_BUCKET: "b",
			S3_PARTS: 2,
		},
	);
	assert.deepEqual(
		messages(() => app({ STORAGE: "s3", S3_PARTS: "2" })),
		["S3_BUCKET must be a string (was missing)"],
	);
	assert.match(
		messages(() => app({ STORAGE: "ftp" }))[0],
		/^STORAGE must be "(s3|local)" or/,
	);
	assert.match(messages(() => app({}))[0], /^STORAGE must be .*missing/);
});

test("a rule for production only", () => {
	const run = (env: Record<string, string>) =>
		arkenv(
			{
				monitoring: group(
					type({ NODE_ENV: "'production'", SENTRY_DSN: "string.url" }).or({
						NODE_ENV: "'development'",
						"SENTRY_DSN?": "string.url",
					}),
				),
			},
			{ env },
		);
	assert.deepEqual(run({ NODE_ENV: "development" }).monitoring, {
		NODE_ENV: "development",
	});
	assert.match(
		messages(() => run({ NODE_ENV: "production" }))[0],
		/^SENTRY_DSN must be .*missing/,
	);
});

test("secrets stay hidden", () => {
	const text = messages(() =>
		arkenv(
			{ "api?": group({ API_KEY: "string.url", API_URL: "string" }) },
			{ env: { API_KEY: "hunter2" } },
		),
	).join("\n");
	assert.doesNotMatch(text, /hunter2/);
	assert.match(text, /API_KEY .*REDACTED/);
});

test("plain objects still mean JSON in one variable", () => {
	assert.deepEqual(
		arkenv({ LIMITS: { max: "number" } }, { env: { LIMITS: '{"max":3}' } }),
		{
			LIMITS: { max: 3 },
		},
	);
});
