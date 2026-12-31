import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";
import plainArkenv, { type } from "@arkenv/core";
import * as v from "valibot";
import { z } from "zod";
import { prefix, sections } from "./nested";

type Env = Record<string, string>;
const errors = (run: () => unknown): string[] => {
	try {
		run();
	} catch (e: any) {
		if (!e.issues) throw e;
		return e.issues
			.map((i: any) => stripVTControlCharacters(`${i.path} ${i.message}`))
			.sort();
	}
	return assert.fail("expected an error");
};

const bySection = {
	arktype: (env: Env) =>
		sections.core(
			{
				PORT: "number = 3000",
				"email?": {
					SMTP_HOST: "string",
					SMTP_PASS: "string.url",
					SMTP_PORT: "number = 587",
				},
			},
			{ env },
		),
	zod: (env: Env) =>
		sections.standard(
			{
				PORT: z.number().default(3000),
				email: z
					.object({
						SMTP_HOST: z.string(),
						SMTP_PASS: z.url(),
						SMTP_PORT: z.number().default(587),
					})
					.optional(),
			},
			{ env },
		),
	valibot: (env: Env) =>
		sections.valibot(
			{
				PORT: v.optional(v.number(), 3000),
				email: v.optional(
					v.object({
						SMTP_HOST: v.string(),
						SMTP_PASS: v.pipe(v.string(), v.url()),
						SMTP_PORT: v.optional(v.number(), 587),
					}),
				),
			},
			{ env },
		),
};
const byPrefix = {
	arktype: (env: Env) =>
		prefix.core(
			{
				PORT: "number = 3000",
				"SMTP_?": { HOST: "string", PASS: "string.url", PORT: "number = 587" },
			},
			{ env },
		),
	zod: (env: Env) =>
		prefix.standard(
			{
				PORT: z.number().default(3000),
				SMTP_: z
					.object({
						HOST: z.string(),
						PASS: z.url(),
						PORT: z.number().default(587),
					})
					.optional(),
			},
			{ env },
		),
	valibot: (env: Env) =>
		prefix.valibot(
			{
				PORT: v.optional(v.number(), 3000),
				SMTP_: v.optional(
					v.object({
						HOST: v.string(),
						PASS: v.pipe(v.string(), v.url()),
						PORT: v.optional(v.number(), 587),
					}),
				),
			},
			{ env },
		),
};

// Checked by `npm run typecheck`: one check gives every key, already converted
export const types = () => {
	for (const { email } of [
		bySection.arktype({}),
		bySection.zod({}),
		bySection.valibot({}),
	])
		if (email) email.SMTP_PORT.toFixed() + email.SMTP_PASS.trim();
	for (const { SMTP_ } of [
		byPrefix.arktype({}),
		byPrefix.zod({}),
		byPrefix.valibot({}),
	])
		if (SMTP_) SMTP_.PORT.toFixed() + SMTP_.PASS.trim();
};

const full = { SMTP_HOST: "h", SMTP_PASS: "https://x.y" };
for (const lib of ["arktype", "zod", "valibot"] as const) {
	test(`${lib}: none, all, half and invalid`, () => {
		assert.deepEqual({ ...bySection[lib]({}) }.email, undefined);
		assert.deepEqual({ ...byPrefix[lib]({}) }.SMTP_, undefined);
		assert.deepEqual(
			{ ...bySection[lib]({ ...full, SMTP_PORT: "25" }).email },
			{ ...full, SMTP_PORT: 25 },
		);
		assert.deepEqual(
			{ ...byPrefix[lib](full).SMTP_ },
			{ HOST: "h", PASS: "https://x.y", PORT: 587 },
		);
		for (const run of [bySection[lib], byPrefix[lib]]) {
			// With the other errors, and by the name in .env
			const half = errors(() => run({ SMTP_HOST: "h", PORT: "x" }));
			assert.equal(half.length, 2);
			assert.match(half[0], /^PORT /);
			assert.match(
				half[1],
				/^SMTP_PASS .*missing.*needed because SMTP_HOST is set$/,
			);
			const bad = errors(() =>
				run({ SMTP_HOST: "h", SMTP_PASS: "hunter2" }),
			).join();
			assert.match(bad, /^SMTP_PASS .*REDACTED/);
			assert.doesNotMatch(bad, /hunter2/);
		}
	});
}

test("a section can mix prefixes, lists, JSON and pick one", () => {
	const run = (env: Env) =>
		sections.core(
			{
				"stripe?": {
					STRIPE_SECRET_KEY: "string",
					NEXT_PUBLIC_STRIPE_KEY: "string",
					STRIPE_PLANS: "string[]",
					STRIPE_META: { a: "number" },
				},
				storage: type({ STORAGE: "'s3'", S3_BUCKET: "string" }).or({
					STORAGE: "'local'",
					STORAGE_DIR: "string",
				}),
			},
			{ env },
		);
	const local = { STORAGE: "local", STORAGE_DIR: "/d" };
	assert.deepEqual(
		run({
			...local,
			STRIPE_SECRET_KEY: "s",
			NEXT_PUBLIC_STRIPE_KEY: "p",
			STRIPE_PLANS: "a,b",
			STRIPE_META: '{"a":1}',
		}),
		{
			storage: local,
			stripe: {
				STRIPE_SECRET_KEY: "s",
				NEXT_PUBLIC_STRIPE_KEY: "p",
				STRIPE_PLANS: ["a", "b"],
				STRIPE_META: { a: 1 },
			},
		},
	);
	assert.match(
		errors(() => run({ STORAGE: "s3" }))[0],
		/^S3_BUCKET must be a string/,
	);
});

test("a nested object in capitals is still JSON", () => {
	const schema = { "DB?": { HOST: "string", PASS: "string" } } as const;
	const env = { HOST: "h", DB_HOST: "x" };
	assert.deepEqual(plainArkenv(schema, { env }), {});
	assert.deepEqual(sections.core(schema, { env }), {});
	assert.deepEqual(prefix.core(schema, { env }), {});
	const json = { env: { DB: '{"HOST":"h","PASS":"p"}' } };
	assert.deepEqual(sections.core(schema, json), {
		DB: { HOST: "h", PASS: "p" },
	});
});

test("a variable with the section's own name still means JSON", () => {
	const schema = { "email?": { SMTP_HOST: "string" } } as const;
	const env = { email: '{"SMTP_HOST":"json"}', SMTP_HOST: "variable" };
	assert.deepEqual(
		sections.core(schema, { env }),
		plainArkenv(schema, { env }),
	);
});
