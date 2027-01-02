import type { Dict } from "@repo/types";
import { coerceBoolean, coerceDate, coerceJson, coerceNumber } from "./morphs";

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
export const ARRAY_ITEM_MARKER = "*";

/**
 * @internal
 * Information about a path in the schema that requires coercion.
 */
export type CoercionTarget = {
	path: string[];
	type: "primitive" | "array" | "object" | "date";
};

/**
 * Options for coercion behavior.
 */
export type CoerceOptions = {
	/**
	 * format to use for array parsing
	 * @default "comma"
	 */
	arrayFormat?: "comma" | "json";
};

/**
 * Internal representation of a JSON Schema node for coercion traversal.
 */
type JsonSchemaNode = {
	type?: string | string[];
	const?: unknown;
	enum?: unknown[];
	format?: string;
	properties?: Record<string, unknown>;
	items?: unknown | unknown[];
	anyOf?: unknown[];
	allOf?: unknown[];
	oneOf?: unknown[];
};

/**
 * A schema for a value, and whether to keep a string that the value's schemas
 * already accept.
 *
 * Prioritize "number", "integer", "boolean", "array", and "object" types.
 * Date strings stay strings, unless they share a union with the `date` type,
 * which isn't in JSON Schema. `@arkenv/core` writes it for ArkType's `Date`.
 *
 * @param node The JSON Schema node to traverse
 * @param path The current path segments in the schema tree
 * @returns An array of coercion targets containing their path and type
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
		: !node.not && /string|undefined/.test(`${node.type}`);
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
		[n.const, ...(n.enum ?? [])].some((v) => /number|boolean/.test(typeof v)) ||
		/^(number|integer|boolean)$/.test(type as string)
	) {
		value = coerceDate(value);
	}

	for (const [node, keepStrings] of nodes) {
		if (isAccepted && keepStrings) continue;

		if (
			/number|integer|boolean/.test(
				`${[node.type, ...getLiterals(node).map((v) => typeof v)]}`,
			)
		) {
			value = Array.isArray(value)
				? value.map(coercePrimitive)
				: coercePrimitive(value);
		}
		// An object with no declared keys, like a record, gives way to a string
		if (
			hasType(node, "object") &&
			(!isAccepted || Object.keys(node.properties ?? {}).length)
		) {
			value = coerceJson(value);
		}
		if (hasType(node, "array") && typeof value === "string") {
			if (arrayFormat === "json") value = parseJson(value);
			else value = value.trim() ? value.split(",").map((s) => s.trim()) : [];
		}
	}

	const branches = n.anyOf as JsonSchemaNode[] | undefined;
	if (
		branches?.some((branch) => branch.type === "date") &&
		branches.some((branch) => branch.format === "date-time")
	) {
		add("date");
	}

	for (const branch of [n.anyOf, n.allOf, n.oneOf].flat()) visit(branch);

	const seen = new Set<string>();
	return results.filter((t) => {
		const key = JSON.stringify(t);
		return !seen.has(key) && seen.add(key);
	});
};

/**
 * Apply coercion to a data object based on identified paths.
 *
 * @param data The input environment data object to coerce
 * @param targets The coercion targets mapping paths to types
 * @param options The coercion options, including array parsing format
 * @returns The coerced data object
 */
export const applyCoercion = <T = unknown>(
	data: T,
	targets: CoercionTarget[],
	options: CoerceOptions = {},
): T => {
	const { arrayFormat } = options;

	const coerceValue = (val: unknown, type: CoercionTarget["type"]): unknown => {
		if (type === "array") {
			if (typeof val !== "string") return val;
			if (arrayFormat !== "json") {
				return val.trim() ? val.split(",").map((s) => s.trim()) : [];
			}
			try {
				return JSON.parse(val);
			} catch {
				return val;
			}
		}
		// Each helper returns a value it can't convert unchanged
		if (type === "object") return coerceJson(val);
		if (type === "date") return coerceDate(val);
		const coercePrimitive = (item: unknown) =>
			coerceBoolean(coerceNumber(item));
		return Array.isArray(val) ? val.map(coercePrimitive) : coercePrimitive(val);
	};

	const updateAtPath = (
		current: any,
		path: string[],
		type: CoercionTarget["type"],
	): any => {
		if (path.length === 0) {
			return coerceValue(current, type);
		}
		if (!current || typeof current !== "object") {
			return current;
		}

		const [key, ...rest] = path;
		const isArray = Array.isArray(current);
		const keys =
			isArray && key === ARRAY_ITEM_MARKER ? Object.keys(current) : [key];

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
				? tupleItem && (!items || acceptsString(items as JsonSchemaNode))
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
