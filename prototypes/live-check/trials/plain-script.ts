// The same checks with nothing from ArkEnv except env.ts.
// Run: node --env-file=.env trials/plain-script.ts (or tsx)
import pg from "pg";
import { env } from "../example/env";

const bearer = (key: string) => ({
	headers: { authorization: `Bearer ${key}` },
	signal: AbortSignal.timeout(5000),
});
const ok = async (request: Promise<Response>) => {
	const response = await request;
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
};

const checks = {
	DATABASE_URL: async () => {
		const client = new pg.Client({
			connectionString: env.DATABASE_URL,
			connectionTimeoutMillis: 5000,
		});
		await client.connect();
		await client.end();
	},
	NPM_TOKEN: () =>
		ok(fetch("https://registry.npmjs.org/-/whoami", bearer(env.NPM_TOKEN))),
	SHOP_API_KEY: () =>
		ok(fetch(new URL("/me", env.SHOP_API_URL), bearer(env.SHOP_API_KEY))),
};

await Promise.all(
	Object.entries(checks).map(async ([key, check]) => {
		try {
			await check();
			console.log(`✔ ${key}`);
		} catch (error) {
			console.error(`✖ ${key}: ${(error as Error).message}`);
			process.exitCode = 1;
		}
	}),
);
