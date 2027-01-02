import type { Dict, StandardSchemaV1 } from "@repo/types";
import { coerceDates, coerceEnvironment } from "./coercion";
import { ArkEnvError, type EnvIssue, type EnvIssueMeta } from "./core";
import { getArkTypeExpected } from "./utils/arktype-issues";
import {
	buildEnvIssue,
	formatStandardIssueMessage,
	getStandardMeta,
	mapStandardCode,
} from "./utils/errors";
import { isRedacted, redactValues } from "./utils/redact";
import {
	extractJsonSchema,
	formatIssuePath,
	getUncoercedReason,
	traverseReceivedValue,
} from "./utils/standard-helpers";

/*
 * ⚠️ ARCHITECTURAL WARNING: DO NOT DRY THIS FILE ⚠️
 *
 * This file contains parsing logic that looks very similar to the code in
 * `src/arktype/index.ts`. **This duplication is 100% intentional.**
 *
 * `parse-standard.ts` powers the `arkenv/standard` module export. The entire
 * purpose of the `arkenv/standard` entrypoint is to guarantee a zero-dependency
 * environment for users utilizing Zod or Valibot, ensuring the `arktype` library
 * is NEVER included in their bundle.
 *
 * If you attempt to DRY up this code by merging it with the ArkType parser or
 * importing utilities from `src/arktype/*`, bundlers will statically trace those
 * imports and silently drag the entire ArkType library into the `arkenv/standard`
 * bundle.
 *
 * Prioritize strict module boundaries and tree-shaking over DRYness.
 */

/**
 * Configuration options for {@link parseStandard}.
 */
export type ParseStandardConfig = {
	/**
	 * The environment variables to parse. Defaults to `process.env`.
	 *
	 * All values must be strings (or `undefined`) to match `process.env` semantics.
	 */
	env?: Record<string, string | undefined>;
	/**
	 * Control how ArkEnv handles environment variables that are not defined in your schema.
	 *
	 * Defaults to `'delete'` so the output object only contains keys you've declared.
	 *
	 * - `delete` (default): Undeclared keys are allowed on input but stripped from the output.
	 * - `ignore`: Undeclared keys are allowed and preserved in the output.
	 * - `reject`: Undeclared keys will cause validation to fail.
	 *
	 * @default "delete"
	 */
	onUndeclaredKey?: "ignore" | "delete" | "reject";
	/**
	 * Whether to bypass secret redaction and print raw sensitive values during debugging.
	 * Defaults to checking `process.env.ARKENV_DEBUG_SECRETS === "true"` or `"1"`.
	 */
	debugSecrets?: boolean;

	/**
	 * Whether to perform best-effort coercion on the environment variables.
	 * Coercion prefers validators that expose Standard JSON Schema on the value
	 * itself (e.g. Zod). For converters that live outside the schema (e.g. Valibot
	 * via `@valibot/to-json-schema`, Zod Mini via `z.toJSONSchema`, or Zod v3 via
	 * `zod-to-json-schema`), pass {@link toJsonSchema}.
	 *
	 * @see https://standard-schema.dev
	 * @default true
	 */
	coerce?: boolean;

	/**
	 * Optional fallback that converts a Standard Schema validator to JSON Schema
	 * for ArkEnv pre-coercion when a key has no Standard JSON Schema on the value.
	 *
	 * Called per key only in that case. Not called when omitted, when `coerce` is
	 * `false`, or when JSON Schema was already read from the value.
	 *
	 * - Return a plain object to use as that key's JSON Schema.
	 * - Return `undefined` to skip coercion for that key only.
	 * - Throwing or returning anything else also skips coercion for that key. If
	 *   the key then fails validation, the message says why it wasn't coerced.
	 *
	 * Typed as {@link StandardSchemaV1}. Host converters (Valibot, Zod Mini,
	 * Zod v3 via `zod-to-json-schema`) do not accept that type — assert at the
	 * converter call (`as v.GenericSchema`, `as z.ZodMiniType`,
	 * `as z.ZodTypeAny`). Same assertion for a single-library map and a hybrid
	 * with classic Zod (Zod never reaches this callback at runtime).
	 *
	 * @example Valibot wiring
	 * ```ts
	 * import { toJsonSchema } from "@valibot/to-json-schema";
	 * import * as v from "valibot";
	 *
	 * arkenv(
	 *   { PORT: v.number() },
	 *   {
	 *     toJsonSchema: (schema) =>
	 *       toJsonSchema(schema as v.GenericSchema, {
	 *         typeMode: "input",
	 *         target: "draft-07",
	 *         errorMode: "ignore",
	 *       }),
	 *   },
	 * );
	 * ```
	 *
	 * @example Zod v3 wiring
	 * ```ts
	 * import { z } from "zod/v3";
	 * import { zodToJsonSchema } from "zod-to-json-schema";
	 *
	 * arkenv(
	 *   { PORT: z.number() },
	 *   {
	 *     toJsonSchema: (schema) =>
	 *       zodToJsonSchema(schema as z.ZodTypeAny, {
	 *         $refStrategy: "none",
	 *       }),
	 *   },
	 * );
	 * ```
	 */
	toJsonSchema?: (schema: StandardSchemaV1) => object | undefined;

	/**
	 * The format to use for array parsing when coercion is enabled.
	 *
	 * - `comma` (default): Strings are split by comma and trimmed.
	 * - `json`: Strings are parsed as JSON.
	 *
	 * @default "comma"
	 */
	arrayFormat?: "comma" | "json";

	/**
	 * Whether to treat empty strings (`""`) as `undefined` before validation.
	 *
	 * When enabled, an environment variable set to an empty value (e.g. `PORT=`)
	 * will be treated as if it were missing, allowing defaults to apply and
	 * preventing validation errors for numeric or boolean types.
	 *
	 * @default false
	 */
	emptyAsUndefined?: boolean;
};

