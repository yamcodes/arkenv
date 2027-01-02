# ADR 0042: Precompile Next.js apps through the generated factory

## Status

Accepted

## Context

[ADR 0040](0040-precompiled-schemas.md) gives the Vite and Bun plugins a
`precompile` option that hands the bundler a compiled module in place of
`env.ts`. Next.js has no hook that replaces one module with another. The
options are a loader in `turbopack.rules` and webpack's `module.rules`, or
an alias.

A Next.js `env.ts` doesn't import `@arkenv/core`. It calls the factory
that `withArkEnv` generates, `.arkenv/env.gen.ts`, through an alias such
as `@/.arkenv`. The factory splits the schema into what server and client
bundles validate, and both kinds of bundle run it.

ArkType's own Turbopack setup, `@ark/aot/turbopack` with `withPrecompile`,
reads the whole project before Turbopack starts. It stops doing so when
another loader is in `turbopack.rules`, because that loader may change
what it read.

## Decision

`withArkEnv(nextConfig, { precompile: true })` precompiles the schema when
Next.js loads its config for `next build`, and points the factory's
aliases at the result:

1. **Read the schema from `env.ts`,** as codegen already does, and write a
   module for ArkType's compiler: `type()` of the schema, at the line where
   it is in `env.ts`, one validator for the whole schema and one for
   `.pick()` of the keys that client bundles see.
2. **Compile it with `precompileEnvModule`,** the function that ADR 0040
   describes, given that source.
3. **Write `.arkenv/env.precompiled.mjs`** next to `env.gen.ts`: the
   compiled validators and a factory with the same call signature, which
   validates with them through `@arkenv/nextjs/precompiled`.
4. **Point the aliases there** in Turbopack and webpack. Webpack also gets
   the absolute paths of `env.gen.ts` and `.arkenv/index.ts`, because
   Next.js resolves tsconfig `paths` before webpack's aliases.

`env.ts` itself is left as it is. It still builds the schema object at
runtime, which the precompiled factory ignores.

This runs before the app's own config function, so that a wrapper it
returns finds the factory on disk.

### Alternatives

- **A loader that returns the compiled `env.ts`:** works like the Vite
  plugin and allows `type()` in `env.ts`. It needs rules for both
  bundlers, and it turns off the whole-project read of ArkType's Turbopack
  setup.
- **Replace `env.gen.ts` itself during builds:** no aliases to change, but
  the file that `tsc` reads would differ between `next dev` and
  `next build`.

## Consequences

- Both server and client bundles leave out ArkType's parser.
- `env.ts` can't import values from `arktype` or `@arkenv/core`, since
  they would bring the parser back. The build stops and says so. Neither
  can it use `extends`, whose schemas aren't compiled.
- The client keys come from the same static read that codegen uses for
  `runtimeEnv`.
- With ArkType's Turbopack loader, `prune: false` is needed:
  `@arkenv/nextjs/precompiled` has a `react-server` condition, which the
  whole-project read resolves differently from Turbopack.
- `next dev` doesn't precompile, and leaves the aliases on `env.gen.ts`.
