import type { StandardSchemaV1 } from "@repo/types";
import { type } from "arktype";
import { describe, expect, expectTypeOf, it } from "vitest";
import { ArkEnvError, arkenv } from "./index";
import arkenvSafe from "./safe";

type JsonSchema = Record<string, unknown>;

/**
 * Build a callable Standard Schema validator: a function carrying `~standard`.
 *
 * @param check Type guard deciding whether a value is valid
 * @param jsonSchema JSON Schema to expose on the value, or omit for none
 */
const callable = <T>(
	check: (value: unknown) => value is T,
	jsonSchema?: JsonSchema,
) =>
	Object.assign(() => true, {
		"~standard": {
			version: 1 as const,
			vendor: "test",
			types: undefined as { input: unknown; output: T } | undefined,
			validate: (value: unknown): StandardSchemaV1.Result<T> =>
				check(value) ? { value } : { issues: [{ message: "Invalid value" }] },
			...(jsonSchema && {
				jsonSchema: { input: () => jsonSchema, output: () => jsonSchema },
			}),
		},
	});

const isNumber = (v: unknown): v is number => typeof v === "number";
const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
const isStringArray = (v: unknown): v is string[] =>
	Array.isArray(v) && v.every((item) => typeof item === "string");
const isPoint = (v: unknown): v is { x: number } =>
	typeof v === "object" && v !== null && "x" in v && isNumber(v.x);

const jsonSchemas = {
	NUM: { type: "number" },
	BOOL: { type: "boolean" },
	LIST: { type: "array", items: { type: "string" } },
	POINT: { type: "object", properties: { x: { type: "number" } } },
} satisfies Record<string, JsonSchema>;

const env = { NUM: "42", BOOL: "true", LIST: "a, b", POINT: '{"x":1}' };
const parsed = { NUM: 42, BOOL: true, LIST: ["a", "b"], POINT: { x: 1 } };

/** Return the `ArkEnvError` thrown by `run`, failing when there is none. */
const catchArkEnvError = (run: () => unknown): ArkEnvError => {
	try {
		run();
	} catch (error) {
		expect(error).toBeInstanceOf(ArkEnvError);
		return error as ArkEnvError;
	}
	throw new Error("Expected an ArkEnvError");
};

describe("callable Standard Schema validators", () => {
	it("coerces via on-value JSON Schema and infers the output", () => {
		const schema = {
			NUM: callable(isNumber, jsonSchemas.NUM),
			BOOL: callable(isBoolean, jsonSchemas.BOOL),
			LIST: callable(isStringArray, jsonSchemas.LIST),
			POINT: callable(isPoint, jsonSchemas.POINT),
		};
		const result = arkenv(schema, { env });

		expectTypeOf(result).toEqualTypeOf<{
			NUM: number;
			BOOL: boolean;
			LIST: string[];
			POINT: { x: number };
		}>();
		expect(result).toEqual(parsed);
		expect(arkenvSafe(schema, { env })).toEqual({
			success: true,
			data: parsed,
		});
	});

	it("coerces via toJsonSchema when the value exposes no JSON Schema", () => {
		const schema = {
			NUM: callable(isNumber),
			BOOL: callable(isBoolean),
			LIST: callable(isStringArray),
			POINT: callable(isPoint),
		};
		const converted = new Map<unknown, JsonSchema>([
			[schema.NUM, jsonSchemas.NUM],
			[schema.BOOL, jsonSchemas.BOOL],
			[schema.LIST, jsonSchemas.LIST],
			[schema.POINT, jsonSchemas.POINT],
		]);
		const toJsonSchema = (validator: unknown) => converted.get(validator);

		expect(arkenv(schema, { env, toJsonSchema })).toEqual(parsed);
		expect(arkenvSafe(schema, { env, toJsonSchema })).toEqual({
			success: true,
			data: parsed,
		});
	});

	it("reports issues for invalid input", () => {
		const schema = { NUM: callable(isNumber, jsonSchemas.NUM) };
		const options = { env: { NUM: "nope" } };

		expect(
			catchArkEnvError(() => arkenv(schema, options)).issues,
		).toMatchObject([{ path: "NUM" }]);
		expect(arkenvSafe(schema, options)).toMatchObject({
			success: false,
			issues: [{ path: "NUM" }],
		});
	});

	it.each([
		["a plain function", () => true],
		[
			"a function with a non-object ~standard",
			Object.assign(() => true, { "~standard": "v1" }),
		],
		[
			"a function without validate",
			Object.assign(() => true, { "~standard": { version: 1 } }),
		],
		[
			"a function with a non-function validate",
			Object.assign(() => true, { "~standard": { validate: true } }),
		],
		["null", null],
		["undefined", undefined],
		["a number", 42],
		["an ArkType DSL string", "number"],
	])("rejects %s with INVALID_SCHEMA", (_name, validator) => {
		for (const parse of [arkenv, arkenvSafe]) {
			const error = catchArkEnvError(() =>
				parse({ PORT: validator } as never, { env: { PORT: "1" } }),
			);
			expect(error.issues).toMatchObject([
				{ path: "PORT", code: "INVALID_SCHEMA" },
			]);
		}
	});
});

