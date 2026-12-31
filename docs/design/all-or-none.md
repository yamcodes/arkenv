# All or none in a flat `env`

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** undecided. **Suggested public story:** W1 + T1. It replaces the search in [env-sections.md](./env-sections.md), after the maintainer ruled out `env.A.B` and anything that clashes with JSON objects.

## Problem

An optional service, such as email, needs all of its variables or none. Setting half of them should stop the app with a clear error. `env.ts` stays 1-1 with `.env`, every name is written once, `env` stays flat, and it works in ArkType, Zod and Valibot.

## Layer map

- **Writing (W):** how you say which variables belong together
- **Types (T):** what TypeScript knows after one check

Items on different layers compose.

## Metrics

| Metric | Question |
| --- | --- |
| Mirrors `.env` | Does the schema stay a flat list with each name once? |
| Three validators | Is it the same in ArkType, Zod and Valibot? |
| Several | Do ten services stay readable, and fast to type-check? |
| Local | Can you see at the variable that it belongs to a section? |
| Fits today's tools | How much changes in the CLI and the framework packages? |

## The hat

| # | Option |
| --- | --- |
| W1 | Prefixes: `{ allOrNone: ["SMTP_", "STRIPE_"] }` |
| W2 | Blocks in the options: `{ allOrNone: [{ SMTP_HOST: ..., SMTP_PASS: ... }] }` |
| W3 | Lists of names: `{ allOrNone: [["SMTP_HOST", "SMTP_PASS"]] }` |
| W4 | Constants, spread into the schema and listed again in the option |
| W5 | A marker on each value |
| T1 | One check narrows the whole section |
| T2 | Each variable is `T \| undefined`, and is checked by itself |
| T3 | A helper, such as `isSet(env, "SMTP_")` |

## Evaluation

**W1** leaves the schema as it is, so the comments and blank lines from `.env` keep doing the work of titles. The framework packages still find every name, because they read the schema as text. The prefixes autocomplete, and a mistyped one is a type error. The rule is written away from the variables, and a new `SMTP_` variable joins the section without asking. A section can't mix prefixes, such as `DATABASE_URL` with `DB_POOL_SIZE`.

**W2** handles mixed prefixes and shows each section as a block. But the variables are split over two arguments, and the framework packages have to learn to look in the second one.

**W3** writes each name twice. It could be added to W1 later for mixed prefixes.

**W4** loses autocomplete in the constants, and names each section twice.

**W5** would need a different form for each validator.

**T1** is what makes the feature nice to use. TypeScript tracks every combination of sections, so the time doubles with each one. **T2** stays fast, and is still safe, because half a section can't start. **T3** is fast too, but is one more thing to learn.

Seconds to type-check a file with three variables per section, 2027-01-01, TypeScript 5.9:

| Sections | T1 | T2 |
| --- | --- | --- |
| 1 | 0.3 | 0.3 |
| 4 | 0.3 | 0.2 |
| 8 | 0.4 | 0.3 |
| 10 | 0.9 | 0.3 |
| 12 | 3.3 | 0.2 |

## Tier list

- **S:** W1 + T1
- **A:** T2 above about ten sections, W3 for mixed prefixes
- **B:** W2 + T1
- **C:** T3, W4
- **D:** W5

## Usage

```ts
export const env = arkenv(
  {
    PORT: "number.port = 3000",

    // Email
    SMTP_HOST: "string",
    SMTP_PASS: "string",
  },
  { allOrNone: ["SMTP_"] },
);

if (env.SMTP_HOST) env.SMTP_PASS; // string
```

## Left to do if it's built

- `arkenv check` has to know the option, so that it doesn't ask for a section that isn't set
- `@arkenv/nextjs`, `@arkenv/nuxt` and the plugins have to pass it on
- Compiled schemas, such as `arkenv(type({ ... }))`, and prefixes that overlap

## Changelog of this note

- 2027-01-01: First write-up, with W1, T1 and T2 tried in code.
