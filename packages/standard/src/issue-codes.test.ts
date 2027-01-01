import type { StandardSchemaV1 } from "@repo/types";
import { toJsonSchema } from "@valibot/to-json-schema";
import { type } from "arktype";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import { z as z3 } from "zod/v3";
import arkenv from "./safe";

/**
 * Validate one value and return the code and metadata of its issue.
 *
 * @param validator The Standard Schema validator for the variable
 * @param value The raw environment value
 * @returns The issue's `code` and `meta`
 */
const issueFor = (validator: StandardSchemaV1, value: string | undefined) => {
	const result = arkenv(
		{ KEY: validator },
		{
			env: { KEY: value },
			// Some Valibot actions have no JSON Schema, which only coercion needs
			toJsonSchema: (schema) =>
				validator["~standard"].vendor === "valibot"
					? toJsonSchema(schema as v.GenericSchema, { errorMode: "ignore" })
					: undefined,
		},
	);
	if (result.success) return expect.fail("Should have failed");
	expect(result.issues).toHaveLength(1);
	const { code, meta } = result.issues[0];
	return { code, meta };
};

describe("issue codes", () => {
	it.each<[string, StandardSchemaV1]>([
		["Zod hostname", z.hostname()],
		["Zod URL", z.url()],
		["Zod email", z.email()],
		["Zod UUID", z.uuid()],
		["Zod IP", z.ipv4()],
		["Zod ISO date", z.iso.date()],
		["Zod prefix", z.string().startsWith("a")],
		["Zod union with a format", z.union([z.ipv4(), z.literal("localhost")])],
		["Valibot URL", v.pipe(v.string(), v.url())],
		["Valibot email", v.pipe(v.string(), v.email())],
		["Valibot UUID", v.pipe(v.string(), v.uuid())],
		["Valibot IP", v.pipe(v.string(), v.ip())],
		["Valibot ISO date", v.pipe(v.string(), v.isoDate())],
		[
			"Valibot union of formats",
			v.union([v.pipe(v.string(), v.url()), v.pipe(v.string(), v.email())]),
		],
		["ArkType URL", type("string.url")],
		["ArkType IP", type("string.ip")],
	])("reports a failed %s as INVALID_FORMAT", (_name, validator) => {
		expect(issueFor(validator, "?!(")).toEqual({
			code: "INVALID_FORMAT",
			meta: {},
		});
	});

	it("reports a failed Zod 3 format as INVALID_FORMAT", () => {
		expect(issueFor(z3.string().url(), "?!(").code).toBe("INVALID_FORMAT");
	});

	it.each<[string, StandardSchemaV1]>([
		["Zod", z.string().regex(/^a$/, "nope")],
		["Zod 3", z3.string().regex(/^a$/)],
		["Valibot", v.pipe(v.string(), v.regex(/^a$/))],
		["ArkType", type("/^a$/")],
	])("reports a failed %s regex as PATTERN_MISMATCH", (_name, validator) => {
		expect(issueFor(validator, "b").code).toBe("PATTERN_MISMATCH");
	});

	it.each<[string, StandardSchemaV1]>([
		["Zod refine", z.string().refine(() => false)],
		[
			"Valibot check",
			v.pipe(
				v.string(),
				v.check(() => false),
			),
		],
		["ArkType narrow", type("string").narrow(() => false)],
	])("reports a failed %s as CUSTOM", (_name, validator) => {
		expect(issueFor(validator, "b").code).toBe("CUSTOM");
	});

	it.each<[string, StandardSchemaV1, string]>([
		["Zod number", z.number(), "x"],
		["Zod integer", z.int(), "1.5"],
		["Zod enum", z.enum(["a"]), "x"],
		["Valibot number", v.number(), "x"],
		["Valibot integer", v.pipe(v.number(), v.integer()), "1.5"],
		["Valibot picklist", v.picklist(["a"]), "x"],
		["Valibot union", v.union([v.literal("a"), v.literal("b")]), "x"],
		["ArkType number", type("number"), "x"],
		["ArkType integer", type("number.integer"), "1.5"],
	])("reports a failed %s as INVALID_TYPE", (_name, validator, value) => {
		expect(issueFor(validator, value)).toEqual({
			code: "INVALID_TYPE",
			meta: {},
		});
	});

	it.each<[string, StandardSchemaV1]>([
		["Zod", z.url()],
		["Valibot", v.pipe(v.string(), v.url())],
		["ArkType", type("string.url")],
	])(
		"reports a missing %s variable as MISSING_VARIABLE",
		(_name, validator) => {
			expect(issueFor(validator, undefined).code).toBe("MISSING_VARIABLE");
		},
	);

	it.each<[string, StandardSchemaV1, string, string, object]>([
		["Zod min", z.number().min(5), "1", "VALUE_TOO_SMALL", { min: 5 }],
		["Zod max", z.number().max(5), "9", "VALUE_TOO_LARGE", { max: 5 }],
		[
			"Valibot minValue",
			v.pipe(v.number(), v.minValue(5)),
			"1",
			"VALUE_TOO_SMALL",
			{ min: 5 },
		],
		[
			"Valibot maxLength",
			v.pipe(v.string(), v.maxLength(2)),
			"abc",
			"VALUE_TOO_LARGE",
			{ max: 2 },
		],
		[
			"Valibot maxBytes",
			v.pipe(v.string(), v.maxBytes(1)),
			"abc",
			"VALUE_TOO_LARGE",
			{ max: 1 },
		],
		[
			"Valibot gtValue",
			v.pipe(v.number(), v.gtValue(5)),
			"1",
			"VALUE_TOO_SMALL",
			{ min: 5 },
		],
		[
			"Valibot length",
			v.pipe(v.string(), v.length(2)),
			"abc",
			"INVALID_FORMAT",
			{ min: 2, max: 2 },
		],
		["ArkType max", type("number <= 5"), "9", "VALUE_TOO_LARGE", { max: 5 }],
	])("reports the limit of %s", (_name, validator, value, code, meta) => {
		expect(issueFor(validator, value)).toEqual({ code, meta });
	});

	// Some ArkType 2 versions do this for a custom check that only sets a message
	it("reports an issue whose `expected` getter throws", () => {
		const issue = {
			code: "predicate",
			message: "is not allowed",
			get expected() {
				throw new TypeError("Cannot read properties of undefined");
			},
		};
		const validator: StandardSchemaV1 = {
			"~standard": {
				version: 1,
				vendor: "arktype",
				validate: () => ({ issues: [issue] }),
			},
		};
		expect(issueFor(validator, "b").code).toBe("CUSTOM");
	});
});
