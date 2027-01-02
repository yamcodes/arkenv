import type { Dict, SchemaShape } from "@repo/types";
import { assertNotNestedBag } from "@repo/utils/nested-bag-migration-error";
import { arkenvInternal, type FlatSchemaOptions } from "@/arkenv-internal";

/** What the build wrote for a schema: one validator for each kind of bundle. */
export type PrecompiledValidators = {
	/** Validates the whole schema. */
	server: (env: Dict<string>) => Record<string, unknown>;
	/** Validates the variables that client bundles see. */
	client: (env: Dict<string>) => Record<string, unknown>;
};

/**
 * Build the precompiled `arkenv()` for one kind of entry.
 *
 * @param isServerEntry Whether the entry is the server's (`react-server`)
 * @returns The function that `env.precompiled.mjs` calls in place of `arkenv()`
 * @internal
 */
export function createPrecompiledArkenv(isServerEntry: boolean) {
	return (
		schema: SchemaShape,
		options: FlatSchemaOptions,
		validators: PrecompiledValidators,
	): unknown => {
		assertNotNestedBag(schema, options);
		const isServer =
			(globalThis as { __arkenv_force_server__?: boolean })
				.__arkenv_force_server__ === true || isServerEntry;
		return arkenvInternal(
			schema,
			options,
			{ isServer },
			(part, config: { env: Dict<string> }) => {
				// Only the env module's own schema was compiled
				if ((options.extends ?? []).includes(part)) {
					throw new Error(
						"A precompiled schema can't extend a schema, only an environment that arkenv() returned.",
					);
				}
				return (isServer ? validators.server : validators.client)(config.env);
			},
			Object.keys,
		);
	};
}
