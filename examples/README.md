# ArkEnv examples

This directory contains a collection of example projects that demonstrate various use cases and features of ArkEnv. Each example is a standalone project that can be run independently.

## Examples

| Name                                                                                             | Description                                                                                                                                     |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| [basic](https://github.com/yamcodes/arkenv/tree/main/examples/basic)                             | Minimal example of *using ArkEnv in a [Node.js](https://nodejs.org/) app* for learning the fundamentals.                                        |
| [with-nextjs](https://github.com/yamcodes/arkenv/tree/main/examples/with-nextjs)                 | Minimal example of *using ArkEnv in a [Next.js](https://nextjs.org/) app*.                                                                      |
| [with-nextjs-zod](https://github.com/yamcodes/arkenv/tree/main/examples/with-nextjs-zod)         | Example of *using ArkEnv with [@arkenv/nextjs/standard](https://arkenv.js.org/docs/nextjs) and [Zod](https://zod.dev/)*.                        |
| [with-nuxt](https://github.com/yamcodes/arkenv/tree/main/examples/with-nuxt)                     | Minimal example of *using ArkEnv in a [Nuxt](https://nuxt.com/) app*.                                                                           |
| [with-vite-react](https://github.com/yamcodes/arkenv/tree/main/examples/with-vite-react)         | Minimal example of *using ArkEnv in a [Vite](https://vite.dev/) + [React](https://react.dev/) app*.                                             |
| [with-vite-react-zod](https://github.com/yamcodes/arkenv/tree/main/examples/with-vite-react-zod) | Example of *using ArkEnv with [@arkenv/vite-plugin/standard](https://arkenv.js.org/docs/vite-plugin) and [Zod](https://zod.dev/)*.              |
| [with-bun](https://github.com/yamcodes/arkenv/tree/main/examples/with-bun)                       | Minimal example of *using ArkEnv in a [Bun](https://bun.sh/) app*.                                                                              |
| [with-bun-react](https://github.com/yamcodes/arkenv/tree/main/examples/with-bun-react)           | Minimal example of *using ArkEnv in a [Bun + React](https://bun.com/docs/guides/ecosystem/react) full-stack app*.                               |
| [with-elysia](https://github.com/yamcodes/arkenv/tree/main/examples/with-elysia)                 | Minimal example of *using ArkEnv in an [Elysia](https://elysiajs.com/) server*.                                                                 |
| [with-hono](https://github.com/yamcodes/arkenv/tree/main/examples/with-hono)                     | Minimal example of *using ArkEnv in a [Hono](https://hono.dev/) app on Cloudflare Workers*.                                                     |
| [with-nitro](https://github.com/yamcodes/arkenv/tree/main/examples/with-nitro)                   | Minimal example of *using ArkEnv in a [Nitro](https://nitro.build/) 3 API server*.                                                              |
| [with-solid](https://github.com/yamcodes/arkenv/tree/main/examples/with-solid)                   | Minimal example of *using ArkEnv in a [Solid](https://docs.solidjs.com) app*.                                                                   |
| [with-zod](https://github.com/yamcodes/arkenv/tree/main/examples/with-zod)                       | Example of *using ArkEnv with [Zod](https://zod.dev/)* for validation (without ArkType).                                                        |
| [with-valibot](https://github.com/yamcodes/arkenv/tree/main/examples/with-valibot)               | Example of *using ArkEnv with [Valibot](https://valibot.dev/)* for validation (without ArkType).                                                |
| [mix-and-match](https://github.com/yamcodes/arkenv/tree/main/examples/mix-and-match)             | Example of *mixing ArkType with Standard Schema validators like [Zod](https://zod.dev/) and [Valibot](https://valibot.dev/)* in `@arkenv/core`. |

> These examples are written in TypeScript, [the recommended way to work with ArkEnv](https://arkenv.js.org/docs/arkenv/quickstart#configure-typescript). That said, ArkEnv works with plain JavaScript. See the [basic-js](https://github.com/yamcodes/arkenv/tree/main/examples/basic-js) example for details and tradeoffs.

## Contributing an example

Most examples are **synced from playgrounds** in `apps/playgrounds/`. Playgrounds use workspace dependencies (`workspace:*`) for testing new features, while examples use published versions for standalone use.

### Synced examples

These examples are automatically synced from their corresponding playgrounds.
After a successful npm publish, CI waits until the new versions resolve, then
opens or updates a bot PR that refreshes the ArkEnv versions in every example.

Some examples of this mapping (not comprehensive):

| Example           | Playground                   |
| ----------------- | ---------------------------- |
| `basic`           | `apps/playgrounds/node`      |
| `basic-js`        | `apps/playgrounds/js`        |
| `with-bun`        | `apps/playgrounds/bun`       |
| `with-elysia`     | `apps/playgrounds/elysia`    |
| `with-nextjs`     | `apps/playgrounds/nextjs`    |
| `with-nitro`      | `apps/playgrounds/nitro`     |
| `with-nuxt`       | `apps/playgrounds/nuxt`      |
| `with-bun-react`  | `apps/playgrounds/bun-react` |
| `with-vite-react` | `apps/playgrounds/vite`      |

To modify an example:

1. Make changes in the corresponding playground
2. Run `nub run sync:examples` to update the examples
3. Commit both the playground and example changes

### Examples without a playground

`stackblitz`, `with-hono`, `with-nextjs-zod`, `with-valibot`, `with-vite-react-zod`, and `with-zod` have no playground, so you edit them directly. `nub run sync:examples` updates only their ArkEnv versions.

### Adding a new example

1. Create a new playground under `apps/playgrounds/`
2. Add `arkenvExamples` metadata to the playground's `package.json`:
   ```json
   {
     "arkenvExamples": [
       {
         "name": "with-my-tool",
         "packageManager": "npm"
       }
     ]
   }
   ```
3. Run `nub run sync:examples` to generate the example
4. Add the example to this README's list

Each example follows this basic structure:

```
examples/with-<tool-1>-...<tool-n>/
├── README.md         # Documentation specific to the example
├── package.json      # Dependencies and scripts
└── src/             # Source code
    └── index.ts     # Entry point
```
