import { execFile } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { withArkEnv } from "./config";
import { writePrecompiledFactory } from "./config/precompile";
import { arkenv as normalArkenv } from "./index";
import { withArkEnv as withArkEnvStandard } from "./standard/config";

const app = path.join(__dirname, "__fixtures__/precompile-app");
const temps: string[] = [];

/** A folder in the fixture app, where its packages resolve. */
function tempDir(): string {
	const dir = fs.mkdtempSync(path.join(app, ".precompile-test-"));
	temps.push(dir);
	return dir;
}

/** Write an env module and precompile it. */
async function precompile(source: string): Promise<string> {
	const dir = tempDir();
	const schemaPath = path.join(dir, "env.ts");
	fs.writeFileSync(schemaPath, source);
	return writePrecompiledFactory(schemaPath, path.join(dir, "env.gen.ts"));
}

const SCHEMA = `{
	PORT: "number.port = 3000",
	SECRET: "string",
	NEXT_PUBLIC_URL: "string.url",
	SHARED: "'a' | 'b'",
	NODE_ENV: "'development' | 'production' | 'test' = 'development'",
}`;
const OPTIONS = '{ exposeToClient: ["SHARED"] }';
const ENV_MODULE = `import arkenv from "@/.arkenv";

export const env = arkenv(${SCHEMA}, ${OPTIONS});
`;

afterEach(() => {
	delete (globalThis as { __arkenv_force_server__?: boolean })
		.__arkenv_force_server__;
});

afterAll(() => {
	for (const dir of temps) fs.rmSync(dir, { recursive: true, force: true });
});

