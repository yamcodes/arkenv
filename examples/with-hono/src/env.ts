import arkenv from "@arkenv/core";

export const env = arkenv({
	API_TOKEN: "string >= 16",
	MAX_ITEMS: "1 <= number.integer <= 100 = 10",
});
