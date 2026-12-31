// `env.ts` stays exactly as it is. An option names the prefixes that are all or none.
import coreArkenv, {
	type ArkEnvConfig,
	ArkEnvError,
	type EnvSchema,
	type Infer,
	type,
} from "@arkenv/core";
import type { EnvIssue } from "@arkenv/core/issues";
import standardArkenv from "@arkenv/standard";
import valibotArkenv from "@arkenv/standard/valibot";

type Env = Record<string, string | undefined>;

/** `SMTP_` for `SMTP_HOST`, and both `AWS_` and `AWS_S3_` for `AWS_S3_BUCKET`. */
type PrefixOf<
	K,
	Before extends string = "",
> = K extends `${infer Head}_${infer Tail}`
	? `${Before}${Head}_` | PrefixOf<Tail, `${Before}${Head}_`>
	: never;

/** Variables of a section are `undefined` when the section isn't set. */
export type Loose<Out, P extends string> = {
	[K in keyof Out]: K extends `${P}${string}` ? Out[K] | undefined : Out[K];
};

/** One check of a section's variable narrows the others. Doubles in size per section. */
export type Narrowing<Out, P extends string> = {
	[K in keyof Out as K extends `${P}${string}` ? never : K]: Out[K];
} & Sections<Out, P>;
type Sections<Out, P extends string> = (
	P extends unknown
		? (section: AllOrNone<Section<Out, P>>) => void
		: never
) extends (section: infer All) => void
	? All
	: never;
type Section<Out, P extends string> = {
	[K in keyof Out as K extends `${P}${string}` ? K : never]: Out[K];
};
type AllOrNone<T> = T | { [K in keyof T]?: undefined };

function run(
	def: Record<string, unknown>,
	prefixes: readonly string[],
	env: Env,
	parse: (def: any) => unknown,
) {
	const active = { ...def };
	const triggers: [prefix: string, name: string][] = [];
	for (const prefix of prefixes) {
		const keys = Object.keys(def).filter((key) => key.startsWith(prefix));
		const set = keys
			.map((key) => key.replace(/\?$/, ""))
			.find((name) => env[name] !== undefined);
		if (set) triggers.push([prefix, set]);
		else for (const key of keys) delete active[key];
	}
	try {
		return parse(active);
	} catch (error) {
		const issues = (error as ArkEnvError).issues as EnvIssue[] | undefined;
		if (!issues) throw error;
		for (const issue of issues) {
			const trigger = triggers.find(([prefix]) =>
				issue.path.startsWith(prefix),
			);
			if (trigger && issue.code === "MISSING_VARIABLE")
				issue.message += `, needed because ${trigger[1]} is set`;
		}
		throw new ArkEnvError(issues);
	}
}

/** Stands in for `arkenv()` from `@arkenv/core`, with an `allOrNone` option. */
export function arkenv<
	const T extends Record<string, unknown>,
	const P extends PrefixOf<keyof T> = never,
>(
	def: EnvSchema<T>,
	config: ArkEnvConfig & { allOrNone?: readonly P[] } = {},
): Narrowing<Infer<T>, P> {
	const { allOrNone = [], ...rest } = config;
	return run(
		def as Record<string, unknown>,
		allOrNone,
		rest.env ?? process.env,
		(active) => coreArkenv(type.raw(active) as any, rest),
	) as Narrowing<Infer<T>, P>;
}

type StandardArkenv = <
	const T extends Parameters<typeof standardArkenv>[0],
	const P extends PrefixOf<keyof T> = never,
>(
	def: T,
	config?: { env?: Env; allOrNone?: readonly P[] },
) => Narrowing<ReturnType<typeof standardArkenv<T>>, P>;
const bind =
	(parse: typeof standardArkenv): StandardArkenv =>
	(def, { allOrNone = [], ...rest } = {}) =>
		run(def, allOrNone, rest.env ?? process.env, (active) =>
			parse(active, rest),
		) as any;

/** The same for `@arkenv/standard` (Zod) and `@arkenv/standard/valibot`. */
export const standard = bind(standardArkenv);
export const valibot = bind(valibotArkenv as typeof standardArkenv);
export default arkenv;
