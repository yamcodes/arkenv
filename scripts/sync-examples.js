#!/usr/bin/env node

/**
 * Sync examples from playgrounds.
 *
 * Playgrounds are the source of truth for examples. This script copies playground
 * files to the examples directory and transforms:
 * - `workspace:*` dependencies → last published npm version (`^` only when stable)
 * - `catalog:` dependencies → `^<catalog-version>` (exact pin when prerelease)
 *
 * Examples without a playground are maintained by hand. For those, only the
 * ArkEnv package versions are updated.
 *
 * Examples whose dependencies need a build script also get a
 * `pnpm-workspace.yaml` that approves it, based on `allowScripts`.
 *
 * Usage:
 *   node scripts/sync-examples.js           # Sync all examples
 *   node scripts/sync-examples.js --check   # Check if examples are in sync (for CI)
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { argv } from "node:process";
import { PLAYGROUNDS_DIR } from "./sync-lib/constants.js";
import { syncPnpmWorkspaces } from "./sync-lib/pnpm-workspace.js";
import { syncRenovateConfig } from "./sync-lib/renovate.js";
import { syncStandaloneExamples } from "./sync-lib/standalone.js";
import { syncPlayground } from "./sync-lib/sync.js";
import { parseCatalog } from "./sync-lib/workspace.js";

/**
 * Main function
 */
function main() {
	const checkOnly = argv.includes("--check");
	const catalog = parseCatalog();

	console.log(
		checkOnly
			? "Checking examples sync status..."
			: "Syncing examples from playgrounds...",
	);

	// Find all playgrounds with arkenvExamples metadata
	const playgroundDirs = readdirSync(PLAYGROUNDS_DIR, { withFileTypes: true })
		.filter((d) => d.isDirectory())
		.map((d) => join(PLAYGROUNDS_DIR, d.name));

	let hasChanges = false;
	const generatedExampleNames = [];

	for (const playgroundPath of playgroundDirs) {
		const pkgPath = join(playgroundPath, "package.json");

		if (!existsSync(pkgPath)) {
			continue;
		}

		const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));

		if (!pkg.arkenvExamples || !Array.isArray(pkg.arkenvExamples)) {
			continue;
		}

		for (const exampleConfig of pkg.arkenvExamples) {
			if (!exampleConfig.name) {
				console.warn(
					`Warning: Example config missing 'name' in ${basename(playgroundPath)}`,
				);
				continue;
			}

			if (exampleConfig.skipSync) {
				continue;
			}

			generatedExampleNames.push(exampleConfig.name);
			const changes = syncPlayground(
				playgroundPath,
				exampleConfig,
				catalog,
				checkOnly,
			);

			if (checkOnly && changes.length > 0) {
				hasChanges = true;
				console.log(`\n  ✗ ${exampleConfig.name} is out of sync:`);
				for (const change of changes) {
					console.log(`    - ${change}`);
				}
			}
		}
	}

	const outdated = syncStandaloneExamples(generatedExampleNames, checkOnly);
	if (checkOnly && outdated.length > 0) {
		hasChanges = true;
		for (const name of outdated) {
			console.log(`\n  ✗ ${name} has outdated ArkEnv versions.`);
		}
	}

	const outdatedWorkspaces = syncPnpmWorkspaces(checkOnly);
	if (checkOnly && outdatedWorkspaces.length > 0) {
		hasChanges = true;
		for (const name of outdatedWorkspaces) {
			console.log(`\n  ✗ ${name} has an outdated pnpm-workspace.yaml.`);
		}
	}

	if (syncRenovateConfig(generatedExampleNames, checkOnly)) {
		hasChanges = true;
		console.log(
			"\n  ✗ Renovate config is out of sync with playground metadata.",
		);
	}

	if (checkOnly) {
		if (hasChanges) {
			console.log("\n❌ Examples are out of sync.");
			console.log("Run 'nub run sync:examples' to update them.");
			process.exit(1);
		} else {
			console.log("\n✓ All examples are in sync.");
		}
	} else {
		console.log("\n✓ Examples synced successfully.");
	}
}

main();
