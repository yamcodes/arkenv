import { safeStringify, shouldRedact } from "@repo/utils";
import { describe, expect, it } from "vitest";
import { ArkEnvError } from "@";
import { type EnvIssue, formatIssues } from "./issues";

describe("shouldRedact", () => {
	it("should detect sensitive keys", () => {
		expect(shouldRedact("DATABASE_URL")).toBe(true);
		expect(shouldRedact("DB_PASSWORD")).toBe(true);
		expect(shouldRedact("SECRET_KEY")).toBe(true);
		expect(shouldRedact("API_TOKEN")).toBe(true);
		expect(shouldRedact("PORT")).toBe(false);
		expect(shouldRedact("HOST")).toBe(false);
	});

	it("should not redact keys containing 'PUBLIC'", () => {
		expect(shouldRedact("NEXT_PUBLIC_API_KEY")).toBe(false);
		expect(shouldRedact("PUBLIC_TOKEN")).toBe(false);
		expect(shouldRedact("PUBLIC_URL")).toBe(false);
	});

	it.each([
		"API_KEY.url",
		"DB_PASSWORD[0]",
		"DB.password",
		"DB_PASSWORD.publicUrl",
	])("should detect sensitive keys in the nested path %s", (path) => {
		expect(shouldRedact(path)).toBe(true);
	});

	it.each([
		"DB_PWD",
		"MYSQL_PWD",
		"DBPwd",
		"PGPASSWORD",
		"dbPassword",
		"apiKey",
		"APIKey",
		"OPENAI_APIKEY",
		"keyId",
		"authHeader",
		"databaseUrl",
		"config.apiKey",
	])("should detect the sensitive name %s", (name) => {
		expect(shouldRedact(name)).toBe(true);
	});

	it.each([
		"PWD",
		"pwd",
		"Pwd",
		"OLDPWD",
		"KEYBOARD_LAYOUT",
		"keyboardLayout",
		"AUTHOR",
		"authorName",
		"monkeyBars",
		"passengerCount",
		"REDIS_URL",
		"nextPublicApiKey",
	])("should not detect the name %s", (name) => {
		expect(shouldRedact(name)).toBe(false);
	});

	it("should redact keys matching specific sensitive patterns", () => {
		expect(shouldRedact("auth")).toBe(true);
		expect(shouldRedact("password")).toBe(true);
		expect(shouldRedact("pass")).toBe(true);
		expect(shouldRedact("secret")).toBe(true);
	});
});

describe("safeStringify", () => {
	it("should format primitives", () => {
		expect(safeStringify(undefined, "PORT")).toBe("missing");
		expect(safeStringify(null, "PORT")).toBe("null");
		expect(safeStringify("abc", "PORT")).toBe('"abc"');
		expect(safeStringify(123, "PORT")).toBe("123");
		expect(safeStringify(true, "PORT")).toBe("true");
	});

	it("should redact sensitive values by default", () => {
		expect(safeStringify("super-secret", "DB_PASSWORD")).toBe("[REDACTED]");
	});

	it("should not redact sensitive values if debugSecrets is true", () => {
		expect(
			safeStringify("super-secret", "DB_PASSWORD", { debugSecrets: true }),
		).toBe('"super-secret"');
	});

	it("should redact only the login of a URL", () => {
		expect(safeStringify("redis://:made-up@localhost", "REDIS_URL")).toBe(
			'"redis://[REDACTED]@localhost"',
		);
		expect(
			safeStringify("redis://:made-up@localhost", "REDIS_URL", {
				debugSecrets: true,
			}),
		).toContain("made-up");
	});

	it("should format arrays with truncation", () => {
		expect(safeStringify([1, 2, 3], "PORT")).toBe("[1, 2, 3]");
		expect(safeStringify([1, 2, 3, 4, 5], "PORT")).toBe(
			"[1, 2, 3, ...(+2 more)]",
		);
	});

	it("should format objects with truncation", () => {
		expect(safeStringify({ a: 1, b: 2 }, "PORT")).toBe("{ a: 1, b: 2 }");
		expect(safeStringify({ a: 1, b: 2, c: 3, d: 4 }, "PORT")).toBe(
			"{ a: 1, b: 2, c: 3, ...(+1 more) }",
		);
	});
});

describe("formatIssues", () => {
	it("should format issues correctly", () => {
		const issues: EnvIssue[] = [
			{
				path: "PORT",
				message: "must be a number",
				code: "INVALID_TYPE",
			},
			{
				path: "API_KEY",
				message: "is required",
				code: "MISSING_VARIABLE",
			},
		];

		const result = formatIssues(issues);
		expect(result).toContain("PORT");
		expect(result).toContain("must be a number");
		expect(result).toContain("API_KEY");
		expect(result).toContain("is required");
	});
});

describe("ArkEnvError", () => {
	it("should create error and store issues", () => {
		const issues: EnvIssue[] = [
			{
				path: "PORT",
				message: 'must be a number (was "abc")',
				code: "INVALID_TYPE",
			},
		];

		const error = new ArkEnvError(issues);
		expect(error.issues).toEqual(issues);
		expect(error.name).toBe("ArkEnvError");
	});
});
