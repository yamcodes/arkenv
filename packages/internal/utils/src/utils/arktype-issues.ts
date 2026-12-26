import type { ArkError } from "arktype";
import type { EnvIssueCode } from "@/core";

/** ArkType error codes mapped to ArkEnv issue codes. */
export const ARKTYPE_CODE_MAP = {
	required: "MISSING_VARIABLE",
	pattern: "PATTERN_MISMATCH",
	min: "VALUE_TOO_SMALL",
	minLength: "VALUE_TOO_SMALL",
	max: "VALUE_TOO_LARGE",
	maxLength: "VALUE_TOO_LARGE",
	divisor: "INVALID_TYPE",
	intersection: "INVALID_TYPE",
	union: "INVALID_TYPE",
	unit: "INVALID_TYPE",
	proto: "INVALID_TYPE",
	domain: "INVALID_TYPE",
	exactLength: "INVALID_FORMAT",
	before: "INVALID_FORMAT",
	after: "INVALID_FORMAT",
	predicate: "CUSTOM",
	// ArkType 3's codes. The index signature admits each major's codes the
	// other lacks, like ArkType 2's `intersection`
	discriminant: "INVALID_TYPE",
	undeclared: "UNDECLARED_KEY",
	notEqual: "INVALID_FORMAT",
	notEqualLength: "INVALID_FORMAT",
} satisfies Record<ArkError["code"], EnvIssueCode> &
	Record<string, EnvIssueCode>;

/**
 * What ArkType 2's built-in formats expect when they are checked by a
 * predicate. They share the `predicate` code with narrows, so only this tells
 * them apart.
 */
const PREDICATE_FORMATS = new Set([
	"a URL string",
	"a parsable date",
	"a JSON string",
	"a regex pattern",
	"a credit card number",
]);

/**
 * Read what an ArkType error expected.
 *
 * Some ArkType 2 versions throw from this getter when a custom check rejects
 * a value with only a `message`.
 *
 * @param error The ArkType error
 * @returns The expected description, if ArkType has one
 * @internal
 */
export function getArkTypeExpected(error: any): string | undefined {
	try {
		return error.expected;
	} catch {
		return undefined;
	}
}

/**
 * Check if a failed pattern or predicate belongs to a format keyword, rather
 * than to the user's own regex or narrow.
 *
 * ArkType 3 puts the keyword in the error's `meta`. `.describe()` drops it, but
 * keeps the JSON Schema format that most keywords have. ArkType 2 has neither,
 * so there the only sign is what the error expected.
 *
 * @param error The ArkType error
 * @returns Whether a format keyword failed
 */
function isFormatKeyword(error: any): boolean {
	const { code, meta } = error;
	// Only ArkType 2's errors have `nodeConfig`
	if (!("nodeConfig" in error)) {
		return !!(
			meta?.keyword ??
			meta?.format ??
			meta?.contentEncoding ??
			meta?.jsonSchema?.format
		);
	}
	const expected = getArkTypeExpected(error) ?? "";
	// A regex without a description of its own is "matched by <regex>"
	return code === "pattern"
		? !expected.startsWith("matched by ")
		: PREDICATE_FORMATS.has(expected);
}

/**
 * Map an ArkType error to an ArkEnv issue code.
 *
 * A failed format keyword is `INVALID_FORMAT`, whether ArkType checks it with
 * a pattern, a predicate, or a union of them (like `string.ip`).
 *
 * @param error The ArkType error
 * @returns The corresponding ArkEnv issue code
 * @internal
 */
export function mapArkTypeCode(error: any): EnvIssueCode {
	const { code } = error;
	if (
		((code === "pattern" || code === "predicate") && isFormatKeyword(error)) ||
		(code === "union" &&
			error.errors?.some((e: any) => mapArkTypeCode(e) === "INVALID_FORMAT"))
	) {
		return "INVALID_FORMAT";
	}
	return code in ARKTYPE_CODE_MAP
		? ARKTYPE_CODE_MAP[code as keyof typeof ARKTYPE_CODE_MAP]
		: "INVALID_FORMAT";
}

/**
 * Extract the numeric bound an ArkType error reports.
 *
 * @param error The ArkType error
 * @returns `min` for a lower limit, `max` for an upper limit, both for an exact length
 * @internal
 */
export function getArkTypeMeta(error: any): { min?: number; max?: number } {
	const { code, rule } = error;
	if (typeof rule !== "number") return {};
	const exact = code === "exactLength";
	return {
		...(exact || code === "min" || code === "minLength" ? { min: rule } : {}),
		...(exact || code === "max" || code === "maxLength" ? { max: rule } : {}),
	};
}
