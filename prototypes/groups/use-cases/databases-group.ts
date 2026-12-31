// A main database and a read replica, with group()
import arkenv, { group } from "../lib/arkenv";
import { createPool } from "./libs";

const postgres = {
	host: "string",
	user: "string",
	password: "string",
	max: "number = 10",
} as const;

const env = arkenv({
	db: group(postgres),
	replica: group(postgres),
});

export const db = createPool(env.db);
export const replica = createPool(env.replica);
