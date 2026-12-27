import { realpathSync } from "node:fs";
import path from "node:path";

/**
 * Resolve the project directory for a tool call.
 *
 * Agent Plugins hosts start the server in a plugin directory instead of the
 * project, so there the working directory is not a usable default.
 *
 * @param cwd Directory the agent passed to the tool, if any
 * @returns The absolute project directory
 * @throws When the directory is one of the plugin's own directories
 */
export function resolveProjectRoot(cwd?: string): string {
	const projectRoot = path.resolve(cwd ?? ".");
	const { PLUGIN_ROOT, PLUGIN_DATA } = process.env;
	for (const pluginDir of [PLUGIN_ROOT, PLUGIN_DATA]) {
		if (pluginDir && toRealPath(pluginDir) === toRealPath(projectRoot)) {
			throw new Error(
				"This MCP server does not run in your project directory. Call the tool again with `cwd` set to the absolute path of the project root.",
			);
		}
	}
	return projectRoot;
}

function toRealPath(directory: string): string {
	try {
		return realpathSync(directory);
	} catch {
		return path.resolve(directory);
	}
}
