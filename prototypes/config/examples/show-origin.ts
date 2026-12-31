// Two ways to keep the variable's name visible in an automatic config.
import type { env } from "./env.ts";

type E = typeof env;
// 1. A tag in the type, so that the hover shows the name
type Tagged = {
	[K in keyof E as K extends `DATABASE_${infer R}`
		? Lowercase<R>
		: never]: E[K] & { from?: K };
};
// 2. Full names inside the section
type Full = {
	[K in keyof E as K extends `DATABASE_${string}` ? K : never]: E[K];
};

declare const tagged: { database: Tagged };
declare const full: { database: Full };

tagged.database.url;
full.database.DATABASE_URL;
