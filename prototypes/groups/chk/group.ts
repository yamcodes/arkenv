import arkenv, { group } from "../lib/arkenv";
export const env = arkenv({
	PORT: "number = 3000",
	"stripe?": group({ key: "string", hook: "string" }),
});
