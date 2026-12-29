import { expect, test } from "bun:test";
import { app } from "../src/app";

const get = (headers?: Record<string, string>) =>
	app.handle(new Request("http://localhost/private", { headers }));

test("the private route needs the token from the environment", async () => {
	expect((await get()).status).toBe(401);
	expect(
		(await get({ authorization: "Bearer token-for-the-tests" })).status,
	).toBe(200);
});
