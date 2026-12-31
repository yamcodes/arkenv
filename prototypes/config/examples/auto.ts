import { defineConfig } from "../lib/define-config.ts";
import { env } from "./env.ts";

export const config = defineConfig(env);

config.database.url;
config.database.poolSize;
config.port;
