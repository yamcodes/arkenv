import { describe, expect, it } from "vitest";
import {
	assertTransformModeCall,
	isTransformModeCall,
	PRECOMPILE_NOT_SUPPORTED,
	pluginOptionNotSupportedMessage,
	SCHEMA_DEFINE_REMOVED,
	TRANSFORM_OPTION_KEYS,
} from "./transform-options";

describe("isTransformModeCall", () => {
	it("detects transform-mode calls", () => {
		expect(isTransformModeCall(undefined, undefined)).toBe(true);
		expect(isTransformModeCall({}, undefined)).toBe(true);
		expect(isTransformModeCall({ schemaPath: "src/env.ts" }, undefined)).toBe(
			true,
		);
		expect(isTransformModeCall({ clientPrefix: "VITE_" }, undefined)).toBe(
			true,
		);
		expect(
			isTransformModeCall(
				{ schemaPath: "env.ts", clientPrefix: ["VITE_", "PUBLIC_"] },
				undefined,
			),
		).toBe(true);
		expect(isTransformModeCall({ logLevel: "silent" }, undefined)).toBe(true);
	});

	it("returns false for schema definitions, runtime options, or two-argument calls", () => {
		expect(isTransformModeCall({ VITE_API_URL: "string" }, undefined)).toBe(
			false,
		);
		expect(
			isTransformModeCall({ VITE_API_URL: "string" }, { coerce: true }),
		).toBe(false);
		expect(isTransformModeCall({ coerce: true }, undefined)).toBe(false);
		expect(isTransformModeCall({ env: { PORT: "3000" } }, undefined)).toBe(
			false,
		);
		expect(isTransformModeCall({ toJsonSchema: () => ({}) }, undefined)).toBe(
			false,
		);
		expect(isTransformModeCall(null, undefined)).toBe(false);
		expect(isTransformModeCall("string", undefined)).toBe(false);
	});

	it("limits allowed keys to build-time plugin options", () => {
		expect([...TRANSFORM_OPTION_KEYS].sort()).toEqual(
			["clientPrefix", "logLevel", "logger", "precompile", "schemaPath"].sort(),
		);
	});
});

describe("assertTransformModeCall", () => {
	it("rejects runtime validation keys as plugin options", () => {
		for (const key of [
			"env",
			"coerce",
			"toJsonSchema",
			"onUndeclaredKey",
			"arrayFormat",
			"emptyAsUndefined",
			"debugSecrets",
		]) {
			expect(() => assertTransformModeCall({ [key]: true }, undefined)).toThrow(
				pluginOptionNotSupportedMessage([key]),
			);
			expect(() =>
				assertTransformModeCall({ [key]: true }, undefined),
			).not.toThrow(SCHEMA_DEFINE_REMOVED);
		}
		expect(
			pluginOptionNotSupportedMessage(["coerce", "arrayFormat"]),
		).toContain("are not plugin options");
	});

	it("rejects `precompile` in a plugin that can't do it", () => {
		const options = { precompile: true };
		expect(() => assertTransformModeCall(options, undefined)).toThrow(
			PRECOMPILE_NOT_SUPPORTED,
		);
		expect(() =>
			assertTransformModeCall(options, undefined, true),
		).not.toThrow();
	});

	it("still rejects a schema map and a two-argument call as the removed API", () => {
		expect(() =>
			assertTransformModeCall({ VITE_API_URL: "string" }, undefined),
		).toThrow(SCHEMA_DEFINE_REMOVED);
		expect(() =>
			assertTransformModeCall({ VITE_API_URL: "string" }, { coerce: true }),
		).toThrow(SCHEMA_DEFINE_REMOVED);
	});
});
