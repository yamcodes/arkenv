import path from "node:path";
import type { ProjectScannerPort, WorkspacePort } from "@/shared/ports";

/**
 * Flat TypeScript schema filenames checked in convention order.
 */
export const FLAT_SCHEMA_CANDIDATES = ["env.ts", "src/env.ts"] as const;

/**
 * Find a flat convention schema file (`env.ts`, then `src/env.ts`) under `cwd`.
 *
 * Nested files such as `server/plugins/env.ts` or `env/server.ts` are ignored.
 *
 * @param cwd Directory to check
 * @param workspace Port used to test whether candidate files exist
 * @returns Absolute path to the first matching flat schema file, or undefined
 */
export async function findFlatSchemaPath(
	cwd: string,
	workspace: WorkspacePort,
): Promise<string | undefined> {
	for (const candidate of FLAT_SCHEMA_CANDIDATES) {
		const resolved = path.resolve(cwd, candidate);
		if (await workspace.exists(resolved)) {
			return resolved;
		}
	}

	return undefined;
}

/**
 * Resolve the path to the project's schema module.
 *
 * Honors an explicit `--schema` path first, then flat TypeScript
 * convention candidates (`env.ts`, `src/env.ts`). A `.js` or `.mjs` schema
 * loads only when that path is passed explicitly. Split-layout leftovers
 * such as `env/server.ts` are not auto-discovered — pass `--schema` at a
 * loadable module (typically the recipe client or a flat schema). Leftover
 * `package.json` `"arkenv"` fields are ignored — CLI schema location is
 * not a package.json config surface.
 *
 * @param cwd Working directory to search from
 * @param workspace Port used to test whether candidate files exist
 * @param scanner Port used to suggest a default path
 * @param explicitPath Optional explicit schema path from `--schema`
 * @returns Absolute path to an existing schema file, or undefined if none is found
 */
export async function resolveSchemaPath(
	cwd: string,
	workspace: WorkspacePort,
	scanner: ProjectScannerPort,
	explicitPath?: string,
): Promise<string | undefined> {
	if (explicitPath) {
		const resolved = path.resolve(cwd, explicitPath);
		return (await workspace.exists(resolved)) ? resolved : undefined;
	}

	const suggested = await scanner.suggestDefaultEnvPath(cwd);
	if (suggested) {
		const resolvedSuggested = path.resolve(cwd, suggested);
		if (await workspace.exists(resolvedSuggested)) {
			return resolvedSuggested;
		}
	}

	return findFlatSchemaPath(cwd, workspace);
}
