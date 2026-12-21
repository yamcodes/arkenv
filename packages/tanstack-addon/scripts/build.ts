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

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const packageRoot = resolve(__dirname, "..");
const repoRoot = resolve(packageRoot, "../..");

const addonDir = resolve(packageRoot, ".add-on");
const assetsDir = resolve(addonDir, "assets");
const distDir = resolve(packageRoot, "dist");
const docsPublicDir = resolve(repoRoot, "apps/www/public/tanstack");

/**
 * Read a text file and normalize Windows CRLF to LF so compiled addon
 * snapshots match the committed LF JSON.
 *
 * @param filePath Absolute path to read
 * @returns File contents with `\n` line endings
 */
function readTextFile(filePath: string): string {
	return readFileSync(filePath, "utf-8").replace(/\r\n/g, "\n");
}

function gatherFilesRecursively(
	dir: string,
	baseDir: string,
): Record<string, string> {
	const result: Record<string, string> = {};
	if (!existsSync(dir)) return result;

	const entries = readdirSync(dir);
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

export function compileAddon() {
	const infoPath = join(addonDir, "info.json");
	const packageTemplatePath = join(addonDir, "package.json.ejs");

	if (!existsSync(infoPath)) {
		throw new Error(`Missing ${infoPath}`);
	}
	if (!existsSync(packageTemplatePath)) {
		throw new Error(`Missing ${packageTemplatePath}`);
	}

	const info = JSON.parse(readTextFile(infoPath));
	const packageTemplate = readTextFile(packageTemplatePath);

	const files = gatherFilesRecursively(assetsDir, assetsDir);

	return {
		...info,
		packageTemplate,
		files,
		deletedFiles: [],
	};
}

export function writeAddon(compiled = compileAddon()) {
	// Ensure distDir exists
	mkdirSync(distDir, { recursive: true });
	const compiledJson = JSON.stringify(compiled, null, 2);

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

export function buildAddon() {
	console.log("Building @arkenv/tanstack-addon...");
	const compiled = compileAddon();
	writeAddon(compiled);
	return compiled;
}

// Run if called directly
if (process.argv[1] === __filename) {
	buildAddon();
}
