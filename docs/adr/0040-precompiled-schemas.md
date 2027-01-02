# ADR 0040: Precompile `@arkenv/core` by rewriting `arkenv()` calls

## Status

Accepted

## Context

ArkType 3's compiler, `@ark/aot`, replaces ArkType definitions with
standalone validators as a program is built. That removes almost all of
what ArkType adds to an app's startup time and bundle size.

It couldn't precompile `@arkenv/core`. The compiler replaces only
expressions whose value is an ArkType type. It can follow a helper
function to the calls that use it, but only when the helper returns a
type, and `arkenv({ PORT: "number.port" })` returns the parsed
environment. Precompiled validators also lack what `arkenv()` uses:
`onUndeclaredKey()`, `.in`, and the details ArkEnv's error messages and
codes are made from.

The requirement was that `env.ts` stays a plain object, without a `type()`
on each line.

## Decision

`@arkenv/core/aot` exports `precompile`, which wraps ArkType's bundler
plugin with a small step ahead of it:

1. **Rewrite each call.** The schema moves to a `type()` call of its own,
   ahead of the statement that holds it, where the compiler can see it.
   Options that change the validator (`onUndeclaredKey`) are compiled into
   it, and the JSON Schema that coercion reads is written out.
2. **Load a small runtime instead of `@arkenv/core`.** Imports are
   redirected to `@arkenv/core/aot/runtime` or `/safe`, which coerce,
   validate and format errors with the same code but never compile.
3. **Put back what the compiler drops from errors**, so that messages,
   codes and limits match. A test builds one file both ways and compares
   the results.

What the build can't read fails it, with the file and line. It never
falls back to compiling at runtime, because that would bring the whole
parser back without anyone noticing.

`@ark/aot` is an optional peer. The rewriting step uses the parser and the
editor that `@ark/aot` itself depends on, so `@arkenv/core` keeps its zero
runtime dependencies.

### Alternatives

- **In the main entry, with no plugin of ours:** not possible while the
  compiler only replaces expressions that are types.
- **`arkenv(type({ ... }))` or a `type()` per key:** works with less code,
  but changes how every `env.ts` is written. `@arkenv/standard` already
  supports the second.
- **A new package:** nothing needs one. A subpath keeps the version in
  step with the runtime it redirects to.
- **Ask ArkType to support helpers that don't return a type:** it would
  replace step 1. Worth proposing, but we don't control when it lands.

## Consequences

- Vite, Rolldown and Rollup are supported. Other bundlers need another way
  to run the rewriting step first, such as a loader for webpack and
  Turbopack. Until then, `@arkenv/standard` is the setup for them.
- ArkType's plugin reads modules from disk to leave out unused parts of
  validators (`prune`), so it would miss the rewritten calls. `prune` is off
  by default here, which makes bundles slightly larger.
- `@ark/aot/package.json`, `oxc-parser` and `magic-string` are resolved
  through `@ark/aot`. If it stops depending on them, the plugin fails as it
  loads, and the tests catch it when `@ark/aot` is updated.
- `@ark/aot` accepts only the `arktype` version it was released with, so
  the two are updated together.
