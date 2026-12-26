import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXAMPLES_DIR } from "./constants.js";
import { regenerateLockFile } from "./sync.js";
import { exampleVersionSpec, PublishedLookupError } from "./transform.js";
import { getWorkspacePackageVersion } from "./workspace.js";

/**
 * Point the ArkEnv packages in a hand-maintained example at the versions a
 * generated example would use. Other dependencies stay as they are.
 *
 * @param pkg Example package.json
 * @param options Optional version lookups for tests
 * @returns A new package.json object
 */
export function updateArkenvVersions(pkg, options = {}) {
	const getVersion =
		options.getWorkspacePackageVersion ?? getWorkspacePackageVersion;
	const updated = { ...pkg };

	for (const field of ["dependencies", "devDependencies"]) {
		if (!pkg[field]) continue;

		updated[field] = Object.fromEntries(
			Object.entries(pkg[field]).map(([name, spec]) => {
				if (name !== "arkenv" && !name.startsWith("@arkenv/")) {
					return [name, spec];
				}
				const version = getVersion(name);
				return [
					name,
					version
						? exampleVersionSpec(name, version, options.lookupPublished)
						: spec,
				];
			}),
		);
	}

	return updated;
}

/**
 * Update the ArkEnv versions in every example that no playground generates.
 *
 * @param generatedExampleNames Examples already handled by the playground sync
 * @param checkOnly When true, report drift instead of writing files
 * @returns Names of the examples whose versions are out of date
 */
export function syncStandaloneExamples(
	generatedExampleNames,
	checkOnly = false,
) {
	const outdated = [];

	for (const entry of readdirSync(EXAMPLES_DIR, { withFileTypes: true })) {
		const examplePath = join(EXAMPLES_DIR, entry.name);
		const pkgPath = join(examplePath, "package.json");
		if (
			!entry.isDirectory() ||
			generatedExampleNames.includes(entry.name) ||
			!existsSync(pkgPath)
		) {
			continue;
		}

		const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
		let updated;
		try {
			updated = updateArkenvVersions(pkg);
		} catch (error) {
			if (checkOnly && error instanceof PublishedLookupError) {
				console.warn(`  ⚠ Skipping ${entry.name} check: ${error.message}`);
				continue;
			}
			throw error;
		}
		if (JSON.stringify(updated) === JSON.stringify(pkg)) continue;

		outdated.push(entry.name);
		if (checkOnly) continue;

		console.log(`\nUpdating ArkEnv versions in ${entry.name}`);
		writeFileSync(pkgPath, `${JSON.stringify(updated, null, "\t")}\n`);
		regenerateLockFile(examplePath, updated.packageManager ?? "npm");
	}

	return outdated;
}
