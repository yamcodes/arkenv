import fsp from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";

/**
 * Find the root of the workspace that a package belongs to.
 *
 * @param packageDir The package directory
 * @returns The closest parent whose workspace patterns include the package
 */
export async function findWorkspaceRoot(
	packageDir: string,
): Promise<string | null> {
	let dir = path.dirname(packageDir);

	while (dir !== path.parse(dir).root) {
		const patterns = await readWorkspacePatterns(dir);
		if (patterns && includesPackage(patterns, path.relative(dir, packageDir))) {
			return dir;
		}
		dir = path.dirname(dir);
	}

	return null;
}

/**
 * Read the workspace patterns from `pnpm-workspace.yaml` or `package.json`.
 *
 * @param dir The directory to read
 * @returns The patterns, or `null` when the directory is not a workspace root
 */
export async function readWorkspacePatterns(
	dir: string,
): Promise<string[] | null> {
	const read = (file: string) =>
		fsp.readFile(path.join(dir, file), "utf-8").catch(() => "");

	try {
		const { packages } = parse(await read("pnpm-workspace.yaml")) ?? {};
		if (Array.isArray(packages)) return packages.map(String);
	} catch {
		// ignore an invalid pnpm-workspace.yaml
	}

	try {
		const { workspaces } = JSON.parse(await read("package.json"));
		const packages = workspaces?.packages ?? workspaces;
		if (Array.isArray(packages)) return packages.map(String);
	} catch {
		// ignore a missing or invalid package.json
	}

	return null;
}

/**
 * Check whether workspace patterns include a package.
 *
 * @param patterns The patterns, where a leading `!` excludes packages
 * @param packagePath The package path, relative to the workspace root
 * @returns Whether the package is part of the workspace
 */
function includesPackage(patterns: string[], packagePath: string): boolean {
	const segments = packagePath.split(path.sep);
	const matches = (pattern: string) =>
		matchSegments(
			pattern.split("/").filter((segment) => segment && segment !== "."),
			segments,
		);

	return (
		patterns.some((pattern) => !pattern.startsWith("!") && matches(pattern)) &&
		!patterns.some(
			(pattern) => pattern.startsWith("!") && matches(pattern.slice(1)),
		)
	);
}

/**
 * Match path segments against pattern segments with `*` and `**`.
 *
 * @param pattern The pattern segments
 * @param segments The path segments
 * @returns Whether the whole path matches
 */
function matchSegments(pattern: string[], segments: string[]): boolean {
	const [head, ...rest] = pattern;
	if (head === undefined) return segments.length === 0;
	if (head === "**") {
		return (
			matchSegments(rest, segments) ||
			(segments.length > 0 && matchSegments(pattern, segments.slice(1)))
		);
	}

	const [segment, ...others] = segments;
	if (segment === undefined) return false;
	const regex = head.split("*").map(escapeRegExp).join(".*");
	return new RegExp(`^${regex}$`).test(segment) && matchSegments(rest, others);
}

/**
 * Escape the characters that have a meaning in a regular expression.
 */
function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
