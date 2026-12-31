// Runs every version against the same variables: npx tsx use-cases/run.ts
import { spawnSync } from "node:child_process";
import { stripVTControlCharacters } from "node:util";

const smtp = {
	SMTP_HOST: "mail.example.com",
	SMTP_USER: "me",
	SMTP_PASS: "hunter2",
};
const pg = {
	DB_HOST: "a",
	DB_USER: "u",
	DB_PASSWORD: "p",
	REPLICA_HOST: "b",
	REPLICA_USER: "u",
	REPLICA_PASSWORD: "p",
};
const cases: [string, string[], Record<string, string>][] = [
	["email: not set", ["email-today", "email-by-hand", "email-group"], {}],
	["email: complete", ["email-today", "email-by-hand", "email-group"], smtp],
	[
		"email: no SMTP_PASS, and a bad PORT",
		["email-today", "email-by-hand", "email-group"],
		{ SMTP_HOST: "mail.example.com", SMTP_USER: "me", PORT: "abc" },
	],
	[
		"email: no SMTP_PASS",
		["email-today", "email-by-hand", "email-group"],
		{ SMTP_HOST: "mail.example.com", SMTP_USER: "me" },
	],
	["databases: complete", ["databases-today", "databases-group"], pg],
	[
		"databases: no REPLICA_PASSWORD",
		["databases-today", "databases-group"],
		{ ...pg, REPLICA_PASSWORD: undefined as never },
	],
	[
		"storage: s3 without a bucket",
		["storage-today", "storage-group"],
		{ STORAGE: "s3", STORAGE_TYPE: "s3" },
	],
];

for (const [title, files, env] of cases) {
	console.log(`\n# ${title}`);
	for (const file of files) {
		const code = `import(${JSON.stringify(new URL(`./${file}.ts`, import.meta.url).href)}).then((m) => console.log({ ...m }), (e) => console.log(e.message))`;
		const { stdout, stderr } = spawnSync(
			process.execPath,
			["--import", "tsx", "-e", code],
			{
				env: { PATH: process.env.PATH, ...env },
				encoding: "utf8",
			},
		);
		console.log(
			`${file}: ${stripVTControlCharacters(stdout || stderr)
				.trim()
				.replace(/\n/g, "\n  ")}`,
		);
	}
}
