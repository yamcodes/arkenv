// Stands in for `arkenv check --live`. Usage: tsx src/cli.ts <folder> [env file]
import { existsSync } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";
import { pathToFileURL } from "node:url";
import { runChecks } from "./live-check";

const [folder = ".", envFile] = process.argv.slice(2);
if (envFile) loadEnvFile(envFile);
const load = (file: string) =>
	import(pathToFileURL(path.resolve(folder, file)).href);

const { env } = await load("env.ts").catch((error) => {
	console.error(error.message);
	process.exit(4);
});
if (!existsSync(path.resolve(folder, "env.check.ts"))) {
	console.error("No env.check.ts next to env.ts");
	process.exit(2);
}
const { default: checks } = await load("env.check.ts");

const SYMBOL = { works: "✔", failed: "✖", unknown: "?", skipped: "-" };
const LABEL = {
	works: "works",
	failed: "failed",
	unknown: "couldn't tell",
	skipped: "skipped",
};
const outcomes = await runChecks(checks, env);
const width = Math.max(...outcomes.map(({ key }) => key.length));
for (const { key, status, detail, ms } of outcomes) {
	console.log(
		`${SYMBOL[status]} ${key.padEnd(width)}  ${LABEL[status]}${detail ? ` (${detail})` : ""}${ms ? ` ${ms} ms` : ""}`,
	);
}
const unchecked = Object.keys(env).filter((key) => !(key in checks));
if (unchecked.length) console.log(`  No check for: ${unchecked.join(", ")}`);
process.exit(outcomes.some(({ status }) => status === "failed") ? 4 : 0);
