import arkenv from "./arkenv";

export const env = arkenv(
	{
		PORT: "number.port = 3000",

		// Email
		SMTP_HOST: "string",
		SMTP_PASS: "string",
		SMTP_PORT: "number = 587",

		// Stripe
		STRIPE_SECRET_KEY: "string",
		STRIPE_WEBHOOK_SECRET: "string",
	},
	{ allOrNone: ["SMTP_", "STRIPE_"] },
);

if (env.SMTP_HOST) {
	env.SMTP_PASS.trim(); // string
	env.SMTP_PORT.toFixed(); // number
}
