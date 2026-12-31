# Groups and conditions prototype

A rough prototype, not a planned feature. It adds one function, `group()`, to the normal `arkenv()`, for variables that belong together.

| File | What it shows |
| --- | --- |
| `examples/today.ts` | "All or none" and "pick one" in plain ArkEnv 1.0 |
| `examples/groups.ts` | The same rules with `group()` |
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
- Only `@arkenv/core` was tried, not `@arkenv/standard`.
