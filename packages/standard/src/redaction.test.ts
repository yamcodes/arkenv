/// <reference types="node" />
import { inspect } from "node:util";
import { type } from "arktype";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import * as z3 from "zod/v3";
import arkenv, { ArkEnvError } from "./index";
import arkenvSafe from "./safe";
import { arkenv as arkenvValibot } from "./valibot";

const fail = (parse: () => unknown) => {
	try {
		parse();
	} catch (error) {
		if (error instanceof ArkEnvError) return error;
		throw error;
	}
	throw new Error("Expected validation to fail");
};

const stripAnsi = (text: string) =>
	// biome-ignore lint/suspicious/noControlCharactersInRegex: ANSI escape sequences
	text.replace(/\x1b\[\d+m/g, "");

const url = v.pipe(v.string(), v.url());

describe("redaction of values in validator messages", () => {
	it.each([
		["url", url, "hunter2"],
		["picklist", v.picklist(["production"]), "hunter2"],
		["number", v.number(), "hunter2"],
		["coerced number", v.pipe(v.number(), v.maxValue(5)), "0987654"],
		["value with special characters", url, 'hunter2 $& "(a)"\nb\\c'],
		["array item", v.array(url), "https://a.dev,hunter2"],
		["object property", v.object({ a: url }), '{"a":"hunter2"}'],
	])("redacts a Valibot %s", (_, schema, value) => {
		const { message } = fail(() =>
			arkenvValibot({ API_TOKEN: schema }, { env: { API_TOKEN: value } }),
		);

		expect(message).toContain("[REDACTED]");
		expect(message).not.toMatch(/hunter2|987654|\(a\)|c"/);
	});

	it("redacts a value the schema changed before the check", () => {
		const { message } = fail(() =>
			arkenv(
				{ API_TOKEN: v.pipe(v.string(), v.trim(), v.url()) },
				{ env: { API_TOKEN: "  hunter2  " } },
			),
		);

		expect(message).not.toContain("hunter2");
	});

	it("redacts Zod 3 enums and custom messages", () => {
		const { message } = fail(() =>
			arkenv(
				{
					API_TOKEN: z3.enum(["production"]),
					API_SECRET: z3.string().refine(
						() => false,
						(value) => ({ message: `${value} is not allowed` }),
					),
				},
				{ env: { API_TOKEN: "hunter2", API_SECRET: "hunter3" } },
			),
		);

		expect(message).toContain("[REDACTED] is not allowed");
		expect(message).not.toMatch(/hunter\d/);
	});

	it.each([
		["trimmed", (s: z.ZodString) => s.trim()],
		["uppercased", (s: z.ZodString) => s.trim().toUpperCase()],
		["lowercased", (s: z.ZodString) => s.trim().toLowerCase()],
	])("redacts a value %s by Zod before a custom message", (_, change) => {
		const schema = change(z.string()).refine(() => false, {
			error: (issue) => `${issue.input} is not allowed`,
		});
		const { message } = fail(() =>
			arkenv({ API_TOKEN: schema }, { env: { API_TOKEN: "  Hunter2  " } }),
		);

		expect(message).toContain("[REDACTED] is not allowed");
		expect(message).not.toMatch(/hunter2/i);
	});

	it("redacts a value written as JSON", () => {
		const schema = z.string().refine(() => false, {
			error: (issue) => `${JSON.stringify(issue.input)} is not allowed`,
		});
		const { message } = fail(() =>
			arkenv({ API_TOKEN: schema }, { env: { API_TOKEN: 'a"b\\c\nd' } }),
		);

		expect(message).toContain('"[REDACTED]" is not allowed');
	});

	it("redacts messages from the safe entry", () => {
		const result = arkenvSafe(
			{ API_TOKEN: url },
			{ env: { API_TOKEN: "hunter2" } },
		);

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.issues[0]?.message).not.toContain("hunter2");
		}
	});

	it("leaves the JSON error out of the metadata of a sensitive key", () => {
		const metaFor = (key: string) =>
			fail(() =>
				arkenvValibot({ [key]: v.array(url) }, { env: { [key]: "[hunter2" } }),
			).issues[0]?.meta?.traversalError;

		expect(metaFor("API_TOKEN")).toBe("[Unparseable JSON]");
		expect(metaFor("API_LIST")).toContain("hunter2");
	});

	it("keeps the rest of the message when the value is short", () => {
		const { message } = fail(() =>
			arkenvValibot({ API_TOKEN: url }, { env: { API_TOKEN: "e" } }),
		);

		expect(message).toContain('Received "[REDACTED]"');
	});

	it("shows the value of other keys, and of all keys with debugSecrets", () => {
		const messageFor = (key: string, debugSecrets = false) =>
			fail(() =>
				arkenvValibot(
					{ [key]: url },
					{ env: { [key]: "hunter2" }, debugSecrets },
				),
			).message;

		expect(messageFor("API_URL")).toContain('Received "hunter2"');
		expect(messageFor("API_TOKEN", true)).toContain('Received "hunter2"');
	});
});