describe("precompiled factory", () => {
	let factory: (schema: object, options?: object) => Record<string, unknown>;

	const run = (side: "server" | "client", env: Record<string, string>) => {
		for (const key of ["PORT", "SECRET", "NEXT_PUBLIC_URL", "SHARED"]) {
			vi.stubEnv(key, env[key]);
		}
		(
			globalThis as { __arkenv_force_server__?: boolean }
		).__arkenv_force_server__ = side === "server";
		const schema = new Function(`return ${SCHEMA}`)();
		const options = new Function(`return ${OPTIONS}`)();
		const outcome = (create: () => Record<string, unknown>) => {
			try {
				return { ...create() };
			} catch (error) {
				return (error as Error).message;
			}
		};
		return {
			precompiled: outcome(() => factory(schema, options)),
			normal: outcome(() =>
				normalArkenv(schema, {
					...options,
					runtimeEnv: {
						NEXT_PUBLIC_URL: process.env.NEXT_PUBLIC_URL,
						SHARED: process.env.SHARED,
						NODE_ENV: process.env.NODE_ENV,
					},
				}),
			),
		};
	};

	it("is written next to env.gen.ts", async () => {
		const file = await precompile(ENV_MODULE);
		expect(path.basename(file)).toBe("env.precompiled.mjs");
		const code = fs.readFileSync(file, "utf8");
		expect(code).toMatch(/from ["']arktype\/runtime["']/);
		expect(code).not.toMatch(/from ["'](arktype|@arkenv\/core)["']/);
		factory = (await import(file)).default;
	}, 30_000);

	it.each([
		[
			"valid",
			{
				PORT: "8080",
				SECRET: "s",
				NEXT_PUBLIC_URL: "https://a.b",
				SHARED: "a",
			},
		],
		["defaulted", { SECRET: "s", NEXT_PUBLIC_URL: "https://a.b", SHARED: "b" }],
		[
			"invalid",
			{ PORT: "http", SECRET: "s", NEXT_PUBLIC_URL: "nope", SHARED: "c" },
		],
		["missing", {}],
	])("validates %s variables as arkenv() does", (_, env) => {
		for (const side of ["server", "client"] as const) {
			const { precompiled, normal } = run(side, env);
			expect(precompiled).toEqual(normal);
		}
	});

	it("validates only what client bundles see on the client", () => {
		const { precompiled } = run("client", {
			NEXT_PUBLIC_URL: "https://a.b",
			SHARED: "a",
		});
		expect(precompiled).toEqual({
			NEXT_PUBLIC_URL: "https://a.b",
			SHARED: "a",
			NODE_ENV: "test",
		});
	});

	it("allows type-only imports from ArkType", async () => {
		await expect(
			precompile(
				`import { type EnvSchema } from "@arkenv/core";\nimport type { Type } from "arktype";\n${ENV_MODULE}`,
			),
		).resolves.toMatch(/env\.precompiled\.mjs$/);
	});

	it("fails the build with the schema's line", async () => {
		await expect(
			precompile(
				'import arkenv from "@/.arkenv";\n\nexport const env = arkenv({\n\tPORT: "number.prot",\n});\n',
			),
		).rejects.toThrow(
			/env\.ts:4 This can't be precompiled:\n {2}'number\.prot' is unresolvable/,
		);
	});

	it.each([
		[
			"imports ArkType",
			`import { type } from "arktype";\n${ENV_MODULE}`,
			"imports from arktype, which would put ArkType's parser back",
		],
		[
			"re-exports ArkType",
			`export { type } from "arktype";\n${ENV_MODULE}`,
			"imports from arktype, which would put ArkType's parser back",
		],
		[
			"imports @arkenv/core/safe for its effects",
			`import "@arkenv/core/safe";\n${ENV_MODULE}`,
			"imports from @arkenv/core/safe, which would put ArkType's parser back",
		],
		[
			"extends a schema",
			ENV_MODULE.replace(OPTIONS, "{ extends: [base] }"),
			"because it uses `extends`",
		],
		[
			"passes a schema it declares elsewhere",
			'import arkenv from "@/.arkenv";\nconst schema = { PORT: "number" };\nexport const env = arkenv(schema);\n',
			"because the build can't read the schema",
		],
	])("fails the build when the env module %s", async (_, source, message) => {
		await expect(precompile(source)).rejects.toThrow(message);
	});
});

describe("withArkEnv precompile option", () => {
	const setup = () => {
		const dir = tempDir();
		const schemaPath = path.join(dir, "env.ts");
		fs.writeFileSync(schemaPath, ENV_MODULE);
		return {
			dir,
			wrapped: withArkEnv(
				{ reactStrictMode: true },
				{ schemaPath, precompile: true, validate: false },
			),
		};
	};
	type Resolved = {
		reactStrictMode: boolean;
		turbopack: { resolveAlias: Record<string, string> };
		webpack: (
			config: object,
			context: object,
		) => {
			resolve: { alias: Record<string, string> };
		};
	};

	it("points the aliases at the precompiled factory in a build", async () => {
		const { dir, wrapped } = setup();
		const resolved = (await wrapped("phase-production-build", {
			defaultConfig: {},
		})) as unknown as Resolved;
		const factory = path.join(dir, ".arkenv", "env.precompiled.mjs");

		expect(resolved.reactStrictMode).toBe(true);
		expect(fs.existsSync(factory)).toBe(true);
		expect(
			path.resolve(resolved.turbopack.resolveAlias["@/.arkenv"] as string),
		).toBe(factory);
		// Next.js resolves tsconfig `paths` before webpack aliases
		const { alias } = resolved.webpack({}, {}).resolve;
		expect(alias["@/.arkenv"]).toBe(factory);
		expect(alias[path.join(dir, ".arkenv", "env.gen.ts")]).toBe(factory);
		expect(alias[path.join(dir, ".arkenv", "index.ts")]).toBe(factory);
	}, 30_000);

	it("leaves env.gen.ts in place outside a build", async () => {
		const { dir, wrapped } = setup();
		const resolved = (await wrapped("phase-development-server", {
			defaultConfig: {},
		})) as unknown as Resolved;

		expect(
			fs.existsSync(path.join(dir, ".arkenv", "env.precompiled.mjs")),
		).toBe(false);
		expect(resolved.webpack({}, {}).resolve.alias["@/.arkenv"]).toBe(
			path.join(dir, ".arkenv", "env.gen.ts"),
		);
	});

	it("is refused with Standard Schema", () => {
		expect(() =>
			// @ts-expect-error Standard Schema has no `precompile` option
			withArkEnvStandard({}, { precompile: true }),
		).toThrow("`precompile` needs an ArkType schema");
	});
});

const run = promisify(execFile);
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");

describe("next build with precompile", () => {
	it.each([
		["Turbopack", [], {}],
		["Turbopack with ArkType's compiler", [], { ARKTYPE_COMPILER: "1" }],
		["webpack", ["--webpack"], {}],
	])(
		"leaves ArkType's parser out with %s",
		async (_, args, env) => {
			const distDir = path.basename(tempDir());
			await run(process.execPath, [nextBin, "build", ...args], {
				cwd: app,
				env: {
					...process.env,
					...env,
					DIST_DIR: distDir,
					NODE_ENV: "production",
					NEXT_TELEMETRY_DISABLED: "1",
					PORT: "4000",
				},
			});

			const files = fs.readdirSync(path.join(app, distDir), {
				recursive: true,
				encoding: "utf8",
			});
			const scripts = files.filter((file) => file.endsWith(".js"));
			expect(scripts.length).toBeGreaterThan(0);
			for (const file of scripts) {
				const code = fs.readFileSync(path.join(app, distDir, file), "utf8");
				// What only ArkType's parser says
				expect(code, file).not.toContain("is unresolvable");
			}

			const html = fs.readFileSync(
				path.join(app, distDir, "server/app/index.html"),
				"utf8",
			);
			expect(html.replace(/<!-- -->/g, "")).toContain(
				'<p id="server">server-secret 4000 number hello</p>',
			);
			expect(html).toContain(
				"Do not access server-only key &#x27;SECRET&#x27; on the client",
			);
		},
		180_000,
	);
});
