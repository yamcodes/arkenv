import { $ } from "@repo/scope";
import type { SchemaShape } from "@repo/types";
import {
	ArkEnvError,
	buildEnvIssue,
	coerceEnvironment,
	type EnvIssue,
	getArkTypeExpected,
	getArkTypeMeta,
	isRedacted,
	mapArkTypeCode,
	redactValues,
	styleText,
} from "@repo/utils";
import type { ArkError, ArkErrors, distill } from "arktype";
import type { ArkEnvConfig, EnvSchema } from "@/arkenv";

/**
 * Redact and colorize the value inside a "(was ...)" message fragment.
 *
 * @param message The validation error message
 * @param path The environment variable key path
 * @param isMissing Whether there is no value, so nothing has to be redacted
 * @param debugSecrets Whether to display sensitive values in debug mode
 * @returns The modified error message with styled or redacted value
 */
function redactMessageWasValue(
	message: string,
	path: string,
	isMissing: boolean,
	debugSecrets?: boolean,
): string {
	return message.replace(/\(was (.+)\)/, (match, value) => {
		const displayedValue = isRedacted(path, debugSecrets)
			? isMissing
				? "missing"
				: "[REDACTED]"
			: value;
		return displayedValue.includes("\x1b[")
			? match
			: `(was ${styleText("cyan", displayedValue)})`;
	});
}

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
 * Write each part of a schema JSON Schema can't express as its base, except a
 * number literal JSON can't hold, like `number.Infinity`, which is a number so
 * it's still coerced. ArkType 2 wrote one as `const: Infinity`, and ArkType 3
 * passes it to the `unit` fallback with an empty base.
 *
 * `Date` gets a `type` that JSON Schema doesn't have, so that a variable with
 * `string.date | Date` becomes a `Date`.
 *
 * @param ctx The fallback context ArkType passes
 * @returns The JSON Schema to write in its place
 */
const jsonSchemaFallback = (ctx: {
	code: string;
	base: unknown;
	unit?: unknown;
}) =>
	typeof ctx.unit === "number"
		? { type: "number" }
		: ctx.code === "date"
			? { type: "date" }
			: ctx.base;

/**
 * The first error at each path, keyed by path.
 *
 * ArkType 2 has one error at each path, which combines all that failed there.
 * ArkType 3 can have several.
 *
 * @param errors The ArkType errors object
 * @returns Each path's first error
 */
function errorsByPath(errors: ArkErrors): Record<string, ArkError> {
	const byPath = Object.create(null);
	for (const error of errors.issues as Iterable<ArkError>)
		byPath[error.propString] ??= error;
	return byPath;
}

/**
 * Remove leading whitespace and one `:`, `.`, or `-` around a path in a message.
 *
 * @param text The text to strip
 * @returns The text without the separator
 */
const stripSeparator = (text: string) => text.replace(/^\s*([:.-]\s*)?/, "");

/**
 * Convert ArkType's `ArkErrors` (keyed by path) into a flat `EnvIssue[]`
 * suitable for `ArkEnvError`.
 *
 * @param errors The ArkType errors object to convert
 * @param config Optional ArkEnvConfig to read debugSecrets options
 * @returns An array of flattened validation issues
 *
 * @internal
 */
function arkErrorsToIssues(
	errors: ArkErrors,
	{ debugSecrets }: ArkEnvConfig,
): EnvIssue[] {
	return Object.entries(errorsByPath(errors)).map(([path, error]) => {
		let message = error.message;

		// Strip leading path reference if ArkType included it in the message
		const trimmed = stripSeparator(message);
		if (trimmed.toLowerCase().startsWith(path.toLowerCase())) {
			message = stripSeparator(trimmed.slice(path.length));
		}

		// A schema's own message or description can include the value
		const redact = (text: string) =>
			redactValues(text, path, [error.data], debugSecrets);
		message = redact(message);

		// ArkType 3 leaves the value out of messages. Write it as ArkType 2 did
		// so it's shown, or redacted, the same on both
		if (error.actual && !/\(was .*\)/.test(message)) {
			message = `${message} (was ${error.actual})`;
		}

		// For a missing key, ArkType's data is the object it's missing from
		const received = error.code === "required" ? undefined : error.data;

		// Redact and style (was ...) inline values
		message = redactMessageWasValue(
			message,
			path,
			received === undefined,
			debugSecrets,
		);

		return buildEnvIssue(
			path,
			message,
			mapArkTypeCode(error),
			getArkTypeMeta(error),
			redact(getArkTypeExpected(error)),
			received,
			debugSecrets,
		);
	});
}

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
	const {
		env = process.env,
		coerce: shouldCoerce = true,
		onUndeclaredKey = "delete",
		arrayFormat = "comma",
		emptyAsUndefined = false,
	} = config;

	// If def is a type definition (has assert method), use it directly
	// Otherwise, use raw() to convert the schema definition
	const isCompiledType = typeof def === "function" && "assert" in def;
	const schema = (isCompiledType ? def : $.type.raw(def)) as any;

	// Apply the `onUndeclaredKey` option
	const schemaWithKeys = schema.onUndeclaredKey(onUndeclaredKey);

	// Optionally strip empty strings and apply coercion
	const { coercedEnv } = coerceEnvironment(
		env,
		emptyAsUndefined,
		arrayFormat,
		shouldCoerce
			? () => {
					const json = schemaWithKeys.in.toJsonSchema({
						fallback: jsonSchemaFallback,
					});
					return { schema: json };
				}
			: undefined,
	);

	// ArkType only treats a variable as missing when it has no key, so remove the
	// keys with an `undefined` value that the schema lets be missing
	for (const { key } of schemaWithKeys.in.json.optional ?? [])
		if (coercedEnv[key] === undefined) delete coercedEnv[key];

	// Validate the environment variables
	const validatedEnv = schemaWithKeys(coercedEnv);

	// Calling a type returns the validated data or ArkErrors. Check ArkType's own
	// mark, as `instanceof` fails when a schema comes from another copy of ArkType
	if (validatedEnv?.[" arkKind"] === "errors") {
		throw new ArkEnvError(arkErrorsToIssues(validatedEnv, config));
	}

	return validatedEnv;
}
