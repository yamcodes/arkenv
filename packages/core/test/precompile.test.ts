import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { precompileEnvModule } from "@arkenv/build/precompile";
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
	const { code: compiled } = await precompileEnvModule(
		join(root, "test/fixtures/precompiled.ts"),
	);
	writeFileSync(join(outDir, "precompiled.ts"), compiled);
	await build({
		config: false,
		cwd: root,
		entry: [join(outDir, "precompiled.ts")],
		outDir: join(outDir, "dist"),
		dts: false,
		logLevel: "error",
		deps: { alwaysBundle: [/^arktype(\/|$)/, /^@arkenv\/core/] },
	});
	const file = join(outDir, "dist/precompiled.mjs");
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
	DAY: "2027-01-02",
	DATE: "2027-01-02",
	LIMIT: "Infinity",
	LAUNCH: "2027-01-02T00:00:00Z",
	SECURE_URL: "https://a.dev",
	"FOO-BAR": "a@example.com",
	NESTED: '{"C D":"6"}',
	TITLE: "caf\u00e9",
	INDEX: "0",
	KIND: "x",
	SECRET: "sk_1",
	SIZE: "6",
	SPAN: "6",
	QUOTAS: '{"a":1,"b":"2"}',
	ANYTHING: '{"a":"1"}',
	MODE: '{"a":"1"}',
	TEXT: '{"a":1}',
	SERVER: "1, 2, true",
	RETRIES: "3",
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
				DAY: "someday",
				DATE: "someday",
				LIMIT: "none",
				LAUNCH: "2027-13-01",
				SECURE_URL: "http://a.dev",
				"FOO-BAR": "nope",
				NESTED: '{"C D":"1"}',
				TITLE: "cafe\u0301",
				INDEX: "-1",
				KIND: "3",
				SECRET: "pk_1",
				SIZE: "3",
				SPAN: "3",
				QUOTAS: '{"a":"x"}',
				ANYTHING: "1",
				MODE: "manual",
				SERVER: "1, x",
				RETRIES: "many",
			},
		],
		["empty values", { ...valid, PORT: "", DEBUG: "", EVEN: "", LIMITS: "" }],
		[
			"variables set to undefined",
			{
				...valid,
				HOST: undefined,
				ADMIN_PORT: undefined,
				DEBUG: undefined,
				RATIOS: undefined,
				REGION: undefined,
				COUNT: undefined,
			},
		],
	])("returns the same as without precompiling for %s", (_, env) => {
		expect(runPrecompiled(env)).toEqual(run(env));
	});

	it("leaves ArkType's parser out of the bundle", () => {
		// The whole of ArkType is over 300 kB
		expect(code.length).toBeLessThan(200_000);
	});

	it("fails for ArkType types from another file, which stay uncompiled", async () => {
		await expect(
			precompileEnvModule(join(root, "test/fixtures/shared-type/env.ts")),
		).rejects.toThrow(/uses ArkType types from .*port\.ts/);
	});

	it("accepts a constant from a file that only imports ArkType's types", async () => {
		const { dependencies } = await precompileEnvModule(
			join(root, "test/fixtures/shared-constant/env.ts"),
		);
		expect(dependencies.some((file) => file.endsWith("port.ts"))).toBe(true);
	});
});
