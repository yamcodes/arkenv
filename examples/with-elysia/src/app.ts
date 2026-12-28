import { Elysia } from "elysia";
import { env } from "./env";

export const app = new Elysia()
	.get("/", () => "Hello Elysia")
	.get("/private", ({ headers, status }) =>
		headers.authorization === `Bearer ${env.API_TOKEN}`
			? "Your token is valid"
			: status(401),
	);

export type App = typeof app;
