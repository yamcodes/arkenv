# Prototype: check that env values really work

`arkenv check` says a value looks right. This tries out a check that says it works, for example that the database accepts the password. It isn't a feature, and nothing here is decided.

`src/cli.ts` stands in for a possible `arkenv check --live`. It loads `env.ts`, which validates as usual, and then runs the functions in `env.check.ts`.

```sh
npm install
npx tsx example/shop-api.ts &
npx tsx src/cli.ts example .env
```

`.env` needs the variables from `example/env.ts`. The shop API accepts the key `shop-good-key`.

## What was run

Run on 2027-01-02 with a local Postgres 16, a local Redis, the local shop API, and the real npm registry with a made-up token. Stripe wasn't reachable from there, so its check only showed the "couldn't tell" case. No real key was used.

| Way to write a check | Result |
| --- | --- |
| Async ArkType `narrow` | **Passes a bad value.** ArkType is synchronous, so the promise counts as "valid" and `env` is returned before the check ends (`trials/async-arktype.ts`) |
| Async Zod `refine` | ArkEnv refuses: "Async validation is not supported" (`trials/async-zod.ts`) |
| Functions inside `env.ts` | The app carries them. Importing `pg` there added 85 KB to a Node bundle and broke the browser bundle |
| Shell commands | `curl` exits 0 on a 401 unless you add `--fail`, and `psql "$DATABASE_URL"` showed the password in the process list |
| A plain script that imports `env` | Works today with no ArkEnv feature (`trials/plain-script.ts`, 40 lines) |
| Functions in `env.check.ts` | Works. A wrong name or value type is a type error (`trials/types.ts`) |

## What the runner adds to a plain script

- A third answer, "couldn't tell", for timeouts, rate limits, outages and refused connections. They don't prove that the value is wrong.
- Values and URL passwords are removed from error messages.
- A time limit for every check, all of them running at once.
- A list of the variables that have no check.
