import {
	ArkEnvError,
	type EnvIssue,
	type EnvIssueCode,
	type EnvIssueMeta,
	type SafeArkEnvResult,
} from "@/core";
import {
	ARKTYPE_CODE_MAP,
	getArkTypeMeta,
	mapArkTypeCode,
} from "./arktype-issues";
import { isRedacted, redactUrls, safeStringify } from "./redact";
import { styleText } from "./style-text";

/**
 * Issue codes and types reported by Standard Schema validators, mapped to
 * ArkEnv issue codes. Zod reports a `code`. Valibot reports a `type` instead.
 */
const STANDARD_CODE_MAP: Record<string, EnvIssueCode> = {
	// Zod
	too_small: "VALUE_TOO_SMALL",
	too_big: "VALUE_TOO_LARGE",
	invalid_format: "INVALID_FORMAT",
	invalid_string: "INVALID_FORMAT",
	invalid_date: "INVALID_FORMAT",
	custom: "CUSTOM",
	// Valibot
	regex: "PATTERN_MISMATCH",
	integer: "INVALID_TYPE",
	safe_integer: "INVALID_TYPE",
	finite: "INVALID_TYPE",
	multiple_of: "INVALID_TYPE",
	check: "CUSTOM",
	raw_check: "CUSTOM",
	partial_check: "CUSTOM",
};

/** Valibot's lower limits, such as `min_length` or `gt_value`. */
const VALIBOT_MIN = /^(min|gt)_/;
/** Valibot's upper limits, such as `max_bytes` or `lt_value`. */
const VALIBOT_MAX = /^(max|lt)_/;
/** Valibot's exact sizes, which are a lower and an upper limit. */
const VALIBOT_EXACT = /^(length|bytes|graphemes|words|size)$/;

/**
 * Map a Standard Schema validation issue to a normalized EnvIssueCode.
 *
 * @param issue The raw issue from the Standard Schema validator
 * @param receivedVal The raw value received by the validator
 * @returns The normalized EnvIssueCode classification
 * @internal
 */
export function mapStandardCode(
	issue: any,
	receivedVal: unknown,
): EnvIssueCode {
	const code = issue.code || "invalid_type";
	const msg = (issue.message || "").toLowerCase();
	const isValibotCheck = !issue.code && issue.kind === "validation";
	if (
		(code === "invalid_type" &&
			!isValibotCheck &&
			(receivedVal === undefined || receivedVal === "undefined")) ||
		msg === "required"
	) {
		return "MISSING_VARIABLE";
	}
	// `@arkenv/standard` also accepts ArkType's `type()`, whose codes never
	// overlap with Zod's. The map leaves out the ones named here
	if (
		code in ARKTYPE_CODE_MAP ||
		/^(exactLength|before|after|notEqual)/.test(code)
	) {
		return receivedVal === undefined
			? "MISSING_VARIABLE"
			: mapArkTypeCode(issue);
	}
	// Zod 4 names the failed format in `format`, Zod 3 in `validation`
	if (
		(code === "invalid_format" && issue.format === "regex") ||
		(code === "invalid_string" && issue.validation === "regex")
	) {
		return "PATTERN_MISMATCH";
	}
	// Zod lists each branch's issues in `errors`, Valibot lists them in `issues`
	const branches =
		code === "invalid_union" ? issue.errors?.flat() : issue.issues;
	if (
		branches?.some(
			(e: any) => mapStandardCode(e, receivedVal) === "INVALID_FORMAT",
		)
	) {
		return "INVALID_FORMAT";
	}
	if (isValibotCheck) {
		if (VALIBOT_MIN.test(issue.type)) return "VALUE_TOO_SMALL";
		if (VALIBOT_MAX.test(issue.type)) return "VALUE_TOO_LARGE";
		return STANDARD_CODE_MAP[issue.type] ?? "INVALID_FORMAT";
	}
	if (code in STANDARD_CODE_MAP) return STANDARD_CODE_MAP[code];
	if (/regex|pattern|match/.test(msg)) {
		return "PATTERN_MISMATCH";
	}
	return "INVALID_TYPE";
}

