import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import arkenv, { type } from "@";

function resolvedArktypeMajor(): number {
	const require = createRequire(import.meta.url);
	let dir = dirname(require.resolve("arktype"));
	while (dir !== dirname(dir)) {
		try {
			const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
			if (pkg.name === "arktype") {
				return Number(String(pkg.version).split(".")[0]);
			}
		} catch {}
		dir = dirname(dir);
	}
	throw new Error("Could not resolve arktype version");
}

describe("arkenv array defaults", () => {
	it("should work with arrow function array defaults", () => {
		const Thing = arkenv({
			array: type("number.integer[]").default(() => []),
		});

		expect(Thing.array).toEqual([]);
	});

	it("should work with complex array defaults", () => {
		const env = arkenv(
			{
				ALLOWED_HOSTS: type("string[]").default(() => [
					"localhost",
					"127.0.0.1",
				]),
				FEATURE_FLAGS: type("string[]").default(() => []),
				PORTS: type("number[]").default(() => [3000, 8080]),
			},
			{},
		);

		expect(env.ALLOWED_HOSTS).toEqual(["localhost", "127.0.0.1"]);
		expect(env.FEATURE_FLAGS).toEqual([]);
		expect(env.PORTS).toEqual([3000, 8080]);
	});

	it("accepts non-empty array defaults in string syntax on ArkType 3", () => {
		if (resolvedArktypeMajor() < 3) {
			expect(() =>
				arkenv({
					ALLOWED_HOSTS: "string[] = ['localhost']",
				}),
			).toThrow();
			return;
		}

		const env = arkenv({
			ALLOWED_HOSTS: "string[] = ['localhost']",
		});

		expect(env.ALLOWED_HOSTS).toEqual(["localhost"]);
	});

	it("accepts empty array and object defaults in string syntax", () => {
		const env = arkenv({
			FEATURE_FLAGS: "string[] = []",
			METADATA: "object = {}",
		});

		expect(env.FEATURE_FLAGS).toEqual([]);
		expect(env.METADATA).toEqual({});

		const Flags = type({
			FEATURE_FLAGS: "string[] = []",
			METADATA: "object = {}",
		});
		const first = Flags.assert({});
		first.FEATURE_FLAGS.push("beta");
		expect(Flags.assert({})).toEqual({
			FEATURE_FLAGS: [],
			METADATA: {},
		});
	});

	it("should support arrays with defaults and environment overrides", () => {
		const env = arkenv(
			{
				NUMBERS: type("number[]").default(() => [1, 2, 3]),
			},
			{
				env: {
					NUMBERS: "4,5,6",
				},
			},
		);

		expect(env.NUMBERS).toEqual([4, 5, 6]);
	});
});
