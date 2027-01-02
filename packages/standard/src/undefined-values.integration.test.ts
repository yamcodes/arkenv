import * as v from "valibot";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import * as zMini from "zod/mini";
import { z as z3 } from "zod/v3";
import { zodToJsonSchema } from "zod-to-json-schema";
import { arkenv } from "./index";
import arkenvSafe from "./safe";
import { arkenv as arkenvValibot } from "./valibot";
import { arkenv as arkenvMini } from "./zod-mini";

type Options = {
	env: Record<string, string | undefined>;
	emptyAsUndefined?: boolean;
	onUndeclaredKey?: "ignore";
};

describe("optional variables without a value", () => {
	describe.each([
		[
			"Zod",
			(options: Options) =>
				arkenv(
					{ PORT: z.number().default(3000), HOST: z.string().optional() },
					options,
				),
		],
		[
			"Zod Mini",
			(options: Options) =>
				arkenvMini(
					{
						PORT: zMini._default(zMini.number(), 3000),
						HOST: zMini.optional(zMini.string()),
					},
					options,
				),
		],
		[
			"Zod v3",
			(options: Options) =>
				arkenv(
					{ PORT: z3.number().default(3000), HOST: z3.string().optional() },
					{
						...options,
						toJsonSchema: (schema) =>
							zodToJsonSchema(schema as z3.ZodTypeAny, {
								$refStrategy: "none",
							}),
					},
				),
		],
		[
			"Valibot",
			(options: Options) =>
				arkenvValibot(
					{
						PORT: v.optional(v.number(), 3000),
						HOST: v.optional(v.string()),
					},
					options,
				),
		],
	])("%s", (_name, parse) => {
		it("applies defaults and keeps keys that are set to undefined", () => {
			const env = parse({ env: { PORT: undefined, HOST: undefined } });
			expect(env).toStrictEqual({ PORT: 3000, HOST: undefined });
		});

		it("applies defaults and leaves out missing keys", () => {
			expect(parse({ env: {} })).toStrictEqual({ PORT: 3000 });
		});

		it("leaves out empty strings with emptyAsUndefined", () => {
			const env = parse({ env: { HOST: "" }, emptyAsUndefined: true });
			expect(env).toStrictEqual({ PORT: 3000 });
		});

		it("leaves out missing keys next to undeclared ones", () => {
			const env = parse({ env: { OTHER: "1" }, onUndeclaredKey: "ignore" });
			expect(env).toStrictEqual({ PORT: 3000, OTHER: "1" });
		});
	});

	it("leaves out missing keys in safe mode", () => {
		const result = arkenvSafe({ HOST: z.string().optional() }, { env: {} });
		expect(result).toStrictEqual({ success: true, data: {} });
	});

	it("still reports a missing required key", () => {
		const schema = { PORT: z.number(), HOST: z.string().optional() };
		expect(() => arkenv(schema, { env: {} })).toThrow(/PORT/);
	});
});
