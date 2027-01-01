import { getSchemaKeys } from "@repo/utils";

/**
 * One declared environment variable extracted from a captured `arkenv()` schema.
 */
export type DeclaredSchemaKey = {
	/**
	 * Environment variable name, without a trailing ArkType `?` optional marker
	 */
	name: string;
	/**
	 * Per-key schema or validator from the definition object
	 */
	schema: unknown;
	/**
	 * Whether a default is detectable on this key.
	 *
	 * Best-effort / advisory only (ArkType DSL/`json.default`, Zod
	 * `_def.defaultValue` / `type: "default"`, Valibot own `default` /
	 * `fallback`). Unknown Standard Schema vendors report `false`. Consumers such
	 * as `arkenv check --verify-example` must still verify the key when this is `false` — never
	 * omit a declared key because the sniffer missed a default.
	 */
	hasDefault: boolean;
};

type CompiledKeyEntry = {
	key?: string;
	value?: unknown;
	default?: unknown;
};

type CompiledObject = {
	domain?: string;
	required?: unknown;
	optional?: unknown;
	index?: unknown;
};

/** Own-key check compatible with es2020 (no `Object.hasOwn`) and noPrototypeBuiltins. */
function hasOwn(object: object, key: string): boolean {
	return Object.keys(object).includes(key);
}

/**
 * Detect whether a per-key schema declares a default.
 *
 * @param schema The per-key schema or validator
 * @returns `true` when a default is detectable
 */
export function schemaHasDefault(schema: unknown): boolean {
	if (typeof schema === "string") {
		return /=\s*\S/.test(schema);
	}
	if (!schema || typeof schema !== "object") {
		return false;
	}

	const value = schema as Record<string, unknown>;
	if (hasOwn(value, "default") || hasOwn(value, "fallback")) {
		return true;
	}

	const def = value._def;
	if (def && typeof def === "object") {
		const inner = def as Record<string, unknown>;
		if (
			"defaultValue" in inner ||
			inner.typeName === "ZodDefault" ||
			inner.type === "default"
		) {
			return true;
		}
		if ("innerType" in inner) {
			return schemaHasDefault(inner.innerType);
		}
	}

	return false;
}

/**
 * Strip a trailing ArkType optional marker from a schema key.
 *
 * @param key Raw object key from the schema definition
 * @returns The environment variable name
 */
export function declaredKeyName(key: string): string {
	return key.endsWith("?") ? key.slice(0, -1) : key;
}

/**
 * Push compiled ArkType `json.required` / `json.optional` entries as per-key metadata.
 *
 * @param entries Compiled key descriptors (array or map)
 * @param keys Accumulated declared keys
 */
function pushCompiledEntries(
	entries: unknown,
	keys: DeclaredSchemaKey[],
): void {
	if (!entries) {
		return;
	}
	if (Array.isArray(entries)) {
		for (const entry of entries) {
			if (Array.isArray(entry) && typeof entry[0] === "string") {
				keys.push({
					name: entry[0],
					schema: entry[1],
					hasDefault: false,
				});
				continue;
			}
			if (entry && typeof entry === "object") {
				const compiled = entry as CompiledKeyEntry;
				const name = compiled.key;
				if (typeof name !== "string") {
					continue;
				}
				const perKeySchema = "value" in compiled ? compiled.value : undefined;
				keys.push({
					name,
					schema: perKeySchema,
					hasDefault: hasOwn(compiled, "default"),
				});
			}
		}
		return;
	}
	if (typeof entries === "object") {
		for (const [name, value] of Object.entries(
			entries as Record<string, unknown>,
		)) {
			const inner =
				value && typeof value === "object"
					? (value as CompiledKeyEntry)
					: undefined;
			const perKeySchema = inner && "value" in inner ? inner.value : value;
			keys.push({
				name,
				schema: perKeySchema,
				hasDefault: Boolean(inner && hasOwn(inner, "default")),
			});
		}
	}
}

/**
 * List the branches in compiled ArkType json. A union is an array with one
 * entry per branch. A schema with `.pipe()` stands for its input, which
 * ArkType 2 keeps in `in` and ArkType 3 in the first entry of `morphs`.
 *
 * @param json The `json` of a compiled ArkType schema
 * @returns Every branch, without pipes
 */
function compiledBranches(json: unknown): unknown[] {
	if (Array.isArray(json)) {
		return json.flatMap(compiledBranches);
	}
	const { in: input, morphs } = (json ?? {}) as {
		in?: unknown;
		morphs?: unknown;
	};
	return Array.isArray(morphs) ? compiledBranches(input ?? morphs[0]) : [json];
}

