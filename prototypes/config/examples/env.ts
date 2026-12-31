import arkenv from "@arkenv/core";

export const env = arkenv({
	NODE_ENV: "'development' | 'production' = 'development'",
	PORT: "number.port = 3000",
	/** The main database */
	DATABASE_URL: "string.url",
	DATABASE_POOL_SIZE: "number = 10",
	SESSION_SECRET: "string",
	"SMTP_HOST?": "string",
	"SMTP_PASS?": "string",
});
