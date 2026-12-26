import fsp from "node:fs/promises";
import path from "node:path";
import { intersects, validRange } from "semver";
import type { RequirementCheckResult } from "@/shared/ports";
import { compareSemver } from "@/shared/semver";
import { checkTsConfig } from "./tsconfig";

/**
 * Check whether a declared TypeScript range allows a version that ArkEnv supports.
 *
 * @param range The TypeScript specifier from package.json (e.g. "^5", ">=5.0.0").
 * @param minVersion The minimum supported TypeScript version.
 * @returns Whether the range allows a supported version, or null when the
 * specifier isn't a version range (e.g. "latest" or "catalog:").
 */
function allowsTypescriptVersion(
	range: string,
	minVersion: string,
): boolean | null {
	if (validRange(range) === null) return null;
	return intersects(range, `>=${minVersion}`, { includePrerelease: true });
}

/**
 * Checks project requirements including Node.js version, package.json existence,
 * TypeScript version, and tsconfig.json settings.
 * @param cwd The current working directory to check. Defaults to process.cwd().
 * @returns A promise that resolves to an array of requirement check results.
 */
export async function checkRequirements(
	cwd = process.cwd(),
): Promise<RequirementCheckResult[]> {
	const results: RequirementCheckResult[] = [];

	// 1. Node.js version check
	const nodeVersion = process.version;
	const minNodeVersion = "22.0.0";
	if (compareSemver(nodeVersion, minNodeVersion) === -1) {
		results.push({
			status: "fail",
			requirement: "Node.js Version",
			message: `Node.js version must be >= ${minNodeVersion}.`,
			current: nodeVersion,
			expected: `>= ${minNodeVersion}`,
		});
	} else {
		results.push({
			status: "pass",
			requirement: "Node.js Version",
			message: "Node.js version is compatible.",
		});
	}

	// 2. package.json check
	let pkg: any = null;
	try {
		const pkgJsonPath = path.join(cwd, "package.json");
		const content = await fsp.readFile(pkgJsonPath, "utf-8");
		pkg = JSON.parse(content);
		results.push({
			status: "pass",
			requirement: "package.json",
			message: "package.json found.",
		});
	} catch {
		results.push({
			status: "warn",
			requirement: "package.json",
			message: "package.json not found in the current directory.",
		});
	}

	// 3. TypeScript version check
	if (pkg) {
		const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
		const tsVersion = allDeps.typescript;
		const minTsVersion = "5.1.0";

		if (tsVersion) {
			const isCompatible = allowsTypescriptVersion(tsVersion, minTsVersion);
			if (isCompatible === null) {
				results.push({
					status: "warn",
					requirement: "TypeScript Version",
					message: `Could not check "${tsVersion}". TypeScript version should be >= ${minTsVersion}.`,
				});
			} else if (!isCompatible) {
				results.push({
					status: "fail",
					requirement: "TypeScript Version",
					message: `TypeScript version should be >= ${minTsVersion}.`,
					current: tsVersion,
					expected: `>= ${minTsVersion}`,
				});
			} else {
				results.push({
					status: "pass",
					requirement: "TypeScript Version",
					message: "TypeScript version is compatible.",
				});
			}
		} else {
			results.push({
				status: "warn",
				requirement: "TypeScript Version",
				message: "TypeScript not found in package.json dependencies.",
			});
		}
	}

	// 4. tsconfig.json checks
	const tsConfigRes = await checkTsConfig(cwd);
	if (tsConfigRes.status === "not_found") {
		results.push({
			status: "warn",
			requirement: "tsconfig.json",
			message: "tsconfig.json not found.",
		});
	} else {
		const parsed = tsConfigRes.parsed!;
		const compilerOptions = parsed.compilerOptions || {};

		// Strict mode
		if (compilerOptions.strict === true) {
			results.push({
				status: "pass",
				requirement: "TypeScript Strict Mode",
				message: "Strict mode is enabled.",
			});
		} else {
			results.push({
				status: "fail",
				requirement: "TypeScript Strict Mode",
				message: "Strict mode must be enabled.",
				current: "false",
				expected: "true",
			});
		}

		// moduleResolution
		const moduleRes = compilerOptions.moduleResolution?.toLowerCase();
		const moduleType = compilerOptions.module?.toLowerCase();

		const validResolutions = ["bundler", "node16", "nodenext"];
		const isValidResolution = validResolutions.includes(moduleRes || "");

		// If module is node16 or nodenext, moduleResolution defaults to that if not specified
		const isImplicitlyValid =
			!moduleRes && (moduleType === "node16" || moduleType === "nodenext");

		if (isValidResolution || isImplicitlyValid) {
			results.push({
				status: "pass",
				requirement: "TypeScript moduleResolution",
				message: `moduleResolution is set to ${moduleRes || "implicit"}.`,
			});
		} else {
			results.push({
				status: "fail",
				requirement: "TypeScript moduleResolution",
				message:
					"moduleResolution must be set to 'bundler', 'node16', or 'nodenext'.",
				current: moduleRes || "default",
				expected: "bundler, node16, or nodenext",
			});
		}
	}

	return results;
}
