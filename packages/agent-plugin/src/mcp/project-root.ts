import { realpathSync } from "node:fs";
import path from "node:path";

/**
 * Resolve the project directory for a tool call.
 *
 * Agent Plugins hosts start the server in a plugin directory instead of the
 * project, so there the agent must pass an absolute path.
 *
 * @param cwd Directory the agent passed to the tool, if any
 * @returns The absolute project directory
 * @throws When the server runs in a plugin directory and `cwd` is not absolute
 */
export function resolveProjectRoot(cwd?: string): string {
	if (runsInPluginDirectory() && !(cwd && path.isAbsolute(cwd))) {
		throw new Error(
			"This MCP server does not run in your project directory. Call the tool again with `cwd` set to the absolute path of the project root.",
		);
	}
	return path.resolve(cwd ?? ".");
}

function runsInPluginDirectory(): boolean {
	const { PLUGIN_ROOT, PLUGIN_DATA } = process.env;
	const serverDir = toRealPath(process.cwd());
	return [PLUGIN_ROOT, PLUGIN_DATA].some(
		(pluginDir) => pluginDir && toRealPath(pluginDir) === serverDir,
	);
}

function toRealPath(directory: string): string {
	try {
		return realpathSync(directory);
	} catch {
		return path.resolve(directory);
	}
}
