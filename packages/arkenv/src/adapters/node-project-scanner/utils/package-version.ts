import fsp from "node:fs/promises";
import path from "node:path";

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:[-+].+)?$/;

/**
 * Read the version of an installed package, walking up from the project
 * directory so hoisted workspace installs are found.
 *
 * @param packageName The package to look up in `node_modules`
 * @param cwd The project directory to start from
 * @returns The installed version, or null when it can't be read
 */
async function getInstalledVersion(
	packageName: string,
	cwd: string,
): Promise<string | null> {
	let currentDir = path.resolve(cwd);

	while (true) {
		try {
			const content = await fsp.readFile(
				path.join(currentDir, "node_modules", packageName, "package.json"),
				"utf-8",
			);
			const { version } = JSON.parse(content);
			return typeof version === "string" ? version : null;
		} catch {
			// ignore a missing or invalid install and try the parent directory
		}

		const parentDir = path.dirname(currentDir);
		if (parentDir === currentDir) return null;
		currentDir = parentDir;
	}
}

/**
 * Find the version of a package that the project depends on.
 *
 * An exact version in `package.json` wins, then the installed version. When
 * neither is available, or the installed major doesn't match the declared one,
 * the declared specifier (such as `^14.2.0`) is returned.
 *
 * @param packageName The dependency to look up
 * @param cwd The project directory
 * @returns The version or specifier, or null when the project doesn't list the package
 */
export async function getDependencyVersion(
	packageName: string,
	cwd = process.cwd(),
): Promise<string | null> {
	let declared: unknown;
	try {
		const content = await fsp.readFile(path.join(cwd, "package.json"), "utf-8");
		const pkg = JSON.parse(content);
		declared =
			pkg.dependencies?.[packageName] ?? pkg.devDependencies?.[packageName];
	} catch {
		return null;
	}

	if (typeof declared !== "string") return null;
	if (EXACT_VERSION.test(declared)) return declared;

	const installed = await getInstalledVersion(packageName, cwd);
	if (installed === null) return declared;

	// An install from another major is left over from before `package.json` changed.
	const declaredMajor = declared.match(/^[\^~]?(\d+)/)?.[1];
	const isStale =
		declaredMajor !== undefined && installed.split(".")[0] !== declaredMajor;
	return isStale ? declared : installed;
}
