// The idea: group() inside the normal arkenv()
import arkenv, { group, type } from "../lib/arkenv";

export const env = arkenv({
	PORT: "number.port = 3000",

	// All or none, because of the `?`
	"stripe?": group({
		STRIPE_SECRET_KEY: "string",
		STRIPE_WEBHOOK_SECRET: "string",
	}),

	// Pick one
	storage: group(
		type({
			STORAGE: "'s3'",
			S3_BUCKET: "string",
			S3_REGION: "string = 'eu-west-1'",
		}).or({
			STORAGE: "'local'",
			STORAGE_DIR: "string",
		}),
	),
});

const startStripe = (keys: NonNullable<typeof env.stripe>) =>
	keys.STRIPE_WEBHOOK_SECRET.length;

if (env.stripe) startStripe(env.stripe); // one check, passed as a whole

if (env.storage.STORAGE === "s3") {
	env.storage.S3_BUCKET.length; // STORAGE_DIR doesn't exist here
}
