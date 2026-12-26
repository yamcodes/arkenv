import {
	beginSchemaCapture,
	endSchemaCapture,
	isCapturingSchema,
} from "@repo/utils";
import { afterEach, describe, expect, it } from "vitest";
import arkenv, { arkenv as namedArkenv } from "./safe";
import { resolvedArktypeMajor } from "./test-utils/resolved-arktype-major";

describe("arkenv from @arkenv/core/safe", () => {
	afterEach(() => {
		endSchemaCapture();
	});

	it("exports the same function as default and named", () => {
		expect(arkenv).toBe(namedArkenv);
	});

	it("should run arkenv safely", () => {
		const result = arkenv({ PORT: "number" }, { env: { PORT: "3000" } });
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data).toEqual({ PORT: 3000 });
		}
	});

	it("should return failure with invalid input", () => {
		const result = arkenv({ PORT: "number" }, { env: { PORT: "abc" } });
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.issues).toBeDefined();
			expect(result.issues.length).toBe(1);
			expect(result.issues[0].path).toBe("PORT");
		}
	});

	it("should return an issue for a rejected undeclared key", () => {
		const result = arkenv(
			{ HOST: "string" },
			{
				env: { HOST: "localhost", EXTRA: "1" },
				onUndeclaredKey: "reject",
			},
		);
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.issues).toHaveLength(1);
			expect(result.issues[0]).toMatchObject({
				// ArkType 2 has no dedicated code for undeclared keys
				code: resolvedArktypeMajor() < 3 ? "CUSTOM" : "UNDECLARED_KEY",
				path: "EXTRA",
			});
		}
	});

	it("records the schema during CLI capture without validating env", () => {
		beginSchemaCapture();
		const result = arkenv(
			{ DATABASE_URL: "string", PORT: "number = 3000" },
			{ env: {} },
		);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data).toEqual({});
		}
		expect(isCapturingSchema()).toBe(true);
		expect(endSchemaCapture()).toEqual([
			{
				DATABASE_URL: "string",
				PORT: "number = 3000",
			},
		]);
	});
});
