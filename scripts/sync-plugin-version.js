/**
 * Copy the `@arkenv/agent-plugin` version into its plugin manifests.
 *
 * Agents compare this version to decide whether an installed plugin has an
 * update, so a release that leaves it alone may never reach existing users.
 *
 * Usage:
 *   node scripts/sync-plugin-version.js
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export const PLUGIN_PACKAGE = "packages/agent-plugin/package.json";

export const PLUGIN_MANIFESTS = [
	".claude-plugin/marketplace.json",
	"packages/agent-plugin/.claude-plugin/plugin.json",
	"packages/agent-plugin/.cursor-plugin/plugin.json",
	"packages/agent-plugin/.plugin/plugin.json",
	"packages/agent-plugin/plugin.json",
];

/**
 * Replace the manifest's `version` value and leave its formatting alone.
 *
 * @param {string} manifest
 * @param {string} version
 * @returns {string}
 */
export function setManifestVersion(manifest, version) {
	const matches = manifest.match(/"version":\s*"[^"]*"/g) ?? [];
	if (matches.length !== 1) {
		throw new Error(
			`Expected one "version" in the plugin manifest, found ${matches.length}.`,
		);
	}
	return manifest.replace(/("version":\s*)"[^"]*"/, `$1"${version}"`);
}

/**
 * @param {string} [root]
 */
export function syncPluginVersion(root = process.cwd()) {
	const { version } = JSON.parse(
		readFileSync(resolve(root, PLUGIN_PACKAGE), "utf8"),
	);
	for (const relativePath of PLUGIN_MANIFESTS) {
		const manifestPath = resolve(root, relativePath);
		const current = readFileSync(manifestPath, "utf8");
		const next = setManifestVersion(current, version);
		if (next !== current) writeFileSync(manifestPath, next);
	}
}

const isDirectRun = process.argv[1]?.endsWith("sync-plugin-version.js");
if (isDirectRun) syncPluginVersion();
