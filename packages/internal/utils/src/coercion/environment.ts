import type { Dict } from "@repo/types";
import { applyCoercion, stripEmptyStrings } from "./shared";

/**
 * Prepare an environment record by optionally stripping empty strings and applying coercion.
 *
 * @param env The raw environment variables
 * @param emptyAsUndefined Whether to strip empty string values before processing
 * @param arrayFormat The format to use for array coercion
 * @param getSchema Optional callback that returns a JSON Schema,
 *        used to determine coercion targets. When omitted, no coercion is performed.
 * @returns The processed and the coerced environment
 */
export function coerceEnvironment(
	env: Dict<string>,
	emptyAsUndefined: boolean,
	arrayFormat: "comma" | "json",
	getSchema?: () => unknown,
): {
	processedEnv: Dict<string>;
	coercedEnv: Record<string, unknown>;
} {
	const processedEnv = emptyAsUndefined ? stripEmptyStrings(env) : env;

	return {
		processedEnv,
		coercedEnv: applyCoercion<Record<string, unknown>>(
			getSchema?.() ?? {},
			{ ...processedEnv },
			arrayFormat,
		),
	};
}
