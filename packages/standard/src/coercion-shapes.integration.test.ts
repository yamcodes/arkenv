import { toJsonSchema } from "@valibot/to-json-schema";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import * as zMini from "zod/mini";
import { z as z3 } from "zod/v3";
import { zodToJsonSchema } from "zod-to-json-schema";
import { arkenv } from "./index";
import { arkenv as arkenvValibot } from "./valibot";
import { arkenv as arkenvMini } from "./zod-mini";

const zod = (schema: z.ZodType, value: string) =>
	arkenv({ VALUE: schema }, { env: { VALUE: value } }).VALUE;

const mini = (schema: zMini.ZodMiniType, value: string) =>
	arkenvMini({ VALUE: schema }, { env: { VALUE: value } }).VALUE;

const zod3 = (schema: z3.ZodTypeAny, value: string) =>
	arkenv(
		{ VALUE: schema },
		{
			env: { VALUE: value },
			toJsonSchema: (schema) =>
				zodToJsonSchema(schema as z3.ZodTypeAny, { $refStrategy: "none" }),
		},
	).VALUE;

const valibot = (schema: v.GenericSchema, value: string) =>
	arkenvValibot({ VALUE: schema }, { env: { VALUE: value } }).VALUE;

const valibotCallback = (schema: v.GenericSchema, value: string) =>
	arkenv(
		{ VALUE: schema },
		{
			env: { VALUE: value },
			toJsonSchema: (schema) => toJsonSchema(schema as v.GenericSchema),
		},
	).VALUE;

describe("records", () => {
	it.each([
		["Zod", (value: string) => zod(z.record(z.string(), z.number()), value)],
		[
			"Zod Mini",
			(value: string) =>
				mini(zMini.record(zMini.string(), zMini.number()), value),
		],
		["Zod v3", (value: string) => zod3(z3.record(z3.number()), value)],
		[
			"Valibot",
			(value: string) => valibot(v.record(v.string(), v.number()), value),
		],
		[
			"Valibot with toJsonSchema",
			(value: string) =>
				valibotCallback(v.record(v.string(), v.number()), value),
		],
	])("parses a record and its numbers with %s", (_name, parse) => {
		expect(parse('{"a":1,"b":"2"}')).toEqual({ a: 1, b: 2 });
	});

	it("converts booleans, and keeps strings that look like other values", () => {
		expect(
			zod(z.record(z.string(), z.boolean()), '{"a":"true","b":false}'),
		).toEqual({ a: true, b: false });
		expect(
			zod(z.record(z.string(), z.string()), '{"a":"1","b":"true"}'),
		).toEqual({ a: "1", b: "true" });
	});

	it("parses the record in our schema guide", () => {
		const METADATA = v.optional(v.record(v.string(), v.unknown()), {});
		expect(valibot(METADATA, '{"a":"1","b":[true]}')).toEqual({
			a: "1",
			b: [true],
		});
		expect(arkenvValibot({ METADATA }, { env: {} })).toEqual({ METADATA: {} });
	});

	it("parses objects with no known keys", () => {
		const value = { a: "1" };
		const json = JSON.stringify(value);
		expect(zod(z.looseObject({}), json)).toEqual(value);
		expect(mini(zMini.looseObject({}), json)).toEqual(value);
		expect(zod3(z3.object({}).passthrough(), json)).toEqual(value);
		expect(valibot(v.looseObject({}), json)).toEqual(value);
	});

	it("converts only the keys that the object doesn't declare", () => {
		expect(
			zod(
				z.object({ NAME: z.string() }).catchall(z.number()),
				'{"NAME":"1","a":"2"}',
			),
		).toEqual({ NAME: "1", a: 2 });
	});
});

describe("nullable values", () => {
	it.each([
		["number, Zod", () => zod(z.number().nullable(), "42"), 42],
		["nullish, Zod", () => zod(z.number().nullish(), "42"), 42],
		["boolean, Zod", () => zod(z.boolean().nullable(), "true"), true],
		["number, Zod Mini", () => mini(zMini.nullable(zMini.number()), "42"), 42],
		["number, Zod v3", () => zod3(z3.number().nullable(), "42"), 42],
		["boolean, Zod v3", () => zod3(z3.boolean().nullish(), "true"), true],
		["number, Valibot", () => valibot(v.nullable(v.number()), "42"), 42],
	])("converts a nullable %s", (_name, parse, expected) => {
		expect(parse()).toBe(expected);
	});
});

// Converting any of these would change a value that is already valid
describe("strings that the schema accepts", () => {
	it.each(["42", "true", '{"a":1}'])("keeps %s", (value) => {
		expect(zod(z.string().nullable(), value)).toBe(value);
		expect(zod(z.union([z.string(), z.number()]), value)).toBe(value);
		expect(
			zod(z.union([z.string(), z.record(z.string(), z.any())]), value),
		).toBe(value);
		expect(zod3(z3.union([z3.string(), z3.number()]), value)).toBe(value);
		expect(valibot(v.union([v.string(), v.looseObject({})]), value)).toBe(
			value,
		);
	});

	it("keeps them inside an object too", () => {
		const value = { NAME: "x", a: "1" };
		const json = JSON.stringify(value);
		const NAME = z.string();
		expect(
			zod(z.object({ NAME }).catchall(z.union([z.string(), z.number()])), json),
		).toEqual(value);
		expect(
			zod(
				z.union([
					z.object({ NAME }).catchall(z.string()),
					z.object({ NAME }).catchall(z.number()),
				]),
				json,
			),
		).toEqual(value);
	});
});
