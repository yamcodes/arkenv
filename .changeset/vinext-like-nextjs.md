---
"arkenv": patch
---

#### Fix `arkenv init` in vinext apps

`arkenv init` now sets up [vinext](https://github.com/cloudflare/vinext) apps like Next.js apps, with `withArkEnv` in `next.config.ts`. Before, it set them up as plain Vite apps, so the page crashed in the browser when a Client Component read a `NEXT_PUBLIC_` variable.

If `init` already added `@arkenv/vite-plugin` to a vinext app, remove it from `vite.config.ts` and follow the [Next.js guide](https://arkenv.js.org/docs/frameworks/nextjs#manual-installation).
