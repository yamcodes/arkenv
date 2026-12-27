---
"arkenv": patch
---

#### Match the env files and schema `arkenv init` writes

In new Vite, Rsbuild and Bun full-stack apps, `arkenv init` now writes the same variables to `env.ts`, `.env` and `.env.example`. `env.ts` used to declare `PORT`, which the env files didn't have, so `arkenv check --verify-example` failed right after setup.

For example, the schema in a new Vite app is now:

```ts
export const env = arkenv({
  DATABASE_URL: "string = 'postgres://localhost:5432/mydb'",
  VITE_API_URL: "string = 'https://api.example.com'",
  NODE_ENV: "'development' | 'production' | 'test' = 'development'",
});
```

With a hosting preset, the env files now also include the default variables, not only the preset's.
