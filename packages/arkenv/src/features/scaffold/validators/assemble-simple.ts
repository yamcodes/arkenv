import { getCodegenConfig } from "@/features/scaffold/frameworks/codegen-config";
import { assembleCodegenTemplate } from "@/features/scaffold/frameworks/layouts";
import { getPresetKeys, PRESETS } from "@/features/scaffold/presets";
import type { ScaffoldContext } from "@/features/scaffold/scaffold-context";
import type { Dialect } from "./dialects";

/**
 * Default field lines for a framework that has no codegen layout.
 *
 * @param dialect Validator dialect
 * @param clientPrefix Framework client prefix (empty for vanilla)
 * @returns Joined field lines
 */
function getDefaultFields(dialect: Dialect, clientPrefix: string): string {
	if (!clientPrefix) return dialect.defaultVanillaFields;
	const { serverFields, clientFields, sharedFields } =
		dialect.getDefaultFrameworkFields(clientPrefix);
	return [...serverFields, ...clientFields, ...sharedFields].join("\n");
}

/**
 * Assemble a single-file env schema template for the active framework.
 *
 * Frameworks/layout assemblers own structure; the dialect supplies field lines
 * and imports only. Hosting-preset keys are merged in without replacing
 * framework defaults when no explicit env keys were provided.
 *
 * @param dialect Validator dialect
 * @param keys Environment variable keys (empty uses the framework defaults)
 * @param context Shared scaffold context
 * @returns Template source with trailing newline
 */
export function assembleSimpleFromDialect(
	dialect: Dialect,
	keys: string[],
	context: ScaffoldContext,
): string {
	const presetKeys = getPresetKeys(
		context.hostPreset ?? "none",
		context.clientPrefix,
	);

	const codegenConfig = getCodegenConfig(context.framework);
	if (codegenConfig) {
		const combinedKeys =
			keys.length > 0
				? Array.from(new Set([...keys, ...presetKeys]))
				: undefined;
		return `${assembleCodegenTemplate({
			...(combinedKeys !== undefined ? { envKeys: combinedKeys } : {}),
			dialect,
			validator: context.validator,
			config: codegenConfig,
			...(context.nextjsImportPath !== undefined && {
				importPath: context.nextjsImportPath,
			}),
			disableCodegen: context.disableCodegen,
			...(context.hostPreset !== undefined && {
				hostPreset: context.hostPreset,
			}),
		})}\n`;
	}

	let schemaFields: string;
	if (
		context.hostPreset &&
		context.hostPreset !== "none" &&
		presetKeys.length > 0
	) {
		const presetLabel =
			PRESETS[context.hostPreset]?.label ?? context.hostPreset;
		const presetComment = `\t\t// ${presetLabel} environment variables`;
		const presetFields = dialect.formatSimpleSchemaFields(
			presetKeys,
			context.clientPrefix,
			context.hostPreset,
		);
		const presetBlock = `${presetComment}\n${presetFields}`;
		const userFields =
			keys.length > 0
				? dialect.formatSimpleSchemaFields(
						keys.filter((k) => !presetKeys.includes(k)),
						context.clientPrefix,
					)
				: getDefaultFields(dialect, context.clientPrefix);
		schemaFields = userFields ? `${userFields}\n\n${presetBlock}` : presetBlock;
	} else if (keys.length > 0) {
		schemaFields = dialect.formatSimpleSchemaFields(
			keys,
			context.clientPrefix,
			context.hostPreset,
		);
	} else {
		schemaFields = getDefaultFields(dialect, context.clientPrefix);
	}

	return `${dialect.assembleVanilla(schemaFields)}\n`;
}
