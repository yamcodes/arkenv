import path from "node:path";
import { ERROR_CODES } from "@/shared/errors";
import type { MissingBunPlugin } from "@/shared/ports";
import { type Diagnostic, sanitizeSecretText } from "@/shared/protocol";
import { integrationEntry } from "./engine";

/** Frameworks whose config file init edits. */
export type ConfigFramework = "vite" | "rsbuild" | "nextjs" | "nuxt";

type ManualEdit = {
	name: string;
	/** File to create or edit when the project has no config file yet. */
	defaultFile: string;
	plugin: string;
	/** The edit init could not make, without the file name. */
	edit: string;
};

/**
 * Describe the config edit that registers ArkEnv in a framework.
 *
 * @param framework Framework whose config needs the edit
 * @param standard Whether Zod or Valibot was selected
 * @param disableCodegen Whether Next.js codegen is off
 * @returns The package entry and the edit to make by hand
 */
function describeEdit(
	framework: ConfigFramework,
	standard: boolean,
	disableCodegen?: boolean,
): ManualEdit {
	switch (framework) {
		case "vite": {
			const plugin = integrationEntry("@arkenv/vite-plugin", standard);
			return {
				name: "Vite",
				defaultFile: "vite.config.ts",
				plugin,
				edit: `Add \`import arkenvPlugin from "${plugin}"\` and put \`arkenvPlugin()\` in \`plugins\``,
			};
		}
		case "rsbuild": {
			const plugin = integrationEntry("@arkenv/rsbuild-plugin", standard);
			return {
				name: "Rsbuild",
				defaultFile: "rsbuild.config.ts",
				plugin,
				edit: `Add \`import { arkenvPlugin } from "${plugin}"\` and put \`arkenvPlugin()\` in \`plugins\``,
			};
		}
		case "nextjs": {
			const plugin = integrationEntry("@arkenv/nextjs", standard, "config");
			const args = disableCodegen
				? "nextConfig, { codegen: false }"
				: "nextConfig";
			return {
				name: "Next.js",
				defaultFile: "next.config.ts",
				plugin,
				edit: `Import \`withArkEnv\` from "${plugin}" and export \`withArkEnv(${args})\``,
			};
		}
		case "nuxt": {
			const plugin = integrationEntry("@arkenv/nuxt", standard, "module");
			return {
				name: "Nuxt",
				defaultFile: "nuxt.config.ts",
				plugin,
				edit: `Add "${plugin}" to \`modules\``,
			};
		}
	}
}

/**
 * Write a path the way agents expect it: relative to the project, with
 * forward slashes on every platform.
 */
function projectPath(cwd: string, file: string): string {
	return path.relative(cwd, file).split(path.sep).join("/");
}

/**
 * Build the diagnostic for a framework config that init could not edit.
 *
 * @param options.framework Framework whose config needs the edit
 * @param options.cwd Project root
 * @param options.standard Whether Zod or Valibot was selected
 * @param options.disableCodegen Whether Next.js codegen is off
 * @param options.configPath Config file that was found, or `null`
 * @param options.error Why the edit failed, when a config file was found
 * @returns A warning with the edit as its next action
 */
export function pluginNotRegistered(options: {
	framework: ConfigFramework;
	cwd: string;
	standard: boolean;
	disableCodegen?: boolean | undefined;
	configPath: string | null;
	error?: string;
}): Diagnostic {
	const { framework, cwd, standard, disableCodegen, configPath, error } =
		options;
	const { name, defaultFile, plugin, edit } = describeEdit(
		framework,
		standard,
		disableCodegen,
	);
	const file = configPath ? projectPath(cwd, configPath) : defaultFile;
	const where = { path: file };

	return {
		code: ERROR_CODES.PLUGIN_NOT_REGISTERED,
		severity: "warn",
		summary: configPath
			? `Could not add ${plugin} to ${file}.`
			: `No ${name} config found, so ${plugin} was not added.`,
		...(error ? { why: sanitizeSecretText(error) } : {}),
		where,
		meta: { framework, plugin },
		nextActions: [
			{
				kind: "edit-file",
				label: `${edit} in ${configPath ? file : `your ${name} config (create ${file} if there is none)`}`,
				where,
			},
		],
	};
}

/**
 * Build the diagnostic for a Bun plugin that init leaves to the user.
 *
 * @param cwd Project root
 * @param standard Whether Zod or Valibot was selected
 * @param missing Place where the plugin isn't registered yet
 * @returns A warning with the edit as its next action
 */
export function bunPluginNotRegistered(
	cwd: string,
	standard: boolean,
	missing: MissingBunPlugin,
): Diagnostic {
	const plugin = integrationEntry("@arkenv/bun-plugin", standard);
	const file = missing.path && projectPath(cwd, missing.path);
	const where = file ? { where: { path: file } } : {};
	const { summary, label } =
		missing.feature === "serve"
			? {
					summary: `${plugin} is not in \`[serve.static]\` in bunfig.toml.`,
					label: `Add "${plugin}" to \`plugins\` under \`[serve.static]\` in bunfig.toml (create the file if there is none)`,
				}
			: {
					summary: `${plugin} is not passed to \`Bun.build\`.`,
					label: `Add \`import arkenvPlugin from "${plugin}"\` and put \`arkenvPlugin\` in the \`plugins\` option of \`Bun.build\` in ${file ?? "the script that builds your client code"}`,
				};

	return {
		code: ERROR_CODES.PLUGIN_NOT_REGISTERED,
		severity: "warn",
		summary,
		why: "`init` does not register the Bun plugin. Client code needs it to use `env`.",
		...where,
		meta: { framework: "bun-fullstack", plugin },
		nextActions: [{ kind: "edit-file", label, ...where }],
	};
}

/**
 * Build the diagnostic for a `tsconfig.json` that init could not make strict.
 *
 * @param cwd Project root
 * @param tsConfigPath TypeScript config that needs the edit
 * @returns A warning with the edit as its next action
 */
export function tsConfigNotUpdated(
	cwd: string,
	tsConfigPath: string,
): Diagnostic {
	const file = projectPath(cwd, tsConfigPath);
	const where = { path: file };

	return {
		code: ERROR_CODES.TSCONFIG_NOT_UPDATED,
		severity: "warn",
		summary: `Could not turn on strict mode in ${file}.`,
		where,
		nextActions: [
			{
				kind: "edit-file",
				label: `Set \`compilerOptions.strict\` to \`true\` in ${file}`,
				where,
			},
		],
	};
}
