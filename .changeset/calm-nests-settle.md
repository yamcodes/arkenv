---
"arkenv": patch
---

#### Fix `arkenv init` in NestJS projects

`arkenv init` no longer installs `@arkenv/vite-plugin` in NestJS 12 apps, which have Vite only to run their tests.

It also creates the schema in `src/env.ts` when `tsconfig.json` sets `"rootDir": "."` and the project has a `src` folder. Before, `env.ts` ended up outside the folder that NestJS builds.
