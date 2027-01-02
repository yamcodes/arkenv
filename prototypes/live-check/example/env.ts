import arkenv from "@arkenv/core";

export const env = arkenv({
	DATABASE_URL: "string.url",
	REDIS_URL: "string.url",
	NPM_TOKEN: "string >= 8",
	"STRIPE_SECRET_KEY?": "string >= 8",
	SHOP_API_URL: "string.url",
	SHOP_API_KEY: "string >= 8",
	PORT: "number.port = 3000",
});
