# ADR 0040: Precompile `env.ts` by itself, through plugins and a command

## Status

Accepted

## Context

ArkType 3's compiler, `@ark/aot`, replaces ArkType definitions with
standalone validators as a program is built. That removes almost all of
what ArkType adds to an app's startup time and bundle size, which matters
most for command-line tools and serverless functions.

It can't precompile `@arkenv/core` by itself. The compiler replaces only
expressions whose value is an ArkType type, and
`arkenv({ PORT: "number.port" })` returns the parsed environment.
Precompiled validators also lack what `arkenv()` uses:
`onUndeclaredKey()`, `.in`, and the details ArkEnv's error messages and
codes are made from.

`env.ts` had to stay a plain object, without a `type()` on each line. The
feature also had to reach apps that don't use Vite. Bun is as common as
Vite in public projects with ArkEnv, and most serverless tools bundle with
esbuild. The options, scores and usage data are in
[#2432](https://github.com/yamcodes/arkenv/issues/2432).

## Decision

One function, `precompileEnvModule` in `@arkenv/build/precompile`, turns an
`env.ts` into a module that replaces it:

1. **Rewrite each `arkenv()` call.** The schema moves to a `type()` call of
   its own, where the compiler can see it. ArkEnv's keywords are written
   into the module.
2. **Compile it with `@ark/aot`,** loaded from the project, since it accepts
   only the ArkType version it was released with.
3. **Load a small runtime.** The result imports
   `@arkenv/core/precompiled`, which coerces, validates and formats errors
   with the same code as `@arkenv/core` but never compiles. It puts back
   what the compiler drops from errors, so that messages and codes match. A
   test runs one file both ways and compares the results.

It's offered in two ways that share it:

- **`precompile: true` in the Vite and Bun plugins.** They give the
  compiled module to the bundler in place of `env.ts`, in server builds.
- **`arkenv compile <schema> --out <file>`** for every other build.

What the build can't read fails it, with the file and line. It never falls
back to compiling at runtime, because that would bring the whole parser
back without anyone noticing.

### Alternatives

- **A bundler plugin in core (`@arkenv/core/aot`)** that rewrites every
  `arkenv()` call ahead of ArkType's plugin: built first, in #2422. It
  covered only Vite, Rolldown and Rollup, added a second ArkEnv plugin
  where the order of plugins matters, and put build code in core.
- **`arkenv(type({ ... }))` or a `type()` per key:** changes how every
  `env.ts` is written. `@arkenv/standard` already supports the second.
- **Ask ArkType to support helpers that don't return a type:** it would
  replace step 1. Worth proposing, but we don't control when it lands.

## Consequences

- Nothing is left on disk with the plugins, and no import changes. With the
  command, bundled apps need an import that leads to the compiled file.
- Types imported from another file can't be precompiled, since only
  `env.ts` is compiled. The build says so.
- `@arkenv/core/precompiled` and `/precompiled/safe` are public paths,
  because compiled modules import them, but only for compiled modules. They
  can't import `arktype/runtime`, since ArkType's plugin refuses packages
  that do. So the compiled module passes in the class of its errors.
- ArkEnv's keywords exist twice: in `@repo/scope` and as text in the
  rewriting step. The test that compares both modes covers them.
- `oxc-parser` and `magic-string` are resolved through `@ark/aot`. If it
  stops depending on them, the tests catch it when `@ark/aot` is updated.
- Next.js, Nuxt and Rsbuild can get the same option later
  ([#2424](https://github.com/yamcodes/arkenv/issues/2424)).
