import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type RewriteTools, rewrite, SCOPE } from "./rewrite";

type Diagnostic = {
	severity: "error" | "warning";
	start: number;
	end: number;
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

/**
 * Find an import of ArkType's values, and not only its types, in a module. A
 * compiled module can't use those.
 *
 * @returns The imported specifier, or `undefined` if there is none
 */
function arkTypeImportIn(
	code: string,
	file: string,
	parseSync: RewriteTools["parseSync"],
): string | undefined {
	const { body } = parseSync(file, code).program as {
		body: {
			importKind?: string;
			exportKind?: string;
			source?: { value: string } | null;
			specifiers?: { importKind?: string; exportKind?: string }[];
		}[];
	};
	const isType = (node: { importKind?: string; exportKind?: string }) =>
		node.importKind === "type" || node.exportKind === "type";
	return body.find(
		(statement) =>
			/^(arktype|@arkenv\/core(\/safe)?)$/.test(
				statement.source?.value ?? "",
			) &&
			!isType(statement) &&
			!(statement.specifiers?.length && statement.specifiers.every(isType)),
	)?.source?.value;
}

/**
 * Find where a diagnostic starts: at the part of the definition that its reason
 * quotes, or else at the definition.
 */
function findStart(code: string, { start, end, reasons }: Diagnostic): number {
	const quoted = reasons[0]?.match(/^(['`])(.+?)\1/)?.[2];
	if (!quoted) return start;
	const escaped = quoted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const index = code
		.slice(start, end)
		.search(new RegExp(`(?<![\\w$])${escaped}(?![\\w$])`));
	return start + Math.max(index, 0);
}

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
 * Check that the project's packages can precompile an env module.
 *
 * ArkType's compiler is loaded from the project, since it accepts only the
 * ArkType version it was released with.
 *
 * @param file The env module's path
 * @returns The path to the `package.json` of ArkType's compiler
 * @throws An error saying what to install or update
 */
export function assertCanPrecompile(file: string): string {
	const fromProject = createRequire(file);
	const arktype = findPackageJson(fromProject, "arktype");
	const aot = findPackageJson(fromProject, "@ark/aot");
	const version = arktype && versionOf(arktype);
	if (!aot || versionOf(aot) !== version) {
		throw new Error(
			version?.startsWith("2.")
				? `Precompiling needs ArkType 3, and this project has ${version}. Update arktype, or build without precompiling.`
				: `Precompiling needs @ark/aot on the same version as arktype. Install @ark/aot@${version ?? "latest"} as a dev dependency.`,
		);
	}
	const core = findPackageJson(fromProject, "@arkenv/core");
	if (core && !fs.readFileSync(core, "utf8").includes('"./precompiled"')) {
		throw new Error("Precompiling needs a newer @arkenv/core. Update it.");
	}
	return aot;
}

/**
 * Load ArkType's compiler from the project.
 *
 * @param file The env module's path
 * @returns The compiler, and the parser and editor that it depends on
 * @throws If the project can't precompile
 */
async function loadCompiler(
	file: string,
): Promise<{ compiler: Compiler; tools: RewriteTools }> {
	const fromCompiler = createRequire(
		fs.realpathSync(assertCanPrecompile(file)),
	);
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

/** The source to compile in place of the file's. */
export type PrecompileSource = {
	/** The module's source. */
	code: string;
	/** The path that errors name, with lines of `code`. */
	name: string;
};

/**
 * Compile the `arkenv()` schemas in an env module, so that ArkType's parser
 * isn't loaded and nothing is compiled when the program starts.
 *
 * The result replaces the env module as it is. It loads the small
 * `@arkenv/core/precompiled` and `arktype/runtime` instead of `@arkenv/core`.
 *
 * @param file The absolute path to the env module, which packages are resolved from
 * @param source The source to compile in place of the file's, for a module written at build time
 * @returns The compiled module and the files it was compiled from
 * @throws An error naming what can't be precompiled, and where
 */
export async function precompileEnvModule(
	file: string,
	source?: PrecompileSource,
): Promise<PrecompiledEnvModule> {
	const name = source?.name ?? path.relative(process.cwd(), file);
	const { compiler, tools } = await loadCompiler(file);
	const rewritten = rewrite(
		source?.code ?? fs.readFileSync(file, "utf8"),
		name,
		tools,
	);
	if (!rewritten) {
		throw new Error(
			`${name} can't be precompiled, because it doesn't import arkenv from @arkenv/core.`,
		);
	}

	const options = { inline: true };
	const { code, diagnostics, dependencies } = compiler.precompileModule(
		rewritten.code,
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
		const line =
			rewritten.lineAt(findStart(rewritten.code, error)) ?? error.line;
		throw new Error(
			[`${name}:${line} This can't be precompiled:`, ...reasons].join("\n  "),
		);
	}

	const shared = dependencies.find(
		(dependency) =>
			dependency !== file &&
			!dependency.includes("node_modules") &&
			arkTypeImportIn(
				fs.readFileSync(dependency, "utf8"),
				dependency,
				tools.parseSync,
			),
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

/**
 * Find an import of ArkType's values, and not only its types, in a module
 * that runs beside precompiled validators, where it would load ArkType's
 * parser again.
 *
 * @param file The module's path, which ArkType's compiler is loaded from
 * @param code The module's source
 * @returns The imported specifier, or `undefined` if there is none
 * @throws If the project can't precompile
 */
export async function findArkTypeImport(
	file: string,
	code: string,
): Promise<string | undefined> {
	const { tools } = await loadCompiler(file);
	return arkTypeImportIn(code, file, tools.parseSync);
}
