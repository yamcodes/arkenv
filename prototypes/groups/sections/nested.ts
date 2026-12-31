// Nested objects in the normal arkenv(), written with each validator's own objects.
// - `sections`: `email: { SMTP_HOST: ... }`. A key that isn't in capitals is a section.
// - `prefix`: `SMTP_: { HOST: ... }`. A key that ends in `_` is a prefix.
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
type Mode = {
	isNested: (key: string) => boolean;
	prefixOf: (key: string) => string;
};
const modes = {
	sections: { isNested: (key) => /[a-z]/.test(key), prefixOf: () => "" },
	prefix: { isNested: (key) => key.endsWith("_"), prefixOf: (key) => key },
} satisfies Record<string, Mode>;

/** The keys of a nested object, or `undefined` for any other schema. */
function keysOf(schema: any): string[] | undefined {
	const all = (list: any[]) => {
		const keys = list.map(keysOf);
		return keys.every((k) => k)
			? [...new Set(keys.flat() as string[])]
			: undefined;
	};
	if (!schema || typeof schema === "string" || Array.isArray(schema))
		return undefined;
	if (schema.branches)
		return all(schema.branches.map((b: any) => ({ arktype: b })));
	if (schema.arktype)
		return schema.arktype.props?.length
			? schema.arktype.props.map((p: any) => p.key)
			: undefined;
	if (schema.shape) return Object.keys(schema.shape); // Zod object
	if (schema.entries) return Object.keys(schema.entries); // Valibot object
	const inner = schema.wrapped ?? schema.def?.innerType;
	if (inner) return keysOf(inner);
	const options = schema.options ?? schema.def?.options; // unions
	if (Array.isArray(options)) return all(options);
	return "~standard" in schema ? undefined : keysOf(type.raw(schema));
}

const isOptional = (key: string, value: any) =>
	key.endsWith("?") ||
	value?.type === "optional" ||
	value?.def?.type === "optional";

/** Gather each section's variables into one JSON object, which arkenv() already reads. */
function run(
	mode: Mode,
	def: Record<string, unknown>,
	env: Env,
	parse: (env: Env) => unknown,
) {
	const input: Env = { ...env };
	const found: { key: string; prefix: string; trigger?: string }[] = [];
	for (const [rawKey, value] of Object.entries(def)) {
		const key = rawKey.replace(/\?$/, "");
		const names = mode.isNested(key) ? keysOf(value) : undefined;
		// `email` itself being set still means JSON, as it does in 1.0
		if (!names || env[key] !== undefined) continue;
		const prefix = mode.prefixOf(key);
		const set = names.filter((name) => env[prefix + name] !== undefined);
		const optional = isOptional(rawKey, value);
		if (optional && !set.length) continue;
		found.push({
			key,
			prefix,
			trigger: optional ? prefix + set[0] : undefined,
		});
		input[key] = JSON.stringify(
			Object.fromEntries(set.map((name) => [name, env[prefix + name]])),
		);
	}
	try {
		return parse(input);
	} catch (error) {
		const issues = (error as ArkEnvError).issues as EnvIssue[] | undefined;
		if (!issues) throw error;
		for (const issue of issues) {
			const owner = found.find((f) => issue.path.startsWith(`${f.key}.`));
			if (!owner) continue;
			issue.path = owner.prefix + issue.path.slice(owner.key.length + 1);
			if (owner.trigger && issue.code === "MISSING_VARIABLE")
				issue.message += `, needed because ${owner.trigger} is set`;
		}
		throw new ArkEnvError(issues);
	}
}

const bindCore =
	(mode: Mode) =>
	<const T extends Record<string, unknown>>(
		def: EnvSchema<T>,
		config: ArkEnvConfig = {},
	): Infer<T> =>
		run(
			mode,
			def as Record<string, unknown>,
			config.env ?? process.env,
			(env) => coreArkenv(type.raw(def as object) as any, { ...config, env }),
		) as Infer<T>;

type Standard = <const T extends Parameters<typeof standardArkenv>[0]>(
	def: T,
	config?: { env?: Env },
) => ReturnType<typeof standardArkenv<T>>;
const bindStandard =
	(mode: Mode, parse: typeof standardArkenv): Standard =>
	(def, config = {}) =>
		run(mode, def, config.env ?? process.env, (env) =>
			parse(def, { ...config, env }),
		) as any;

const bind = (mode: Mode) => ({
	core: bindCore(mode),
	standard: bindStandard(mode, standardArkenv),
	valibot: bindStandard(mode, valibotArkenv as typeof standardArkenv),
});
export const sections = bind(modes.sections);
export const prefix = bind(modes.prefix);
