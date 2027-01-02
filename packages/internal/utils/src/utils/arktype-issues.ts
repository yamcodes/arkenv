import type { ArkError } from "arktype";
import type { EnvIssueCode } from "@/core";

/**
 * ArkType error codes whose ArkEnv issue code isn't `INVALID_FORMAT`, which is
 * the fallback in {@link mapArkTypeCode}.
 */
export const ARKTYPE_CODE_MAP = {
	required: "MISSING_VARIABLE",
	pattern: "PATTERN_MISMATCH",
	divisor: "INVALID_TYPE",
	intersection: "INVALID_TYPE",
	union: "INVALID_TYPE",
	unit: "INVALID_TYPE",
	proto: "INVALID_TYPE",
	domain: "INVALID_TYPE",
	min: "VALUE_TOO_SMALL",
	minLength: "VALUE_TOO_SMALL",
	max: "VALUE_TOO_LARGE",
	maxLength: "VALUE_TOO_LARGE",
	predicate: "CUSTOM",
	// ArkType 3's codes. The index signature admits each major's codes the
	// other lacks, like ArkType 2's `intersection`
	discriminant: "INVALID_TYPE",
	undeclared: "UNDECLARED_KEY",
} satisfies Record<
	Exclude<
		ArkError["code"],
		"exactLength" | "before" | "after" | "notEqual" | "notEqualLength"
	>,
	EnvIssueCode
> &
	Record<string, EnvIssueCode>;

/**
 * What ArkType 2's built-in formats expect when they are checked by a
 * predicate. They share the `predicate` code with narrows, so only this tells
 * them apart.
 */
const PREDICATE_FORMATS =
	/^a (URL string|parsable date|JSON string|regex pattern|credit card number)$/;

/**
 * Read what an ArkType error expected.
 *
 * Some ArkType 2 versions throw from this getter when a custom check rejects
 * a value with only a `message`.
 *
 * @param error The ArkType error
 * @returns The expected description, or an empty string if there is none
 * @internal
 */
export function getArkTypeExpected(error: any): string {
	try {
		return error.expected ?? "";
	} catch {
		return "";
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
	const { meta } = error;
	// Only ArkType 2's errors have `nodeConfig`
	if (!("nodeConfig" in error)) {
		return !!(
			meta?.keyword ??
			meta?.format ??
			meta?.contentEncoding ??
			meta?.jsonSchema?.format
		);
	}
	return isDescribedAsKeyword(error);
}

/**
 * Tell a format keyword's failure from a user's own regex or narrow by what it
 * expected alone, for errors that don't name the keyword.
 *
 * @param error The ArkType error
 * @returns Whether it reads like a format keyword's
 * @internal
 */
export function isDescribedAsKeyword(error: any): boolean {
	const expected = getArkTypeExpected(error);
	// A regex without a description of its own is "matched by <regex>"
	return error.code === "pattern"
		? !/^matched by /.test(expected)
		: PREDICATE_FORMATS.test(expected);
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
	return (
		(ARKTYPE_CODE_MAP as Record<string, EnvIssueCode>)[code] ?? "INVALID_FORMAT"
	);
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
	return {
		...(/^(min|exact)/.test(code) && { min: rule }),
		...(/^(max|exact)/.test(code) && { max: rule }),
	};
}
