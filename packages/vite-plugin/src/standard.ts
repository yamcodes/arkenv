import type { Plugin } from "vite";
import type { ViteTransformOptions } from "./env-module";
import {
	createVitePlugin,
	type VitePluginFactoryConfig,
} from "./vite-plugin-generic";

export type { ViteTransformOptions };

const arkenvCreator = createVitePlugin("@arkenv/vite-plugin/standard");

/**
 * Create a Vite plugin (Standard Schema) that rewrites `env.ts` in the client graph.
 *
 * @param options Transform options (`schemaPath`, `clientPrefix`) and logging
 * @returns The Vite plugin instance
 */
export function arkenvPlugin(
	options?: Omit<VitePluginFactoryConfig, "precompile">,
): Plugin {
	return arkenvCreator(options);
}

export default arkenvPlugin;
