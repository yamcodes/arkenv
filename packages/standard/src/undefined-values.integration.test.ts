import * as v from "valibot";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import * as zMini from "zod/mini";
import { z as z3 } from "zod/v3";
import { zodToJsonSchema } from "zod-to-json-schema";
import { arkenv } from "./index";
import { arkenv as arkenvValibot } from "./valibot";
import { arkenv as arkenvMini } from "./zod-mini";

const env = { PORT: undefined, HOST: undefined };

describe("variables set to undefined", () => {
	it.each([
		[
			"Zod",
			() =>
				arkenv(
					{ PORT: z.number().default(3000), HOST: z.string().optional() },
					{ env },
				),
		],
		[
			"Zod Mini",
			() =>
				arkenvMini(
					{
						PORT: zMini._default(zMini.number(), 3000),
						HOST: zMini.optional(zMini.string()),
					},
					{ env },
				),
		],
		[
			"Zod v3",
			() =>
				arkenv(
					{ PORT: z3.number().default(3000), HOST: z3.string().optional() },
					{
						env,
						toJsonSchema: (schema) =>
							zodToJsonSchema(schema as z3.ZodTypeAny, {
								$refStrategy: "none",
							}),
					},
				),
		],
		[
			"Valibot",
			() =>
				arkenvValibot(
					{
						PORT: v.optional(v.number(), 3000),
						HOST: v.optional(v.string()),
					},
					{ env },
				),
		],
	])("applies defaults and accepts optional keys with %s", (_name, parse) => {
		expect(parse()).toEqual({ PORT: 3000, HOST: undefined });
	});
});
