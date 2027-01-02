import { $ } from "@repo/scope";
import type { SchemaShape } from "@repo/types";
import { jsonSchemaFallback } from "@repo/utils";
import type { distill } from "arktype";
import type { ArkEnvConfig, EnvSchema } from "@/arkenv";
import { validate } from "./validate";

/**
 * Re-export of ArkType's `distill` utilities.
 *
 * Exposed for internal use cases and type-level integrations.
 * ArkEnv does not add behavior or guarantees beyond what ArkType provides.
 *
 * @internal
 * @see https://github.com/arktypeio/arktype
 */
export type { distill };

/**
 * Parse and validate environment variables using ArkEnv's schema rules.
 *
 * This applies:
 * - schema validation
 * - optional coercion (strings → numbers, booleans, arrays)
 * - undeclared key handling
 *
 * On success, returns the validated environment object.
 * On failure, throws an {@link ArkEnvError}.
 *
 * This is a low-level utility used internally by ArkEnv.
 * Most users should prefer the default `arkenv()` export.
 *
 * @param def The ArkType schema definition to validate against
 * @param config The configuration object for parsing and coercion
 * @returns The parsed and validated environment variables
 * @throws {@link ArkEnvError} if validation fails
 *
 * @internal
 */
export function parse<const T extends SchemaShape>(
	def: EnvSchema<T>,
	config: ArkEnvConfig,
) {
	// A type definition (has an assert method) is used directly, and anything
	// else is converted with raw()
	const isCompiledType = typeof def === "function" && "assert" in def;
	const schema = (
		(isCompiledType ? def : $.type.raw(def)) as any
	).onUndeclaredKey(config.onUndeclaredKey ?? "delete");

	return validate(
		schema,
		() => schema.in.toJsonSchema({ fallback: jsonSchemaFallback }),
		(schema.in.json.optional ?? []).map(({ key }: { key: string }) => key),
		config,
	) as any;
}
