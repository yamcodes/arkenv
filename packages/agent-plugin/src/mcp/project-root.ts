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
 * @throws When the path is a plugin directory or is relative to one
 */
export function resolveProjectRoot(cwd?: string): string {
	const projectRoot = path.resolve(cwd ?? ".");
	const dependsOnServerDir = !cwd || !path.isAbsolute(cwd);
	if (
		isPluginDirectory(projectRoot) ||
		(dependsOnServerDir && isPluginDirectory(process.cwd()))
	) {
		throw new Error(
			"This MCP server does not run in your project directory. Call the tool again with `cwd` set to the absolute path of the project root.",
		);
	}
	return projectRoot;
}

function isPluginDirectory(directory: string): boolean {
	const { PLUGIN_ROOT, PLUGIN_DATA } = process.env;
	return [PLUGIN_ROOT, PLUGIN_DATA].some(
		(pluginDir) => pluginDir && toRealPath(pluginDir) === toRealPath(directory),
	);
}

function toRealPath(directory: string): string {
	try {
		return realpathSync(directory);
	} catch {
		return path.resolve(directory);
	}
}
