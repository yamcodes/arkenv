import { type SafeArkEnvResult, safeExecute } from "@repo/utils";
import { arkenv as validate } from ".";

/**
 * `arkenv()` from `@arkenv/core/safe` in a precompiled program.
 *
 * @param args What the build passes: the validator, its JSON Schema, the class of its errors, and the configuration
 * @returns `{ success: true, data }` or `{ success: false, issues }`
 *
 * @internal
 */
export const arkenv = (
	...args: Parameters<typeof validate>
): SafeArkEnvResult<unknown> => safeExecute(() => validate(...args));

export default arkenv;
