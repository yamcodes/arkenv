import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const packageRoot = resolve(__dirname, "..");
const repoRoot = resolve(packageRoot, "../..");

const addonDir = resolve(packageRoot, ".add-on");
const assetsDir = resolve(addonDir, "assets");
const distDir = resolve(packageRoot, "dist");
const docsPublicDir = resolve(repoRoot, "apps/www/public/tanstack");

export const VALIDATOR_PLACEHOLDERS = {
	arktype: "__ARKTYPE_RANGE__",
	zod: "__ZOD_RANGE__",
	valibot: "__VALIBOT_RANGE__",
} as const;

type ValidatorName = keyof typeof VALIDATOR_PLACEHOLDERS;
type ValidatorRanges = Record<ValidatorName, string>;

/**
 * Convert a workspace catalog version into a scaffold dependency range.
 *
 * Mirrors generated examples: stable versions receive a caret prefix and
 * prereleases stay pinned to the exact version.
 *
 * @param version Catalog version string from root `package.json`
 * @returns Dependency range for generated `package.json` files
 * @throws An error if the catalog version is empty
 */
export function catalogVersionToRange(version: string): string {
	const trimmed = version.trim();
	if (!trimmed) {
		throw new Error("Catalog version must be a non-empty string");
	}
	if (trimmed.includes("-")) {
		return trimmed;
	}
	return trimmed.startsWith("^") ? trimmed : `^${trimmed}`;
}

/**
 * Read the workspace catalog from the root `package.json`.
 *
 * @param rootDir Repository root directory containing `package.json`
 * @returns Map of catalog package names to version strings
 * @throws An error if `workspaces.catalog` is missing or invalid
 */
export function readWorkspaceCatalog(
	rootDir = repoRoot,
): Record<string, string> {
	const rootPackagePath = join(rootDir, "package.json");
	const pkg = JSON.parse(readFileSync(rootPackagePath, "utf-8")) as {
		workspaces?: { catalog?: unknown };
	};
	const catalog = pkg.workspaces?.catalog;
	if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
		throw new Error(`Missing workspaces.catalog in ${rootPackagePath}`);
	}
	return { ...(catalog as Record<string, string>) };
}

/**
 * Resolve scaffold dependency ranges for all supported validators from the catalog.
 *
 * @param catalog Workspace catalog map from root `package.json`
 * @returns Validator package names mapped to derived semver ranges
 * @throws An error if any required validator entry is missing from the catalog
 */
export function resolveValidatorRanges(
	catalog: Record<string, string>,
): ValidatorRanges {
	const entries = (Object.keys(VALIDATOR_PLACEHOLDERS) as ValidatorName[]).map(
		(name) => {
			const version = catalog[name];
			if (typeof version !== "string" || !version.trim()) {
				throw new Error(
					`Missing "${name}" in root package.json workspaces.catalog`,
				);
			}
			return [name, catalogVersionToRange(version)] as const;
		},
	);

	return Object.fromEntries(entries) as ValidatorRanges;
}

/**
 * Substitute validator range placeholders in the add-on package template.
 *
 * @param template Raw `package.json.ejs` template text
 * @param ranges Resolved validator dependency ranges
 * @returns Package template with concrete validator ranges
 * @throws An error if an expected placeholder is missing from the template
 */
export function applyValidatorRanges(
	template: string,
	ranges: ValidatorRanges,
): string {
	let result = template;
	for (const [name, placeholder] of Object.entries(VALIDATOR_PLACEHOLDERS) as [
		ValidatorName,
		string,
	][]) {
		if (!result.includes(placeholder)) {
			throw new Error(
				`Missing placeholder "${placeholder}" for "${name}" in package.json.ejs`,
			);
		}
		result = result.replaceAll(placeholder, ranges[name]);
	}
	return result;
}

/**
 * Read a text file and normalize Windows CRLF to LF so compiled addon
 * snapshots match the committed LF JSON.
 *
 * @param filePath Absolute path to read
 * @returns File contents with `\n` line endings
 */
export function readTextFile(filePath: string): string {
	return readFileSync(filePath, "utf-8").replace(/\r\n/g, "\n");
}

/**
 * Gather all files in a directory tree as LF-normalized text keyed by POSIX path.
 *
 * @param dir Directory to traverse
 * @param baseDir Base directory for computing relative POSIX paths
 * @returns Sorted map of relative paths to file contents
 */
export function gatherFilesRecursively(
	dir: string,
	baseDir: string,
): Record<string, string> {
	const result: Record<string, string> = {};
	if (!existsSync(dir)) return result;

	const entries = readdirSync(dir).sort();
	for (const entry of entries) {
		const fullPath = join(dir, entry);
		const stat = statSync(fullPath);
		if (stat.isDirectory()) {
			Object.assign(result, gatherFilesRecursively(fullPath, baseDir));
		} else if (stat.isFile()) {
			const relPath = relative(baseDir, fullPath).replace(/\\/g, "/");
			result[relPath] = readTextFile(fullPath);
		}
	}
	return result;
}

/**
 * Compile the TanStack add-on manifest, resolved package template, and asset map.
 *
 * @param catalog Workspace catalog map used to resolve validator ranges
 * @returns Compiled TanStack add-on bundle object
 * @throws An error if source template files or catalog entries are missing
 */
