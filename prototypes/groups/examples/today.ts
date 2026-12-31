// The same rules in plain ArkEnv 1.0. Nothing here is new.
import arkenv, { type } from "@arkenv/core";

// All or none: every name is written twice
const stripe = type({
	STRIPE_SECRET_KEY: "string",
	STRIPE_WEBHOOK_SECRET: "string",
}).or({
	"STRIPE_SECRET_KEY?": "undefined",
	"STRIPE_WEBHOOK_SECRET?": "undefined",
});

// Pick one
const storage = type({
	STORAGE_TYPE: "'s3'",
	STORAGE_BUCKET: "string",
	STORAGE_REGION: "string = 'eu-west-1'",
}).or({
	STORAGE_TYPE: "'local'",
	STORAGE_DIR: "string",
});

export const env = arkenv(
	type({ PORT: "number.port = 3000" }).and(stripe).and(storage),
);

if (env.STRIPE_SECRET_KEY) {
	env.STRIPE_WEBHOOK_SECRET.length; // string
}

if (env.STORAGE_TYPE === "s3") {
	env.STORAGE_BUCKET.length; // STORAGE_DIR doesn't exist here
}