describe("ArkType type() field validators", () => {
	const schema = {
		PORT: type("0 <= number.integer <= 65535"),
		// ArkType only allows `= default` on object properties, so a standalone
		// field supplies its default with a pipe.
		DEBUG: type("boolean | undefined").pipe((value) => value ?? false),
		API_URL: type("string.url"),
		TAGS: type("string[]"),
		POINT: type({ x: "number" }),
	};
	const valid = {
		PORT: "3000",
		API_URL: "https://example.com",
		TAGS: "a, b",
		POINT: '{"x":1}',
	};

	it("validates, coerces, and applies defaults", () => {
		const result = arkenv(schema, { env: valid });
		const data = {
			PORT: 3000,
			DEBUG: false,
			API_URL: "https://example.com",
			TAGS: ["a", "b"],
			POINT: { x: 1 },
		};

		expectTypeOf(result.PORT).toEqualTypeOf<number>();
		expectTypeOf(result.DEBUG).toEqualTypeOf<boolean>();
		expectTypeOf(result.API_URL).toEqualTypeOf<string>();
		expect(result).toEqual(data);
		expect(arkenvSafe(schema, { env: valid })).toEqual({ success: true, data });
		expect(arkenv(schema, { env: { ...valid, DEBUG: "true" } }).DEBUG).toBe(
			true,
		);
	});

	it("reports every failing key", () => {
		const options = {
			env: { ...valid, PORT: "70000", API_URL: "nope", POINT: '{"x":"a"}' },
		};
		const error = catchArkEnvError(() => arkenv(schema, options));

		expect(error.issues.map((issue) => issue.path)).toEqual([
			"PORT",
			"API_URL",
			"POINT.x",
		]);
		expect(error.message).toContain("PORT");
		expect(arkenvSafe(schema, options)).toMatchObject({
			success: false,
			issues: [{ path: "PORT" }, { path: "API_URL" }, { path: "POINT.x" }],
		});
	});

	it("redacts secret values", () => {
		const secrets = {
			API_SECRET: type("string.url"),
			DB_PASSWORD: type("string >= 20"),
			AUTH_TOKEN: type("'a' | 'b'"),
		};
		const options = {
			env: {
				API_SECRET: "hunter2-url",
				DB_PASSWORD: "hunter2-length",
				AUTH_TOKEN: "hunter2-enum",
			},
		};
		const error = catchArkEnvError(() => arkenv(secrets, options));
		const result = arkenvSafe(secrets, options);

		expect(error.issues).toHaveLength(3);
		expect(error.message).toContain("[REDACTED]");
		expect(error.message).not.toContain("hunter2");
		expect(result.success).toBe(false);
		if (!result.success) {
			for (const issue of result.issues) {
				expect(issue.message).not.toContain("hunter2");
			}
		}
	});

	it("redacts values a validator writes into its own message", () => {
		// ArkType 2 messages already end in `(was "<value>")`
		const validator = Object.assign(() => false, {
			"~standard": {
				version: 1 as const,
				vendor: "test",
				validate: (value: unknown) => ({
					issues: [{ message: `must be a URL string (was "${value}")` }],
				}),
			},
		});
		const messageFor = (key: string, debugSecrets = false) =>
			catchArkEnvError(() =>
				arkenv(
					{ [key]: validator },
					{ env: { [key]: "hunter2 (a)\nb" }, debugSecrets },
				),
			).message;

		expect(messageFor("API_SECRET")).toContain("[REDACTED]");
		expect(messageFor("API_SECRET")).not.toMatch(/hunter2|\(a\)/);
		expect(messageFor("API_SECRET", true)).toContain("hunter2");
		expect(messageFor("API_URL")).toContain("hunter2");
	});
});
