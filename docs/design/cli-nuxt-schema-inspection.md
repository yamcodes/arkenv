# How `arkenv check` reads Nuxt schemas

Living evaluation, not an ADR. The decision itself is recorded in [ADR 0027](../adr/0027-cli-schema-inspection.md).

**Status:** decided for [#2235](https://github.com/yamcodes/arkenv/issues/2235). **Chosen story:** A1.

## Problem

`arkenv()` from `@arkenv/nuxt` reads values that Nuxt validated at boot. Outside Nuxt it neither records the schema for the CLI nor validates. When we are done, `arkenv check` must list the keys of a Nuxt schema, report invalid values, and print no boot gate warning.

Recording alone is not enough. `check` validates by evaluating the module and waiting for `arkenv()` to throw, so a Nuxt schema that only records would make every environment pass.

## Layer map

There is one layer: what runs in place of the Nuxt `arkenv()` while the CLI evaluates `env.ts`. The options are substitutes for each other.

## Metrics

| Metric       | Question                                                          |
| ------------ | ----------------------------------------------------------------- |
| Honesty      | Can `check` report an environment as valid without validating it? |
| Version skew | Does it work when only the CLI is new, or only `@arkenv/nuxt`?    |
| Same rules   | Does it validate with the engine and version the app uses?        |
| Client cost  | Does it add code to the browser bundle?                           |
| Simplicity   | How much new code and protocol do we maintain?                    |

## The hat

| #  | Option                                                                                                                                |
| -- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A1 | The CLI's Jiti aliases `@arkenv/nuxt` to `@arkenv/core`, and `@arkenv/nuxt/standard` to `@arkenv/standard`, resolved from the project |
| A2 | `@arkenv/nuxt` hands its definition and engine to the CLI through the capture bag, and the CLI validates it                           |
| A3 | `@arkenv/nuxt` records into the CLI's capture bag, and nothing else changes                                                           |
| A4 | `@arkenv/nuxt` validates by itself when the CLI is running                                                                            |
| A5 | `@arkenv/nuxt` exports a check function that the CLI calls                                                                            |

## Evaluation

**A1 Alias.** The Nuxt boot gate validates with the same installed packages, so the rules match. It works with every published 1.x `@arkenv/nuxt`, because only the CLI changes. The browser bundle stays the same. The cost is that a Nuxt-only validation rule added later would need the same change here. The Nuxt error for the removed nested schema format is also not shown.

**A2 Deferred call.** Same rules, and it keeps the user's own `@arkenv/nuxt` in the path. It needs a new field in the handshake, code in the client entry, and a guard so an older CLI doesn't pass every environment. It only helps after both packages are updated.

**A3 Record only.** Small, but `check` would report invalid environments as valid.

**A4 Validate in the accessor.** Honest, but it pulls a validator into an entry that must stay free of one in the browser.

**A5 Exported check.** Honest, but it adds public API for one internal caller and needs both packages updated.

## Tier list

- **S:** A1
- **B:** A2
- **C:** A5
- **D:** A3, A4

## Usage

The user's file and command don't change:

```ts
import arkenv from "@arkenv/nuxt";

export const env = arkenv({ DATABASE_URL: "string" });
```

```bash
npx arkenv check --env-file .env
```
