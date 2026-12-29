# Using ArkEnv with Nitro

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** **Chosen public story:** `A1 + B1 + C1`. No ADR, because a package can still be added later without breaking anyone, so the decision isn't hard to reverse.

## Problem

Someone building a [Nitro](https://nitro.build) 3 server should get typed, validated environment variables with as little setup as possible. Nitro 3 became stable on 2026-12-22. It runs on many platforms, and its docs advise against reading `process.env` outside handlers. We add a package only if it removes work that everyone would otherwise repeat.

Nuxt 4 uses Nitro 2 and is covered by `@arkenv/nuxt`.

## What we found

Checked on 2026-12-29 with ArkEnv 1.0.6 (`@arkenv/core` 1.0.4), Nitro 3.0.26122300, Node.js 22.24.0, Bun 1.4.5, and Wrangler, in apps from `nitro create`. Workers ran locally in Cloudflare's runtime. The Vercel build was only loaded in Node.js. Nothing was deployed.

- A plain `arkenv()` call works in the API server template (`rolldown`), the template without a build (`runtime`), and the Vite template. It also works with the Node.js, Bun, Cloudflare Workers, and Vercel presets.
- Nitro loads routes when they're first requested. If only a route imports `env`, a server with a missing variable starts, and answers that route with a 500 error.
- Importing `env.ts` in a Nitro plugin fixes that. The production server exits before it listens, also on Bun and with `nitro serve`. A Worker doesn't start. `nitro dev` stays up and shows the error on every request.
- On Workers, `process.env` is filled before the app loads. We tested compatibility dates 2026-08-03 and 2026-08-04, the days around Cloudflare's change of default. Nitro adds `nodejs_compat` for older dates.
- The build doesn't need the values, unless it prerenders routes or uses `@arkenv/vite-plugin`.
- The built client of the Vite template has the `VITE_` value and not the server's.
- Nitro's Vitest environment runs plugins, so tests need values.
- `init` works in new apps from the `rolldown`, `runtime`, and `vite` templates. In an API server with a `vite.config.ts`, which Nitro's testing guide asks for, it used to add the Vite plugin, and the build then needed the server's secrets ([#2347](https://github.com/yamcodes/arkenv/issues/2347)). It no longer does, and the `nitro` app in the new-app check covers this.

## Layer map

- **Layer A, startup:** what makes the server validate before the first request?
- **Layer B, delivery:** what do we publish?
- **Layer C, example:** which template does the example use?

The layers compose.

## Metrics

| Metric     | Question                                                      |
| ---------- | ------------------------------------------------------------- |
| Portable   | Does the same code work on every platform?                    |
| Fail-fast  | Does a bad variable stop the app before it answers a request? |
| Simplicity | How much does a user learn, and how much do we maintain?      |

## The hat

### Layer A: startup

| #  | Option                                         | Notes                                  |
| -- | ---------------------------------------------- | -------------------------------------- |
| A1 | A plugin file that imports `env.ts`            | Three lines in `server/plugins/env.ts` |
| A2 | Only import `env` in routes                    | Same as a plain server                 |
| A3 | Import `env.ts` in `nitro.config.ts`           | Runs in `nitro dev` and `nitro build`  |
| A4 | Fill `runtimeConfig` with the validated values | Like `@arkenv/nuxt`                    |

### Layer B: delivery

| #  | Option                                  | Notes                           |
| -- | --------------------------------------- | ------------------------------- |
| B1 | A guide, an example, and new-app checks |                                 |
| B2 | An `@arkenv/nitro` module               | Would register the plugin of A1 |
| B3 | `arkenv init` writes the plugin of A1   |                                 |

### Layer C: example

| #  | Option               | Notes                             |
| -- | -------------------- | --------------------------------- |
| C1 | API server           | Generated from a playground       |
| C2 | Vite with a frontend | Close to the `with-vite` examples |

## Evaluation

**A1** validates once, at startup, on every platform. **A2** finds a bad variable only when someone requests the route. **A3** checks the machine that builds, which often has no secrets, and not the server that runs. **A4** makes `useRuntimeConfig()` return validated values, but its names need the `NITRO_` prefix, and `env` already gives the same values with better types. Nuxt needs it because its frontend reads `runtimeConfig`. Nitro has no such frontend.

**B2** would replace a three-line file with a dependency and a line in `nitro.config.ts`, so it removes almost no work. **B3** would save writing that file. It's a possible later step, once people use the guide.

**C1** shows what's special about Nitro, and its dependencies are small enough for a playground, so every pull request checks its types. **C2** would mostly repeat the Vite examples.

## Tier list

- **S:** `A1 + B1 + C1`.
- **A:** `B3`.
- **C:** `A2`, `A4`, `C2`.
- **D:** `A3`, `B2`.

## S and A usage

| Use case             | S                                        | A                |
| -------------------- | ---------------------------------------- | ---------------- |
| Value in a route     | `() => books.slice(0, env.MAX_ITEMS)`    | Same             |
| Stop a broken server | Write `server/plugins/env.ts`            | `init` writes it |
| Value in the browser | `@arkenv/vite-plugin`, which `init` adds | Same             |
| KV, D1, and buckets  | `event.req.runtime.cloudflare.env`       | Same             |

## Current lean

Ship `S`.

## Changelog of this note

- 2026-12-29: First write-up.
- 2026-12-29: `init` leaves the Vite plugin out of API servers with a Vite config, so the guide no longer tells people to remove it.
