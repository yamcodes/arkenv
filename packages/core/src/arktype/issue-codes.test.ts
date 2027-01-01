import { describe, expect, it } from "vitest";
import { type } from "@";
import arkenv from "../safe";

/**
 * Validate one value and return the code and metadata of its issue.
 *
 * @param definition The ArkType definition for the variable
 * @param value The raw environment value
 * @returns The issue's `code` and `meta`
 */
const issueFor = (definition: unknown, value: string) => {
	const result = arkenv({ KEY: definition } as never, { env: { KEY: value } });
	if (result.success) return expect.fail("Should have failed");
	expect(result.issues).toHaveLength(1);
	const { code, meta } = result.issues[0];
	return { code, meta };
};

describe("issue codes", () => {
	it.each([
		"string.host",
		"string.ip",
		"string.ip.v4",
		"string.url",
		"string.email",
		"string.uuid",
		"string.date",
		"string.date.iso",
		"string.json",
		"string.regex",
		"string.semver",
		"string.creditCard",
		"string.url | 'auto'",
	])("reports a failed %s as INVALID_FORMAT", (definition) => {
		expect(issueFor(definition, "?!(")).toEqual({
			code: "INVALID_FORMAT",
			meta: {},
		});
	});

	it("reports a credit card number with a bad checksum as INVALID_FORMAT", () => {
		expect(issueFor("string.creditCard", "4111111111111112").code).toBe(
			"INVALID_FORMAT",
		);
	});

	it("reports a failed regex as PATTERN_MISMATCH", () => {
		expect(issueFor("/^a$/", "b").code).toBe("PATTERN_MISMATCH");
	});

	// ArkType 2, whose `ArkErrors` is an array, doesn't say if a described
	// check is a keyword
	it.skipIf(Object.getPrototypeOf(type.errors) === Array)(
		"ignores a custom description",
		() => {
			expect(issueFor(type("/^a$/").describe("an A"), "b").code).toBe(
				"PATTERN_MISMATCH",
			);
			for (const format of ["string.url", "string.email", "string.host"]) {
				expect(
					issueFor(type(format as "string.url").describe("a link"), "?!(").code,
				).toBe("INVALID_FORMAT");
			}
		},
	);

	it("reports a rejection with only a message as CUSTOM", () => {
		const result = arkenv(
			{
				KEY: type("string").narrow((_, ctx) =>
					ctx.reject({ message: "is not allowed" }),
				),
			},
			{ env: { KEY: "b" } },
		);
		if (result.success) return expect.fail("Should have failed");
		expect(result.issues).toHaveLength(1);
		expect(result.issues[0].code).toBe("CUSTOM");
		expect(result.issues[0].message).toContain("is not allowed");
	});

	it("reports a failed narrow as CUSTOM", () => {
		expect(
			issueFor(
				type("string").narrow(() => false),
				"b",
			).code,
		).toBe("CUSTOM");
	});

	it.each([
		["number", "x"],
		["boolean", "x"],
		["number.integer", "1.5"],
		["'a' | 'b'", "c"],
	])(
		"reports a failed %s as INVALID_TYPE without bounds",
		(definition, value) => {
			expect(issueFor(definition, value)).toEqual({
				code: "INVALID_TYPE",
				meta: {},
			});
		},
	);

	it.each([
		["number >= 5", "1", "VALUE_TOO_SMALL", { min: 5 }],
		["string >= 5", "a", "VALUE_TOO_SMALL", { min: 5 }],
		["number <= 5", "9", "VALUE_TOO_LARGE", { max: 5 }],
		["string <= 2", "abc", "VALUE_TOO_LARGE", { max: 2 }],
		["number.port", "70000", "VALUE_TOO_LARGE", { max: 65535 }],
		["string == 3", "a", "INVALID_FORMAT", { min: 3, max: 3 }],
	])("reports the limit of %s", (definition, value, code, meta) => {
		expect(issueFor(definition, value)).toEqual({ code, meta });
	});
});
