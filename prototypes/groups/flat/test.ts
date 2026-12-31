import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";
import * as v from "valibot";
import { z } from "zod";
import arkenv, { standard, valibot } from "./arkenv";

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

const libs = {
	arktype: (env: Env) =>
		arkenv(
			{
				PORT: "number = 3000",
				SMTP_HOST: "string",
				SMTP_PASS: "string.url",
				SMTP_PORT: "number = 587",
				S3_BUCKET: "string",
			},
			{ env, allOrNone: ["SMTP_", "S3_"] },
		),
	zod: (env: Env) =>
		standard(
			{
				PORT: z.number().default(3000),
				SMTP_HOST: z.string(),
				SMTP_PASS: z.url(),
				SMTP_PORT: z.number().default(587),
				S3_BUCKET: z.string(),
			},
			{ env, allOrNone: ["SMTP_", "S3_"] },
		),
	valibot: (env: Env) =>
		valibot(
			{
				PORT: v.optional(v.number(), 3000),
				SMTP_HOST: v.string(),
				SMTP_PASS: v.pipe(v.string(), v.url()),
				SMTP_PORT: v.optional(v.number(), 587),
				S3_BUCKET: v.string(),
			},
			{ env, allOrNone: ["SMTP_", "S3_"] },
		),
};

// Checked by `npm run typecheck`
export const types = () => {
	for (const env of [libs.arktype({}), libs.zod({}), libs.valibot({})]) {
		env.PORT.toFixed();
		// @ts-expect-error the section may not be set
		env.SMTP_PASS.trim();
		if (env.SMTP_HOST) env.SMTP_PORT.toFixed() + env.SMTP_PASS.trim();
		// @ts-expect-error another section
		if (env.SMTP_HOST) env.S3_BUCKET.trim();
	}
	// @ts-expect-error no variable starts with this
	arkenv({ SMTP_HOST: "string" }, { allOrNone: ["SMPT_"] });
};

for (const [name, run] of Object.entries(libs))
	test(`${name}: none, all, half and invalid`, () => {
		assert.deepEqual({ ...run({}) }, { PORT: 3000 });
		assert.deepEqual(
			{ ...run({ SMTP_HOST: "h", SMTP_PASS: "https://x.y" }) },
			{ PORT: 3000, SMTP_HOST: "h", SMTP_PASS: "https://x.y", SMTP_PORT: 587 },
		);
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
	});
