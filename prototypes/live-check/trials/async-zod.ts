import arkenv from "@arkenv/standard";
import { z } from "zod";

try {
	const env = arkenv(
		{ API_KEY: z.string().refine(async () => false, "must work") },
		{ env: { API_KEY: "definitely-wrong" } },
	);
	console.log("Zod accepted:", env.API_KEY);
} catch (error) {
	console.log("Zod:", (error as Error).message);
}
