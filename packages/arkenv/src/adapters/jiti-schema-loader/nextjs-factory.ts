import fs from "node:fs";
import path from "node:path";

/**
 * Imports of the factory that `withArkEnv` generates, such as `@/.arkenv`,
 * `../.arkenv/env.gen` and `#arkenv/env`.
 */
const GENERATED_FACTORY_IMPORT =
	/(?:^|\/)\.arkenv(?:\/(?:index|env\.gen)(?:\.[jt]s)?)?$|^#arkenv\/(?:env|env\.gen|index)$/;

const NEXT_CONFIG_FILES = [
	"next.config.ts",
	"next.config.mts",
	"next.config.mjs",
	"next.config.js",
	"next.config.cjs",
];

type FactoryOptions = { exposeToClient?: readonly string[] };
type Factory = (
	schema: Record<string, unknown>,
	options?: FactoryOptions,
) => unknown;

/**
 * Stand in for the generated Next.js factory while the CLI loads a schema.
 *
 * Only `next dev` and `next build` write the `.arkenv` folder, so it is missing
 * in a fresh clone and out of date right after a schema edit.
 *
 * @param schemaPath Absolute path to the schema module
 * @param importFromProject Import a package the way the schema module would
 * @returns Jiti virtual modules that match every import of the generated factory
 */
export function nextjsFactoryModules(
	schemaPath: string,
	importFromProject: (id: string) => unknown,
): Record<string, unknown> {
	return new Proxy<Record<string, unknown>>(
		{},
		{
			has: (_, id) =>
				typeof id === "string" && GENERATED_FACTORY_IMPORT.test(id),
			get: () => {
				const { arkenv: validate } = importFromProject(
					usesStandardSchema(schemaPath)
						? "@arkenv/nextjs/standard"
						: "@arkenv/nextjs",
				) as { arkenv: Factory };
				const arkenv = createFactory(validate);
				return { arkenv, default: arkenv };
			},
		},
	);
}

/**
 * Wrap `arkenv()` from `@arkenv/nextjs` as the generated factory does, by
 * passing the variables that the client can read as `runtimeEnv`.
 *
 * @param validate The `arkenv()` function of the installed `@arkenv/nextjs`
 * @returns A factory with the signature of the generated one
 */
function createFactory(validate: Factory): Factory {
	return (schema, options) => {
		const runtimeEnv: Record<string, string | undefined> = {};
		for (const key of Object.keys(schema ?? {})) {
			if (
				key === "NODE_ENV" ||
				key.startsWith("NEXT_PUBLIC_") ||
				options?.exposeToClient?.includes(key)
			) {
				runtimeEnv[key] = process.env[key];
			}
		}
		return validate(schema, { ...options, runtimeEnv } as FactoryOptions);
	};
}

/**
 * Report whether codegen would import `@arkenv/nextjs/standard`.
 *
 * `withArkEnv` decides this by the entry it is imported from, or by a mention
 * of `@arkenv/standard` in the schema module.
 *
 * @param schemaPath Absolute path to the schema module
 * @returns `true` for the Standard Schema factory
 */
function usesStandardSchema(schemaPath: string): boolean {
	const configPath = findNextConfig(path.dirname(schemaPath));
	return (
		(configPath !== undefined &&
			fs
				.readFileSync(configPath, "utf8")
				.includes("@arkenv/nextjs/standard/config")) ||
		fs.readFileSync(schemaPath, "utf8").includes("arkenv/standard")
	);
}

/**
 * Find the closest Next.js config, starting at a directory and going up.
 *
 * @param startDir Absolute path of the directory to start from
 * @returns Absolute path of the config, if there is one
 */
function findNextConfig(startDir: string): string | undefined {
	let dir = startDir;
	while (true) {
		for (const file of NEXT_CONFIG_FILES) {
			const configPath = path.join(dir, file);
			if (fs.existsSync(configPath)) return configPath;
		}
		const parent = path.dirname(dir);
		if (parent === dir) return undefined;
		dir = parent;
	}
}