/**
 * Count the issues that say a value has the wrong type.
 *
 * @param issues The issues of a failed validation
 * @returns The number of type mismatches
 */
const countTypeIssues = (issues: readonly StandardSchemaV1.Issue[]) =>
	issues.filter((issue) => mapStandardCode(issue, "") === "INVALID_TYPE")
		.length;

/**
 * Parse and validate environment variables using Standard Schema 1.0 validators.
 *
 * @param def An object mapping environment variable keys to Standard Schema 1.0 validators
 * @param config Parsing options, including environment source, undeclared key handling, and coercion config
 * @returns The parsed and validated environment variables
 * @throws An ArkEnvError if validation fails
 */
export function parseStandard(
	def: Record<string, unknown>,
	config: ParseStandardConfig,
): Record<string, unknown> {
	const {
		env = process.env,
		onUndeclaredKey = "delete",
		coerce = true,
		arrayFormat = "comma",
		emptyAsUndefined = false,
		toJsonSchema,
	} = config;
	const output: Record<string, unknown> = {};
	const errors: EnvIssue[] = [];
	let jsonSchemas: Record<string, unknown> = {};

	const { processedEnv, coercedEnv } = coerceEnvironment(
		env as Dict<string>,
		emptyAsUndefined,
		arrayFormat,
		coerce
			? () => {
					const schema = extractJsonSchema(def, toJsonSchema);
					jsonSchemas = schema.properties;
					return schema;
				}
			: undefined,
	);
	const envKeys = new Set(Object.keys(processedEnv));

	// 1. Validate declared keys
	for (const key in def) {
		const validator = def[key];
		const value = coercedEnv[key];

		// Check if it's a Standard Schema validator
		if (
			!validator ||
			(typeof validator !== "object" && typeof validator !== "function") ||
			!("~standard" in validator)
		) {
			throw new ArkEnvError([
				buildEnvIssue(
					key,
					`Invalid schema: expected a Standard Schema 1.0 validator (e.g. Zod, Valibot) in 'standard' mode.`,
					"INVALID_SCHEMA",
				),
			]);
		}

		const standard = (validator as StandardSchemaV1)["~standard"];
		const dated = coerceDates(jsonSchemas[key], value);
		let result = standard.validate(dated) as StandardSchemaV1.Result<unknown>;

		// A schema for date strings needs the original string. It either rejects
		// the `Date`, or replaces it with a fallback
		if (dated !== value) {
			const plain = standard.validate(
				value,
			) as StandardSchemaV1.Result<unknown>;
			if (
				plain.issues
					? // Report the value with fewer type mismatches, as that's the one
						// the schema wants
						result.issues &&
						countTypeIssues(plain.issues) < countTypeIssues(result.issues)
					: result.issues ||
						(typeof value === "string" &&
							plain.value === value &&
							!(result.value instanceof Date))
			) {
				result = plain;
			}
		}

		if (result instanceof Promise) {
			throw new ArkEnvError([
				buildEnvIssue(
					key,
					"Async validation is not supported. ArkEnv is synchronous.",
					"INVALID_SCHEMA",
				),
			]);
		}

		if (result.issues) {
			for (const issue of result.issues) {
				const issuePath = formatIssuePath(key, issue.path);

				let receivedVal: unknown;
				let traversalError: string | undefined;

				if (key in processedEnv) {
					const rawVal = processedEnv[key];
					if (typeof rawVal === "string" && issue.path?.length) {
						const traversed = traverseReceivedValue(rawVal, issue.path);
						receivedVal = traversed.receivedVal;
						traversalError = traversed.traversalError;
					} else {
						receivedVal = rawVal;
					}
				} else {
					receivedVal = (issue as any).received;
				}

				const msg = issue.message || "";
				const code = mapStandardCode(issue, receivedVal);

				const meta: EnvIssueMeta = getStandardMeta(issue);
				const iss = issue as any;
				const redact = (text: string) =>
					redactValues(
						text,
						issuePath,
						[processedEnv[key], value, dated, receivedVal, iss.input],
						config.debugSecrets,
					);
				// A schema's own description can include the value
				const expected = redact(getArkTypeExpected(issue));
				if (iss.validation !== undefined) meta.validation = iss.validation;
				if (traversalError !== undefined) {
					// A JSON parse error quotes part of the value
					meta.traversalError = isRedacted(
						issuePath,
						config.debugSecrets,
						processedEnv[key],
					)
						? traversalError.replace(/: [\s\S]*\]$/, "]")
						: traversalError;
				}

				let message = formatStandardIssueMessage(
					redact(msg),
					code,
					expected,
					receivedVal,
					issuePath,
					config,
				);

				const reason =
					receivedVal !== undefined &&
					getUncoercedReason(jsonSchemas[key], issue.path ?? []);
				if (reason) {
					message += ` (Hint: coercion is enabled by default, but the validator for '${key}' ${reason})`;
				}

				errors.push(
					buildEnvIssue(
						issuePath,
						message,
						code,
						meta,
						expected,
						receivedVal,
						config.debugSecrets,
					),
				);
			}
		} else if (result.value !== undefined || envKeys.has(key)) {
			// Leave out a missing optional key, like `@arkenv/core` does. A variable
			// that is set to `undefined` stays
			output[key] = result.value;
		}

		envKeys.delete(key);
	}

	// 2. Handle undeclared keys
	for (const key of envKeys) {
		if (onUndeclaredKey === "reject") {
			errors.push(buildEnvIssue(key, "Undeclared key", "UNDECLARED_KEY"));
		} else if (onUndeclaredKey === "ignore") {
			output[key] = coercedEnv[key];
		}
	}

	if (errors.length > 0) {
		throw new ArkEnvError(errors);
	}

	return output;
}
