import { expect, test } from "vitest";
import app from "../src";

const getBooks = (headers?: Record<string, string>) =>
	app.request("/books", { headers });

test("the books need the token from the environment", async () => {
	expect((await getBooks()).status).toBe(401);
	expect(
		(await getBooks({ Authorization: "Bearer token-for-the-tests" })).status,
	).toBe(200);
});
