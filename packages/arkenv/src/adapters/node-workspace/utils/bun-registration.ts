import fsp from "node:fs/promises";
import path from "node:path";
import { stripComments } from "@/adapters/node-project-scanner/utils/comments";
import { usesBunBuild } from "@/adapters/node-project-scanner/utils/detector";
import { walk } from "@/adapters/node-project-scanner/utils/env-scanner";
import type { BunFeature, MissingBunPlugin } from "@/shared/ports";

const PLUGIN = /^@arkenv\/bun-plugin(\/standard)?$/;

const PLUGIN_IMPORT =
	/\b(?:from|import|require)\s*\(?\s*["']@arkenv\/bun-plugin(?:\/standard)?["']/;

/** A TOML string, or a comment. */
const TOML_STRING_OR_COMMENT = /"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|#.*/g;

/**
 * Check whether `bunfig.toml` lists the ArkEnv plugin for `Bun.serve`.
 *
 * Only reads a `[serve.static]` table, which is the form Bun documents.
 *
 * @param bunfig Content of `bunfig.toml`
 * @returns Whether `plugins` in `[serve.static]` has the plugin
 */
export function hasServePlugin(bunfig: string): boolean {
	const content = bunfig.replace(TOML_STRING_OR_COMMENT, (match) =>
		match.startsWith("#") ? "" : match,
	);
	const table = content
		.split(/^(?=[ \t]*\[)/m)
		.find((part) => /^\s*\[\s*serve\s*\.\s*static\s*\]/.test(part));
	const plugins = table?.match(/^[ \t]*plugins\s*=\s*\[([^\]]*)\]/m)?.[1] ?? "";

	return (plugins.match(TOML_STRING_OR_COMMENT) ?? []).some((entry) =>
		PLUGIN.test(entry.slice(1, -1)),
	);
}

/**
 * Find the places where a Bun project still has to register the ArkEnv plugin.
 *
 * `Bun.serve` reads its plugins from `bunfig.toml`, and `Bun.build` takes them
 * as an option, so a project that uses both has to register the plugin twice.
 *
 * @param cwd Project root
 * @param features Bun features the project uses
 * @returns One entry per feature that doesn't have the plugin yet
 */
export async function findMissingBunPlugins(
	cwd: string,
	features: BunFeature[] = [],
): Promise<MissingBunPlugin[]> {
	const missing: MissingBunPlugin[] = [];

	if (features.includes("serve")) {
		const file = path.join(cwd, "bunfig.toml");
		if (!hasServePlugin(await readOrEmpty(file))) {
			missing.push({ feature: "serve", path: file });
		}
	}

	if (features.includes("build")) {
		const scripts: string[] = [];
		let registered = false;
		for (const file of await walk(cwd)) {
			const content = stripComments(await readOrEmpty(file));
			if (!usesBunBuild(content)) continue;
			scripts.push(file);
			registered ||= PLUGIN_IMPORT.test(content);
		}
		// Other builds may not need the plugin, such as one for the server.
		if (!registered) {
			const [script] = scripts;
			missing.push(
				script && scripts.length === 1
					? { feature: "build", path: script }
					: { feature: "build" },
			);
		}
	}

	return missing;
}

async function readOrEmpty(file: string): Promise<string> {
	try {
		return await fsp.readFile(file, "utf-8");
	} catch {
		return "";
	}
}
