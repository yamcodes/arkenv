import fs from "node:fs";
import fsp from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SCHEMA_LOAD_TEST_TIMEOUT_MS } from "@repo/log/vitest-timeouts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JitiSchemaLoaderAdapter } from "./jiti-schema-loader.adapter";

const packagesDir = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../../../..",
);

const requireFromCore = createRequire(
	path.join(packagesDir, "core/package.json"),
);
const requireFromStandard = createRequire(
	path.join(packagesDir, "standard/package.json"),
);

/**
 * Resolve a package directory for Jiti aliases.
 *
 * ArkType 3 does not export `./package.json`, and aliasing the resolved
 * entry file makes Jiti rewrite subpath imports such as
 * `arktype/schema/runtime` onto that file.
 *
 * @param requireFrom Require context that can resolve the package
 * @param packageName Package whose directory should be aliased
 * @returns Absolute path to the package root
 */
function resolvePackageDir(
	requireFrom: NodeRequire,
	packageName: string,
): string {
	let dir = path.dirname(requireFrom.resolve(packageName));
	while (true) {
		const pkgPath = path.join(dir, "package.json");
		if (fs.existsSync(pkgPath)) {
			const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
				name?: string;
			};
			if (pkg.name === packageName) {
				return dir;
			}
		}
		const parent = path.dirname(dir);
		if (parent === dir) {
			throw new Error(`Could not resolve package directory for ${packageName}`);
		}
		dir = parent;
	}
}

/**
 * Pick a Jiti-loadable file from a package export target.
 *
 * @param target Export map value
 * @returns Relative file path, if one is declared
 */
function exportTargetPath(target: unknown): string | undefined {
	if (typeof target === "string") {
		return target;
	}
	if (!target || typeof target !== "object") {
		return undefined;
	}
	const conditions = target as Record<string, unknown>;
	return (
		exportTargetPath(conditions.default) ??
		exportTargetPath(conditions.import) ??
		exportTargetPath(conditions.require)
	);
}

/**
 * Build Jiti aliases for a package and its export subpaths.
 *
 * @param requireFrom Require context that can resolve the package
 * @param packageName Package to alias
 * @returns Alias map covering the package root and export subpaths
 */
function packageAliases(
	requireFrom: NodeRequire,
	packageName: string,
): Record<string, string> {
	const dir = resolvePackageDir(requireFrom, packageName);
	const pkg = JSON.parse(
		fs.readFileSync(path.join(dir, "package.json"), "utf8"),
	) as {
		exports?: Record<string, unknown>;
		main?: string;
	};
	const aliases: Record<string, string> = {};
	const rootTarget =
		exportTargetPath(pkg.exports?.["."]) ?? pkg.main ?? "./index.js";
	aliases[packageName] = path.join(dir, rootTarget);

	for (const [exportKey, target] of Object.entries(pkg.exports ?? {})) {
		if (exportKey === "." || exportKey.includes("*")) {
			continue;
		}
		const relative = exportTargetPath(target);
		if (!relative) {
			continue;
		}
		aliases[`${packageName}/${exportKey.replace(/^\.\//, "")}`] = path.join(
			dir,
			relative,
		);
	}

	return aliases;
}

const jitiAliases = {
	"@arkenv/core": path.join(packagesDir, "core/src/index.ts"),
	"@arkenv/core/issues": path.join(packagesDir, "core/src/issues.ts"),
	"@arkenv/standard": path.join(packagesDir, "standard/src/index.ts"),
	"@arkenv/standard/issues": path.join(packagesDir, "standard/src/issues.ts"),
	"@arkenv/nextjs": path.join(packagesDir, "nextjs/src/index.ts"),
	"@arkenv/nextjs/standard": path.join(
		packagesDir,
		"nextjs/src/standard/index.ts",
	),
	"@repo/utils/boundary-access-error": path.join(
		packagesDir,
		"internal/utils/src/utils/boundary-access-error.ts",
	),
	"@repo/utils/nested-bag-migration-error": path.join(
		packagesDir,
		"internal/utils/src/utils/nested-bag-migration-error.ts",
	),
	"@repo/utils": path.join(packagesDir, "internal/utils/src/index.ts"),
	...packageAliases(requireFromCore, "arktype"),
	zod: requireFromCore.resolve("zod"),
	valibot: requireFromStandard.resolve("valibot"),
};

