---
"arkenv": patch
---

#### Check server-only variables in Next.js projects

`arkenv check` now validates the server-only variables of schemas that use `@arkenv/nextjs` or `@arkenv/nextjs/standard`. Before, it only validated the public ones, and reported "No issues found" when a variable such as `DATABASE_URL` was missing or invalid.

```bash
npx arkenv check --env-file .env
```

`arkenv check --verify-example` now also finds server-only variables that are missing from `.env.example`.
