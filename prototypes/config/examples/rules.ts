// Prints what each automatic rule does to realistic env files.
// The files are written for this test, with names from the tools' own docs.
import { defineConfig } from "../lib/define-config.ts";
import { sharedWordConfig } from "../lib/shared-word.ts";

const files: Record<string, string> = {
	"api server": `NODE_ENV PORT HOST LOG_LEVEL DATABASE_URL REDIS_URL SESSION_SECRET
		CORS_ORIGIN SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS SENTRY_DSN MAX_UPLOAD_SIZE`,
	"next saas": `NODE_ENV DATABASE_URL BETTER_AUTH_SECRET BETTER_AUTH_URL GITHUB_CLIENT_ID
		GITHUB_CLIENT_SECRET STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET RESEND_API_KEY
		OPENAI_API_KEY NEXT_PUBLIC_APP_URL NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
		NEXT_PUBLIC_POSTHOG_KEY NEXT_PUBLIC_POSTHOG_HOST`,
	"aws worker": `AWS_REGION AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY S3_BUCKET
		SQS_QUEUE_URL PGHOST PGUSER PGPASSWORD PGDATABASE POLL_INTERVAL_MS ENABLE_METRICS
		OTEL_EXPORTER_OTLP_ENDPOINT OTEL_SERVICE_NAME`,
};
const show = (config: object) =>
	Object.entries(config)
		.map(([k, v]) =>
			typeof v === "object" ? `${k}.{${Object.keys(v).join(", ")}}` : k,
		)
		.join("  ");

for (const [title, names] of Object.entries(files)) {
	const env = Object.fromEntries(names.split(/\s+/).map((n) => [n, "x"]));
	console.log(`\n== ${title}`);
	console.log("first word: ", show(defineConfig(env)));
	console.log("shared word:", show(sharedWordConfig(env)));
}
