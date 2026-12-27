# Default variables in `arkenv init`

Living evaluation, not an ADR. Update this file as options enter or leave the hat.

**Status:** working note for `#2236`. **Chosen public story:** A1 + B1.

## Problem

When `arkenv init` finds no variables in a project, it writes defaults. The variables in `env.ts`, `.env` and `.env.example` must be the same on every framework, so that `arkenv check --verify-example` passes right after setup.

## Layer map

- **Defaults:** which variables a new app starts with
- **Sync:** what keeps the schema and the env files the same

## Metrics

| Metric       | Question                                                          |
| ------------ | ----------------------------------------------------------------- |
| Usefulness   | Would a new app on this framework use these variables?            |
| Teachability | Do they show what ArkEnv does, including the client/server split? |
| Consistency  | Do they match the other frameworks and the docs?                  |
| Safety       | Can the two sides drift apart again?                              |
| Size         | Is it small enough for a patch release?                           |

## The hat

### Defaults

| #  | Option                                                   | Notes                                         |
| -- | -------------------------------------------------------- | --------------------------------------------- |
| A1 | Change the schema: `DATABASE_URL` and the client API URL | The env files already have these              |
| A2 | Change the env files: `PORT` only                        | The schema already has this                   |
| A3 | Write all of them in both places                         | `PORT`, `DATABASE_URL` and the client API URL |
| A4 | Client API URL only                                      |                                               |
| A5 | No defaults                                              | Empty schema and env files                    |

### Sync

| #  | Option                                                    | Notes                                            |
| -- | --------------------------------------------------------- | ------------------------------------------------ |
| B1 | Keep two definitions and test that they match             | Covers every framework and validator             |
| B2 | Generate both from one definition                         | Each dialect renders fields from shared metadata |
| B3 | Let `--verify-example` skip variables that have a default | Changes `check` instead of `init`                |

## Evaluation

**A1** shows one server variable and one client variable, which is the split the plugins enforce. Next.js, Nuxt and the Vite, Rsbuild and Bun docs already use the same pair.

**A2** is the smallest output, but Vite and Rsbuild don't read `PORT` themselves, and nothing would show the client prefix.

**A3** works, but adds a variable that most of these apps don't use.

**A4** is the most honest choice for an app with no server, but it hides the client/server split and differs from Next.js and Nuxt.

**A5** can't drift, but leaves the user with nothing to edit.

**B1** is small, and the test fails if either side changes alone. The sample values stay written in two places.

**B2** removes that duplication, but needs a new field type in all three dialects.

**B3** hides the mismatch: the example variables still wouldn't be validated. It also weakens a check that people run in CI.

## Tier list

- **S:** A1 + B1
- **A:** B2, as a later refactor
- **B:** A3, A4
- **C:** A2
- **D:** A5, B3

## S and A usage

### A new Vite app

**S:**

```ts
export const env = arkenv({
  DATABASE_URL: "string = 'postgres://localhost:5432/mydb'",
  VITE_API_URL: "string = 'https://api.example.com'",
  NODE_ENV: "'development' | 'production' | 'test' = 'development'",
});
```

```dotenv
DATABASE_URL=postgres://localhost:5432/mydb
VITE_API_URL=https://api.example.com
```

Rsbuild uses `PUBLIC_API_URL` and Bun full-stack uses `BUN_PUBLIC_API_URL`. `NODE_ENV` stays out of the env files because Vite and Rsbuild would read it during a build.

**A:** the output is the same. Only the CLI's internals change.

## Current lean

Ship A1 + B1. B2 is not needed to fix the bug.

## Changelog of this note

- 2026-12-27: First write-up.
