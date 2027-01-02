import { type } from "arktype";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import * as zMini from "zod/mini";
import { z as z3 } from "zod/v3";
import { zodToJsonSchema } from "zod-to-json-schema";
import { arkenv } from "./index";
import { arkenv as arkenvValibot } from "./valibot";
import { arkenv as arkenvZodMini } from "./zod-mini";

const DAY = "2026-01-01";
// Too long for a number, so it changes if it's converted to one first
const BIG = "9007199254740993";
const OBJECT = `{"PORT":"1","AT":"${DAY}"}`;

const env = {
	PORT: "3000",
	DATE: DAY,
	BIG,
	CUSTOM: "042",
	OBJECT,
	EITHER: "5",
};
const parsed = {
	PORT: 3000,
	DATE: new Date(DAY),
	BIG: BigInt(BIG),
	CUSTOM: "042",
	OBJECT: { PORT: 1, AT: new Date(DAY) },
	EITHER: 5,
};
const isText = (value: unknown) => typeof value === "string";

/**
 * Schemas that the library can't fully write as JSON Schema, next to parts that
 * need coercion.
 */
describe("schemas that JSON Schema can't describe", () => {
	it("accepts them in Zod 4", () => {
		expect(
			arkenv(
				{
					PORT: z.number(),
					DATE: z.coerce.date(),
					BIG: z.coerce.bigint(),
					CUSTOM: z.custom<string>(isText),
					OBJECT: z.object({ PORT: z.number(), AT: z.coerce.date() }),
					EITHER: z.union([z.number(), z.custom<"auto">((x) => x === "auto")]),
				},
				{ env },
			),
		).toEqual(parsed);
	});

	it("accepts them in Zod Mini", () => {
		expect(
			arkenvZodMini(
				{
					PORT: zMini.number(),
					DATE: zMini.coerce.date(),
					BIG: zMini.coerce.bigint(),
					CUSTOM: zMini.custom<string>(isText),
					OBJECT: zMini.object({
						PORT: zMini.number(),
						AT: zMini.coerce.date(),
					}),
					EITHER: zMini.union([
						zMini.number(),
						zMini.custom<"auto">((x) => x === "auto"),
					]),
				},
				{ env },
			),
		).toEqual(parsed);
	});

	it("accepts them in Zod 3", () => {
		const { BIG: _, ...rest } = parsed;
		expect(
			arkenv(
				{
					PORT: z3.number(),
					DATE: z3.coerce.date(),
					CUSTOM: z3.custom<string>(isText),
					OBJECT: z3.object({ PORT: z3.number(), AT: z3.coerce.date() }),
					EITHER: z3.union([
						z3.number(),
						z3.custom<"auto">((x) => x === "auto"),
					]),
				},
				{
					env,
					toJsonSchema: (schema) =>
						zodToJsonSchema(schema as z3.ZodTypeAny, { $refStrategy: "none" }),
				},
			),
		).toEqual(rest);
	});

	it("accepts them in Valibot", () => {
		const positive = v.check<number, string>((n) => n > 0, "not positive");
		const text = v.pipe(v.string(), v.trim());
		expect(
			arkenvValibot(
				{
					PORT: v.pipe(v.number(), positive, v.brand("Port")),
					DATE: v.pipe(text, v.toDate()),
					BIG: v.pipe(text, v.toBigint()),
					CUSTOM: text,
					OBJECT: v.object({
						PORT: v.pipe(v.number(), positive),
						AT: v.pipe(v.string(), v.toDate()),
					}),
					EITHER: v.union([v.number(), v.custom<"auto">((x) => x === "auto")]),
				},
				{ env },
			),
		).toEqual(parsed);
		expect(() =>
			arkenvValibot(
				{ PORT: v.pipe(v.number(), positive) },
				{ env: { PORT: "-1" } },
			),
		).toThrow("not positive");
	});

	it("accepts them in ArkType", () => {
		expect(
			arkenv(
				{
					PORT: type("number").narrow((n) => n > 0),
					DATE: type("string.date.parse"),
					BIG: type("string").pipe((text) => BigInt(text)),
					CUSTOM: type("string").narrow(isText),
					OBJECT: type({ PORT: "number", AT: "string.date.parse" }),
					EITHER: type("number | bigint"),
				},
				{ env },
			),
		).toEqual(parsed);
	});

	const HINT = "has no JSON Schema type for this value";

	it.each<[string, () => unknown]>([
		["Zod 4", () => arkenv({ A: z.date() }, { env: { A: DAY } })],
		["Zod Mini", () => arkenvZodMini({ A: zMini.date() }, { env: { A: DAY } })],
		["Valibot", () => arkenvValibot({ A: v.date() }, { env: { A: DAY } })],
		["ArkType", () => arkenv({ A: type("Date") }, { env: { A: DAY } })],
		[
			"a key of an object",
			() =>
				arkenv({ A: z.object({ AT: z.date() }) }, { env: { A: `{"AT":""}` } }),
		],
	])("says why a value wasn't coerced in %s", (_name, parse) => {
		expect(parse).toThrow(HINT);
	});

	it.each<[string, () => unknown]>([
		[
			"a described part of the same schema fails",
			() =>
				arkenv(
					{ A: z.object({ PORT: z.number(), AT: z.coerce.date() }) },
					{ env: { A: `{"PORT":"high","AT":"${DAY}"}` } },
				),
		],
		[
			"a described tuple item fails",
			() =>
				arkenv(
					{ A: z.tuple([z.string(), z.number()]) },
					{ env: { A: "a,high" } },
				),
		],
		["the variable is missing", () => arkenv({ A: z.date() }, { env: {} })],
	])("leaves the hint out when %s", (_name, parse) => {
		expect(parse).toThrow();
		expect(parse).not.toThrow("Hint");
	});
});
