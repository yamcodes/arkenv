---
"arkenv": patch
---

#### Fix `arkenv init` in servers that use Vite without a frontend

`arkenv init` added `@arkenv/vite-plugin` to [Nitro](https://nitro.build) API servers with a `vite.config.ts`, so their build failed without the server's secrets. It now only creates `env.ts` there, and the variables are validated when the server starts.

Projects that have `vite` only to run Vitest, without a Vite config or an `index.html`, are no longer set up as Vite apps either.
