/**
 * Package managers that ArkEnv can install dependencies with.
 */
export type PackageManager = "pnpm" | "yarn" | "npm" | "bun" | "nub";

/**
 * Read the package manager that launched the CLI from its user agent.
 *
 * npm comes last because the user agents of other package managers also
 * contain `npm/?`.
 *
 * @param userAgent The `npm_config_user_agent` string
 * @returns The package manager, or `null` when the user agent names none
 */
export function parseUserAgent(
	userAgent = process.env.npm_config_user_agent || "",
): PackageManager | null {
	if (userAgent.includes("pnpm")) return "pnpm";
	if (userAgent.includes("yarn")) return "yarn";
	if (userAgent.includes("bun")) return "bun";
	if (userAgent.includes("nub")) return "nub";
	if (userAgent.includes("npm")) return "npm";
	return null;
}
