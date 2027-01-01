---
"arkenv": minor
---

#### Check your code against the schema with `arkenv audit`

`arkenv audit` finds the places where your code and `env.ts` disagree:

```sh
npx arkenv audit
```

```txt
✘ 2 errors
  app/checkout/page.tsx:14  STRIPE_KEY isn't in env.ts
  components/status.tsx:8   DATABASE_URL is only available on the server
⚠ 1 warning
  env.ts:9  OLD_API_URL is never used
```

Missing variables, server variables in client code, and public secrets fail the command, so you can run it in CI. Unused variables and direct `process.env` reads are only warnings. It needs no environment values. Use `--ignore "scripts/**"` to leave out files.
