import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type RewriteTools, rewrite, SCOPE } from "./rewrite";

type Diagnostic = {
	severity: "error" | "warning";
	line: number;
	message: string;
	reasons: string[];
};

/** The parts of `@ark/aot` this uses. */
type Compiler = {
	createNodeHost: (options: object) => unknown;
	precompileModule: (
		code: string,
		file: string,
		host: unknown,
		options: object,
	) => { code: string; diagnostics: Diagnostic[]; dependencies: string[] };
};

/** What `precompileEnvModule` returns. */
export type PrecompiledEnvModule = {
	/** The module's source. TypeScript stays in it. */
	code: string;
	/** The files it was compiled from, the env module included. */
	dependencies: string[];
};

/** An import of ArkType's values, which a compiled module can't use. */
const ARKTYPE_VALUES =
	/^\s*(im|ex)port\s+(?!type\b)[^;]*?["'](arktype|@arkenv\/core(\/safe)?)["']/m;

const versionOf = (packageJson: string): string =>
	JSON.parse(fs.readFileSync(packageJson, "utf8")).version;

/**
 * Find a package's `package.json` from a file, past an `exports` without it.
 */
function findPackageJson(
	require: NodeJS.Require,
	name: string,
): string | undefined {
	return require.resolve
		.paths(name)
		?.map((folder) => path.join(folder, name, "package.json"))
		.find((file) => fs.existsSync(file));
}

/**
 * Load ArkType's compiler from the project, since it accepts only the ArkType
 * version it was released with.
 *
 * @param file The env module's path
 * @returns The compiler, and the parser and editor that it depends on
 * @throws If it isn't installed, or is for another ArkType version
 */
async function loadCompiler(
	file: string,
): Promise<{ compiler: Compiler; tools: RewriteTools }> {
	const fromProject = createRequire(file);
	const arktype = findPackageJson(fromProject, "arktype");
	const aot = findPackageJson(fromProject, "@ark/aot");
	const version = arktype && versionOf(arktype);
	if (!aot || versionOf(aot) !== version) {
		throw new Error(
			version?.startsWith("2.")
				? `Precompiling needs ArkType 3. This project has ${version}.`
				: `Precompiling needs @ark/aot on the same version as arktype. Install @ark/aot@${version ?? "latest"} as a dev dependency.`,
		);
	}
	const core = findPackageJson(fromProject, "@arkenv/core");
	if (core && !fs.readFileSync(core, "utf8").includes('"./precompiled"')) {
		throw new Error("Precompiling needs a newer @arkenv/core. Update it.");
	}
	const fromCompiler = createRequire(fs.realpathSync(aot));
	return {
		compiler: await import(
			pathToFileURL(fromCompiler.resolve("@ark/aot")).href
		),
		tools: {
			MagicString: fromCompiler("magic-string"),
			parseSync: fromCompiler("oxc-parser").parseSync,
		},
	};
}

/**
 * Compile the `arkenv()` schemas in an env module, so that ArkType's parser
 * isn't loaded and nothing is compiled when the program starts.
 *
 * The result replaces the env module as it is. It loads the small
 * `@arkenv/core/precompiled` and `arktype/runtime` instead of `@arkenv/core`.
 *
 * @param file The absolute path to the env module
 * @returns The compiled module and the files it was compiled from
 * @throws An error naming what can't be precompiled, and where
 */
export async function precompileEnvModule(
	file: string,
): Promise<PrecompiledEnvModule> {
	const name = path.relative(process.cwd(), file);
	const { compiler, tools } = await loadCompiler(file);
	const rewritten = rewrite(fs.readFileSync(file, "utf8"), name, tools);
	if (!rewritten) {
		throw new Error(
			`${name} can't be precompiled, because it doesn't import arkenv from @arkenv/core.`,
		);
	}

	const options = { inline: true };
	const { code, diagnostics, dependencies } = compiler.precompileModule(
		rewritten,
		file,
		compiler.createNodeHost(options),
		options,
	);
	// A schema that fails takes the scope it uses with it, which says nothing new
	const error = diagnostics.find(
		({ severity, message }) =>
			severity === "error" && !message.startsWith(`${SCOPE}Of(`),
	);
	if (error) {
		const reasons = error.reasons.map((reason) =>
			// Columns are the rewritten module's
			reason.replace(/ \((?:[^()]*[\\/])?[^()]*:\d+:\d+\)/g, ""),
		);
		throw new Error(
			[`${name}:${error.line} This can't be precompiled:`, ...reasons].join(
				"\n  ",
			),
		);
	}

	const shared = dependencies.find(
		(dependency) =>
			dependency !== file &&
			!dependency.includes("node_modules") &&
			ARKTYPE_VALUES.test(fs.readFileSync(dependency, "utf8")),
	);
	if (shared) {
		throw new Error(
			`${name} uses ArkType types from ${path.relative(process.cwd(), shared)}, and only types in the same file can be precompiled. Move them to ${name}.`,
		);
	}

	return {
		code: code
			.replace(/^\s*import\s*"arktype";?/gm, "")
			.replace(/(from\s*)"arktype"/g, '$1"arktype/runtime"'),
		dependencies,
	};
}
