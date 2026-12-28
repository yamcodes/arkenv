# Using ArkEnv with Elysia

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** **Chosen public story:** `A1 + B1`. No ADR, because a package can still be added later without breaking anyone, so the decision isn't hard to reverse.

## Problem

Someone building an [Elysia](https://elysiajs.com) server should get typed, validated environment variables with as little setup as possible, in the way Elysia's own docs structure an app.

## What we found

Checked on 2026-12-28 with ArkEnv 1.0.4 on Bun 1.4.5, on the stable Elysia 1.4.34 and on Elysia 2.0.0-rc.13:

- ArkEnv already works on both. With ArkType, Zod and Valibot, that covers starting the server, `bun test`, and `bun build --compile`. With ArkType only, it also covers the fullstack dev server with `@arkenv/bun-plugin`, and Node.js with `@elysia/node`.
- The `aot` build plugin is new in Elysia 2. It imports the app, so the build needs placeholder values.
- Elysia 2 removed its own `.env()` method.
- The best practice page of the Elysia 2 docs lists `src/env.ts` as "Validated environment variables" and imports `env` from it.
- `decorate` copies the object, so `env` in a handler isn't the same object as the import. The values and types are the same.
- Elysia 2's `t` schemas don't implement Standard Schema, so ArkEnv refuses them.
- `init` refuses the `tsconfig.json` from `bun create elysia`, because of `"moduleResolution": "node"`. TypeScript 7 refuses it too.

## Layer map

- **Layer A, access:** how does application code read `env`?
- **Layer B, delivery:** what do we publish?

The layers compose.

## Metrics

| Metric      | Question                                                    |
| ----------- | ----------------------------------------------------------- |
| Fits Elysia | Is it what Elysia's docs already recommend?                 |
| Reach       | Does it work outside handlers, such as in database clients? |
| Fail-fast   | Does a bad variable stop the server before it listens?      |
| Simplicity  | How much does a user learn, and how much do we maintain?    |

## The hat

### Layer A: access

| #  | Option                                 | Notes                                          |
| -- | -------------------------------------- | ---------------------------------------------- |
| A1 | Import `env` from `src/env.ts`         | Same as every other server                     |
| A2 | `decorate("env", env)` in a small file | Three lines in the user's app                  |
| A3 | `.use(arkenv({ ... }))`                | The schema is in the plugin, like `elysia-env` |

### Layer B: delivery

| #  | Option                                   | Notes                             |
| -- | ---------------------------------------- | --------------------------------- |
| B1 | A guide, an example, and a new-app check |                                   |
| B2 | An `@arkenv/elysia` package              | Would contain A2 or A3            |
| B3 | Support for Elysia's `t` schemas         | A TypeBox adapter in our packages |
| B4 | A framework in `arkenv init`             | Would write A2, or build settings |

## Evaluation

**A1** is what Elysia's docs show, works everywhere, and stops the server first. **A2** adds a second way to read the same values and only works in handlers, but some people like everything on the context. **A3** has the same limit and hides the schema from the rest of the app, so the database client still needs `process.env`. `arkenv check` also couldn't find the schema.

**B1** has nothing to install beyond ArkEnv. **B2** would wrap one `decorate` call and need a release for every Elysia major version. Our other framework packages exist because they protect a client bundle, and an Elysia server has none. **B3** would let people reuse `t`, but it adds a fourth validator to document and test, and nobody has asked for it. Elysia itself accepts ArkType, Zod and Valibot schemas in routes. **B4** has nothing to configure: `init` already writes a correct `src/env.ts`.

## Tier list

- **S:** `A1 + B1`.
- **A:** `A2`, as an optional section in the guide.
- **C:** `B3`, `B4`. Reconsider `B3` if Elysia users ask for it.
- **D:** `A3`, `B2`.

## S and A usage

| Use case               | S                           | A                                               |
| ---------------------- | --------------------------- | ----------------------------------------------- |
| Port in `.listen()`    | `app.listen(env.PORT)`      | Not possible                                    |
| Database client        | `new SQL(env.DATABASE_URL)` | Not possible                                    |
| Value inside a handler | `() => env.PORT`            | `.use(envPlugin)`, then `({ env }) => env.PORT` |

## Current lean

Ship `S`, with `A2` as an optional section. The example, the playground and the new-app check use Elysia 1.4, because it's the stable version. The guide covers Elysia 2 where it differs. [#2334](https://github.com/yamcodes/arkenv/issues/2334) lists what to change when Elysia 2 is stable.

## Changelog of this note

- 2026-12-28: First write-up, on the Elysia 2 release candidate.
- 2026-12-28: Moved the example to Elysia 1.4 until Elysia 2 is stable.
