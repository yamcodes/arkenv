import {
	existsSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { EXAMPLES_DIR } from "./constants.js";

/** Build scripts that `arkenv init` approves for pnpm in every project. */
const APPROVED_BY_INIT = ["esbuild"];

/**
 * Translate `allowScripts`, which npm and Nub read, to the setting pnpm reads.
 * pnpm fails the install when a build script isn't approved.
 *
 * @param pkg Example package.json
 * @returns Content of `pnpm-workspace.yaml`, or null when it isn't needed
 */
export function pnpmWorkspaceContent(pkg) {
	const names = Object.entries(pkg.allowScripts ?? {})
		.filter(([name, allowed]) => allowed && !APPROVED_BY_INIT.includes(name))
		.map(([name]) => name);
	if (names.length === 0) return null;

	return `allowBuilds:\n${names.map((name) => `  "${name}": true\n`).join("")}`;
}

/**
 * Write the `pnpm-workspace.yaml` of every example that needs one.
 *
 * @param checkOnly When true, report drift instead of writing files
 * @param examplesDir Directory with the examples
 * @returns Names of the examples whose file is out of date
 */
export function syncPnpmWorkspaces(
	checkOnly = false,
	examplesDir = EXAMPLES_DIR,
) {
	const outdated = [];

	for (const entry of readdirSync(examplesDir, { withFileTypes: true })) {
		const pkgPath = join(examplesDir, entry.name, "package.json");
		if (!entry.isDirectory() || !existsSync(pkgPath)) continue;

		const filePath = join(examplesDir, entry.name, "pnpm-workspace.yaml");
		const current = existsSync(filePath)
			? readFileSync(filePath, "utf-8")
			: null;
		const expected = pnpmWorkspaceContent(
			JSON.parse(readFileSync(pkgPath, "utf-8")),
		);
		if (current === expected) continue;

		outdated.push(entry.name);
		if (checkOnly) continue;

		if (expected === null) rmSync(filePath);
		else writeFileSync(filePath, expected);
	}

	return outdated;
}