describe("redaction of the received value", () => {
	const issuesFor = (key: string, debugSecrets = false) => {
		const result = arkenvSafe(
			{ [key]: z.string().min(20) },
			{ env: { [key]: "hunter2" }, debugSecrets },
		);
		if (result.success) throw new Error("Expected validation to fail");
		return result.issues;
	};

	it.each([
		["inspecting", (value: unknown) => inspect(value, { depth: null })],
		[
			"inspecting hidden properties of",
			(value: unknown) => inspect(value, { depth: null, showHidden: true }),
		],
		["serializing", (value: unknown) => JSON.stringify(value)],
		["cloning", (value: unknown) => inspect(structuredClone(value))],
	])("leaves a sensitive value out when %s issues", (_, print) => {
		expect(print(issuesFor("API_TOKEN"))).not.toContain("hunter2");
		expect(print(issuesFor("API_NAME"))).toContain("hunter2");
		expect(print(issuesFor("API_TOKEN", true))).toContain("hunter2");
	});

	it("leaves a sensitive value out of copied issues", () => {
		const { issues } = fail(() =>
			arkenv({ API_TOKEN: url }, { env: { API_TOKEN: "hunter2" } }),
		);

		expect({ ...issues[0] }).not.toHaveProperty("received");
	});

	it.each([
		["an object", v.object({ url }), '{"url":"hunter2"}'],
		["an array", v.array(url), "hunter2"],
	])("leaves out a value nested in %s", (_, schema, value) => {
		const error = fail(() =>
			arkenvValibot({ API_KEY: schema }, { env: { API_KEY: value } }),
		);

		expect(inspect(error, { depth: null })).not.toContain("hunter2");
	});

	it("still lets code read and replace the value", () => {
		const issue = issuesFor("API_TOKEN")[0];
		if (!issue) throw new Error("Expected an issue");

		expect(issue.received).toBe("hunter2");
		issue.received = undefined;
		expect(issue.received).toBeUndefined();
	});

	it("redacts a value a schema writes into its description", () => {
		const error = fail(() =>
			arkenv(
				{
					API_TOKEN: type("string").narrow((value, ctx) =>
						ctx.reject({ expected: `other than ${value}` }),
					),
				},
				{ env: { API_TOKEN: "hunter2" } },
			),
		);

		expect(error.issues[0]?.expected).toBe("other than [REDACTED]");
		expect(inspect(error, { depth: null })).not.toContain("hunter2");
	});
});

describe("redaction of the login in a URL", () => {
	const never = z.string().refine(() => false, {
		error: (issue) => `${issue.input} is not allowed`,
	});
	const failFor = (value: string, debugSecrets = false) =>
		fail(() =>
			arkenv({ REDIS_URL: never }, { env: { REDIS_URL: value }, debugSecrets }),
		);

	it.each([
		["a password", "redis://:hunter2@localhost:6379/0"],
		["a username and password", "redis://admin:hunter2@localhost:6379/0"],
		["a token", "redis://hunter2@localhost:6379/0"],
		["a password with an @", "redis://:hunter1@hunter2@localhost:6379/0"],
		["a password with a slash", "redis://:hunter1/hunter2@localhost:6379/0"],
		["a password with a space", "redis://:hunter1 hunter2@localhost:6379/0"],
		["a password with a newline", "redis://:hunter1\nhunter2@localhost:6379/0"],
		["a username with a space", "redis://my user:hunter2@localhost:6379/0"],
		["a username with a slash", "redis://my/user:hunter2@localhost:6379/0"],
		["a token with a space", "redis://my hunter2@localhost:6379/0"],
		["a username with a quote", 'redis://my"user:hunter2@localhost:6379/0'],
		["a username with brackets", "redis://[R2D2]:hunter2@localhost:6379/0"],
		["a password with slashes", "redis://://hunter2@localhost:6379/0"],
		["a mistyped scheme", "redis//:hunter2@localhost:6379/0"],
	])("hides %s and keeps the host", (_, value) => {
		const error = failFor(value);
		const message = stripAnsi(error.message);

		expect(message).toContain("//[REDACTED]@localhost:6379/0 is not");
		expect(message).toContain('//[REDACTED]@localhost:6379/0")');
		expect(inspect(error, { depth: null, showHidden: true })).not.toMatch(
			/hunter/,
		);
		expect(JSON.stringify(error.issues)).not.toMatch(/hunter/);
		expect(error.issues[0]?.received).toBe(value);
	});

	it.each([
		"http://localhost:3000",
		"https://example.com/@user",
		"https://unpkg.com/arkenv@1.0.1",
		"someone@example.com",
	])("shows %s, which has no login", (value) => {
		const error = failFor(value);
		const message = stripAnsi(error.message);

		expect(message).toContain(`${value} is not allowed (was "${value}")`);
		expect({ ...error.issues[0] }).toHaveProperty("received", value);
	});

	it("keeps a URL without a login before one that has it", () => {
		const { message } = failFor(
			"https://example.com/@user,redis://:hunter2@localhost",
		);

		expect(message).toContain(
			"https://example.com/@user,redis://[REDACTED]@localhost is not",
		);
	});

	it("hides the login of every URL in a list", () => {
		const error = fail(() =>
			arkenvValibot(
				{ REDIS_URLS: v.pipe(v.array(v.string()), v.maxLength(1)) },
				{ env: { REDIS_URLS: "redis://:hunter2@a,redis://hunter3@b" } },
			),
		);

		expect(inspect(error, { depth: null })).not.toMatch(/hunter/);
	});

	it("leaves the JSON error out of the metadata", () => {
		const error = fail(() =>
			arkenvValibot(
				{ REDIS_URLS: v.array(url) },
				{ env: { REDIS_URLS: "[redis://:hunter2@localhost" } },
			),
		);

		expect(error.issues[0]?.meta?.traversalError).toBe("[Unparseable JSON]");
		expect(inspect(error, { depth: null })).not.toContain("hunter2");
	});

	it("shows the login with debugSecrets", () => {
		const error = failFor("redis://:hunter2@localhost", true);

		expect(error.message).toContain("redis://:hunter2@localhost");
		expect(inspect(error.issues)).toContain("received");
	});
});
