import arkenv, { type } from "@arkenv/core";
export const env = arkenv(
	type({ PORT: "number = 3000" }).and(
		type({ STRIPE_KEY: "string", STRIPE_HOOK: "string" }).or({
			"STRIPE_KEY?": "undefined",
			"STRIPE_HOOK?": "undefined",
		}),
	),
);
