# ADR 0027: CLI schema inspection (import, record, unpublished handshake)

## Status

Accepted

## Context

`arkenv example` ([#1234](https://github.com/yamcodes/arkenv/issues/1234)) and `arkenv check` ([#962](https://github.com/yamcodes/arkenv/issues/962)) need one CLI primitive that reads a user’s flat `env.ts` (`export const env = arkenv({ ... })`) and returns **declared keys and per-key schema**, not a coerced `env` object.

`arkenv()` validates eagerly on call. Importing that file from the CLI with an empty or CLI-owned `process.env` either throws or validates the wrong world.

[#1314](https://github.com/yamcodes/arkenv/issues/1314) already chose **import, don’t parse** (Jiti-class loader) so the CLI is not a mini ArkType/Zod compiler. That continues [ADR 0013](0013-flat-layout-codegen-type-strategy.md) (`flat-layout-codegen-type-strategy`): codegen and the CLI must not statically compile schema grammar. The issue named a dry-run hook **or** an env stub and did not score them. Scoring (import vs parse, record vs stub vs boot, unpublished handshake) landed in this ADR via [#1622](https://github.com/yamcodes/arkenv/pull/1622).

The user’s `env.ts` imports `@arkenv/core` / `@arkenv/standard` from **their** `node_modules`. The CLI’s copy of those packages is a different module instance. A flag on the CLI graph alone does not reach `arkenv()`.

## Decision

Ship **mechanism A1 + B1 + C1 + D1** and **export-surface A1 + B1**:

1. **Import** the schema module in-process (Jiti). Do not parse schema source text.
2. **Skip validation and record** the object (or compiled type) passed to `arkenv()`. `arkenv()` returns a value-less `{}`. Schema modules stay declarative; they must not require real env values at module scope.
3. **Extract** ordered keys, per-key schema, and best-effort `hasDefault` from that recorded definition (including compiled ArkType `json` and Zod/Valibot shapes). This is what `example` writes and what `check` can re-`parse` against an arbitrary env dict.
4. **Handshake** through `globalThis[Symbol.for("arkenv.schemaCapture.v1")]` so a Jiti-loaded user `arkenv()` sees the CLI’s capture flag. `@arkenv/nuxt` keeps its own build-time bag, `Symbol.for("arkenv.nuxt.schemaCapture.v1")` (different bag shape); CLI/core/standard do not share it ([#1636](https://github.com/yamcodes/arkenv/issues/1636)).
5. **Do not export** `beginSchemaCapture` / `endSchemaCapture` / `isCapturingSchema` from `@arkenv/core` or `@arkenv/standard`. The CLI starts/stops capture via unpublished `@repo/utils`. App authors keep `export const env = arkenv({ ... })`.
6. **Production Jiti has no aliases** onto the CLI’s core. Tests may alias workspace source. A new CLI with an old installed core fails inspect with `ERR_INSPECT_UNSUPPORTED` — do not “fix” that by substituting the CLI’s runtime. The one production alias maps `@arkenv/nuxt` to `@arkenv/core`, and `@arkenv/nuxt/standard` to `@arkenv/standard`, both resolved **from the user’s project**. The Nuxt `arkenv()` never validates by itself, and Nuxt’s boot gate validates with those same packages ([#2235](https://github.com/yamcodes/arkenv/issues/2235), [evaluation](../design/cli-nuxt-schema-inspection.md)). `@arkenv/nextjs` needs no alias, because it validates by itself. Outside the Next.js bundler it resolves to its client entry, so the CLI sets `globalThis.__arkenv_force_server__` while it loads the module, as `withArkEnv` does, to include the server-only keys ([#2269](https://github.com/yamcodes/arkenv/issues/2269)). Next.js schemas import that package through the generated `.arkenv` folder, which is missing in a fresh clone and out of date after a schema edit. The CLI always replaces those imports with a factory in memory that calls the user’s `@arkenv/nextjs` with the same `runtimeEnv`. It doesn’t write the folder, because `check` must not change the project ([#2328](https://github.com/yamcodes/arkenv/issues/2328)).
7. **Fail closed** on dishonest empty extracts: `arkenv({})` is success with `keys: []`; zero `arkenv()` calls, unreadable captured defs, and load-time env use are distinct `ERR_INSPECT_*` failures ([#1636](https://github.com/yamcodes/arkenv/issues/1636)).

`check` may later *also* boot `env.ts` against a populated env (no loader). That is optional. It does not replace recording for `example`.

## Rejected alternatives

- **Stub / fill `process.env` until validation succeeds.** Fewer core lines. Yields coerced values, not definitions; invented placeholders are a second schema; `hasDefault` disappears; `check` against `--env-file` still needs the def or a second boot; the CLI’s leftover env can leak into a “successful” `example`.
- **Populate env and import** as the only strategy. Fine for `check` alone. Empty-env `example` still throws.
- **Catch `ArkEnvError` and scrape paths.** Incomplete keys; no schema objects; defaults that never ran are invisible.
- **`arkenv(def, { dryRun: true })` / public `collectKeys` / wrap `begin`/`end` in `env.ts`.** The CLI does not author that call. App tax.
- **Parse `env.ts` as text.** Forbidden by ADR 0013 / the #1314 “import, don’t parse” call.
- **Jiti-alias the user’s `@arkenv/core` to the CLI copy.** Inspects/validates with the wrong runtime.
- **Publish capture on the `arkenv()` barrel or `/internal`.** Looks like app API; autocomplete and changelog lie. `/tooling` remains optional if a tool *outside* this repo needs a supported import.
- **Capture Proxy instead of `{}`.** Broke Jiti evaluation.

## Consequences

- Core and standard gain a short-circuit that is **not** a public API. Releases still need a patch so installed copies honor the flag.
- `example` and `check` share one loader that returns schema, not boot output.
- Capture-mode `env` is a hollow `{}` stub (**not** a Proxy): `env.NODE_ENV === "production"` is fine (`undefined`); method calls or using missing keys as real values at module scope fail with `ERR_INSPECT_EVAL_THROW`.
- Version skew is accepted and coded as `ERR_INSPECT_UNSUPPORTED`, not solved, by substituting the CLI’s runtime.
- Future reviews should not re-propose env stubbing or schema parsing for this primitive unless the product drops “keys + schema with empty env” or “one loader for `example` and `check`.”
- Inspect error codes stay on the loader (`ERR_INSPECT_*`); protocol envelopes keep dotted `CLI.*` codes.
