import arkenv, { group } from "../lib/arkenv";
export const env = arkenv({
	PORT: "number = 3000",
	"stripe?": group({ STRIPE_KEY: "string", STRIPE_HOOK: "string" }),
});
