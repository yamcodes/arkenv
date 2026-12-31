/** `DB_POOL_SIZE` split at the first underscore: `["DB", "POOL_SIZE"]`. */
type Split<K extends string> = K extends `${infer Head}_${infer Tail}`
	? Head extends ""
		? never
		: Tail extends ""
			? never
			: [Head, Tail]
	: never;

type Pascal<S extends string> = S extends `${infer Head}_${infer Tail}`
	? `${Capitalize<Lowercase<Head>>}${Pascal<Tail>}`
	: Capitalize<Lowercase<S>>;
type Camel<S extends string> = Uncapitalize<Pascal<S>>;

/** Prefixes that frameworks use for values the browser may see. */
const PUBLIC = ["NEXT_PUBLIC", "NUXT_PUBLIC", "BUN_PUBLIC", "VITE"] as const;
type Public = (typeof PUBLIC)[number];

/** A prefix, and the section it goes in. `false` keeps its variables flat. */
export type Sections = Record<string, string | false>;

/** The longest listed prefix of `K` wins, as at runtime. */
type Listed<K extends string, P extends string> = {
	[X in P]: K extends `${X}_${string}` ? X : never;
}[P];
type Longest<X extends string> = {
	[A in X]: [Extract<Exclude<X, A>, `${A}_${string}`>] extends [never]
		? A
		: never;
}[X];

/** `[section, key]`, or `[never, key]` for a value at the top. */
type Place<K extends string, S extends Sections> = [
	Listed<K, (keyof S & string) | Public>,
] extends [never]
	? [Split<K>] extends [never]
		? [never, Camel<K>]
		: [Camel<Split<K>[0]>, Camel<Split<K>[1]>]
	: Longest<Listed<K, (keyof S & string) | Public>> extends infer P extends
				string
		? K extends `${P}_${infer Rest}`
			? P extends keyof S
				? S[P] extends string
					? [S[P], Camel<Rest>]
					: [never, Camel<K>]
				: ["public", Camel<Rest>]
			: never
		: never;

type SectionOf<K extends string, S extends Sections> = Place<K, S>[0];
type KeyIn<K, Section, S extends Sections> = K extends string
	? [SectionOf<K, S>] extends [never]
		? [Section] extends [never]
			? Place<K, S>[1]
			: never
		: [Section] extends [never]
			? never
			: SectionOf<K, S> extends Section
				? Place<K, S>[1]
				: never
	: never;

type Show<T> = { [K in keyof T]: T[K] } & {};
type Section<E, Name, S extends Sections> = Show<{
	[K in keyof E as KeyIn<K, Name, S>]: E[K];
}>;
type SectionNames<E, S extends Sections> = {
	[K in keyof E & string]: SectionOf<K, S>;
}[keyof E & string];
/** Sections where everything is optional can be missing as a whole. */
type OptionalNames<E, S extends Sections> = {
	[N in SectionNames<E, S>]: {} extends Section<E, N, S> ? N : never;
}[SectionNames<E, S>];

export type Config<E, S extends Sections = {}> = E extends unknown
	? Show<
			Section<E, never, S> & {
				readonly [N in Exclude<
					SectionNames<E, S>,
					OptionalNames<E, S>
				>]: Section<E, N, S>;
			} & {
				readonly [N in OptionalNames<E, S>]?: Section<E, N, S>;
			}
		>
	: never;

const camel = (name: string) =>
	name
		.toLowerCase()
		.split("_")
		.map((word, i) => (i ? word.charAt(0).toUpperCase() + word.slice(1) : word))
		.join("");

/**
 * A nested view of a flat, already validated env object. The first word is the
 * section: `DB_POOL_SIZE` is `config.db.poolSize`, and `PORT` is `config.port`.
 */
export function defineConfig<E extends object, const S extends Sections = {}>(
	env: E,
	sections: S = {} as S,
): Config<E, S> {
	const rules: Sections = {
		...Object.fromEntries(PUBLIC.map((p) => [p, "public"])),
		...sections,
	};
	const prefixes = Object.keys(rules).sort((a, b) => b.length - a.length);

	const config: Record<string, any> = {};
	const from = new Map<string, string>();
	const claim = (path: string, name: string) => {
		const other = from.get(path);
		if (other)
			throw new Error(`${other} and ${name} both map to config.${path}`);
		from.set(path, name);
	};

	for (const [name, value] of Object.entries(env)) {
		if (value === undefined) continue;
		const prefix = prefixes.find(
			(p) => name.startsWith(`${p}_`) && name.length > p.length + 1,
		);
		const cut = prefix ? prefix.length : name.indexOf("_");
		const section = prefix ? rules[prefix] : camel(name.slice(0, cut));
		if (cut < 1 || cut === name.length - 1 || section === false) {
			claim(camel(name), name);
			config[camel(name)] = value;
			continue;
		}
		const key = camel(name.slice(cut + 1));
		if (!from.has(`${section}.*`)) {
			claim(section as string, name);
			from.set(`${section}.*`, name);
			config[section as string] = {};
		}
		claim(`${section}.${key}`, name);
		config[section as string][key] = value;
	}
	return config as Config<E, S>;
}
