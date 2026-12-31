// Candidate A: one arkenv() call per section, with full names
import coreArkenv, {
	type ArkEnvConfig,
	type EnvSchema,
	type Infer,
	type,
} from "@arkenv/core";
import standardArkenv from "@arkenv/standard";
import valibotArkenv from "@arkenv/standard/valibot";

type Env = Record<string, string | undefined>;
const anySet = (names: string[], env: Env) =>
	names.some((name) => env[name.replace(/\?$/, "")] !== undefined);

/** Stands in for `arkenv(schema, { allOrNone: true })` from `@arkenv/core`. */
export function core<const T extends Record<string, unknown>>(
	def: EnvSchema<T>,
	config: ArkEnvConfig = {},
): Infer<T> | undefined {
	return anySet(Object.keys(def as object), config.env ?? process.env)
		? (coreArkenv(type.raw(def as object) as any, config) as Infer<T>)
		: undefined;
}

const bind =
	(parse: typeof standardArkenv): AllOrNone =>
	(def, config = {}) =>
		anySet(Object.keys(def), config.env ?? process.env)
			? parse(def, config)
			: undefined;

type AllOrNone = <const T extends Parameters<typeof standardArkenv>[0]>(
	def: T,
	config?: { env?: Env },
) => ReturnType<typeof standardArkenv<T>> | undefined;

/** The same for `@arkenv/standard` (Zod) and `@arkenv/standard/valibot`. */
export const standard = bind(standardArkenv);
export const valibot = bind(valibotArkenv as typeof standardArkenv);
