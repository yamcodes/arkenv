import { $ } from "@repo/scope";
import { ArkEnvError } from "@repo/utils";
import { jsonSchemaFallback } from "@/arktype/validate";
import { validatePrecompiled } from "./validate";

/*
 * What a precompiled program loads in place of `@arkenv/core`. The bundler
 * plugin in `index.ts` redirects imports here and rewrites each `arkenv()` call,
 * so nothing in this module may compile a schema: ArkType's parser isn't there.
 */
export {
	$,
	ArkEnvError,
	jsonSchemaFallback,
	validatePrecompiled as arkenv,
	validatePrecompiled as default,
};
