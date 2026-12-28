import path from "node:path";
import { describe, expect, it } from "vitest";
import { auditCode } from "./audit-code";

const ROOT = path.resolve("/repo");
const READ_ENV = 'import { env } from "@/env";\n';

function audit(
	declaredKeys: string[],
	files: Record<string, string>,
	ignore?: string[],
) {
	const schema = declaredKeys.map((key) => `\t${key}: "string",\n`).join("");
	const all = {
		"env.ts": `export const env = arkenv({\n${schema}});\n`,
		...files,
	};
	const { findings } = auditCode({
		root: ROOT,
		schemaPath: path.join(ROOT, "env.ts"),
		declaredKeys,
		files: Object.entries(all).map(([file, source]) => ({
			filePath: path.join(ROOT, file),
			source,
		})),
		...(ignore ? { ignore } : {}),
	});
	return findings.map(
		({ rule, severity, file, line, key }) =>
			`${severity} ${rule} ${file}:${line} ${key}`,
	);
}

describe("auditCode", () => {
	it("accepts code that reads every variable from env", () => {
		expect(audit(["A"], { "app.ts": `${READ_ENV}env.A;` })).toEqual([]);
	});

	it("reports each kind of finding once", () => {
		expect(
			audit(["DIRECT", "SERVER", "UNUSED", "VITE_SECRET"], {
				"a.ts": "process.env.MISSING;\nprocess.env.DIRECT;",
				"b.tsx": `"use client";\n${READ_ENV}env.SERVER;`,
			}),
		).toEqual([
			"error missing-from-schema a.ts:1 MISSING",
			"warn direct-access a.ts:2 DIRECT",
			"error server-variable-in-client b.tsx:3 SERVER",
			"warn unused-variable env.ts:4 UNUSED",
			"error public-secret env.ts:5 VITE_SECRET",
		]);
	});

	it("allows public and exposed variables in client code", () => {
		expect(
			audit(["NEXT_PUBLIC_URL", "PUBLIC_URL", "COMMIT"], {
				"env.ts":
					'export const env = arkenv(schema, { exposeToClient: ["COMMIT"] });',
				"a.tsx": `"use client";\n${READ_ENV}env.NEXT_PUBLIC_URL + env.PUBLIC_URL + env.COMMIT;`,
			}),
		).toEqual([]);
	});

	it("allows public keys that services hand out for the browser", () => {
		expect(
			audit(["VITE_FIREBASE_API_KEY", "VITE_MAPBOX_TOKEN"], {
				"a.ts": `${READ_ENV}env.VITE_FIREBASE_API_KEY + env.VITE_MAPBOX_TOKEN;`,
			}),
		).toEqual([]);
	});

	it("skips variables that tools set", () => {
		expect(
			audit(["NODE_ENV"], {
				"a.ts":
					"process.env.NODE_ENV; process.env.NEXT_RUNTIME; import.meta.env.DEV;",
			}),
		).toEqual([]);
	});

	it("still reports a variable named like one of Vite's on process.env", () => {
		expect(audit([], { "a.ts": "process.env.BASE_URL;" })).toHaveLength(1);
	});

	it("counts reads in tests and config files without reporting them", () => {
		expect(
			audit(["A", "B"], {
				"vite.config.ts": "process.env.A; process.env.MISSING;",
				"src/a.test.ts": "process.env.B; process.env.MISSING;",
				"e2e/a.ts": "process.env.MISSING;",
			}),
		).toEqual([]);
	});

	it.each([
		"bin/**",
		"bin",
		"./bin/",
		"**/build.js",
	])("ignores files that match %s", (glob) => {
		expect(
			audit(["A"], { "bin/build.js": "process.env.A; process.env.B;" }, [glob]),
		).toEqual([]);
	});

	it("doesn't guess about unused variables when env is passed on", () => {
		expect(audit(["A"], { "a.ts": `${READ_ENV}start(env);` })).toEqual([]);
	});

	it("doesn't count a variable that is only set or mapped as used", () => {
		expect(
			audit(["A"], {
				"env.ts":
					"export const env = arkenv({ A: x }, { runtimeEnv: { A: process.env.A } });",
				"a.ts": 'process.env.A = "1";',
			}),
		).toEqual(["warn unused-variable env.ts:1 A"]);
	});

	it("knows the server schema of the two-module recipe", () => {
		expect(
			audit([], {
				"env/server.ts": 'export const env = arkenv({ DB: "string" });',
				"a.ts": "process.env.DB;",
			}),
		).toEqual(["warn direct-access a.ts:1 DB"]);
	});

	it("reports a file with a syntax error", () => {
		expect(audit(["A"], { "a.ts": "const = = ;" })).toEqual([
			"warn unreadable-file a.ts:undefined undefined",
		]);
	});
});
