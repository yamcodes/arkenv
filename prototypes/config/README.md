# Config on top of ArkEnv

An experiment, not a planned feature: can `defineConfig(env)` turn the flat, validated `env` into `config.db.poolSize`, without listing anything?

**Verdict: it works, but it isn't worth a package.** The editor can't link `config.database.url` back to `DATABASE_URL`. A hand-written object can, at the cost of one line per section.

```bash
npm install --legacy-peer-deps
npm test
npm run rules   # what each automatic rule does to realistic env files
npm run editor  # go to definition, references and hover, in TypeScript 7
```

## What works

`lib/define-config.ts` takes any flat object. It was run with `@arkenv/core`, `@arkenv/standard` and T3 Env. The types follow the runtime, and checking 200 variables took 0.4 seconds.

- **Rule:** the first word is always the section, so adding a variable never moves another one. `DATABASE_URL` is `database.url`, even on its own.
- **Public variables** go in `config.public`, so they don't mix with secrets.
- **Changes:** `defineConfig(env, { DATABASE: "db", BETTER_AUTH: "auth", MAX: false })`.

## What doesn't

- **The link to the variable is lost.** Go to definition on `config.database.url` finds nothing, Find references on `DATABASE_URL` doesn't list it, and its JSDoc is gone. TypeScript 5.9 and 7.1 agree. A renamed key in a mapped type has no link to the original.
- **A tag in the type** (`string & { from?: "DATABASE_URL" }`) shows the name on hover, but makes every type noisy and doesn't bring back the link.
- **Full names in a section** (`config.database.DATABASE_URL`) keep the link, but only add a word to `env.DATABASE_URL`.
- **Some names split badly:** `better.authSecret`, `max.uploadSize`, `node.env`.
- **Half a section can't be noticed.** ArkEnv leaves unset optional variables out of its output, so a view of it can't know that `SMTP_PASS` was expected.
- **In the browser**, `env.STRIPE_SECRET_KEY` from `@arkenv/nextjs` throws a clear error. The config silently has no `stripe` section.

The other rule, a section only when two variables share a first word, also has a bug that can't be fixed from the output alone. If one of the two is optional and unset, the types say `config.database.url` and the runtime has `config.databaseUrl`. See `lib/shared-word.ts`.

## Existing libraries

All were run with ArkEnv's output, in `libraries/test.ts`. node-config was run by hand.

| Library | Takes ArkEnv's output | What you still write |
| --- | --- | --- |
| zod-config | Yes, as `customEnv` | The whole schema again. `DB_POOL_SIZE` is `db.pool.size` |
| Effect Config | Yes, turned back into strings | The whole schema again |
| convict | Yes | The object by hand, and the schema again |
| c12, node-config | Yes | The object by hand |
| NestJS `registerAs` | Yes | The object by hand. The types come from it |

None maps the names and reuses the types.
