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
import type { ArkError, ArkErrors } from "arktype";
import type { ArkEnvConfig } from "@/arkenv";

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
 * Coerce the environment variables, validate them, and report failures as an
 * {@link ArkEnvError}.
 *
 * Shared by `parse`, which compiles the schema as it runs, and by the
 * precompiled runtime in `src/precompiled`, so this module must not import values from
 * `arktype` or `@repo/scope`.
 *
 * @param schema The ArkType type or precompiled validator to validate with
 * @param getSchema Returns the JSON Schema of the schema's input, to coerce with
 * @param optional The keys the schema lets be missing, as ArkType lists them
 * @param config The configuration object for parsing and coercion
 * @returns The parsed and validated environment variables
 * @throws {@link ArkEnvError} if validation fails
 *
 * @internal
 */
export function validate(
	schema: (data: unknown) => unknown,
	getSchema: () => unknown,
	optional: readonly { key: string }[],
	config: ArkEnvConfig,
) {
	const {
		env = process.env,
		coerce: shouldCoerce = true,
		arrayFormat = "comma",
		emptyAsUndefined = false,
	} = config;

	// Optionally strip empty strings and apply coercion
	const { coercedEnv } = coerceEnvironment(
		env,
		emptyAsUndefined,
		arrayFormat,
		shouldCoerce ? getSchema : undefined,
	);

	// ArkType only treats a variable as missing when it has no key, so remove the
	// keys with an `undefined` value that the schema lets be missing
	for (const { key } of optional)
		if (coercedEnv[key] === undefined) delete coercedEnv[key];

	// Validate the environment variables
	const validatedEnv = schema(coercedEnv) as any;

	// Calling a type returns the validated data or ArkErrors. Check ArkType's own
	// mark, as `instanceof` fails when a schema comes from another copy of ArkType
	if (validatedEnv?.[" arkKind"] === "errors") {
		throw new ArkEnvError(arkErrorsToIssues(validatedEnv, config));
	}

	return validatedEnv;
}
