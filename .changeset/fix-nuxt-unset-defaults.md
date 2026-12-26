---
"@arkenv/nuxt": patch
---

#### Fix defaults and unset variables on built Nuxt servers

A variable that was unset at build time reached validation as an empty string, so defaults were ignored and number or boolean defaults stopped the server from starting. Unset variables now use their default, and a required variable that is unset is reported as missing:

```ts
export const env = arkenv({
  WORKERS: "number = 4",
  NUXT_PUBLIC_PORT: "number = 3000",
  NUXT_PUBLIC_FEATURE_FLAG: "boolean = false",
});
```

- Server-only variables can now be set under their own name when the server starts, such as `DATABASE_URL`. Before, only `NUXT_DATABASE_URL` had an effect.
- `env` now returns the validated values while Vue pages render on the server. Before, pages got the raw strings and no defaults.
