import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const STABLE_TYPESCRIPT_SUBPATH = "(?:sync|fs|ast(?:\\/[^\"']+)?)";
const FORBIDDEN_TYPESCRIPT_IMPORT = new RegExp(
	`(?:from\\s+|require\\s*\\(\\s*|import\\s*\\(\\s*|import\\s+)["'](?:@typescript\\/typescript6|typescript(?:\\/(?!${STABLE_TYPESCRIPT_SUBPATH}["'])[^"']*)?)["']`,
);

async function sourceFiles(dir: string): Promise<string[]> {
	const entries = await readdir(dir, { withFileTypes: true });
	const files: string[] = [];
	for (const entry of entries) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			files.push(...(await sourceFiles(full)));
			continue;
		}
		if (/\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/.test(entry.name)) files.push(full);
	}
	return files;
}

describe("agent-plugin TypeScript import boundary", () => {
	it("imports only the stable TypeScript 7.1 API", async () => {
		const files = await sourceFiles(SRC);
		const offenders: string[] = [];
		for (const file of files) {
			const source = await readFile(file, "utf8");
			if (FORBIDDEN_TYPESCRIPT_IMPORT.test(source)) {
				offenders.push(path.relative(SRC, file));
			}
		}
		expect(offenders).toEqual([]);
	});

	it("flags classic, unstable, and typescript6 imports", () => {
		const quote = '"';
		const specifier = "typescript";
		const forbidden = [
			`from ${quote}${specifier}${quote}`,
			`require(${quote}${specifier}${quote})`,
			`import(${quote}${specifier}${quote})`,
			`import ${quote}${specifier}${quote}`,
			`from ${quote}${specifier}/unstable/sync${quote}`,
			`from ${quote}${specifier}/unstable/ast${quote}`,
			`from ${quote}${specifier}/lib/typescript.js${quote}`,
			`from ${quote}@typescript/typescript6${quote}`,
		];
		for (const sample of forbidden) {
			expect(FORBIDDEN_TYPESCRIPT_IMPORT.test(sample)).toBe(true);
		}
		const allowed = [
			`from ${quote}${specifier}/sync${quote}`,
			`from ${quote}${specifier}/ast${quote}`,
			`from ${quote}${specifier}/ast/is${quote}`,
			`from ${quote}${specifier}/fs${quote}`,
		];
		for (const sample of allowed) {
			expect(FORBIDDEN_TYPESCRIPT_IMPORT.test(sample)).toBe(false);
		}
	});
});
