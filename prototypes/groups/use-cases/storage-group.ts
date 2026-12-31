// Pick a storage, with group()
import arkenv, { group, type } from "../lib/arkenv";

const env = arkenv({
	storage: group(
		type({ type: "'s3'", bucket: "string" }).or({
			type: "'local'",
			dir: "string",
		}),
	),
});

export const target =
	env.storage.type === "s3" ? env.storage.bucket : env.storage.dir;
