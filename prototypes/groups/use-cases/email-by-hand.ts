// Optional email, ArkEnv today, with a check by hand
import arkenv from "@arkenv/core";
import { createMailer } from "./libs";

const env = arkenv({
	PORT: "number = 3000",
	"SMTP_HOST?": "string",
	"SMTP_USER?": "string",
	"SMTP_PASS?": "string",
	SMTP_PORT: "number = 587",
});

const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = env;
if ((host || user || pass) && !(host && user && pass)) {
	throw new Error("Set SMTP_HOST, SMTP_USER and SMTP_PASS, or none of them");
}

export const mailer =
	host && user && pass
		? createMailer({ host, user, pass, port: env.SMTP_PORT })
		: undefined;