describe("JitiSchemaLoaderAdapter", {
	timeout: SCHEMA_LOAD_TEST_TIMEOUT_MS,
}, () => {
	let tempDir: string;

	beforeEach(async () => {
		tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "schema-loader-"));
	});

	afterEach(async () => {
		await fsp.rm(tempDir, { recursive: true, force: true });
	});

	it("loads ArkType keys without a populated environment", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			// comments and extra imports must not matter
			export const env = arkenv({
				DATABASE_URL: "string",
				PORT: "0 <= number.integer <= 65535 = 3000",
				CI: "boolean = false",
			});
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys.map((key) => key.name)).toEqual([
			"DATABASE_URL",
			"PORT",
			"CI",
		]);
		expect(result.keys[1]?.hasDefault).toBe(true);
		expect(result.schema.DATABASE_URL).toBe("string");
	});

	it("loads compiled ArkType schemas with per-key defaults", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv, { type } from "@arkenv/core";
			export const env = arkenv(
				type({
					DATABASE_URL: "string = 'foo'",
					PORT: "number",
				}),
			);
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys.map((key) => key.name)).toEqual([
			"PORT",
			"DATABASE_URL",
		]);
		expect(
			result.keys.find((key) => key.name === "DATABASE_URL")?.hasDefault,
		).toBe(true);
		expect(result.keys.find((key) => key.name === "PORT")?.hasDefault).toBe(
			false,
		);
		expect(result.schema.DATABASE_URL).toBe("string");
	});

	describe("compiled ArkType schemas", () => {
		const s3 = `type({ STORAGE: "'s3'", S3_BUCKET: "string = 'files'" })`;
		const local = `type({ STORAGE: "'local'", STORAGE_DIR: "string" })`;

		async function loadSchema(schema: string) {
			const schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(
				schemaPath,
				`
				import arkenv, { type } from "@arkenv/core";
				export const env = arkenv(${schema});
				`,
			);
			return new JitiSchemaLoaderAdapter({ jitiAliases }).load({ schemaPath });
		}

		it.each([
			["a union", `${s3}.or(${local})`, []],
			[
				"a union combined with other variables",
				`type({ PORT: "number" }).and(${s3}.or(${local}))`,
				["PORT"],
			],
			["a union with a pipe", `${s3}.or(${local}).pipe((env) => env)`, []],
			[
				"a union with a pipe in one branch",
				`${s3}.pipe((env) => env).or(${local})`,
				[],
			],
		])("loads the keys of every branch of %s", async (_, schema, others) => {
			const result = await loadSchema(schema);

			expect(result.ok).toBe(true);
			if (!result.ok) return;
			expect(result.keys.map((key) => key.name).sort()).toEqual(
				[...others, "S3_BUCKET", "STORAGE", "STORAGE_DIR"].sort(),
			);
		});

		it.each([
			["a union", `${s3}.or(${local})`],
			[
				"a union with a pipe in one branch",
				`${s3}.pipe((env) => env).or(${local})`,
			],
		])("keeps the default of a key in one branch of %s", async (_, schema) => {
			const result = await loadSchema(schema);

			expect(result.ok).toBe(true);
			if (!result.ok) return;
			expect(
				result.keys.filter((key) => key.hasDefault).map((key) => key.name),
			).toEqual(["S3_BUCKET"]);
		});

		it("treats type({}) as a valid empty schema", async () => {
			const result = await loadSchema("type({})");

			expect(result).toMatchObject({ ok: true, keys: [] });
		});

		it.each([
			["isn't an object", `type("string") as any`],
			["has a branch that isn't an object", `${s3}.or("string") as any`],
			["only has an index signature", `type({ "[string]": "string" })`],
		])("returns an error when the schema %s", async (_, schema) => {
			const result = await loadSchema(schema);

			expect(result).toMatchObject({
				ok: false,
				code: "ERR_INSPECT_UNEXTRACTABLE",
			});
		});
	});

	it("loads Valibot defaulted keys", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/standard";
			import * as v from "valibot";
			export const env = arkenv({
				HOST: v.optional(v.string(), "localhost"),
				PORT: v.optional(v.number(), 3000),
			});
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys.map((key) => key.name)).toEqual(["HOST", "PORT"]);
		expect(result.keys.every((key) => key.hasDefault)).toBe(true);
	});

	it("treats arkenv({}) as a valid empty schema", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			export const env = arkenv({});
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys).toEqual([]);
	});

	it("allows declarative comparisons against the capture stub", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			export const env = arkenv({ NODE_ENV: "string" });
			export const isProd = env.NODE_ENV === "production";
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys.map((key) => key.name)).toEqual(["NODE_ENV"]);
	});

	it("loads Zod Standard Schema keys without a populated environment", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/standard";
			import * as z from "zod";

			const shared = { DATABASE_URL: z.string() };
			export const env = arkenv({
				...shared,
				PORT: z.number().default(3000),
			});
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys.map((key) => key.name)).toEqual([
			"DATABASE_URL",
			"PORT",
		]);
		expect(result.keys[1]?.hasDefault).toBe(true);
	});

	it("loads schemas that re-export helpers from another file", async () => {
		await fsp.writeFile(
			path.join(tempDir, "shared.ts"),
			`export const SHARED = { HOST: "string" } as const;`,
		);
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			import { SHARED } from "./shared.ts";
			export const env = arkenv({
				...SHARED,
				PORT: "number",
			});
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.keys.map((key) => key.name)).toEqual(["HOST", "PORT"]);
	});

	it("returns ERR_INSPECT_EVAL_THROW when the module throws", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			throw new Error("schema exploded");
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.code).toBe("ERR_INSPECT_EVAL_THROW");
		expect(result.message).toContain("schema exploded");
	});

	it("returns ERR_INSPECT_NO_CALL when arkenv() is never called", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(schemaPath, "export const env = { PORT: 3000 };");

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.code).toBe("ERR_INSPECT_NO_CALL");
		expect(result.message).toContain("called at the top level");
		expect(result.message).not.toContain("Upgrade @arkenv/core");
	});

	it("returns ERR_INSPECT_UNSUPPORTED when validation runs despite capture", async () => {
		const fakeCorePath = path.join(tempDir, "fake-core.ts");
		await fsp.writeFile(
			fakeCorePath,
			`
			export default function arkenv() {
				const error = new Error("Errors found while validating environment variables");
				error.name = "ArkEnvError";
				throw error;
			}
			`,
		);
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			export const env = arkenv({ DATABASE_URL: "string" });
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({
			jitiAliases: {
				...jitiAliases,
				"@arkenv/core": fakeCorePath,
			},
		});
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.code).toBe("ERR_INSPECT_UNSUPPORTED");
		expect(result.message).toContain("Upgrade @arkenv/core");
	});

	it("returns ERR_INSPECT_UNEXTRACTABLE for a non-object captured definition", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			export const env = arkenv(null as never);
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.code).toBe("ERR_INSPECT_UNEXTRACTABLE");
		expect(result.message).toContain("Cannot extract keys");
	});

	it("returns ERR_INSPECT_EVAL_THROW when the module requires env values at load time", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`
			import arkenv from "@arkenv/core";
			export const env = arkenv({ DATABASE_URL: "string" });
			if (!env.DATABASE_URL) throw new Error("missing DATABASE_URL");
			`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		const result = await loader.load({ schemaPath });

		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.code).toBe("ERR_INSPECT_EVAL_THROW");
		expect(result.message).toContain("does not populate env values");
	});

	describe.each([
		{
			packageName: "@arkenv/nuxt",
			source: `
			import arkenv from "@arkenv/nuxt";
			export const env = arkenv({
				DATABASE_URL: "string",
				NUXT_PUBLIC_PORT: "number = 3000",
			}, { exposeToClient: ["DATABASE_URL"] });
			`,
		},
		{
			packageName: "@arkenv/nuxt/standard",
			source: `
			import arkenv from "@arkenv/nuxt/standard";
			import * as z from "zod";
			export const env = arkenv({
				DATABASE_URL: z.string(),
				NUXT_PUBLIC_PORT: z.coerce.number().default(3000),
			});
			`,
		},
	])("$packageName", ({ source }) => {
		let schemaPath: string;

		beforeEach(async () => {
			schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(schemaPath, source);
		});

		it("loads keys without the boot gate warning", async () => {
			const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.load({ schemaPath });
			const validation = await loader.validate(
				{ schemaPath },
				{ DATABASE_URL: "postgres://localhost/db" },
			);
			const warnings = warn.mock.calls.slice();
			warn.mockRestore();

			expect(result.ok).toBe(true);
			if (!result.ok) return;
			expect(result.keys.map((key) => key.name)).toEqual([
				"DATABASE_URL",
				"NUXT_PUBLIC_PORT",
			]);
			expect(validation).toEqual({ ok: true });
			expect(warnings).toEqual([]);
		});

		it("reports missing and invalid values", async () => {
			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.validate(
				{ schemaPath },
				{ NUXT_PUBLIC_PORT: "not-a-number" },
			);

			expect(result.ok).toBe(false);
			if (result.ok) return;
			expect(result.kind).toBe("validation");
			if (result.kind !== "validation") return;
			expect(result.issues.map((issue) => issue.path).sort()).toEqual([
				"DATABASE_URL",
				"NUXT_PUBLIC_PORT",
			]);
		});
	});

	describe.each([
		{
			packageName: "@arkenv/nextjs",
			source: `
			import arkenv from "@arkenv/nextjs";
			const shared = arkenv({ SHARED_SECRET: "string" });
			export const env = arkenv({
				DATABASE_URL: "string",
				NEXT_PUBLIC_PORT: "number",
			}, {
				extends: [shared],
				runtimeEnv: { NEXT_PUBLIC_PORT: process.env.NEXT_PUBLIC_PORT },
			});
			`,
		},
		{
			packageName: "@arkenv/nextjs/standard",
			source: `
			import arkenv from "@arkenv/nextjs/standard";
			import * as z from "zod";
			const shared = arkenv({ SHARED_SECRET: z.string() });
			export const env = arkenv({
				DATABASE_URL: z.string(),
				NEXT_PUBLIC_PORT: z.coerce.number(),
			}, {
				extends: [shared],
				runtimeEnv: { NEXT_PUBLIC_PORT: process.env.NEXT_PUBLIC_PORT },
			});
			`,
		},
	])("$packageName", ({ source }) => {
		let schemaPath: string;

		beforeEach(async () => {
			schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(schemaPath, source);
		});

		it("loads server-only and public keys", async () => {
			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.load({ schemaPath });

			expect(result.ok).toBe(true);
			if (!result.ok) return;
			expect(result.keys.map((key) => key.name).sort()).toEqual([
				"DATABASE_URL",
				"NEXT_PUBLIC_PORT",
				"SHARED_SECRET",
			]);
		});

		it("accepts a valid environment", async () => {
			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.validate(
				{ schemaPath },
				{ SHARED_SECRET: "s", DATABASE_URL: "db", NEXT_PUBLIC_PORT: "3000" },
			);

			expect(result).toEqual({ ok: true });
		});

		it("reports missing server-only keys", async () => {
			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.validate(
				{ schemaPath },
				{ SHARED_SECRET: "s", NEXT_PUBLIC_PORT: "not-a-number" },
			);

			expect(result.ok).toBe(false);
			if (result.ok) return;
			expect(result.kind).toBe("validation");
			if (result.kind !== "validation") return;
			expect(result.issues.map((issue) => issue.path).sort()).toEqual([
				"DATABASE_URL",
				"NEXT_PUBLIC_PORT",
			]);
			expect(globalThis).not.toHaveProperty("__arkenv_force_server__");
		});
	});

	describe.each([
		{
			packageName: "@arkenv/nextjs",
			source: `
			import arkenv from "@/.arkenv";
			export const env = arkenv({
				DATABASE_URL: "string",
				NEXT_PUBLIC_PORT: "number",
				APP_NAME: "string",
				NODE_ENV: "'test' | 'production' = 'test'",
			}, { exposeToClient: ["APP_NAME"] });
			`,
		},
		{
			packageName: "@arkenv/nextjs/standard",
			source: `
			import { arkenv } from "@/.arkenv";
			import * as z from "zod";
			export const env = arkenv({
				DATABASE_URL: z.string(),
				NEXT_PUBLIC_PORT: z.coerce.number(),
				APP_NAME: z.string(),
				NODE_ENV: z.enum(["test", "production"]).default("test"),
			}, { exposeToClient: ["APP_NAME"] });
			`,
		},
	])("generated $packageName factory", ({ packageName, source }) => {
		// Fails on import, so the tests also prove which entry is used.
		const otherEntry =
			packageName === "@arkenv/nextjs"
				? "@arkenv/nextjs/standard"
				: "@arkenv/nextjs";
		const loader = new JitiSchemaLoaderAdapter({
			jitiAliases: { ...jitiAliases, [otherEntry]: "/wrong-entry" },
		});
		let schemaPath: string;

		beforeEach(async () => {
			schemaPath = path.join(tempDir, "src/env.ts");
			await fsp.mkdir(path.dirname(schemaPath));
			await fsp.writeFile(schemaPath, source);
			await fsp.writeFile(
				path.join(tempDir, "next.config.ts"),
				`import { withArkEnv } from "${packageName}/config";\nexport default withArkEnv({});\n`,
			);
			await fsp.writeFile(
				path.join(tempDir, "tsconfig.json"),
				JSON.stringify({
					compilerOptions: {
						paths: { "@/*": ["./src/*"], "@/.arkenv": ["./.arkenv/index.ts"] },
					},
				}),
			);
		});

		async function expectSchemaWorks() {
			const result = await loader.load({ schemaPath });
			expect(result.ok && result.keys.map((key) => key.name).sort()).toEqual([
				"APP_NAME",
				"DATABASE_URL",
				"NEXT_PUBLIC_PORT",
				"NODE_ENV",
			]);

			const valid = {
				DATABASE_URL: "db",
				NEXT_PUBLIC_PORT: "3000",
				APP_NAME: "app",
			};
			expect(await loader.validate({ schemaPath }, valid)).toEqual({
				ok: true,
			});

			const invalid = await loader.validate(
				{ schemaPath },
				{ NEXT_PUBLIC_PORT: "not-a-number" },
			);
			expect(
				!invalid.ok &&
					invalid.kind === "validation" &&
					invalid.issues.map((issue) => issue.path).sort(),
			).toEqual(["APP_NAME", "DATABASE_URL", "NEXT_PUBLIC_PORT"]);
		}

		it("works without the .arkenv folder, and doesn't create it", async () => {
			await expectSchemaWorks();
			expect(fs.existsSync(path.join(tempDir, ".arkenv"))).toBe(false);
		});

		it("ignores an .arkenv folder that is out of date", async () => {
			await fsp.mkdir(path.join(tempDir, ".arkenv"));
			await fsp.writeFile(
				path.join(tempDir, ".arkenv/index.ts"),
				`throw new Error("out of date");`,
			);
			await expectSchemaWorks();
		});
	});

	it("ignores a commented-out standard entry in the Next.js config", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`import arkenv from "@/.arkenv";\nexport const env = arkenv({ PORT: "number" });`,
		);
		await fsp.writeFile(
			path.join(tempDir, "next.config.ts"),
			`// import { withArkEnv } from "@arkenv/nextjs/standard/config";\nimport { withArkEnv } from "@arkenv/nextjs/config";`,
		);

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
		expect(await loader.validate({ schemaPath }, { PORT: "1" })).toEqual({
			ok: true,
		});
	});

	it("uses the standard entry when @arkenv/core isn't installed", async () => {
		const schemaPath = path.join(tempDir, "env.ts");
		await fsp.writeFile(
			schemaPath,
			`import arkenv from "@/.arkenv";\nimport * as z from "zod";\nexport const env = arkenv({ HOST: z.string() });`,
		);
		await fsp.writeFile(
			path.join(tempDir, "next.config.ts"),
			`export { default } from "@acme/next-config";`,
		);
		const { "@arkenv/core": _, ...withoutCore } = jitiAliases;

		const loader = new JitiSchemaLoaderAdapter({ jitiAliases: withoutCore });
		expect(await loader.validate({ schemaPath }, { HOST: "a" })).toEqual({
			ok: true,
		});
	});

	describe("validate", () => {
		it("validates an ArkType schema successfully against a matching environment", async () => {
			const schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(
				schemaPath,
				`
				import arkenv from "@arkenv/core";
				export const env = arkenv({
					DATABASE_URL: "string",
					PORT: "0 <= number.integer <= 65535 = 3000",
				});
				`,
			);

			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.validate(
				{ schemaPath },
				{ DATABASE_URL: "postgres://localhost/db", PORT: "8080" },
			);

			expect(result.ok).toBe(true);
		});

		it("returns formatted issues when ArkType validation fails", async () => {
			const schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(
				schemaPath,
				`
				import arkenv from "@arkenv/core";
				export const env = arkenv({
					DATABASE_URL: "string",
					PORT: "number",
				});
				`,
			);

			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const result = await loader.validate(
				{ schemaPath },
				{ DATABASE_URL: "postgres://localhost/db", PORT: "not-a-number" },
			);

			expect(result.ok).toBe(false);
			if (result.ok) return;
			expect(result.kind).toBe("validation");
			if (result.kind === "validation") {
				expect(result.issues.length).toBeGreaterThan(0);
				expect(result.message).toContain(
					"Errors found while validating environment variables",
				);
			}
		});

		it("validates a Zod Standard Schema successfully and fails on missing vars", async () => {
			const schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(
				schemaPath,
				`
				import arkenv from "@arkenv/standard";
				import * as z from "zod";
				export const env = arkenv({
					API_KEY: z.string(),
					PORT: z.coerce.number().default(3000),
				});
				`,
			);

			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			const successResult = await loader.validate(
				{ schemaPath },
				{ API_KEY: "secret-key" },
			);
			expect(successResult.ok).toBe(true);

			const failResult = await loader.validate({ schemaPath }, {});
			expect(failResult.ok).toBe(false);
			if (failResult.ok) return;
			expect(failResult.kind).toBe("validation");
			if (failResult.kind === "validation") {
				expect(
					failResult.issues.find((i) => i.path === "API_KEY"),
				).toBeDefined();
			}
		});

		it("restores process.env even if validation throws", async () => {
			process.env.__TEST_PERSISTENT_ENV__ = "original-value";
			const schemaPath = path.join(tempDir, "env.ts");
			await fsp.writeFile(
				schemaPath,
				`
				import arkenv from "@arkenv/core";
				export const env = arkenv({
					REQUIRED_VAR: "string",
				});
				`,
			);

			const loader = new JitiSchemaLoaderAdapter({ jitiAliases });
			await loader.validate(
				{ schemaPath },
				{ __TEST_PERSISTENT_ENV__: "mutated-value" },
			);

			expect(process.env.__TEST_PERSISTENT_ENV__).toBe("original-value");
			delete process.env.__TEST_PERSISTENT_ENV__;
		});
	});
});
