// The idea: group() inside the normal arkenv()
import arkenv, { group, type } from "../lib/arkenv";

export const env = arkenv({
	PORT: "number.port = 3000",

	// Names come from the path, and `names` overrides one
	db: group(
		{
			url: "string.url", // DATABASE_URL
			poolSize: "number = 10", // DB_POOL_SIZE
		},
		{ names: { url: "DATABASE_URL" } },
	),

	// All or none, because of the `?`
	"stripe?": group({
		secretKey: "string", // STRIPE_SECRET_KEY
		webhookSecret: "string", // STRIPE_WEBHOOK_SECRET
	}),

	// Pick one
	storage: group(
		type({
			type: "'s3'", // STORAGE_TYPE
			bucket: "string", // STORAGE_BUCKET
			region: "string = 'eu-west-1'", // STORAGE_REGION
		}).or({
			type: "'local'",
			dir: "string", // STORAGE_DIR
		}),
	),
});

const startStripe = (keys: NonNullable<typeof env.stripe>) =>
	keys.webhookSecret.length;

if (env.stripe) startStripe(env.stripe); // one check, passed as a whole

if (env.storage.type === "s3") {
	env.storage.bucket.length; // `dir` doesn't exist here
}
