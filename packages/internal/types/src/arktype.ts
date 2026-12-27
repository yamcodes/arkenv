/**
 * Types that need `arktype`. Keep them out of the root entry: a type bundle that
 * reaches this file imports `arktype`, and `@arkenv/standard` must not.
 */

import type { ArkErrors, Type } from "arktype";
import type { Dict } from "./helpers";
import type { SchemaShape } from "./schema";
import type { StandardSchemaV1 } from "./standard-schema";

/**
 * @internal
 *
 * Compiled ArkType schema accepted by ArkEnv.
 * Produced by `arktype.type(...)` or `scope(...)`.
 *
 * Represents an already-constructed ArkType `Type` instance that
 * defines the full environment schema.
 *
 * This form bypasses schema validation and is intended for advanced
 * or programmatic use cases where schemas are constructed dynamically.
 */
export type CompiledEnvSchema = Type<SchemaShape, any>;

/**
 * Extract the inferred type from a schema definition.
 * Supports both ArkType type definitions and Standard Schema 1.0 validators.
 *
 * For Standard Schema validators (e.g., Zod, Valibot), extracts the output type.
 * For ArkType definitions, checks the call signature or type properties.
 *
 * @template T - The schema definition to infer from
 */
export type InferType<T> =
	// First, check if it's a Standard Schema validator
	T extends StandardSchemaV1<infer _Input, infer Output>
		? Output
		: // Then check ArkType patterns
			T extends (value: Dict<string>) => infer R
			? R extends ArkErrors
				? never
				: R
			: T extends { t: infer U }
				? U
				: T extends Type<infer U, any>
					? U
					: never;
