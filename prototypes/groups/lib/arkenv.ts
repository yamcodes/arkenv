import coreArkenv, {
	type ArkEnvConfig,
	ArkEnvError,
	type EnvSchema,
	type Infer,
	type,
} from "@arkenv/core";
import type { Type } from "arktype";

export { type };

type Key<K> = K extends `${infer Name}?` ? Name : K;
/** The keys of every branch, not only the ones all branches share. */
type KeysOf<T> = T extends unknown ? keyof T & string : never;

type GroupOptions<Keys extends string> = {
	/** Exactly what the variable names start with. Defaults to the group's key: `stripe` gives `STRIPE_`. */
	prefix?: string;
	/** Full variable names, for the ones that don't follow the pattern. The prefix isn't added. */
	names?: { [K in Keys]?: string };
};

class Group {
	constructor(
		readonly def: unknown,
		readonly options: GroupOptions<string>,
	) {}
}

/**
 * Variables that belong together. Names come from the path, so `secretKey` in
 * `stripe` reads `STRIPE_SECRET_KEY`.
 *
 * - `stripe: group({ ... })` is always required.
 * - `"stripe?": group({ ... })` is `undefined` when none of its variables is
 *   set. As soon as one is set, the group has to be valid.
 */
export function group<const T extends Record<string, unknown>>(
	def: EnvSchema<T>,
	options?: GroupOptions<Key<keyof T & string>>,
): Type<Infer<T>>;
export function group<T extends Type<any, any>>(
	def: T,
	options?: GroupOptions<KeysOf<T["infer"]>>,
): T;
export function group(
	def: unknown,
	options: GroupOptions<string> = {},
): unknown {
	return new Group(def, options);
}

/** `webhookSecret` to `WEBHOOK_SECRET`, `callbackURL` to `CALLBACK_URL`. */
const toEnvName = (key: string) =>
	key
		.replace(/([a-z\d])([A-Z])/g, "$1_$2")
		.replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
		.toUpperCase();

/** A variable of a group: its name, and where its value goes. */
type Variable = { name: string; path: string; key: string; renamed: boolean };

/** Give a group's schema the full variable names, so errors and redaction use them. */
function expand(groupKey: string, { def, options }: Group) {
	const { prefix = `${toEnvName(groupKey)}_`, names = {} } = options;
	const variables = new Map<string, Variable>();
	const nameOf = (key: string) => {
		const name = names[key] ?? `${prefix}${toEnvName(key)}`;
		const other = variables.get(name);
		if (other && other.key !== key)
			throw sameName(name, other.path, `${groupKey}.${key}`);
		variables.set(name, {
			name,
			key,
			path: `${groupKey}.${key}`,
			renamed: key in names,
		});
		return name;
	};
	const compiled: any =
		typeof def === "function" ? def : type.raw(def as object);
	const schema = compiled.branches
		.map((branch: any) =>
			branch.map((prop: any) => ({ ...prop, key: nameOf(prop.key) })),
		)
		.reduce((all: any, branch: any) => all.or(branch));
	return { schema, variables: [...variables.values()] };
}

const sameName = (name: string, a: string, b: string) =>
	new Error(
		`env.${a} and env.${b} both read ${name}. Set a name for one of them with \`names\`.`,
	);

/** Stands in for `arkenv()` from `@arkenv/core`, with support for `group()`. */
export function arkenv<const T extends Record<string, unknown>>(
	def: EnvSchema<T>,
	config: ArkEnvConfig = {},
): Infer<T> {
	const { env = process.env, emptyAsUndefined } = config;
	const isSet = (name: string) =>
		env[name] !== undefined && !(emptyAsUndefined && env[name] === "");

	const flat: Record<string, unknown> = {};
	const groups: (ReturnType<typeof expand> & {
		key: string;
		optional: boolean;
	})[] = [];
	for (const [rawKey, value] of Object.entries(
		def as Record<string, unknown>,
	)) {
		const key = rawKey.replace(/\?$/, "");
		if (value instanceof Group)
			groups.push({ key, optional: rawKey !== key, ...expand(key, value) });
		else flat[rawKey] = value;
	}

	// Two groups can share a variable, but only when one of them asks for it by name
	const owners = new Map<string, { path: string; renamed: boolean }>(
		Object.keys(flat).map((key) => {
			const name = key.replace(/\?$/, "");
			return [name, { path: name, renamed: false }];
		}),
	);
	const topLevel = new Set(owners.keys());
	for (const variable of groups.flatMap((g) => g.variables)) {
		const other = owners.get(variable.name);
		if (other && !other.renamed && !variable.renamed)
			throw sameName(variable.name, other.path, variable.path);
		owners.set(variable.name, variable);
	}

	const active = groups.flatMap((g) => {
		const trigger = g.optional
			? g.variables.find((v) => isSet(v.name))
			: undefined;
		return g.optional && !trigger ? [] : [{ ...g, trigger }];
	});

	let values: Record<string, unknown>;
	try {
		const schema = active.reduce(
			(all, g) => all.and(g.schema),
			type.raw(flat) as any,
		);
		values = coreArkenv(schema, config) as Record<string, unknown>;
	} catch (error) {
		if (!(error instanceof ArkEnvError)) throw error;
		for (const issue of error.issues) {
			for (const { variables, trigger } of active) {
				const variable = variables.find((v) => v.name === issue.path);
				if (!variable) continue;
				if (trigger && issue.code === "MISSING_VARIABLE")
					issue.message += `, needed because ${trigger.name} is set`;
				issue.message += ` → env.${variable.path}`;
				break;
			}
		}
		throw new ArkEnvError(error.issues);
	}

	const result = { ...values };
	for (const { variables } of active)
		for (const { name } of variables)
			if (!topLevel.has(name)) delete result[name];
	for (const { key, variables } of active)
		result[key] = Object.fromEntries(
			variables
				.filter((v) => v.name in values)
				.map((v) => [v.key, values[v.name]]),
		);
	return result as Infer<T>;
}

export default arkenv;