/**
 * Read the object schemas in compiled ArkType json.
 *
 * @param json The `json` of a compiled ArkType schema
 * @returns Every branch, or `undefined` when the keys of one can't be read
 */
function compiledObjects(json: unknown): CompiledObject[] | undefined {
	const branches = compiledBranches(json);
	const objects = branches.filter((branch): branch is CompiledObject => {
		if (!branch || typeof branch !== "object") {
			return false;
		}
		const { domain, required, optional, index } = branch as CompiledObject;
		return (
			required !== undefined ||
			optional !== undefined ||
			(domain === "object" && index === undefined)
		);
	});
	return objects.length > 0 && objects.length === branches.length
		? objects
		: undefined;
}

/**
 * Collect the keys of every branch. A key in several branches is listed once,
 * with the schema of the first one.
 *
 * @param objects Branches of a compiled ArkType schema
 * @returns Declared keys in first-seen order
 */
function compiledKeys(objects: CompiledObject[]): DeclaredSchemaKey[] {
	const entries: DeclaredSchemaKey[] = [];
	for (const { required, optional } of objects) {
		pushCompiledEntries(required, entries);
		pushCompiledEntries(optional, entries);
	}
	const byName = new Map<string, DeclaredSchemaKey>();
	for (const entry of entries) {
		const seen = byName.get(entry.name);
		if (seen) {
			seen.hasDefault ||= entry.hasDefault;
		} else {
			byName.set(entry.name, entry);
		}
	}
	return [...byName.values()];
}

/**
 * Result of extracting declared keys from captured `arkenv()` definitions.
 *
 * `extractable: false` means at least one captured value was not a readable
 * static map — callers must fail closed rather than treat that as `arkenv({})`.
 */
export type DeclaredKeysResult =
	| {
			extractable: true;
			keys: DeclaredSchemaKey[];
			schema: Record<string, unknown>;
	  }
	| {
			extractable: false;
	  };

/**
 * Report whether a captured definition is an honest empty schema map.
 *
 * @param definition A value recorded by schema capture
 * @returns `true` when the definition is a plain empty object
 */
function isHonestEmptySchema(definition: unknown): boolean {
	return (
		typeof definition === "object" &&
		definition !== null &&
		!Array.isArray(definition) &&
		Object.keys(definition as object).length === 0
	);
}

/**
 * Convert captured `arkenv()` definitions into ordered key metadata.
 *
 * An empty captured object (`arkenv({})`) yields `keys: []` — that is a valid
 * empty schema, not a load failure. Non-object or otherwise unreadable
 * definitions are not skipped: the result is `extractable: false`.
 *
 * @param definitions Schema objects recorded during capture
 * @returns Ordered keys when every definition is extractable, otherwise failure
 */
export function declaredKeysFromDefinitions(
	definitions: unknown[],
): DeclaredKeysResult {
	const keys: DeclaredSchemaKey[] = [];
	const schema: Record<string, unknown> = {};

	for (const definition of definitions) {
		if (
			!definition ||
			(typeof definition !== "object" && typeof definition !== "function")
		) {
			return { extractable: false };
		}

		const record = definition as Record<string, unknown>;
		const jsonRaw = record.json;
		const json =
			typeof jsonRaw === "function" ? (jsonRaw as () => unknown)() : jsonRaw;

		const objects = compiledObjects(json);
		const compiled = objects ? compiledKeys(objects) : [];
		// A plain map can have a variable named `json`, so without keys only a
		// compiled schema, which is a function, counts as empty.
		if (
			compiled.length > 0 ||
			(objects !== undefined && typeof definition === "function")
		) {
			for (const key of compiled) {
				keys.push(key);
				schema[key.name] = key.schema;
			}
			continue;
		}

		// The own properties of a compiled ArkType schema are internals.
		if (typeof definition === "function") {
			return { extractable: false };
		}

		const compiledNames = json ? getSchemaKeys(definition) : [];
		if (compiledNames.length > 0) {
			for (const name of compiledNames) {
				keys.push({ name, schema: undefined, hasDefault: false });
				schema[name] = undefined;
			}
			continue;
		}

		if (isHonestEmptySchema(definition)) {
			continue;
		}

		const ownKeys = Object.keys(record);
		if (ownKeys.length === 0) {
			return { extractable: false };
		}

		for (const [rawKey, value] of Object.entries(record)) {
			const name = declaredKeyName(rawKey);
			keys.push({
				name,
				schema: value,
				hasDefault: schemaHasDefault(value),
			});
			schema[name] = value;
		}
	}

	return { extractable: true, keys, schema };
}