export function compileAddon(
	catalog: Record<string, string> = readWorkspaceCatalog(),
) {
	const infoPath = join(addonDir, "info.json");
	const packageTemplatePath = join(addonDir, "package.json.ejs");

	if (!existsSync(infoPath)) {
		throw new Error(`Missing ${infoPath}`);
	}
	if (!existsSync(packageTemplatePath)) {
		throw new Error(`Missing ${packageTemplatePath}`);
	}

	const info = JSON.parse(readTextFile(infoPath));
	const validatorRanges = resolveValidatorRanges(catalog);
	const packageTemplate = applyValidatorRanges(
		readTextFile(packageTemplatePath),
		validatorRanges,
	);

	const files = gatherFilesRecursively(assetsDir, assetsDir);

	return {
		...info,
		packageTemplate,
		files,
		deletedFiles: [],
	};
}

/**
 * Compare the committed hosted add-on bundle against a fresh compile.
 *
 * @param compiled Compiled add-on bundle to compare against
 * @param targetDir Directory containing the committed hosted bundle
 * @returns List of drift descriptions (empty when in sync)
 */
export function checkAddonSync(
	compiled = compileAddon(),
	targetDir = docsPublicDir,
): string[] {
	const drifts: string[] = [];

	for (const jsonName of ["info.json", "add-on.json"] as const) {
		const filePath = join(targetDir, jsonName);
		if (!existsSync(filePath)) {
			drifts.push(`Missing: ${jsonName}`);
			continue;
		}
		try {
			const parsed = JSON.parse(readTextFile(filePath));
			if (!isDeepStrictEqual(parsed, compiled)) {
				drifts.push(`Modified: ${jsonName}`);
			}
		} catch {
			drifts.push(`Invalid JSON: ${jsonName}`);
		}
	}

	const packageTemplatePath = join(targetDir, "package.json.ejs");
	if (!existsSync(packageTemplatePath)) {
		drifts.push("Missing: package.json.ejs");
	} else if (readTextFile(packageTemplatePath) !== compiled.packageTemplate) {
		drifts.push("Modified: package.json.ejs");
	}

	const targetAssetsDir = join(targetDir, "assets");
	const committedAssets = gatherFilesRecursively(
		targetAssetsDir,
		targetAssetsDir,
	);
	const expectedAssets = compiled.files as Record<string, string>;

	for (const [relPath, expectedContent] of Object.entries(expectedAssets)) {
		if (!(relPath in committedAssets)) {
			drifts.push(`Missing: assets/${relPath}`);
		} else if (committedAssets[relPath] !== expectedContent) {
			drifts.push(`Modified: assets/${relPath}`);
		}
	}

	for (const relPath of Object.keys(committedAssets)) {
		if (!(relPath in expectedAssets)) {
			drifts.push(`Extra: assets/${relPath}`);
		}
	}

	return drifts;
}

/**
 * Write compiled add-on artifacts to `dist/` and `apps/www/public/tanstack/`.
 *
 * @param compiled Compiled add-on bundle object
 */
export function writeAddon(compiled = compileAddon()) {
	// Ensure distDir exists
	mkdirSync(distDir, { recursive: true });
	const compiledJson = `${JSON.stringify(compiled, null, "\t")}\n`;

	// Write to package dist
	writeFileSync(join(distDir, "info.json"), compiledJson);
	writeFileSync(join(distDir, "add-on.json"), compiledJson);

	// Sync to apps/www/public/tanstack
	mkdirSync(docsPublicDir, { recursive: true });
	writeFileSync(join(docsPublicDir, "info.json"), compiledJson);
	writeFileSync(join(docsPublicDir, "add-on.json"), compiledJson);
	writeFileSync(
		join(docsPublicDir, "package.json.ejs"),
		compiled.packageTemplate,
	);

	// Write the already LF-normalized asset map. cpSync would copy CRLF
	// from a Windows checkout into the committed public assets.
	const targetAssetsDir = join(docsPublicDir, "assets");
	rmSync(targetAssetsDir, { recursive: true, force: true });
	for (const [relPath, contents] of Object.entries(compiled.files)) {
		if (typeof contents !== "string") continue;
		const dest = join(targetAssetsDir, relPath);
		mkdirSync(dirname(dest), { recursive: true });
		writeFileSync(dest, contents);
	}

	console.log(
		`Successfully compiled ${Object.keys(compiled.files).length} asset files into:`,
	);
	console.log(` - ${join(distDir, "info.json")}`);
	console.log(` - ${join(docsPublicDir, "info.json")}`);
	console.log(` - ${targetAssetsDir}`);
}

/**
 * Compile and write the TanStack add-on bundle to package `dist/` and docs public dir.
 *
 * @returns The compiled add-on bundle
 */
export function buildAddon() {
	console.log("Building @arkenv/tanstack-addon...");
	const compiled = compileAddon();
	writeAddon(compiled);
	return compiled;
}

// Run if called directly
if (process.argv[1] === __filename) {
	if (process.argv.includes("--check")) {
		const drifts = checkAddonSync();
		if (drifts.length > 0) {
			console.error("❌ Hosted TanStack add-on bundle is out of sync:");
			for (const drift of drifts) {
				console.error(`  - ${drift}`);
			}
			console.error(
				"Run 'nub run --filter=@arkenv/tanstack-addon build' to update apps/www/public/tanstack/.",
			);
			process.exit(1);
		}
		console.log("✓ Hosted TanStack add-on bundle is in sync.");
	} else {
		buildAddon();
	}
}
