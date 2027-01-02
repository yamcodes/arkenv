import { createPrecompiledArkenv } from "./create";

/**
 * Validate the environment with the validators `next build` wrote for the env
 * module (Server-side RSC entry point). Only `env.precompiled.mjs`, which
 * `precompile: true` writes, calls it.
 *
 * @internal
 */
export const arkenv = createPrecompiledArkenv(true);
