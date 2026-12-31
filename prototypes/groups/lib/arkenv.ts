import coreArkenv, {
	type ArkEnvConfig,
	ArkEnvError,
	type EnvSchema,
	type Infer,
	type,
} from "@arkenv/core";
import type { Type } from "arktype";

export { type };

const groups = new WeakSet<object>();

/**
 * Variables that belong together. In `arkenv()`, the key is only what you call
 * the group. The variables keep their own names.
 *
 * - `stripe: group({ ... })` is always required.
 * - `"stripe?": group({ ... })` is `undefined` when none of its variables is
 *   set. As soon as one is set, the group has to be valid.
 */
export function group<const T extends Record<string, unknown>>(
	def: EnvSchema<T>,
): Type<Infer<T>>;
export function group<T extends Type<any, any>>(def: T): T;
export function group(def: unknown): unknown {
	const schema = typeof def === "function" ? def : type.raw(def as object);
	groups.add(schema as object);
	return schema;
}

/** The names of all variables in a group, from every branch of an `.or()`. */
const namesIn = (schema: any): string[] => [
	...new Set<string>(
		schema.branches.flatMap((branch: any) =>
			branch.props.map((p: any) => p.key),
		),
	),
];

/** Stands in for `arkenv()` from `@arkenv/core`, with support for `group()`. */
export function arkenv<const T extends Record<string, unknown>>(
	def: EnvSchema<T>,
	config: ArkEnvConfig = {},
): Infer<T> {
	const { env = process.env, emptyAsUndefined } = config;
	const flat: Record<string, unknown> = {};
	const found: {
		key: string;
		names: string[];
		schema: any;
		trigger?: string;
	}[] = [];

	for (const [rawKey, value] of Object.entries(
		def as Record<string, unknown>,
	)) {
		if (typeof value !== "function" || !groups.has(value)) {
			flat[rawKey] = value;
			continue;
		}
		const names = namesIn(value);
		const isOptional = rawKey.endsWith("?");
		const trigger = isOptional
			? names.find(
					(n) => env[n] !== undefined && !(emptyAsUndefined && env[n] === ""),
				)
			: undefined;
		if (isOptional && !trigger) continue;
		found.push({
			key: rawKey.replace(/\?$/, ""),
			names,
			schema: value,
			trigger,
		});
	}

	const schema = found.reduce(
		(all, g) => all.and(g.schema),
		type.raw(flat) as any,
	);
	let values: Record<string, unknown>;
	try {
		values = coreArkenv(schema, config) as Record<string, unknown>;
	} catch (error) {
		if (!(error instanceof ArkEnvError)) throw error;
		for (const issue of error.issues) {
			const owner = found.find(
				(g) => g.trigger && g.names.includes(issue.path),
			);
			if (owner && issue.code === "MISSING_VARIABLE")
				issue.message += `, needed because ${owner.trigger} is set`;
		}
		throw new ArkEnvError(error.issues);
	}

	const result = { ...values };
	for (const { names } of found)
		for (const name of names) if (!isTopLevel(flat, name)) delete result[name];
	for (const { key, names } of found)
		result[key] = Object.fromEntries(
			names
				.filter((name) => name in values)
				.map((name) => [name, values[name]]),
		);
	return result as Infer<T>;
}

const isTopLevel = (flat: Record<string, unknown>, name: string) =>
	name in flat || `${name}?` in flat;

export default arkenv;
