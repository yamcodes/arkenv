---
"arkenv": patch
---

#### Resolve the cloned example's schema path before printing `arkenv init --example` next steps

Examples that keep `env.ts` in the project root (such as `with-nextjs`, `with-nextjs-zod`, `with-nuxt`, and `with-nitro`) now report `./env.ts` and `./env` instead of `./src/env.ts`, and examples without a flat schema file omit the schema and import steps.
