import { describe, expect, it } from "vitest";
import { applyCoercion, findCoercionPaths, stripEmptyStrings } from "./shared";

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

describe("findCoercionPaths", () => {
	it("tells a key with a slash apart from a nested key", () => {
		const paths = findCoercionPaths({
			type: "object",
			properties: {
				"a/b": { type: "number" },
				a: { type: "object", properties: { b: { type: "number" } } },
			},
		});

		expect(paths).toContainEqual({ path: ["a/b"], type: "primitive" });
		expect(paths).toContainEqual({ path: ["a", "b"], type: "primitive" });
	});

	it("lists a target once when several branches need it", () => {
		const paths = findCoercionPaths({
			anyOf: [{ type: "number" }, { type: "boolean" }],
		});

		expect(paths).toEqual([{ path: [], type: "primitive" }]);
	});

	it("does not coerce date-formatted strings into Date objects", () => {
		expect(findCoercionPaths({ type: "string", format: "date-time" })).toEqual(
			[],
		);
		expect(findCoercionPaths({ type: "string", format: "date" })).toEqual([]);

		const schema = {
			type: "object",
			properties: {
				LAUNCH: { type: "string", format: "date" },
				CREATED_AT: { type: "string", format: "date-time" },
				NESTED: {
					type: "object",
					properties: {
						AT: { type: "string", format: "date-time" },
					},
				},
				DATES: {
					type: "array",
					items: { type: "string", format: "date" },
				},
			},
		};

		const targets = findCoercionPaths(schema);
		expect(targets).toEqual([
			{ path: [], type: "object" },
			{ path: ["NESTED"], type: "object" },
			{ path: ["DATES"], type: "array" },
		]);

		const env = {
			LAUNCH: "2026-01-01",
			CREATED_AT: "2026-01-01T00:00:00Z",
			NESTED: '{"AT":"2026-01-01T00:00:00Z"}',
			DATES: "2026-01-01,2026-06-15",
		};
		const coerced = applyCoercion(env, targets);
		expect(coerced).toEqual({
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

		const result = applyCoercion(env, [
			{ path: ["DATABASE", "port"], type: "primitive" },
			{ path: ["API", "retries"], type: "primitive" },
		]) as typeof env;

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

		const result = applyCoercion(env, [
			{ path: ["DATABASE", "port"], type: "primitive" },
		]) as typeof env;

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

		const result = applyCoercion(env, [
			{ path: ["DATABASE", "port"], type: "primitive" },
		]) as typeof env;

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

		const result = applyCoercion(env, [
			{ path: ["ports", "*"], type: "primitive" },
		]) as typeof env;

		expect(result.ports).toEqual([3000, 4000]);
		expect(result.tags).toBe(env.tags); // Untouched array retains reference
	});
});
