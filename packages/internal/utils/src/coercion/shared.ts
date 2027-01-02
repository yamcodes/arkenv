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
	const result: Dict<string> = {};
	for (const key in env) {
		const value = env[key];
		if (value !== "") {
			result[key] = value;
		}
	}
	return result;
};

/**
 * A marker used in the coercion path to indicate that the target
 * is the *elements* of an array, rather than the array property itself.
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
 * Find all paths in a JSON Schema that require coercion.
 *
 * Prioritize "number", "integer", "boolean", "array", and "object" types.
 * Date strings stay strings, unless they share a union with the `date` type,
 * which isn't in JSON Schema. `@arkenv/core` writes it for ArkType's `Date`.
 *
 * @param node The JSON Schema node to traverse
 * @param path The current path segments in the schema tree
 * @returns An array of coercion targets containing their path and type
 */
export const findCoercionPaths = (
	node: unknown,
	path: string[] = [],
): CoercionTarget[] => {
	const results: CoercionTarget[] = [];
	if (!node || typeof node !== "object" || Array.isArray(node)) return results;

	const n = node as JsonSchemaNode;
	const { type } = n;
	const add = (type: CoercionTarget["type"]) => results.push({ path, type });
	const visit = (child: unknown, ...keys: string[]) =>
		results.push(...findCoercionPaths(child, [...path, ...keys]));

	if (
		[n.const, ...(n.enum ?? [])].some((v) => /number|boolean/.test(typeof v)) ||
		/^(number|integer|boolean)$/.test(type as string)
	) {
		add("primitive");
	}

	if (type === "object") {
		const properties = Object.entries(n.properties ?? {});
		if (properties.length > 0) {
			add("object");
			for (const [key, child] of properties) visit(child, key);
		}
	} else if (type === "array") {
		add("array");
		if (Array.isArray(n.items)) {
			n.items.forEach((item, index) => {
				visit(item, String(index));
			});
		} else visit(n.items, ARRAY_ITEM_MARKER);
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

		// Copy only when a value changes
		let next = current;
		for (const k of keys) {
			if (!Object.hasOwn(current, k)) continue;
			const value = updateAtPath(current[k], rest, type);
			if (value !== current[k]) {
				if (next === current) next = isArray ? [...current] : { ...current };
				next[k] = value;
			}
		}
		return next;
	};

	let result = data;
	// Parents first, so that a list or object is parsed before its items
	for (const t of [...targets].sort((a, b) => a.path.length - b.path.length)) {
		result = updateAtPath(result, t.path, t.type);
	}
	return result;
};
