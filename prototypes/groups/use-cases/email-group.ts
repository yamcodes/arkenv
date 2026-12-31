// Optional email, with group()
import arkenv, { group } from "../lib/arkenv";
import { createMailer } from "./libs";

const env = arkenv({
	PORT: "number = 3000",
	"smtp?": group({
		host: "string",
		user: "string",
		pass: "string",
		port: "number = 587",
	}),
});

export const mailer = env.smtp && createMailer(env.smtp);
