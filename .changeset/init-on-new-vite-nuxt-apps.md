---
"arkenv": patch
---

#### Run `arkenv init` in new Vite, Rsbuild and Nuxt apps

`arkenv init` no longer stops with "Strict mode must be enabled" in new apps from these templates:

- **Vite and Rsbuild:** TypeScript 6 and later turn on `strict` by default, so `init` now accepts a `tsconfig` that leaves it out.
- **Vite:** the generated `env.ts` no longer has an unused import, which failed the type check in `npm run build`.
- **Nuxt:** `init` now reads the app config that the root `tsconfig.json` references.
