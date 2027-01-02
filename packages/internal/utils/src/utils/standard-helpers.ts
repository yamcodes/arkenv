import type { StandardSchemaV1 } from "@repo/types";

/**
 * Options tried in order for on-value Standard JSON Schema converters.
 *
 * The last one asks Zod (`unrepresentable`), Valibot (`errorMode`) and ArkType 2
 * (`fallback`) to leave out what JSON Schema can't describe, instead of
 * throwing. It isn't used right away because other libraries get it too.
 * @see https://standardschema.dev/json-schema
 */
const CONVERTER_OPTIONS = [
	{ target: "draft-07" },
	{ target: "draft-2020-12" },
	{
		target: "draft-07",
		libraryOptions: {
			unrepresentable: "any",
			errorMode: "ignore",
			fallback: (ctx: { base: object }) => ctx.base,
		},
	},
];

/** Key of a schema that says why it's empty, so the value isn't coerced. */
const REASON = Symbol();

/**
 * Call a converter with each set of options until it returns a plain object.
 *
 * @param convert The converter
 * @param attempts The options to try
 * @returns The JSON Schema, or one with only a {@link REASON} if every attempt
 *   failed
 */
function tryConvert(
	convert: (options: unknown) => unknown,
	attempts: unknown[],
): object {
	let detail: unknown;
	for (const options of attempts) {
		try {
			const schema = convert(options);
			if (Object.prototype.toString.call(schema) === "[object Object]") {
				return schema as object;
			}
			detail = "converter returned a non-schema";
		} catch (error) {
			detail = error instanceof Error ? error.message : error;
		}
	}
	return { [REASON]: `can't be converted to JSON Schema: ${detail}` };
}

/**
 * Extract JSON Schema definitions from standard schema validators.
 *
 * On-value `jsonSchema.input` probes try `draft-07`, then `draft-2020-12`, then
 * ask for the parts that JSON Schema can describe. A converter that still fails
 * gives an empty schema, so only that key isn't coerced. `toJsonSchema` and the
 * missing-JSON-Schema hint only apply when no on-value converter exists (and
 * later method probes also miss).
 *
 * @param def The schema dictionary mapping keys to validators
 * @param toJsonSchema Optional fallback converter when a key has no Standard JSON Schema on the value
 * @returns The generated JSON Schema
 */
export function extractJsonSchema(
	def: Record<string, unknown>,
	toJsonSchema?: (schema: StandardSchemaV1) => object | undefined,
): Record<string, any> {
	const jsonSchema: Record<string, any> = { type: "object", properties: {} };

	for (const key in def) {
		const validator = def[key] as any;
		jsonSchema.properties[key] = {
			[REASON]: "lacks Standard JSON Schema support.",
		};
		if (!validator) continue;

		// 1. Standard way via ~standard property, 2. Direct jsonSchema.input on validator
		const converter = [validator["~standard"], validator].find(
			(owner) => typeof owner?.jsonSchema?.input === "function",
		);
		if (converter) {
			jsonSchema.properties[key] = tryConvert(
				converter.jsonSchema.input,
				CONVERTER_OPTIONS,
			);
			continue;
		}

		// 3. toJSONSchema method (e.g. classic Zod instance method, zod-to-json-schema)
		if (typeof validator.toJSONSchema === "function") {
			try {
				const schema = validator.toJSONSchema();
				if (schema) {
					jsonSchema.properties[key] = schema;
					continue;
				}
			} catch {}
		}

		// 4. toStandardJSONSchema.v1 method (e.g. stnl)
		if (typeof validator.toStandardJSONSchema?.v1 === "function") {
			try {
				const schema = validator.toStandardJSONSchema.v1();
				if (schema) {
					jsonSchema.properties[key] = schema;
					continue;
				}
			} catch {}
		}

		// 5. Optional user-supplied converter (e.g. Valibot via @valibot/to-json-schema)
		if (toJsonSchema) {
			let isSkipped = false;
			const schema = tryConvert(() => {
				const converted = toJsonSchema(validator as StandardSchemaV1);
				// undefined / falsy → skip this key only (siblings still coerce)
				isSkipped = !converted;
				return converted;
			}, [0]);
			if (!isSkipped) jsonSchema.properties[key] = schema;
		}
	}

	return jsonSchema;
}

/** A segment of a validation issue's path. */
type PathSegment =
	string | number | symbol | { readonly key: string | number | symbol };

/**
 * Get the property key from a path segment.
 *
 * @param s The path segment which can be a key or a segment object
 * @returns The string representation of the property key
 */
export function getProp(
	s: string | number | symbol | { readonly key: string | number | symbol },
): string {
	return typeof s === "object" && s !== null && "key" in s
		? String(s.key)
		: String(s);
}

/**
 * Explain why a value wasn't coerced.
 *
 * @param schema The JSON Schema of the variable, if it has one
 * @param path The path of the value inside the variable
 * @returns The reason, or `undefined` if the JSON Schema has a type for the
 *   value, or the value can't be looked up, as in a union
 */
export function getUncoercedReason(
	schema: any,
	path: readonly PathSegment[],
): string | undefined {
	let node = schema;
	for (const segment of [...path, ""]) {
		if (!node) return;
		if (!/type|Of|enum|const/.test(`${Object.keys(node)}`)) {
			return schema[REASON] ?? "has no JSON Schema type for this value.";
		}
		const key = getProp(segment);
		// A tuple has a list of schemas in `items`
		node = node.properties?.[key] ?? node.items?.[key] ?? node.items;
	}
}

/**
 * Format standard schema validation issue path.
 *
 * @param key The base key of the environment variable
 * @param path The relative path segments of the issue
 * @returns The formatted dot-separated path string
 */
export function formatIssuePath(
	key: string,
	path:
		| readonly (
				| string
				| number
				| symbol
				| { readonly key: string | number | symbol }
		  )[]
		| undefined,
): string {
	return [key, ...(path ?? []).map(getProp)].join(".");
}

/**
 * Traverse the raw string value (attempting to parse as JSON if it represents an object/array)
 * to extract the nested value targeted by the issue path.
 *
 * @param rawVal The raw string value of the environment variable
 * @param path The path segments of the validation issue
 * @returns An object containing the resolved nested value and an optional traversal error string
 */
export function traverseReceivedValue(
	rawVal: string,
	path: readonly (
		| string
		| number
		| symbol
		| { readonly key: string | number | symbol }
	)[],
): { receivedVal: unknown; traversalError?: string | undefined } {
	let receivedVal: unknown = rawVal;
	let traversalError: string | undefined;

	try {
		let current: any = rawVal;
		if (/^\s*[{[]/.test(rawVal)) {
			try {
				current = JSON.parse(rawVal);
			} catch (e: any) {
				traversalError = `[Unparseable JSON: ${e.message}]`;
			}
		}
		if (!traversalError) {
			for (const seg of path) {
				current = current?.[getProp(seg)];
			}
			receivedVal = current;
		}
	} catch (e: any) {
		traversalError = `[Traversal error: ${e.message}]`;
	}

	return { receivedVal, traversalError };
}