/**
 * Extract validation boundary metadata from a Standard Schema issue.
 *
 * @param issue The raw issue from Standard Schema
 * @returns An object containing normalized min and/or max values if present
 * @internal
 */
export function getStandardMeta(issue: any): { min?: number; max?: number } {
	const type = issue.kind === "validation" ? issue.type : "";
	const exact = VALIBOT_EXACT.test(type);
	const min =
		issue.minimum ??
		issue.min ??
		(exact || VALIBOT_MIN.test(type) ? issue.requirement : undefined);
	const max =
		issue.maximum ??
		issue.max ??
		(exact || VALIBOT_MAX.test(type) ? issue.requirement : undefined);
	return {
		...getArkTypeMeta(issue),
		...(typeof min === "number" ? { min } : {}),
		...(typeof max === "number" ? { max } : {}),
	};
}

/**
 * Execute a parser function and return a SafeArkEnvResult.
 *
 * @param parseFn The function that parses the environment variables and might throw an ArkEnvError
 * @returns A SafeArkEnvResult containing either the parsed data or the caught ArkEnvError
 * @internal
 */
export function safeExecute<T>(parseFn: () => T): SafeArkEnvResult<T> {
	try {
		return { success: true, data: parseFn() };
	} catch (error) {
		if (error instanceof ArkEnvError) {
			return { success: false, issues: error.issues };
		}
		throw error;
	}
}

/**
 * Build a normalized {@link EnvIssue}.
 *
 * @param path The dot-separated property path/name of the environment variable
 * @param message The descriptive, user-friendly error message
 * @param code The normalized classification code for the issue
 * @param meta Additional validation metadata and engine codes
 * @param expected The expected type or value shape description
 * @param received The raw value received, not enumerable if the path is sensitive or it has a URL with a secret
 * @param debugSecrets Programmatic override option for debugging secrets
 * @returns A fully populated EnvIssue
 * @internal
 */
export function buildEnvIssue(
	path: string,
	message: string,
	code: EnvIssueCode,
	meta?: EnvIssueMeta,
	expected?: string,
	received?: unknown,
	debugSecrets?: boolean,
): EnvIssue {
	const issue: EnvIssue = {
		path,
		message: redactUrls(message, debugSecrets),
		code,
		meta: meta ?? {},
	};
	if (expected) issue.expected = redactUrls(expected, debugSecrets);
	if (received !== undefined) {
		if (isRedacted(path, debugSecrets, received)) {
			// Node prints an uncaught error's enumerable properties, and loggers copy
			// them. Bun also prints hidden values, but doesn't call getters
			let current = received;
			Object.defineProperty(issue, "received", {
				get: () => current,
				set: (value) => {
					current = value;
				},
				configurable: true,
			});
		} else issue.received = received;
	}
	return issue;
}

/**
 * Format a Standard Schema validation issue message, appending a `(was …)` substring
 * and redacting sensitive values when appropriate.
 *
 * @param baseMessage The raw message from the Standard Schema validator
 * @param code The normalized issue code
 * @param expected The expected type description, if any
 * @param receivedVal The raw value received by the validator
 * @param path The environment variable name/path under validation
 * @param config Optional config containing the debugSecrets override
 * @returns The formatted message string
 * @internal
 */
export function formatStandardIssueMessage(
	baseMessage: string,
	code: EnvIssueCode,
	expected: string | undefined,
	receivedVal: unknown,
	path: string,
	config?: { debugSecrets?: boolean },
): string {
	if (code === "MISSING_VARIABLE") {
		return expected ? `must be ${expected} (was missing)` : "is required";
	}

	const redact = isRedacted(path, config?.debugSecrets);

	// Some validators (e.g. ArkType 2) already write the raw value as "(was …)"
	if (baseMessage.includes("(was ")) {
		return redact
			? baseMessage.replace(
					/\(was [\s\S]*\)/,
					`(was ${styleText("cyan", "[REDACTED]")})`,
				)
			: baseMessage;
	}

	const displayVal = redact
		? "[REDACTED]"
		: safeStringify(receivedVal, path, config);
	const suffix = `(was ${styleText("cyan", displayVal)})`;

	return expected && !baseMessage.includes("Expected")
		? `must be ${expected} ${suffix}`
		: `${baseMessage} ${suffix}`;
}
