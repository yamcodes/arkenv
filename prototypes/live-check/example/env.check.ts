import { once } from "node:events";
import net from "node:net";
import pg from "pg";
import { defineChecks } from "../src/live-check";
import type { env } from "./env";

export default defineChecks<typeof env>({
	DATABASE_URL: async (url) => {
		const client = new pg.Client(url);
		await client.connect();
		await client.query("select 1");
		await client.end();
	},
	// Only proves that something is listening
	REDIS_URL: async (url) => {
		const { hostname, port } = new URL(url);
		const socket = net.connect(Number(port || 6379), hostname);
		await once(socket, "connect");
		socket.end();
	},
	NPM_TOKEN: (token, { signal }) =>
		fetch("https://registry.npmjs.org/-/whoami", {
			headers: { authorization: `Bearer ${token}` },
			signal,
		}),
	STRIPE_SECRET_KEY: (key, { signal }) =>
		fetch("https://api.stripe.com/v1/balance", {
			headers: { authorization: `Bearer ${key}` },
			signal,
		}),
	// A key that only means something together with its URL
	SHOP_API_KEY: (key, { env, signal }) =>
		fetch(new URL("/me", env.SHOP_API_URL), {
			headers: { authorization: `Bearer ${key}` },
			signal,
		}),
});
