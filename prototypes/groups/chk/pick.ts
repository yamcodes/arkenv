import arkenv, { type } from "@arkenv/core";
export const env = arkenv(
	type({ PORT: "number = 3000" }).and(
		type({ STORAGE: "'s3'", S3_BUCKET: "string", S3_PARTS: "number" }).or({
			STORAGE: "'local'",
			STORAGE_DIR: "string",
		}),
	),
);
