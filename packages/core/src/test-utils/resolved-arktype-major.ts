import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

/**
 * Read the major version of the `arktype` package the tests resolve.
 *
 * @returns The installed ArkType major version
 * @throws When no `arktype` package.json is found
 */
export function resolvedArktypeMajor(): number {
	const require = createRequire(import.meta.url);
	let dir = dirname(require.resolve("arktype"));
	while (dir !== dirname(dir)) {
		try {
			const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
			if (pkg.name === "arktype") {
				return Number(String(pkg.version).split(".")[0]);
			}
		} catch {}
		dir = dirname(dir);
	}
	throw new Error("Could not resolve arktype version");
}
