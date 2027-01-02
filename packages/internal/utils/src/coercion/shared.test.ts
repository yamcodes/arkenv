import { describe, expect, it } from "vitest";
import { applyCoercion, stripEmptyStrings } from "./shared";

describe("stripEmptyStrings", () => {
	it("should remove keys with empty string values", () => {
		const env = { A: "", B: "value", C: "" };
		const result = stripEmptyStrings(env);
		expect(result).toEqual({ B: "value" });
	});

	it("should preserve keys with undefined values", () => {
		const env = { A: undefined, B: "value" };
		const result = stripEmptyStrings(env);
		expect(result).toEqual({ A: undefined, B: "value" });
	});

	it("should return a new object", () => {
		const env = { A: "value" };
		const result = stripEmptyStrings(env);
		expect(result).not.toBe(env);
	});
});

describe("applyCoercion", () => {
	it("tells a key with a slash apart from a nested key", () => {
		const schema = {
			type: "object",
			properties: {
				"a/b": { type: "number" },
				a: { type: "object", properties: { b: { type: "string" } } },
			},
		};

		expect(applyCoercion(schema, { "a/b": "1", a: { b: "1" } })).toEqual({
			"a/b": 1,
			a: { b: "1" },
		});
	});

	it("treats a key named like an object method as undeclared", () => {
		const schema = {
			type: "object",
			properties: { PORT: { type: "number" } },
			additionalProperties: { type: "number" },
		};

		expect(applyCoercion(schema, { PORT: "1", constructor: "2" })).toEqual({
			PORT: 1,
			constructor: 2,
		});
	});

	it("converts a value that several branches describe", () => {
		const schema = { anyOf: [{ type: "number" }, { type: "boolean" }] };

		expect(applyCoercion(schema, "1")).toBe(1);
		expect(applyCoercion(schema, "true")).toBe(true);
	});

	it("keeps the items of a list that a number type comes after", () => {
		const number = { type: "number" };
		const list = { type: "array", items: { type: "string" } };

		expect(applyCoercion({ anyOf: [number, list, number] }, "1,2")).toEqual([
			"1",
			"2",
		]);
	});

	it("does not coerce date-formatted strings into Date objects", () => {
		const schema = {
			type: "object",
			properties: {
				LAUNCH: { type: "string", format: "date" },
				CREATED_AT: { type: "string", format: "date-time" },
				NESTED: {
					type: "object",
					properties: { AT: { type: "string", format: "date-time" } },
				},
				DATES: { type: "array", items: { type: "string", format: "date" } },
			},
		};

		expect(
			applyCoercion(schema, {
				LAUNCH: "2026-01-01",
				CREATED_AT: "2026-01-01T00:00:00Z",
				NESTED: '{"AT":"2026-01-01T00:00:00Z"}',
				DATES: "2026-01-01,2026-06-15",
			}),
		).toEqual({
			LAUNCH: "2026-01-01",
			CREATED_AT: "2026-01-01T00:00:00Z",
			NESTED: { AT: "2026-01-01T00:00:00Z" },
			DATES: ["2026-01-01", "2026-06-15"],
		});
	});
});

describe("applyCoercion - safety and non-mutation", () => {
	it("should coerce values on frozen objects without crashing", () => {
		const env = {
			DATABASE: {
				host: "localhost",
				port: "3000",
			},
			API: {
				url: "http://localhost",
				retries: "3",
			},
		};

		Object.freeze(env);
		Object.freeze(env.DATABASE);
		Object.freeze(env.API);

		const result = applyCoercion(
			{
				type: "object",
				properties: {
					DATABASE: {
						type: "object",
						properties: { port: { type: "number" } },
					},
					API: { type: "object", properties: { retries: { type: "number" } } },
				},
			},
			env,
		);

		expect(result).toEqual({
			DATABASE: {
				host: "localhost",
				port: 3000,
			},
			API: {
				url: "http://localhost",
				retries: 3,
			},
		});

		expect(result).not.toBe(env);
		expect(result.DATABASE).not.toBe(env.DATABASE);
		expect(result.API).not.toBe(env.API);
	});

	it("should not mutate the original object", () => {
		const env = {
			DATABASE: {
				host: "localhost",
				port: "3000",
			},
		};

		const result = applyCoercion(
			{
				type: "object",
				properties: {
					DATABASE: {
						type: "object",
						properties: { port: { type: "number" } },
					},
				},
			},
			env,
		);

		expect(env.DATABASE.port).toBe("3000"); // Original remains untouched
		expect(result.DATABASE.port).toBe(3000);
	});

	it("should preserve reference equality for untouched subtrees", () => {
		const env = {
			DATABASE: {
				host: "localhost",
				port: "3000",
			},
			UNTOUCHED: {
				foo: "bar",
			},
		};

		const result = applyCoercion(
			{
				type: "object",
				properties: {
					DATABASE: {
						type: "object",
						properties: { port: { type: "number" } },
					},
				},
			},
			env,
		);

		expect(result.DATABASE.port).toBe(3000);
		expect(result.UNTOUCHED).toBe(env.UNTOUCHED); // Structural sharing holds
	});

	it("should handle arrays cleanly without in-place mutation and with structural sharing", () => {
		const env = {
			ports: ["3000", "4000"],
			tags: ["a", "b"],
		};

		Object.freeze(env);
		Object.freeze(env.ports);
		Object.freeze(env.tags);

		const result = applyCoercion(
			{
				type: "object",
				properties: { ports: { type: "array", items: { type: "number" } } },
			},
			env,
		);

		expect(result.ports).toEqual([3000, 4000]);
		expect(result.tags).toBe(env.tags); // Untouched array retains reference
	});
});
