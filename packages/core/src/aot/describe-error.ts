import { isDescribedAsKeyword } from "@repo/utils";
import type { ArkError } from "arktype";

type JsonSchema = {
	format?: string;
	contentEncoding?: string;
	anyOf?: JsonSchema[];
	properties?: Record<string, JsonSchema>;
	items?: JsonSchema;
	prefixItems?: JsonSchema[];
	[keyword: string]: unknown;
};

/** The JSON Schema keywords that hold the limit each error code reports. */
const LIMIT_KEYWORDS: Record<string, string[]> = {
	min: ["minimum", "exclusiveMinimum"],
	max: ["maximum", "exclusiveMaximum"],
	minLength: ["minLength", "minItems"],
	maxLength: ["maxLength", "maxItems"],
	exactLength: ["minLength", "minItems"],
};

function schemaAt(
	schema: JsonSchema | undefined,
	path: readonly PropertyKey[],
): JsonSchema | undefined {
	return path.reduce<JsonSchema | undefined>(
		(parent, key) =>
			typeof key === "number"
				? (parent?.prefixItems?.[key] ?? parent?.items)
				: parent?.properties?.[String(key)],
		schema,
	);
}

/**
 * Write an error's path as ArkType does, like `HOSTS[0].name`.
 *
 * @param error The ArkType error
 * @returns The path as a string
 */
const pathOf = (error: ArkError): string =>
	error.path.reduce<string>((path, key) => {
		if (typeof key === "number") return `${path}[${key}]`;
		return path ? `${path}.${String(key)}` : String(key);
	}, "");

/** Describe the value that failed, in ArkType's words. */
function describeActual({ code, data }: ArkError): string | undefined {
	if (code === "required") return undefined;
	if (code === "domain" || code === "proto") {
		if (data === null) return "null";
		if (data === undefined) return "undefined";
		if (Array.isArray(data)) return "an array";
		const domain = typeof data;
		if (domain === "boolean") return String(data);
		return `${domain === "object" ? "an" : "a"} ${domain}`;
	}
	if (/length$/i.test(code)) return String((data as string).length);
	return typeof data === "number" || data === undefined
		? String(data)
		: (JSON.stringify(data) ?? String(data));
}

/**
 * Put back what a precompiled validator leaves out of an error, so ArkEnv
 * reports the same message, code and limits as it does without precompiling.
 *
 * ArkType's compiler drops `propString`, `actual`, `rule` and `meta`. The first
 * two come from the path and the value, and the others from the schema's JSON Schema, which the build
 * writes out to coerce with.
 *
 * @param error The precompiled validator's error
 * @param jsonSchema The JSON Schema of the whole environment
 * @returns An error with what ArkType's own would hold
 */
export function describeError(error: ArkError, jsonSchema: unknown): ArkError {
	const { code, path, data, expected } = error;
	const schema = schemaAt(jsonSchema as JsonSchema, path);
	const limit = LIMIT_KEYWORDS[code]
		?.map((keyword) => schema?.[keyword])
		.find((value) => typeof value === "number");
	const hasFormat = [schema, ...(schema?.anyOf ?? [])].some(
		(branch) => branch?.format ?? branch?.contentEncoding,
	);
	const metaOf = (issue: ArkError) => ({
		keyword: hasFormat || isDescribedAsKeyword(issue) || undefined,
	});
	return {
		code,
		path,
		propString: pathOf(error),
		data,
		expected,
		// The check tells ArkType's compiler, which refuses `message` on a value
		// that may be a type, that this is an error
		message: typeof error === "object" ? error.message : "",
		meta: metaOf(error),
		rule: limit,
		actual: describeActual(error),
		errors: (error as { errors?: readonly ArkError[] }).errors?.map(
			(branch) => ({ code: branch.code, meta: metaOf(branch) }),
		),
	} as unknown as ArkError;
}
