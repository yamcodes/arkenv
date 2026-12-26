import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { generateFlatFactoryCode } from "./config/generate";

const packageDir = path.resolve(__dirname, "..");
const fixtureDir = path.join(packageDir, ".tmp-generated-types");
const tsc = path.join(
	path.dirname(
		createRequire(import.meta.url).resolve("typescript/package.json"),
	),
	"bin/tsc",
);

/**
 * Type check a generated factory together with a schema that uses it.
 *
 * @param factory The generated `env.gen.ts` source
 * @param usage Source that imports the factory from `./env.gen`
 * @returns The compiler output, empty when there are no errors
 */
function typecheck(factory: string, usage: string): string {
	fs.mkdirSync(fixtureDir, { recursive: true });
	fs.writeFileSync(path.join(fixtureDir, "env.gen.ts"), factory);
	fs.writeFileSync(path.join(fixtureDir, "env.ts"), usage);
	fs.writeFileSync(
		path.join(fixtureDir, "tsconfig.json"),
		JSON.stringify({
			extends: "../tsconfig.json",
			compilerOptions: {
				rootDir: "..",
				noEmit: true,
				emitDeclarationOnly: false,
				declaration: false,
				types: ["node"],
				paths: {
					"@/*": ["../src/*"],
					"@arkenv/nextjs": ["../src/index.ts"],
					"@arkenv/nextjs/standard": ["../src/standard/index.ts"],
				},
			},
			include: ["./*.ts"],
		}),
	);
	try {
		execFileSync(process.execPath, [tsc, "-p", fixtureDir], {
			encoding: "utf8",
		});
		return "";
	} catch (error) {
		const { stdout, stderr } = error as { stdout: string; stderr: string };
		return `${stdout}${stderr}` || String(error);
	}
}

/** Source that fails to compile unless `env` has exactly the expected type. */
const expectEnv = (type: string) => `
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Flat<T> = { [K in keyof T]: T[K] };
export const matches: Equal<Flat<typeof env>, ${type}> = true;
`;

afterEach(() => {
	fs.rmSync(fixtureDir, { recursive: true, force: true });
});

it("types the generated Standard factory as validated output", () => {
	const output = typecheck(
		generateFlatFactoryCode(["NEXT_PUBLIC_API_URL"], ["NODE_ENV"], true),
		`import arkenv from "./env.gen";

const schema = <TOutput>() => ({
	"~standard": {
		version: 1 as const,
		vendor: "mock",
		types: undefined as { input: unknown; output: TOutput } | undefined,
		validate: (value: unknown) => ({ value: value as TOutput }),
	},
});

const env = arkenv({
	PORT: schema<number>(),
	NEXT_PUBLIC_API_URL: schema<string>(),
	OPTIONAL: schema<string | undefined>(),
	UNTYPED: {
		"~standard": {
			version: 1 as const,
			vendor: "mock",
			validate: (value: unknown) => ({ value }),
		},
	},
});
${expectEnv(
	"{ readonly PORT: number; readonly NEXT_PUBLIC_API_URL: string; readonly OPTIONAL: string | undefined; readonly UNTYPED: unknown }",
)}`,
	);

	expect(output).toBe("");
}, 60_000);

it("types the generated ArkType factory as validated output", () => {
	const output = typecheck(
		generateFlatFactoryCode(["NEXT_PUBLIC_API_URL"], ["NODE_ENV"]),
		`import arkenv from "./env.gen";

const env = arkenv({
	COUNT: "number = 1",
	HOST: "string.host",
	PORT: "number.port = 3000",
	MODE: "'a' | 'b'",
	TAGS: "string[]",
	LIMITS: { max: "number.port" },
	"OPTIONAL?": "string",
	NEXT_PUBLIC_API_URL: "string",
});
${expectEnv(
	"{ readonly COUNT: number; readonly HOST: string; readonly PORT: number; readonly MODE: 'a' | 'b'; readonly TAGS: string[]; readonly LIMITS: { max: number }; readonly NEXT_PUBLIC_API_URL: string; readonly OPTIONAL?: string }",
)}`,
	);

	expect(output).toBe("");
}, 60_000);
