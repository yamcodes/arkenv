import type { Dict } from "@repo/types";
import { ArkErrors } from "arktype";
import { describe, expect, it } from "vitest";
import arkenv, { type } from "@";

describe("coercion integration", () => {
	it("should coerce and validate numbers", () => {
		const env = arkenv({ PORT: "number" }, { env: { PORT: "3000" } });
		expect(env.PORT).toBe(3000);
		expect(typeof env.PORT).toBe("number");
	});

	it("should coerce and validate booleans", () => {
		const env = arkenv(
			{ DEBUG: "boolean", VERBOSE: "boolean" },
			{ env: { DEBUG: "true", VERBOSE: "false" } },
		);
		expect(env.DEBUG).toBe(true);
		expect(env.VERBOSE).toBe(false);
	});

	it("should coerce and validate number subtypes (port)", () => {
		const env = arkenv({ PORT: "number.port" }, { env: { PORT: "8080" } });
		expect(env.PORT).toBe(8080);
	});

	it("should fail validation if coercion fails (not a number)", () => {
		expect(() =>
			arkenv({ PORT: "number" }, { env: { PORT: "abc" } }),
		).toThrow();
	});

	it("should fail validation if value is valid number but invalid subtype", () => {
		expect(() =>
			arkenv(
				{ PORT: "number.port" },
				{ env: { PORT: "99999" } }, // Too large for port
			),
		).toThrow();
	});

	it("should work with mixed coerced and non-coerced values", () => {
		const env = arkenv(
			{
				PORT: "number",
				HOST: "string",
				DEBUG: "boolean",
			},
			{
				env: {
					PORT: "3000",
					HOST: "localhost",
					DEBUG: "true",
				},
			},
		);
		expect(env.PORT).toBe(3000);
		expect(env.HOST).toBe("localhost");
		expect(env.DEBUG).toBe(true);
	});

	it("should coerce when using compiled type definitions", () => {
		const schema = type({ PORT: "number" });
		const env = arkenv(schema, { env: { PORT: "3000" } });
		expect(env.PORT).toBe(3000);
		expect(typeof env.PORT).toBe("number");
	});

	it("should coerce compiled number subtypes", () => {
		const schema = type({
			PORT: "number.port",
			COUNT: "number.integer",
		});
		const env = arkenv(schema, { env: { PORT: "8080", COUNT: "123" } });
		expect(env.PORT).toBe(8080);
		expect(env.COUNT).toBe(123);
	});

	it("should fail compiled type validation if coercion fails", () => {
		const schema = type({ PORT: "number" });
		expect(() => arkenv(schema, { env: { PORT: "abc" } })).toThrow();
	});

	it("should work with other number sub-keywords like epoch", () => {
		const ts = "1678886400000";
		const env = arkenv({ TS: "number.epoch" }, { env: { TS: ts } });
		expect(env.TS).toBe(1678886400000);
	});

	it("should accept natural number inputs without coercion", () => {
		const t = type("number");
		expect(t(123)).toBe(123);

		const tInt = type("number.integer");
		expect(tInt(456)).toBe(456);

		const tBool = type("boolean");
		expect(tBool(true)).toBe(true);
		expect(tBool(false)).toBe(false);
	});

	it("should coerce and validate strict number literals", () => {
		const env = arkenv({ VAL: "1 | 2" }, { env: { VAL: "1" } });
		expect(env.VAL).toBe(1);
	});

	it("should coerce and validate strict boolean literals", () => {
		const env = arkenv({ DEBUG: "true" }, { env: { DEBUG: "true" } });
		expect(env.DEBUG).toBe(true);
	});

	it("should NOT coerce empty or whitespace strings to 0 for numbers", () => {
		expect(() => arkenv({ VAL: "number" }, { env: { VAL: "" } })).toThrow();
		expect(() => arkenv({ VAL: "number" }, { env: { VAL: "  " } })).toThrow();
	});

	it("should fail validation if coercion fails (not a boolean)", () => {
		expect(() =>
			arkenv({ DEBUG: "boolean" }, { env: { DEBUG: "yes" } }),
		).toThrow();
		expect(() =>
			arkenv({ DEBUG: "boolean" }, { env: { DEBUG: "1" } }),
		).toThrow();
	});

	it("should work with schemas containing morphs", () => {
		const Env = type({
			PORT: "number.port",
			VITE_MY_NUMBER_MANUAL: type("string").pipe((str: string) =>
				Number.parseInt(str, 10),
			),
		});

		const env = arkenv(Env, {
			env: {
				PORT: "3000",
				VITE_MY_NUMBER_MANUAL: "456",
			},
		});

		expect(env.PORT).toBe(3000);
		expect(env.VITE_MY_NUMBER_MANUAL).toBe(456);
	});

	it("should handle mixed features: defaults, coercion, array format, and stripping", () => {
		const env = arkenv(
			{
				// Default used if missing
				DEFAULT_ARR: type("string[]").default(() => ["default"]),
				// Array with JSON format
				JSON_NUMS: "number[]",
				// Simple coercion
				PORT: "number",
				// Custom regex type
				VERSION: type("string").matching(/^\d+\.\d+\.\d+$/),
			},
			{
				env: {
					JSON_NUMS: "[10, 20]",
					PORT: "8080",
					VERSION: "1.0.0",
					EXTRA: "unused",
				} as Dict<string>,
				arrayFormat: "json",
				onUndeclaredKey: "delete",
			},
		);

		expect(env.DEFAULT_ARR).toEqual(["default"]); // Default applied
		expect(env.JSON_NUMS).toEqual([10, 20]); // JSON parsing & Numeric coercion
		expect(env.PORT).toBe(8080); // Number coercion
		expect(env.VERSION).toBe("1.0.0"); // Regex validation
		expect(Object.keys(env)).not.toContain("EXTRA"); // Stripping
	});

	it("should provide actionable error message for array parsing failure", () => {
		expect(() => {
			arkenv(
				{ TAGS: "string[]" },
				{
					env: { TAGS: '["invalid-json' },
					arrayFormat: "json",
				},
			);
		}).toThrow("must be an array");
	});

	describe("string.date keywords", () => {
		it("preserves strings for string.date and string.date.iso", () => {
			const env = arkenv(
				{
					LAUNCH: "string.date",
					DEPLOYED_AT: "string.date.iso",
					OPTIONAL_DATE: "string.date | undefined",
					UNDEFINED_DATE: "string.date | undefined",
					"OMITTED_DATE?": "string.date",
				},
				{
					env: {
						LAUNCH: "2026-01-01",
						DEPLOYED_AT: "2026-01-01T00:00:00Z",
						OPTIONAL_DATE: "2026-06-15",
						UNDEFINED_DATE: undefined,
					},
				},
			);

			expect(env.LAUNCH).toBe("2026-01-01");
			expect(env.DEPLOYED_AT).toBe("2026-01-01T00:00:00Z");
			expect(env.OPTIONAL_DATE).toBe("2026-06-15");
			expect(env.UNDEFINED_DATE).toBeUndefined();
			expect(env.OMITTED_DATE).toBeUndefined();
		});

		it("returns Date instances for string.date.parse and string.date.iso.parse", () => {
			const env = arkenv(
				{
					LAUNCH: "string.date.parse",
					DEPLOYED_AT: "string.date.iso.parse",
				},
				{
					env: {
						LAUNCH: "2026-01-01",
						DEPLOYED_AT: "2026-01-01T00:00:00Z",
					},
				},
			);

			expect(env.LAUNCH).toBeInstanceOf(Date);
			expect(env.LAUNCH.toISOString()).toBe("2026-01-01T00:00:00.000Z");
			expect(env.DEPLOYED_AT).toBeInstanceOf(Date);
			expect(env.DEPLOYED_AT.toISOString()).toBe("2026-01-01T00:00:00.000Z");
		});

		it("supports string.date keywords with defaults", () => {
			const schema = {
				LAUNCH: "string.date = '2026-01-01'",
				DEPLOYED_AT: "string.date.iso = '2026-01-01T00:00:00Z'",
				PARSED: "string.date.parse = '2026-01-01'",
				PARSED_ISO: "string.date.iso.parse = '2026-01-01T00:00:00Z'",
			} as const;

			const fromDefaults = arkenv(schema, { env: {} });
			expect(fromDefaults.LAUNCH).toBe("2026-01-01");
			expect(fromDefaults.DEPLOYED_AT).toBe("2026-01-01T00:00:00Z");
			expect(fromDefaults.PARSED).toBeInstanceOf(Date);
			expect(fromDefaults.PARSED.toISOString()).toBe(
				"2026-01-01T00:00:00.000Z",
			);
			expect(fromDefaults.PARSED_ISO).toBeInstanceOf(Date);
			expect(fromDefaults.PARSED_ISO.toISOString()).toBe(
				"2026-01-01T00:00:00.000Z",
			);

			const fromEnv = arkenv(schema, {
				env: {
					LAUNCH: "2026-06-15",
					DEPLOYED_AT: "2026-06-15T12:30:00Z",
					PARSED: "2026-06-15",
					PARSED_ISO: "2026-06-15T12:30:00Z",
				},
			});
			expect(fromEnv.LAUNCH).toBe("2026-06-15");
			expect(fromEnv.DEPLOYED_AT).toBe("2026-06-15T12:30:00Z");
			expect(fromEnv.PARSED).toBeInstanceOf(Date);
			expect(fromEnv.PARSED.toISOString()).toBe("2026-06-15T00:00:00.000Z");
			expect(fromEnv.PARSED_ISO).toBeInstanceOf(Date);
			expect(fromEnv.PARSED_ISO.toISOString()).toBe("2026-06-15T12:30:00.000Z");
		});

		it("returns a Date when the schema also accepts Date objects", () => {
			const env = arkenv(
				{
					LAUNCH: "string.date | Date",
					OPTIONAL: "string.date.iso | Date | undefined",
					LIST: "(string.date | Date)[]",
					TEXT: "string | Date",
				},
				{
					env: {
						LAUNCH: "2026-01-01",
						OPTIONAL: "2026-01-01",
						LIST: "2026-01-01,2026-01-02",
						TEXT: "2026-01-01",
					},
				},
			);

			// ArkType 2 doesn't say in its JSON Schema that a string is a date
			const expected = (date: string) =>
				ArkErrors.prototype instanceof Array ? date : new Date(date);
			expect(env).toEqual({
				LAUNCH: expected("2026-01-01"),
				OPTIONAL: expected("2026-01-01"),
				LIST: [expected("2026-01-01"), expected("2026-01-02")],
				TEXT: "2026-01-01",
			});
		});

		it.each([
			"string.date",
			"string.date.iso",
			"string.date.parse",
			"string.date.iso.parse",
		] as const)("rejects invalid dates for %s", (keyword) => {
			expect(() =>
				arkenv({ LAUNCH: keyword }, { env: { LAUNCH: "not-a-date" } }),
			).toThrow(/date/i);
		});
	});
});
