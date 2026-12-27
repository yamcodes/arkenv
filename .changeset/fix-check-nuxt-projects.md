---
"arkenv": patch
---

#### Fix `arkenv check` in Nuxt projects

`arkenv check` and `arkenv check --verify-example` now read schemas that use `@arkenv/nuxt` or `@arkenv/nuxt/standard`. Before, both commands reported that no schema was found.

```bash
npx arkenv check --env-file .env
```
