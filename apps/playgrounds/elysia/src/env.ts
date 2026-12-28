import arkenv from "@arkenv/core";

export const env = arkenv({
	API_TOKEN: "string >= 16",
	PORT: "number.port = 3000",
});
