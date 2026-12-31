// Optional email, ArkEnv today
import arkenv, { type } from "@arkenv/core";
import { createMailer } from "./libs";

const smtp = type({
	SMTP_HOST: "string",
	SMTP_USER: "string",
	SMTP_PASS: "string",
	SMTP_PORT: "number = 587",
}).or({
	"SMTP_HOST?": "undefined",
	"SMTP_USER?": "undefined",
	"SMTP_PASS?": "undefined",
	"SMTP_PORT?": "undefined",
});

const env = arkenv(type({ PORT: "number = 3000" }).and(smtp));

export const mailer = env.SMTP_HOST
	? createMailer({
			host: env.SMTP_HOST,
			port: env.SMTP_PORT,
			user: env.SMTP_USER,
			pass: env.SMTP_PASS,
		})
	: undefined;
