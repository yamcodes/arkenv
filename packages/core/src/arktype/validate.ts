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
 * Write each part of a schema JSON Schema can't express as its base, except a
 * number literal JSON can't hold, like `number.Infinity`, which is a number so
 * it's still coerced. ArkType 2 wrote one as `const: Infinity`, and ArkType 3
 * passes it to the `unit` fallback with an empty base.
 *
 * @param ctx The fallback context ArkType passes
 * @returns The JSON Schema to write in its place
 */
export const jsonSchemaFallback = (ctx: {
	code: string;
	base: unknown;
	unit?: unknown;
}) =>
	typeof ctx.unit === "number"
		? { ...(ctx.base as object), type: "number" }
		: ctx.base;

/**
 * The first error at each path, keyed by path.
 *
 * Only ArkType 2's `ArkErrors` has this as a property, but both majors list
 * their errors under `issues`.
 *
 * @param errors The ArkType errors object
 * @returns Each path's first error
 */
function errorsByPath(errors: ArkErrors): Record<string, ArkError> {
	const byPath: Record<string, ArkError> = {};
	for (const error of (errors as { issues: readonly ArkError[] }).issues)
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

		// Map code and metadata using centralized helpers
		const code = mapArkTypeCode(error);
		const meta = getArkTypeMeta(error);

		return buildEnvIssue(
			path,
			message,
			code,
			meta,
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
 * @param Errors The class of the errors that `schema` returns
 * @param getSchema Returns the JSON Schema of the schema's input, to coerce with
 * @param config The configuration object for parsing and coercion
 * @returns The parsed and validated environment variables
 * @throws {@link ArkEnvError} if validation fails
 *
 * @internal
 */
export function validate(
	schema: (data: unknown) => unknown,
	Errors: new (...args: never[]) => unknown,
	getSchema: () => { schema: unknown; hasSchema: boolean },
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

	// Validate the environment variables
	const validatedEnv = schema(coercedEnv);

	// Another copy of ArkType has its own ArkErrors class, but marks it the same
	if (
		validatedEnv instanceof Errors ||
		(validatedEnv as any)?.[" arkKind"] === "errors"
	) {
		throw new ArkEnvError(arkErrorsToIssues(validatedEnv as any, config));
	}

	return validatedEnv;
}
