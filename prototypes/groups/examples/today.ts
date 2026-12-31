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
	STORAGE: "'s3'",
	S3_BUCKET: "string",
	S3_REGION: "string = 'eu-west-1'",
}).or({
	STORAGE: "'local'",
	STORAGE_DIR: "string",
});

export const env = arkenv(
	type({ PORT: "number.port = 3000" }).and(stripe).and(storage),
);

if (env.STRIPE_SECRET_KEY) {
	env.STRIPE_WEBHOOK_SECRET.length; // string
}

if (env.STORAGE === "s3") {
	env.S3_BUCKET.length; // STORAGE_DIR doesn't exist here
}
