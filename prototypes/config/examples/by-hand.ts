import { env } from "./env.ts";

export const config = {
	port: env.PORT,
	db: { url: env.DATABASE_URL, poolSize: env.DATABASE_POOL_SIZE },
	sessionSecret: env.SESSION_SECRET,
	smtp:
		env.SMTP_HOST && env.SMTP_PASS
			? { host: env.SMTP_HOST, pass: env.SMTP_PASS }
			: undefined,
	isProduction: env.NODE_ENV === "production",
};

config.db.url;
config.db.poolSize;
