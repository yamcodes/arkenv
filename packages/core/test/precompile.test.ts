import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "tsdown";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolvedArktypeMajor } from "../src/test-utils/resolved-arktype-major";
import { run } from "./fixtures/precompiled";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(join(root, "node_modules/.precompile-"));

// ArkType's compiler is for ArkType 3
const isSupported = resolvedArktypeMajor() === 3;

let code: string;
let runPrecompiled: typeof run;

beforeAll(async () => {
	if (!isSupported) return;
	const { precompile } = await import("../dist/aot/index.js");
	await build({
		config: false,
		cwd: root,
		entry: ["test/fixtures/precompiled.ts"],
		outDir,
		dts: false,
		logLevel: "error",
		plugins: [precompile.rolldown()],
		deps: { alwaysBundle: [/^arktype(\/|$)/, /^@arkenv\/core/] },
	});
	const file = join(outDir, "precompiled.mjs");
	code = readFileSync(file, "utf8");
	runPrecompiled = (await import(pathToFileURL(file).href)).run;
}, 60_000);

afterAll(() => rmSync(outDir, { recursive: true, force: true }));

const valid = {
	HOST: "localhost",
	PORT: "3000",
	DEBUG: "true",
	NODE_ENV: "production",
	DATABASE_URL: "postgres://user:pass@db/app",
	EMAIL: "a@example.com",
	API_KEY: "long enough",
	WORKERS: "4",
	NAME: "web",
	VERSION: "1.2.3",
	SLUG: "abc",
	ORIGINS: "https://a.dev, https://b.dev",
	EVEN: "4",
	REGION: "eu",
	LIMITS: '{"CPU":"2","NAME":"x"}',
	RULES: '[{"ID":1}]',
	LATER: "x",
	COUNT: "1",
	RATE: "1.5",
	EPOCH: "0",
	SECURE_URL: "https://a.dev",
	"FOO-BAR": "a@example.com",
	NESTED: '{"C D":"6"}',
	TITLE: "caf\u00e9",
	INDEX: "0",
	KIND: "x",
	SECRET: "sk_1",
	SIZE: "6",
	SPAN: "6",
};

describe.runIf(isSupported)("precompile", () => {
	it.each([
		["a valid environment", valid],
		["an empty environment", {}],
		[
			"an environment where everything is wrong",
			{
				HOST: "not a host",
				PORT: "99999",
				ADMIN_PORT: "abc",
				DEBUG: "maybe",
				NODE_ENV: "test",
				DATABASE_URL: "nope",
				EMAIL: "nope",
				API_KEY: "short",
				WORKERS: "0",
				NAME: "too long",
				VERSION: "one",
				SLUG: "A1",
				ORIGINS: "",
				RATIOS: "1, x",
				EVEN: "3",
				LIMITS: '{"CPU":"many"}',
				RULES: '[{"ID":"x"}]',
				COUNT: "99999999999999999999",
				RATE: "9".repeat(400),
				EPOCH: "8640000000000001",
				SECURE_URL: "http://a.dev",
				"FOO-BAR": "nope",
				NESTED: '{"C D":"1"}',
				TITLE: "cafe\u0301",
				INDEX: "-1",
				KIND: "3",
				SECRET: "pk_1",
				SIZE: "3",
				SPAN: "3",
			},
		],
		["empty values", { ...valid, PORT: "", DEBUG: "", EVEN: "", LIMITS: "" }],
	])("returns the same as without precompiling for %s", (_, env) => {
		expect(runPrecompiled(env)).toEqual(run(env));
	});

	it("leaves ArkType's parser out of the bundle", () => {
		// The whole of ArkType is over 300 kB
		expect(code.length).toBeLessThan(150_000);
	});
});
