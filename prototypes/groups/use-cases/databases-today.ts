// A main database and a read replica, ArkEnv today
import arkenv from "@arkenv/core";
import { createPool } from "./libs";

const env = arkenv({
	DB_HOST: "string",
	DB_USER: "string",
	DB_PASSWORD: "string",
	DB_MAX: "number = 10",
	REPLICA_HOST: "string",
	REPLICA_USER: "string",
	REPLICA_PASSWORD: "string",
	REPLICA_MAX: "number = 10",
});

export const db = createPool({
	host: env.DB_HOST,
	user: env.DB_USER,
	password: env.DB_PASSWORD,
	max: env.DB_MAX,
});
export const replica = createPool({
	host: env.REPLICA_HOST,
	user: env.REPLICA_USER,
	password: env.REPLICA_PASSWORD,
	max: env.REPLICA_MAX,
});
