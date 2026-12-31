/**
 * The other automatic rule: a section needs two or more variables with the same
 * first word. Kept only to compare it with `define-config.ts`.
 */
type Camel<S extends string> = Uncapitalize<Pascal<S>>;
type Pascal<S extends string> = S extends `${infer H}_${infer T}`
	? `${Capitalize<Lowercase<H>>}${Pascal<T>}`
	: Capitalize<Lowercase<S>>;
type Shared<K, All> = K extends `${infer H}_${string}`
	? [Extract<Exclude<All, K>, `${H}_${string}`>] extends [never]
		? never
		: H
	: never;

export type SharedConfig<E> = {
	[K in keyof E as [Shared<K, keyof E>] extends [never]
		? Camel<K & string>
		: never]: E[K];
} & {
	[H in Shared<keyof E, keyof E> as Camel<H>]: {
		[K in keyof E as K extends `${H}_${infer T}` ? Camel<T> : never]: E[K];
	};
};

const camel = (s: string) =>
	s.toLowerCase().replace(/_(.)/g, (_, c) => c.toUpperCase());

export function sharedWordConfig<E extends object>(env: E): SharedConfig<E> {
	const count: Record<string, number> = {};
	const head = (name: string) =>
		name.includes("_") ? name.slice(0, name.indexOf("_")) : "";
	for (const name of Object.keys(env))
		count[head(name)] = (count[head(name)] ?? 0) + 1;
	const config: Record<string, any> = {};
	for (const [name, value] of Object.entries(env)) {
		const h = head(name);
		if (h && count[h] > 1)
			(config[camel(h)] ??= {})[camel(name.slice(h.length + 1))] = value;
		else config[camel(name)] = value;
	}
	return config as SharedConfig<E>;
}
