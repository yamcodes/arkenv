/**
 * Match v0 ambient ProcessEnv / ImportMetaEnv augmentations.
 */
export const LEGACY_AMBIENT =
	/ProcessEnvAugmented|ImportMetaEnvAugmented|interface\s+ProcessEnv\b|interface\s+ImportMetaEnv\b/;

/**
 * Return whether source still uses v0 ambient ProcessEnv / ImportMetaEnv
 * augmentations.
 *
 * @param source File contents
 * @returns True when a legacy ambient pattern is present
 */
export function hasLegacyAmbient(source: string): boolean {
	return LEGACY_AMBIENT.test(source);
}
