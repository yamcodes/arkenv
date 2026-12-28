# Using ArkEnv with Hono

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** **Chosen public story:** `A1 + B1 + C1`. No ADR, because a package can still be added later without breaking anyone, so the decision isn't hard to reverse.

## Problem

Someone building a [Hono](https://hono.dev) app should get typed, validated environment variables with as little setup as possible. Hono runs on many platforms, and on Cloudflare Workers its docs read variables from the request context (`c.env`) instead of `process.env`. We add a package only if it removes work that everyone would otherwise repeat.

## What we found

Checked on 2026-12-28 with ArkEnv 1.0.4, Hono 5.0.6, `cf` 1.4.0, Wrangler 4.177.0, and Bun 1.4.5, in apps from Hono's own templates. The Workers ran locally in Cloudflare's runtime. Nothing was deployed.

- A plain `arkenv()` call works unchanged on Workers, Node.js, and Bun. On Workers, that covers ArkType, Zod, and Valibot.
- Workers fill `process.env` before they load the app. This is on by default from compatibility date 2026-08-04, and with the `nodejs_compat` flag from 2025-04-01. We tested the day before and the day of each date. Hono's docs still say that `process.env` isn't available by default.
- With an invalid value, `cf dev` stops and names the variable. The built Worker answers every request with an error.
- `cf build` doesn't need the values. JSON bindings arrive as JSON strings, which ArkEnv parses.
- Older Workers can pass the bindings from `cloudflare:workers` with the `env` option. That runs, but needs a cast ([#2337](https://github.com/yamcodes/arkenv/issues/2337)).
- `init` breaks new Workers apps ([#2336](https://github.com/yamcodes/arkenv/issues/2336)) and refuses new Bun apps ([#2338](https://github.com/yamcodes/arkenv/issues/2338)).

## Layer map

- **Layer A, access:** how does application code read `env`?
- **Layer B, delivery:** what do we publish?
- **Layer C, example:** which platform does the example use?

The layers compose.

## Metrics

| Metric     | Question                                                       |
| ---------- | -------------------------------------------------------------- |
| Portable   | Does the same code work on every platform?                     |
| Reach      | Does it work outside handlers, such as in middleware options?  |
| Fail-fast  | Does a bad variable stop the app before it answers a request?  |
| Simplicity | How much does a user learn, and how much do we maintain?       |

## The hat

### Layer A: access

| #  | Option                                       | Notes                                   |
| -- | -------------------------------------------- | --------------------------------------- |
| A1 | Import `env` from `src/env.ts`               | Same as every other server              |
| A2 | `arkenv(schema, { env: bindings })`          | `bindings` is from `cloudflare:workers` |
| A3 | Middleware that validates `c.env`            | `c.get("env")` in handlers              |

### Layer B: delivery

| #  | Option                       | Notes                 |
| -- | ---------------------------- | --------------------- |
| B1 | A guide and an example       |                       |
| B2 | An `@arkenv/hono` package    | Would contain A3      |

### Layer C: example

| #  | Option                                  | Notes                              |
| -- | --------------------------------------- | ---------------------------------- |
| C1 | Workers, without a playground           | Like `with-zod`                    |
| C2 | Workers, generated from a playground    | Like `with-elysia`                 |
| C3 | Node.js                                 |                                    |

## Evaluation

**A1** has nothing to learn and validates once, when the app starts. **A2** only runs on Workers, and is only needed for old compatibility dates. **A3** finds a bad variable at the first request instead of at startup, can't set middleware options such as `bearerAuth({ token })`, and hides the schema from `arkenv check`.

**B2** would only wrap A3, which is worse than the plain call on every metric. So **B1** is enough.

**C1** shows the platform where people are most likely to doubt that this works. **C2** would check the example's types on every pull request, but its dependencies take about 330 MB, which every install in this repo would pay for. **C3** would look almost the same as `basic`.

## Tier list

- **S:** `A1 + B1 + C1`.
- **B:** `A2`, once #2337 removes the cast. `C3`.
- **D:** `A3`, `B2`, `C2`.

## S usage

| Use case                  | S                                                       |
| ------------------------- | ------------------------------------------------------- |
| Middleware option         | `bearerAuth({ token: env.API_TOKEN })`                  |
| Value inside a handler    | `(c) => c.json(books.slice(0, env.MAX_ITEMS))`          |
| Port on Node.js           | `serve({ fetch: app.fetch, port: env.PORT })`           |
| Port on Bun               | `export default { port: env.PORT, fetch: app.fetch }`   |
| KV, D1, and other objects | `c.env`, as in Hono's docs                              |

## Current lean

Ship `S`. A new Workers app joins the new-app check together with the fix for #2336, because `init` breaks that app today.

## Changelog of this note

- 2026-12-28: First write-up.
