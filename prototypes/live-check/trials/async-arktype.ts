// Can the validator itself make the call? ArkType first.
import arkenv, { type } from "@arkenv/core";

const env = arkenv(
	{
		API_KEY: type("string").narrow((async (_key: string, ctx: any) => {
			await new Promise((r) => setTimeout(r, 50));
			console.log(
				"  (the check finished, after env was already returned: key rejected)",
			);
			return ctx.reject("a key that works");
		}) as any),
	},
	{ env: { API_KEY: "definitely-wrong" } },
);
console.log("ArkType accepted:", env.API_KEY);
