import { describe, expect, it } from "vitest";

describe("library import guard (source entry)", () => {
	it("throws a migration error with the v1 migration guide URL when imported directly", async () => {
		const error = await import("./index").catch((err: unknown) => err);

		expect(error).toBeInstanceOf(Error);
		expect((error as Error).message).toContain(
			"You imported the 'arkenv' package as a library",
		);
		expect((error as Error).message).toContain(
			"https://arkenv.js.org/docs/guides/migrating-to-v1",
		);
	});
});
