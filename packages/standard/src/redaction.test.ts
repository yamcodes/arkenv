/// <reference types="node" />
import { inspect } from "node:util";
import { type } from "arktype";
import * as v from "valibot";
import { describe, expect, it, vi } from "vitest";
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

describe("redaction of the secrets in a URL", () => {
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
		"redis://localhost:6379",
		"redis://localhost:6379/0",
		"http://localhost:3000?mode=dev",
		"http://[::1]:3000/path",
		"mongodb://db-1:27017,db-2:27017/app",
		"http://localhost:3000/@user",
		"http://localhost:3000/npm/@scope/name",
		"https://example.com/@user",
		"https://example.com someone@example.com",
		"https://unpkg.com/arkenv@1.0.1",
		"someone@example.com",
	])("shows %s, which has no login", (value) => {
		const error = failFor(value);
		const message = stripAnsi(error.message);

		expect(message).toContain(`${value} is not allowed (was "${value}")`);
		expect({ ...error.issues[0] }).toHaveProperty("received", value);
	});

	it.each([
		["a password", "redis://user:hunter2", "redis://user:[REDACTED]"],
		["no username", "redis://:hunter2", "redis://:[REDACTED]"],
		["a slash", "redis://user:hunter1/hunter2", "redis://user:[REDACTED]"],
		["leading digits", "redis://user:12hunter2", "redis://user:[REDACTED]"],
		["too many digits", "redis://user:123456", "redis://user:[REDACTED]"],
	])("hides a password with no @ after it: %s", (_, value, shown) => {
		const error = failFor(value);
		const message = stripAnsi(error.message);

		expect(message).toContain(`${shown} is not allowed`);
		expect(message).toContain(`"${shown}")`);
		expect(inspect(error, { depth: null, showHidden: true })).not.toMatch(
			/hunter|123456/,
		);
		expect(error.issues[0]?.received).toBe(value);
	});

	it.each([
		["?password=hunter2", "?password=[REDACTED]"],
		["?token=hunter2", "?token=[REDACTED]"],
		["?api-key=hunter2", "?api-key=[REDACTED]"],
		["?apiKey=hunter2", "?apiKey=[REDACTED]"],
		["?key=hunter2", "?key=[REDACTED]"],
		["?pwd=hunter2", "?pwd=[REDACTED]"],
		["?db-url=hunter2", "?db-url=[REDACTED]"],
		["?password=hunter1?hunter2", "?password=[REDACTED]"],
		[
			"?next=https://a.dev/?token=hunter2",
			"?next=https://a.dev/?token=[REDACTED]",
		],
		[
			"?sslmode=require&password=hunter2&schema=app",
			"?sslmode=require&password=[REDACTED]&schema=app",
		],
		["?token=hunter1&token=hunter2", "?token=[REDACTED]&token=[REDACTED]"],
		["?password=hunter1#hunter2", "?password=[REDACTED]"],
		["?mode=dev#access_token=hunter2", "?mode=dev#access_token=[REDACTED]"],
		[
			";user=app;password=hunter2;encrypt=true",
			";user=app;password=[REDACTED];encrypt=true",
		],
	])("hides the sensitive parameters in %s", (query, shown) => {
		const value = `https://example.com:8443${query}`;
		const error = failFor(value);
		const message = stripAnsi(error.message);

		expect(message).toContain(`example.com:8443${shown} is not allowed`);
		expect(message).toContain(`example.com:8443${shown}")`);
		expect(inspect(error, { depth: null, showHidden: true })).not.toMatch(
			/hunter/,
		);
		expect(error.issues[0]?.received).toBe(value);
	});

	it.each([
		"?sslmode=require",
		"?token",
		"?public_key=pk-1",
		"?keyboard=qwerty",
	])("shows a URL with %s", (query) => {
		const error = failFor(`https://example.com/${query}`);

		expect(error.message).toContain(`https://example.com/${query} is not`);
		expect(Object.keys(error.issues[0] ?? {})).toContain("received");
	});

	it("hides both the login and a parameter of the same URL", () => {
		const { message } = failFor("pg://app:hunter1@db/app?password=hunter2");

		expect(message).toContain("pg://[REDACTED]@db/app?password=[REDACTED] is");
	});

	it("handles a very long query string", () => {
		const { message } = failFor(`https://a.dev/?${"a=b;".repeat(5000)}key=x`);

		expect(message).toContain("key=[REDACTED] is not allowed");
	});

	// Documented as shown, because they can't be told apart from harmless URLs
	it.each(["redis://made/up@localhost", "redis://user:12345"])(
		"shows %s, which can also be a path or port",
		(value) => {
			expect(failFor(value).message).toContain(`${value} is not allowed`);
		},
	);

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

	it.each([
		"redis://:hunter2@localhost",
		"redis://user:hunter2",
		"https://example.com/?token=hunter2",
	])("shows %s with debugSecrets", (value) => {
		const error = failFor(value, true);

		expect(error.message).toContain(value);
		expect(inspect(error.issues)).toContain("received");
	});

	it("lets debugSecrets: false win over ARKENV_DEBUG_SECRETS", () => {
		vi.stubEnv("ARKENV_DEBUG_SECRETS", "1");
		try {
			const error = failFor("https://example.com/?token=hunter2");

			expect(inspect(error, { depth: null, showHidden: true })).not.toMatch(
				/hunter/,
			);
		} finally {
			vi.unstubAllEnvs();
		}
	});
});
