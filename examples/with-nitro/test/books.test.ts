import { serverFetch } from "nitro";
import { expect, test } from "vitest";

test("the books need a token", async () => {
	const response = await serverFetch("/api/books");

	expect(response.status).toBe(401);
});

test("the token returns the books", async () => {
	const response = await serverFetch("/api/books", {
		headers: { authorization: "Bearer token-for-the-tests" },
	});

	expect(await response.json()).toEqual(["Dune", "Emma"]);
});
