import type { env } from "../example/env";
import { defineChecks } from "../src/live-check";

export default defineChecks<typeof env>({
	// @ts-expect-error a name that isn't in env.ts
	DATABSE_URL: () => {},
	PORT: (port) => port.toFixed(),
	STRIPE_SECRET_KEY: (key) => key.length,
	// @ts-expect-error PORT is a number, not a string
	REDIS_URL: (url) => url.toFixed(),
});
