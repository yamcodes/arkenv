import { inspect } from "node:util";
import { describe, expect, it, vi } from "vitest";
import arkenv, { ArkEnvError, type } from "@";
import { resolvedArktypeMajor } from "../test-utils/resolved-arktype-major";

// ArkType 2 reports undeclared keys as `predicate`, the same code as a narrow
const undeclaredKeyCode =
	resolvedArktypeMajor() < 3 ? "CUSTOM" : "UNDECLARED_KEY";

/**
 * Run a call that must throw, and collect its issues as `code` and `path`.
 *
 * @param run The `arkenv()` call under test
 * @returns The `code` and `path` of each issue on the thrown `ArkEnvError`
 */
const collectIssues = (run: () => unknown) => {
	try {
		run();
	} catch (error) {
		if (!(error instanceof ArkEnvError)) throw error;
		return error.issues.map(({ code, path }) => ({ code, path }));
	}
	return expect.fail("Should have thrown");
};

// Helper to strip ANSI color codes (ESC character code 27)
const stripAnsi = (str: string) =>
	str.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "");

describe("arkenv + type + errors + utils integration", () => {
	describe("error propagation through full stack", () => {
		it("should throw ArkEnvError with formatted message for invalid type", () => {
			vi.stubEnv("PORT", "not-a-number");

			try {
				arkenv({
					PORT: type("number.port"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				expect(error).toBeInstanceOf(Error);

				const envError = error as ArkEnvError;
				expect(envError.name).toBe("ArkEnvError");
				expect(envError.message).toContain("PORT");
				expect(envError.message).toContain(
					"Errors found while validating environment variables",
				);
			}
		});

		it("should throw ArkEnvError with formatted message for invalid host", () => {
			vi.stubEnv("HOST", "invalid-host");

			try {
				arkenv({
					HOST: type("string.host"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				expect(envError.message).toContain("HOST");
				expect(envError.message).toContain(
					"Errors found while validating environment variables",
				);
			}
		});

		it("should throw ArkEnvError with formatted message for invalid boolean", () => {
			vi.stubEnv("DEBUG", "maybe");

			try {
				arkenv({
					DEBUG: type("boolean"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				expect(envError.name).toBe("ArkEnvError");
				expect(envError.message).toContain("DEBUG");
				expect(envError.message).toContain(
					"Errors found while validating environment variables",
				);
			}
		});

		it("should throw ArkEnvError with formatted message for missing required variable", () => {
			try {
				arkenv({
					REQUIRED_VAR: "string",
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				expect(envError.name).toBe("ArkEnvError");
				expect(envError.message).toContain("REQUIRED_VAR");
				expect(envError.message).toContain(
					"Errors found while validating environment variables",
				);
			}
		});

		it("should format multiple errors correctly", () => {
			vi.stubEnv("HOST", "invalid-host");
			vi.stubEnv("PORT", "99999");
			vi.stubEnv("DEBUG", "maybe");

			try {
				arkenv({
					HOST: type("string.host"),
					PORT: type("number.port"),
					DEBUG: type("boolean"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				expect(envError.name).toBe("ArkEnvError");
				expect(envError.message).toContain("HOST");
				expect(envError.message).toContain("PORT");
				expect(envError.message).toContain("DEBUG");
				expect(envError.message).toContain(
					"Errors found while validating environment variables",
				);
			}
		});

		it("should format errors with indentation", () => {
			vi.stubEnv("PORT", "not-a-number");

			try {
				arkenv({
					PORT: type("number.port"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				// Error message should contain indented formatting (indent function adds spaces)
				// The formatted error should be indented under the main error message
				const lines = envError.message.split("\n");
				const errorLine = lines.find((line: string) => line.includes("PORT"));
				expect(errorLine).toBeDefined();
				// Indented lines should start with spaces (from indent function, default is 2 spaces)
				if (errorLine) {
					// Strip ANSI codes for testing
					const strippedLine = stripAnsi(errorLine);
					// Check that the line contains PORT
					expect(strippedLine).toContain("PORT");
					// Check that the line starts with leading spaces (indentation)
					expect(strippedLine).toMatch(/^\s+PORT/);
					// Verify it has at least 2 spaces (default indent amount)
					expect(strippedLine.startsWith("  ")).toBe(true);
				}
			}
		});

		it("should include value in error message when provided", () => {
			const invalidValue = "99999";
			vi.stubEnv("PORT", invalidValue);

			try {
				arkenv({
					PORT: type("number.port"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				// Error should include the provided value in formatted output
				expect(envError.message).toContain("PORT");
				// Verify the actual invalid value appears in the error message
				expect(envError.message).toContain(invalidValue);
			}
		});

		it("appends (was ...) on ArkEnvError so ArkType 2 and 3 reports match", () => {
			try {
				arkenv(
					{ PORT: "number", EVEN: "number % 2" },
					{ env: { PORT: "abc", EVEN: "3" } },
				);
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				const message = stripAnsi(envError.message);
				expect(message).toContain("PORT must be a number (was a string)");
				expect(message).toContain("EVEN must be even (was 3)");
				expect(
					envError.issues.map((issue) => stripAnsi(issue.message)),
				).toEqual(
					expect.arrayContaining([
						"must be a number (was a string)",
						"must be even (was 3)",
					]),
				);
			}
		});

		it("redacts sensitive values a schema writes into its own message", () => {
			const schema = type("string.url").configure({
				message: (ctx) => `${ctx.data} is not allowed`,
			});

			expect(() =>
				arkenv({ API_KEY: schema }, { env: { API_KEY: "hunter2" } }),
			).toThrow(/\[REDACTED\] is not allowed/);
			expect(() =>
				arkenv({ API_NAME: schema }, { env: { API_NAME: "hunter2" } }),
			).toThrow(/hunter2 is not allowed/);
		});

		it("redacts sensitive values inside the appended (was ...) fragment", () => {
			try {
				arkenv(
					{ API_KEY: "string.url" },
					{ env: { API_KEY: "super-secret-value" } },
				);
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				const message = stripAnsi(envError.message);
				expect(message).toContain(
					"API_KEY must be a URL string (was [REDACTED])",
				);
				expect(message).not.toContain("super-secret-value");
				expect(stripAnsi(envError.issues[0]?.message ?? "")).toBe(
					"must be a URL string (was [REDACTED])",
				);
			}
		});

		it("keeps sensitive values out of printed and serialized errors", () => {
			const schema = type("string").narrow((value, ctx) =>
				ctx.reject({ expected: `other than ${value}` }),
			);

			try {
				arkenv({ API_KEY: schema }, { env: { API_KEY: "hunter2" } });
				expect.fail("Should have thrown");
			} catch (error) {
				const { issues } = error as ArkEnvError;
				expect(inspect(error, { depth: null })).not.toContain("hunter2");
				expect(JSON.stringify(error)).not.toContain("hunter2");
				expect(issues[0]?.expected).toBe("other than [REDACTED]");
				expect(issues[0]?.received).toBe("hunter2");
			}
		});

		it.each([
			["an object", { url: "string.url" }, '{"url":"hunter2"}'],
			["an array", "string.url[]", "hunter2"],
		] as const)(
			"keeps values nested in %s out of errors",
			(_, schema, value) => {
				try {
					arkenv({ API_KEY: schema }, { env: { API_KEY: value } });
					expect.fail("Should have thrown");
				} catch (error) {
					expect((error as Error).name).toBe("ArkEnvError");
					expect(inspect(error, { depth: null })).not.toContain("hunter2");
				}
			},
		);

		it("should propagate errors from custom types correctly", () => {
			vi.stubEnv("HOST", "invalid");
			vi.stubEnv("PORT", "99999");

			try {
				arkenv({
					HOST: type("string.host"),
					PORT: type("number.port"),
				});
				expect.fail("Should have thrown");
			} catch (error) {
				expect((error as any).name).toBe("ArkEnvError");
				const envError = error as ArkEnvError;
				// Both errors should be formatted and included
				expect(envError.message).toContain("HOST");
				expect(envError.message).toContain("PORT");
			}
		});
	});

	describe("issue codes", () => {
		it("reports a rejected undeclared key", () => {
			const issues = collectIssues(() =>
				arkenv(
					{ HOST: "string" },
					{
						env: { HOST: "localhost", EXTRA: "1" },
						onUndeclaredKey: "reject",
					},
				),
			);

			expect(issues).toEqual([{ code: undeclaredKeyCode, path: "EXTRA" }]);
		});

		it("reports each rejected undeclared key under its own path", () => {
			const issues = collectIssues(() =>
				arkenv(
					{ HOST: "string" },
					{
						env: { HOST: "localhost", EXTRA: "1", OTHER: "2" },
						onUndeclaredKey: "reject",
					},
				),
			);

			expect(issues).toHaveLength(2);
			expect(issues).toEqual(
				expect.arrayContaining([
					{ code: undeclaredKeyCode, path: "EXTRA" },
					{ code: undeclaredKeyCode, path: "OTHER" },
				]),
			);
		});

		it("reports a failed narrow as CUSTOM", () => {
			const issues = collectIssues(() =>
				arkenv(
					{
						HOST: type("string").narrow(
							(host, ctx) =>
								host.endsWith(".internal") || ctx.mustBe("an internal host"),
						),
					},
					{ env: { HOST: "localhost" } },
				),
			);

			expect(issues).toEqual([{ code: "CUSTOM", path: "HOST" }]);
		});
	});
});

describe("redaction of the secrets in a URL", () => {
	it("hides the password and keeps the host", () => {
		const value = "redis://:made up/@localhost";
		let error: any;
		try {
			arkenv({ REDIS_URL: "string.url" }, { env: { REDIS_URL: value } });
		} catch (e) {
			error = e;
		}

		expect(stripAnsi(error.message)).toContain(
			'(was "redis://[REDACTED]@localhost")',
		);
		expect(JSON.stringify(error.issues)).not.toContain("made up");
		expect({ ...error.issues[0] }).not.toHaveProperty("received");
		expect(error.issues[0].received).toBe(value);
	});

	it.each([
		[
			"rpc.dev/?api-key=made-up",
			"string.url",
			'RPC_URL must be a URL string (was "rpc.dev/?api-key=[REDACTED]")',
		],
		[
			"postgres://db/app?sslmode=require&password=made-up",
			"string.ip",
			'(was "postgres://db/app?sslmode=require&password=[REDACTED]")',
		],
		["redis://user:made-up", "string.url", '(was "redis://user:[REDACTED]")'],
	])("hides the secret in %s", (value, type, shown) => {
		let error: any;
		try {
			arkenv({ RPC_URL: type as "string.url" }, { env: { RPC_URL: value } });
		} catch (e) {
			error = e;
		}

		expect(stripAnsi(error.message)).toContain(shown);
		expect(JSON.stringify(error.issues)).not.toContain("made-up");
		expect({ ...error.issues[0] }).not.toHaveProperty("received");
		expect(error.issues[0].received).toBe(value);
	});
});

describe("missing variables with sensitive names", () => {
	const issueFor = (def: any, env: Record<string, string | undefined>) => {
		try {
			arkenv(def, { env });
		} catch (error) {
			if (!(error instanceof ArkEnvError)) throw error;
			const message = stripAnsi(error.issues[0]?.message ?? "");
			expect(stripAnsi(error.message)).toContain(message);
			return { ...error.issues[0], message };
		}
		throw new Error("Expected validation to fail");
	};

	it.each([
		["string", "a string"],
		["string.url", "a string"],
		["number", "a number"],
	])("says a missing %s is missing", (def, expected) => {
		expect(issueFor({ MY_TOKEN: def }, {})).toMatchObject({
			code: "MISSING_VARIABLE",
			message: `must be ${expected} (was missing)`,
		});
	});

	it("says a variable passed as undefined is missing", () => {
		expect(
			issueFor({ MY_TOKEN: "string" }, { MY_TOKEN: undefined }).message,
		).toBe("must be a string (was missing)");
	});

	it("shows no other value when a nested key is missing", () => {
		const { message } = issueFor(
			{ MY_TOKEN: { id: "string", url: "string" } },
			{ MY_TOKEN: '{"id":"hunter2"}' },
		);

		expect(message).toBe("must be a string (was missing)");
	});

	it.each(["missing", "undefined", ""])(
		"still redacts a variable set to %j",
		(value) => {
			expect(
				issueFor({ MY_TOKEN: "string.url" }, { MY_TOKEN: value }).message,
			).toBe("must be a URL string (was [REDACTED])");
		},
	);
});
