// Pick a storage, ArkEnv today
import arkenv, { type } from "@arkenv/core";

const env = arkenv(
	type({ STORAGE: "'s3'", S3_BUCKET: "string" }).or({
		STORAGE: "'local'",
		STORAGE_DIR: "string",
	}),
);

export const target = env.STORAGE === "s3" ? env.S3_BUCKET : env.STORAGE_DIR;
