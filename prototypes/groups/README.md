# Groups and conditions prototype

A rough prototype, not a planned feature. It adds one function, `group()`, to the normal `arkenv()`, for variables that belong together. Names come from the path: `secretKey` in `stripe` reads `STRIPE_SECRET_KEY`. `prefix` and `names` override them.

| File | What it shows |
| --- | --- |
| `examples/today.ts` | "All or none" and "pick one" in plain ArkEnv 1.0 |
| `examples/groups.ts` | The same rules with `group()` |
| `use-cases/` | The same small apps with and without `group()`. Run them all with `npx tsx use-cases/run.ts` |
| `sections/` | Newer designs without a new function, tested with ArkType, Zod and Valibot. See `docs/design/env-sections.md` |
| `flat/` | The newest design: `allOrNone` prefixes, with a flat `env`. See `docs/design/all-or-none.md` |
| `lib/arkenv.ts` | The prototype, built on the published `@arkenv/core` |

To try it:

```bash
npm install
cp .env.example .env
npm start
```

Then delete `STRIPE_WEBHOOK_SECRET` from `.env`, run it again, and compare the errors. `npm test` checks the behavior, and `npm run typecheck` checks the types.

## Known limits

- It was only run in plain Node. `@arkenv/nextjs` and `@arkenv/nuxt`, and client code with the Vite and Bun plugins, need work first, because they find variable names by reading `arkenv({ ... })` as text.
- `arkenv check` reports half a group, but `--verify-example` doesn't list the variables of an optional group that isn't set.
- A variable that is both in an optional group and somewhere else turns the group on.
- Groups can't be nested, and a `.narrow()` on a whole group isn't kept.
- Searching for `STRIPE_SECRET_KEY` no longer finds the code that reads it.
- Only `@arkenv/core` was tried, not `@arkenv/standard`.

## What other libraries do

Effect 4.2, zod-config 1.7 and pydantic-settings 2.16 were run with half a Stripe group. The rest is from their docs.

| Library | Names from the path | Override | Half a group |
| --- | --- | --- | --- |
| Effect Config | `STRIPE_SECRET_KEY` | per value | `Config.option` gives `None`, with no error |
| Nuxt runtime config | `NUXT_STRIPE_SECRET_KEY` | default value in code | |
| zod-config | needs `STRIPE__SECRET_KEY` | | error with the path only |
| pydantic-settings | `STRIPE__SECRET_KEY` | `validation_alias`, prefix not added | error with the path only |
| caarlos0/env (Go) | written by hand by default | `env` tag, plus `envPrefix` on a group | |
| convict | always written by hand | `env` | |

zod-config and pydantic-settings split variable names at a separator, so a single `_` is ambiguous and they need `__`. `group()` goes from the schema to the name, so `_` is enough.

For conditions, Envalid has `requiredWhen` and Varlock has `@required=eq($OTHER, foo)`, both set per variable. `.or()` keeps the rule in one place, and TypeScript can narrow on it.
