import type { Dict } from "@repo/types";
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

	describe("dates", () => {
		const DATE = "2026-01-01T00:00:00.000Z";
		const FALLBACK = "2020-01-01T00:00:00.000Z";

		it("should keep the original string for date keywords", () => {
			const env = arkenv(
				{
					ANY: "string.date",
					ISO: "string.date.iso",
					OPTIONAL: "string.date | undefined",
					LIST: "string.date[]",
				},
				{
					env: {
						ANY: DATE,
						ISO: DATE,
						OPTIONAL: DATE,
						LIST: `${DATE},${DATE}`,
					},
				},
			);
			expect(env).toEqual({
				ANY: DATE,
				ISO: DATE,
				OPTIONAL: DATE,
				LIST: [DATE, DATE],
			});
		});

		it("should return a Date for date parse keywords", () => {
			const env = arkenv(
				{ ANY: "string.date.parse", ISO: "string.date.iso.parse" },
				{ env: { ANY: DATE, ISO: DATE } },
			);
			expect(env).toEqual({ ANY: new Date(DATE), ISO: new Date(DATE) });
		});

		it("should use the variable over the default, and the default when it's missing", () => {
			const schema = {
				ANY: `string.date = '${FALLBACK}'`,
				ISO: `string.date.iso = '${FALLBACK}'`,
				PARSED: `string.date.parse = '${FALLBACK}'`,
				ISO_PARSED: `string.date.iso.parse = '${FALLBACK}'`,
			} as const;

			expect(
				arkenv(schema, {
					env: { ANY: DATE, ISO: DATE, PARSED: DATE, ISO_PARSED: DATE },
				}),
			).toEqual({
				ANY: DATE,
				ISO: DATE,
				PARSED: new Date(DATE),
				ISO_PARSED: new Date(DATE),
			});
			expect(arkenv(schema, { env: {} })).toEqual({
				ANY: FALLBACK,
				ISO: FALLBACK,
				PARSED: new Date(FALLBACK),
				ISO_PARSED: new Date(FALLBACK),
			});
		});

		it.each([
			"string.date",
			"string.date.iso",
			"string.date.parse",
			"string.date.iso.parse",
			"string.date | undefined",
		] as const)("should reject an invalid date for %s", (keyword) => {
			expect(() =>
				arkenv({ LAUNCH: keyword }, { env: { LAUNCH: "soon" } }),
			).toThrow(/LAUNCH.*date/s);
		});
	});
});
