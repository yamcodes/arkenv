import { type SafeArkEnvResult, safeExecute } from "@repo/utils";
import { validatePrecompiled } from "./validate";

/**
 * `arkenv()` from `@arkenv/core/safe` in a precompiled program.
 *
 * @param args What the build passes: the validator, its JSON Schema, and the configuration
 * @returns `{ success: true, data }` or `{ success: false, issues }`
 *
 * @internal
 */
export const arkenv = (
	...args: Parameters<typeof validatePrecompiled>
): SafeArkEnvResult<unknown> => safeExecute(() => validatePrecompiled(...args));

export default arkenv;
