import fs from "node:fs";
import {
	classifyEnvKeys,
	generateClientEnvModule,
	isEnvModuleId,
	loadValidatedEnv,
	normalizePrefixes,
	resolveEnvModulePath,
} from "@arkenv/build";
import { precompileEnvModule } from "@arkenv/build/precompile";
import {
	type ArkEnvLogOptions,
	resolveBuildLog,
	splitPluginConfig,
} from "@repo/log";
import type { BunPlugin } from "bun";
import type { BunPluginFactoryConfig } from "./plugin-config";

/**
 * Build the env-module transform plugin (browser rewrite; server passthrough or
 * precompiling).
 *
 * Server code keeps the real schema, so it validates the real deployment
 * environment when it starts.
 *
 * @param pluginName The Bun plugin name
 * @param transformOptions Plugin options including `schemaPath` / `clientPrefix` / `precompile`
 * @param factoryLogOptions Default logging options from the factory
 * @returns A Bun plugin that rewrites `env.ts` in browser bundles
 */
export function createTransformPlugin(
	pluginName: string,
	transformOptions: BunPluginFactoryConfig,
	factoryLogOptions?: ArkEnvLogOptions,
): BunPlugin {
	const {
		schemaPath: schemaPathOption,
		clientPrefix: clientPrefixOption,
		precompile = false,
		...configWithoutTransformKeys
	} = transformOptions;
	const { logOptions } = splitPluginConfig(configWithoutTransformKeys);
	const buildLog = resolveBuildLog({ ...factoryLogOptions, ...logOptions });

	const state: {
		schemaPath?: string;
		prefixes: string[];
		clientValues: Record<string, unknown>;
		serverKeys: string[];
		transformedSource?: string;
	} = {
		prefixes: normalizePrefixes(clientPrefixOption, ["BUN_PUBLIC_"]),
		clientValues: {},
		serverKeys: [],
	};

	/**
	 * Reload validated env values and key classification from the env module.
	 */
	const refreshTransformState = () => {
		if (!state.schemaPath || !fs.existsSync(state.schemaPath)) return;

		const loaded = process.env;

		const validated = loadValidatedEnv(state.schemaPath, loaded, {
			prefix: "ArkEnv Bun plugin:",
		});
		const content = fs.readFileSync(state.schemaPath, "utf8");
		const { clientKeys, sharedKeys, serverKeys } = classifyEnvKeys(
			content,
			state.prefixes,
		);

		const inlineKeys = new Set([...clientKeys, ...sharedKeys]);
		const clientValues: Record<string, unknown> = {};
		for (const key of inlineKeys) {
			if (key in validated) {
				clientValues[key] = validated[key];
			}
		}

		state.clientValues = clientValues;
		state.serverKeys = serverKeys;
		state.transformedSource = generateClientEnvModule(
			clientValues,
			state.serverKeys,
		);
	};

	return {
		name: pluginName,
		/**
		 * Keeps this plugin away from server code that Bun runs without a build.
		 * `Bun.build` runs it for every target, so `onLoad` tells them apart.
		 */
		target: "browser",
		setup(build) {
			const isBrowserBuild = (build.config?.target ?? "browser") === "browser";

			/**
			 * Rewrite the env module in browser bundles.
			 *
			 * @remarks
			 * Dev-server refresh: `onStart` re-validates on each `Bun.build` /
			 * `[serve.static]` rebuild. Bun does not expose a Vite-style
			 * `handleHotUpdate` hook, so editing `.env` / `env.ts` during an
			 * already-running `Bun.serve` requires a server restart (or a rebuild
			 * that re-invokes `onStart`) to refresh inlined client values.
			 */
			build.onStart(() => {
				try {
					state.schemaPath = resolveEnvModulePath(
						process.cwd(),
						schemaPathOption,
						"ArkEnv Bun plugin:",
					);
					state.prefixes = normalizePrefixes(clientPrefixOption, [
						"BUN_PUBLIC_",
					]);
					// A server build may not have the environment the server will run in
					if (isBrowserBuild) refreshTransformState();
				} catch (error: unknown) {
					buildLog.logBuildErrorWithCause(
						"Environment validation failed",
						error,
					);
					throw error;
				}
			});

			build.onLoad({ filter: /\.(m|c)?[jt]sx?$/ }, (args) => {
				if (!state.schemaPath) return undefined;
				if (!isEnvModuleId(args.path, state.schemaPath)) return undefined;

				// Set for each module of a server build that bundles pages too
				const { side = isBrowserBuild ? "client" : "server" } = args as {
					side?: "client" | "server";
				};
				if (side === "server") {
					if (!precompile) return undefined;
					return precompileEnvModule(state.schemaPath).then(({ code }) => ({
						contents: code,
						loader: "ts",
					}));
				}

				if (!isBrowserBuild) refreshTransformState();
				if (!state.transformedSource) return undefined;

				return {
					contents: state.transformedSource,
					loader: "js",
				};
			});
		},
	} satisfies BunPlugin;
}
