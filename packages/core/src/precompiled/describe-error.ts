import type { ArkError } from "arktype";

type JsonSchema = {
	format?: string;
	contentEncoding?: string;
	anyOf?: JsonSchema[];
	oneOf?: JsonSchema[];
	allOf?: JsonSchema[];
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

/** List a schema and the ones it combines, such as a union's branches. */
const flatten = (schema: JsonSchema | undefined): JsonSchema[] =>
	schema
		? [
				schema,
				...[schema.anyOf, schema.oneOf, schema.allOf].flatMap(
					(branches) => branches?.flatMap(flatten) ?? [],
				),
			]
		: [];

/** List the schemas a value at a path is checked against. */
const schemasAt = (
	schema: JsonSchema,
	path: readonly PropertyKey[],
): JsonSchema[] =>
	path.reduce<JsonSchema[]>(
		(parents, key) =>
			parents.flatMap((parent) =>
				flatten(
					typeof key === "number"
						? (parent.prefixItems?.[key] ?? parent.items)
						: parent.properties?.[String(key)],
				),
			),
		flatten(schema),
	);

/**
 * Find the limit a value failed.
 *
 * The JSON Schema has it, unless branches of a union have different ones or it
 * applies to a parsed value, like a timestamp's. What the error expected ends
 * with it then, as in "at least 5".
 */
function limitOf(
	{ code, expected }: ArkError,
	schemas: JsonSchema[],
): number | undefined {
	const keywords = LIMIT_KEYWORDS[code];
	if (!keywords) return undefined;
	const limits = new Set(
		schemas
			.flatMap((schema) => keywords.map((keyword) => schema[keyword]))
			.filter((value) => typeof value === "number"),
	);
	if (limits.size === 1) return [...limits][0];
	const last = Number(expected.slice(expected.lastIndexOf(" ") + 1));
	return Number.isNaN(last) ? undefined : last;
}

/** What each of ArkType 3's format keywords expects. */
const KEYWORD_DESCRIPTIONS = new RegExp(
	`^(${[
		"an (IP|IPv4|IPv6) address",
		"a (UUID(v\\d)?|URL string|JSON string|regex pattern|credit card number)",
		"an (email address|HTTP or HTTPS URL)",
		"an ISO 8601 date( or date-time)?",
		"a parsable date",
		"a well-formed (integer|numeric) string",
		"a semantic version .*",
		"an integer in the range Number\\.MIN_SAFE_INTEGER to .*",
		"only (letters|letters and digits 0-9|digits 0-9)",
		"hex characters only",
		"base(58|64|64url)-encoded",
		"NFK?[CD]-normalized unicode",
		"an array index|a plain object or array",
		"non-blank|trimmed|finite|capitalized|lowercase|uppercase",
	].join("|")})$`,
);

/**
 * Tell a format keyword's failure from a user's own regex or narrow.
 *
 * `.describe()` replaces what a keyword expects, but its format stays in the
 * JSON Schema. A narrow on top of the keyword has that format too, and runs
 * only on values that have it.
 */
function isKeyword(
	{ code, data, expected }: ArkError,
	schemas: JsonSchema[],
): boolean {
	if (KEYWORD_DESCRIPTIONS.test(expected)) return true;
	if (code === "pattern") {
		return (
			!expected.startsWith("matched by ") &&
			schemas.some((schema) => schema.format ?? schema.contentEncoding)
		);
	}
	return schemas.some(
		({ format }) =>
			(format === "uri" && !URL.canParse(String(data))) ||
			(format === "date-time" && Number.isNaN(Date.parse(String(data)))),
	);
}

/**
 * Write an error's path as ArkType does, like `HOSTS[0].name`, or
 * `["FOO-BAR"]` for a key that isn't an identifier.
 *
 * @param error The ArkType error
 * @returns The path as a string
 */
const pathOf = (error: ArkError): string =>
	error.path.reduce<string>((path, key) => {
		const name = String(key);
		if (typeof key !== "string") return `${path}[${name}]`;
		if (!/^[$\w]+$/.test(key) || /^\d/.test(key)) {
			return `${path}[${JSON.stringify(key)}]`;
		}
		return path ? `${path}.${name}` : name;
	}, "");

const KINDS =
	/^(an? (string|number|bigint|symbol|object|array)|boolean|null|undefined)$/;

/** Describe the value that failed, in ArkType's words. */
function describeActual({
	code,
	data,
	expected,
}: ArkError): string | undefined {
	if (code === "required") return undefined;
	if (/length$/i.test(code)) return String((data as string).length);
	// A union is told apart by its branches' kinds, or by their exact values
	const kinds = expected.split(/, | or /);
	const comparesKinds =
		code === "domain" ||
		code === "proto" ||
		(code === "discriminant" &&
			kinds.length > 1 &&
			kinds.every((kind) => KINDS.test(kind)));
	if (data === null || data === undefined) return String(data);
	if (typeof data === "object") {
		if (code === "proto" && Array.isArray(data)) return "Array";
		return Array.isArray(data) && !comparesKinds ? "an array" : "an object";
	}
	if (comparesKinds)
		return typeof data === "boolean" ? "boolean" : `a ${typeof data}`;
	return typeof data === "string" ? JSON.stringify(data) : String(data);
}

/**
 * Put back what a precompiled validator leaves out of an error, so ArkEnv
 * reports the same message, code and limits as it does without precompiling.
 *
 * ArkType's compiler drops `propString`, `actual`, `rule` and `meta`. The first
 * two come from the path and the value, and the others from what the error
 * expected and the JSON Schema that the build writes out to coerce with.
 *
 * @param error The precompiled validator's error
 * @param jsonSchema The JSON Schema of the whole environment
 * @returns An error with what ArkType's own would hold
 */
export function describeError(error: ArkError, jsonSchema: unknown): ArkError {
	const { code, path, data, expected } = error;
	const schemas = schemasAt(jsonSchema as JsonSchema, path);
	const metaOf = (issue: ArkError) => ({
		keyword: isKeyword(issue, schemas) || undefined,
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
		rule: limitOf(error, schemas),
		actual: describeActual(error),
		errors: (error as { errors?: readonly ArkError[] }).errors?.map(
			(branch) => ({ code: branch.code, meta: metaOf(branch) }),
		),
	} as unknown as ArkError;
}
