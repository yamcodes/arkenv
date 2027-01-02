import { describe, expect, it } from "vitest";
import { arkenv, type } from "../../index";

describe("records", () => {
	it("parses a record and converts its values", () => {
		const env = arkenv(
			{
				LIMITS: "Record<string, number>",
				FLAGS: "Record<string, boolean>",
				LABELS: "Record<string, string>",
				ANYTHING: "object",
			},
			{
				env: {
					LIMITS: '{"a":1,"b":"2"}',
					FLAGS: '{"a":"true"}',
					LABELS: '{"a":"1","b":"true"}',
					ANYTHING: '{"a":"1"}',
				},
			},
		);

		expect(env).toEqual({
			LIMITS: { a: 1, b: 2 },
			FLAGS: { a: true },
			LABELS: { a: "1", b: "true" },
			ANYTHING: { a: "1" },
		});
	});

	it("parses a record next to a text option", () => {
		const schema = { LIMITS: "'auto' | Record<string, number>" } as const;
		const parse = (LIMITS: string) => arkenv(schema, { env: { LIMITS } });

		expect(parse("auto")).toEqual({ LIMITS: "auto" });
		expect(parse('{"a":"1"}')).toEqual({ LIMITS: { a: 1 } });
	});
});

describe("records in a union of schemas", () => {
	it("parses a record that only one option has", () => {
		const schema = type({
			STORAGE: "'s3'",
			LIMITS: "Record<string, number>",
		}).or({ STORAGE: "'local'" });

		expect(
			arkenv(schema, { env: { STORAGE: "s3", LIMITS: '{"a":"1"}' } }),
		).toEqual({ STORAGE: "s3", LIMITS: { a: 1 } });
	});
});

describe("tuples", () => {
	it("converts each item to its own type", () => {
		const env = arkenv(
			{ SERVER: type(["string", "number", "boolean"]) },
			{ env: { SERVER: "1, 2, true" } },
		);

		expect(env.SERVER).toEqual(["1", 2, true]);
	});
});

// Converting any of these would change a value that is already valid
describe("strings that the schema accepts", () => {
	it("keeps a string when a record is the other option", () => {
		const value = '{"a":1}';
		const env = arkenv(
			{ VALUE: "string | Record<string, number>" },
			{ env: { VALUE: value } },
		);

		expect(env.VALUE).toBe(value);
	});

	it("keeps strings in the items of a tuple and the keys of an object", () => {
		const env = arkenv(
			{
				PAIR: type(["string", "string | number"]),
				CONFIG: { name: "string", "[string]": "string | number" },
			},
			{ env: { PAIR: "a,2", CONFIG: '{"name":"x","a":"1"}' } },
		);

		expect(env).toEqual({
			PAIR: ["a", "2"],
			CONFIG: { name: "x", a: "1" },
		});
	});
});
