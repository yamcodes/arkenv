import type { Dict } from "@repo/types";
import {
	coerceBoolean,
	coerceDate,
	coerceJson,
	coerceNumber,
	parseJson,
} from "./morphs";

/**
 * Remove keys with empty string values from an environment record.
 *
 * When a key is set to `""` (e.g. `PORT=` in a `.env` file), deleting it
 * allows the validator to treat it as missing so that defaults apply.
 *
 * @param env The environment variables record
 * @returns A new record with empty string keys removed
 */
export const stripEmptyStrings = (env: Dict<string>): Dict<string> => {
	return Object.fromEntries(
		Object.entries(env).filter(([, value]) => value !== ""),
	);
};

/**
 * Format to use for array parsing.
 */
type ArrayFormat = "comma" | "json";

/**
 * Internal representation of a JSON Schema node for coercion traversal.
 */
type JsonSchemaNode = {
	type?: string | string[];
	const?: unknown;
	enum?: unknown[];
	format?: string;
	properties?: Record<string, JsonSchemaNode>;
	additionalProperties?: JsonSchemaNode | boolean;
	items?: JsonSchemaNode | JsonSchemaNode[] | boolean;
	prefixItems?: JsonSchemaNode[];
	anyOf?: JsonSchemaNode[];
	allOf?: JsonSchemaNode[];
	oneOf?: JsonSchemaNode[];
	not?: unknown;
};

/**
 * A schema for a value, and whether to keep a string that the value's schemas
 * already accept.
 *
 * At the top level every value is a string, so `"1"` becomes a number even if
 * the schema also accepts strings. Keys that an object doesn't declare, tuple
 * items and types written as a list keep it instead.
 */
type Entry = [node: JsonSchemaNode, keepStrings: boolean];

/** Check a type that can also be a list, such as `["number", "null"]`. */
const hasType = (node: JsonSchemaNode, type: string) =>
	`${node.type}`.includes(type);

const getLiterals = (node: JsonSchemaNode) =>
	node.enum ?? (node.const === undefined ? [] : [node.const]);

const getBranches = (node: JsonSchemaNode) =>
	[node.anyOf, node.allOf, node.oneOf].flatMap((branches) => branches ?? []);

/** Get the schema of a key. `hasOwn` skips inherited ones, like `constructor`. */
const getDeclared = ({ properties }: JsonSchemaNode, key: string) =>
	properties && Object.hasOwn(properties, key) && properties[key];

const coercePrimitive = (value: unknown) => coerceBoolean(coerceNumber(value));

/**
 * Check whether a schema accepts strings that coercion would convert.
 *
 * @param node The JSON Schema node to check
 * @returns `true` also when the schema doesn't say what it accepts
 */
const acceptsString = (node: JsonSchemaNode): boolean => {
	const literals = getLiterals(node);
	const branches = getBranches(node);
	if (literals.length) {
		return literals.some((v) => coerceJson(coercePrimitive(v)) !== v);
	}
	return branches.length
		? branches.some(acceptsString)
		: !node.not && /string|undefined/.test(node.type as string);
};

/**
 * List a schema and every branch of its unions and intersections.
 *
 * @param entry The schema to expand
 * @returns The schema, followed by its branches
 */
const expand = ([node, keepStrings]: Entry): Entry[] => [
	[node, keepStrings || Array.isArray(node.type)],
	...getBranches(node).flatMap((branch) => expand([branch, keepStrings])),
];

/**
 * Convert a value to the types that all its schemas describe.
 *
 * @param entries The schemas of the value
 * @param input The value to convert
 * @param arrayFormat The format to use for array parsing
 * @returns The value itself if nothing changes, or a converted copy
 */
const coerceWith = (
	entries: Entry[],
	input: unknown,
	arrayFormat: ArrayFormat | undefined,
): unknown => {
	const isAccepted = entries.some(([node]) => acceptsString(node));
	const nodes = entries.flatMap(expand);
	let value: any = input;

	if (
		nodes.some(([node]) => node.type === "date") &&
		nodes.some(([node]) => node.format === "date-time")
	) {
		value = coerceDate(value);
	}

	let isConverted = false;
	for (const [node, keepStrings] of nodes) {
		if (isAccepted && keepStrings) continue;

		// Once is enough. After a list is split, another branch's number type must
		// not convert its items
		if (
			!isConverted &&
			/number|integer|boolean/.test(
				[node.type, ...getLiterals(node).map((v) => typeof v)].join(),
			)
		) {
			isConverted = true;
			value = Array.isArray(value)
				? value.map(coercePrimitive)
				: coercePrimitive(value);
		}
		// An object with no declared keys, like a record, gives way to a string
		if (
			hasType(node, "object") &&
			(!isAccepted || Object.entries(node.properties ?? {}).length)
		) {
			value = coerceJson(value);
		}
		if (hasType(node, "array") && typeof value === "string") {
			value =
				arrayFormat === "json"
					? parseJson(value)
					: value.trim()
						? value.split(",").map((s) => s.trim())
						: [];
		}
	}

	if (Object(value) !== value) return value;

	const isArray = Array.isArray(value);
	let result = value;
	for (const [key, child] of Object.entries<any>(value)) {
		const isDeclared = nodes.some(([node]) => getDeclared(node, key));
		const schemas = nodes.flatMap(([node, keepStrings]): Entry[] => {
			const { items } = node;
			const tupleItem = node.prefixItems?.[+key];
			const declared = getDeclared(node, key);
			// For a key that another schema declares, this only says if strings are
			// accepted
			const rest = (node.additionalProperties ??
				(!isDeclared && {})) as JsonSchemaNode;
			const schema = isArray
				? (tupleItem ?? (Array.isArray(items) ? items[+key] : items))
				: declared ||
					(hasType(node, "object") &&
						(!isDeclared || acceptsString(rest)) &&
						rest);
			// A tuple item is converted like the rest of the list, if it has one
			const isStrict = isArray
				? tupleItem && acceptsString((items || {}) as JsonSchemaNode)
				: !declared;
			return schema
				? [[schema as JsonSchemaNode, keepStrings || !!isStrict]]
				: [];
		});
		const item = coerceWith(schemas, child, arrayFormat);
		if (item === child) continue;
		// Copy only when a value changes
		if (result === value) result = isArray ? [...value] : { ...value };
		result[key] = item;
	}
	return result;
};

/**
 * Convert the strings in a value to the types that its JSON Schema describes.
 *
 * Numbers, booleans, lists and objects are converted. Date strings stay
 * strings, unless they share a union with the `date` type, which isn't in JSON
 * Schema. `@arkenv/core` writes it for ArkType's `Date`.
 *
 * @param schema The JSON Schema of the value
 * @param value The value to convert
 * @param arrayFormat The format to use for array parsing, `comma` by default
 * @returns The value itself if nothing changes, or a converted copy
 */
export const applyCoercion = <T = unknown>(
	schema: unknown,
	value: T,
	arrayFormat?: ArrayFormat,
): T =>
	coerceWith([[schema as JsonSchemaNode, false]], value, arrayFormat) as T;
