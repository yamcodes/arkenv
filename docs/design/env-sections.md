# Sections in `env.ts`

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** undecided. **Suggested public story:** S1. It follows the `group()` prototype, which the maintainer turned down because it fights the idea that `env.ts` mirrors `.env`. Names inside `group()` were weighed in [group-variable-names.md](./group-variable-names.md).

## Problem

Some variables only make sense together, such as an optional email service. All of them should be set, or none, and one check should tell TypeScript so. Several such services should stay readable, `env.ts` should still look like `.env`, and it should feel native in ArkType, Zod and Valibot.

## Layer map

All options answer the same question: how you write a set of variables that belong together. They don't compose.

## Metrics

| Metric | Question |
| --- | --- |
| Mirrors `.env` | Is each name written once, as in `.env`, and can you search for it? |
| Native | Is it a plain object, or the validator's own object? |
| Three validators | Does it work the same in ArkType, Zod and Valibot? |
| Several | Do ten services stay readable, and fast to type-check? |
| Clear errors | Are all problems reported at once, by their `.env` names? |
| Safe in 1.x | Do existing schemas keep their meaning? |

## The hat

| # | Option |
| --- | --- |
| S1 | A nested object with full names: `email: { SMTP_HOST, SMTP_PASS }`. A key that isn't in capitals is a section |
| S2 | A key that ends in `_` is a prefix: `SMTP_: { HOST, PASS }` |
| S3 | A nested object in capitals is a prefix: `SMTP: { HOST, PASS }` |
| S4 | One `arkenv()` call per section, with an option such as `allOrNone` |
| S5 | A comment as the key: `"# Email?": { ... }`, with a flat `env` |
| S6 | An option with a list of blocks: `optional: [{ ... }]`, with a flat `env` |
| S7 | `group({ host, pass })`, with names from the path |
| S8 | ArkType's `.or()`, as today |

## Evaluation

S1, S2 and S4 were tried in code with all three validators. S7 and S8 were tried earlier with ArkType. S3, S5 and S6 were judged from what the others showed.

| | Mirrors `.env` | Native | Three validators | Several | Clear errors | Safe in 1.x |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Yes | Yes | Yes | Yes | Yes | Nearly |
| S2 | Names are split | Yes | Yes | Yes | Yes | Yes |
| S3 | Names are split | Yes | Yes | Yes | Yes | No |
| S4 | Yes | Yes | Yes | Yes | One section at a time | Yes |
| S5 | Yes | No | Not in the same way | Slow types | Yes | Yes |
| S6 | Yes | Partly | Yes | Slow types | Yes | Yes |
| S7 | No | No | Not tried | Yes | Yes | Yes |
| S8 | Twice | Yes | Not in the same way | No | No | Yes |

**S1** needs one rule: capitals are a variable, anything else is a section. The section can mix prefixes, such as `STRIPE_SECRET_KEY` with `NEXT_PUBLIC_STRIPE_KEY`, or `DATABASE_URL` with `DB_POOL_SIZE`. A nested object with a lowercase key means JSON in a lowercase variable today. If that variable is set, it still wins, so only schemas that rely on it being missing change.

**S2** reads well next to `.env`, and no real variable name ends in `_`. But `SMTP_PASS` can't be searched for, and a section can't mix prefixes.

**S3** looks nicer than S2, but `DB: { HOST: "string" }` already means JSON in `DB`. An optional one that is unset today would start reading `DB_HOST`, and could stop an app that works.

**S4** is the smallest change: a few lines around the existing parser. But a second broken section only shows up once the first is fixed, and `env` becomes several exports.

**S5** and **S6** keep `env` flat, so TypeScript has to track every combination of set and unset sections. Checking only such types took 0.4 seconds for 10 sections and 8.6 for 14, and 16 didn't finish in 50. S1 to S4 return an object per section, and don't have this problem.

**S7** and **S8** are covered above: one hides the names, the other writes them twice.

In all options, Next.js, Nuxt and client code in Vite and Bun need work, because they read variable names from the text of `env.ts`.

## Tier list

- **S:** S1
- **A:** S4
- **B:** S2
- **C:** S5, S6, S7, S8
- **D:** S3

## Usage

```bash
PORT=3000

# Email
SMTP_HOST=mail.example.com
SMTP_PASS=...
```

S1, in ArkType and Zod:

```ts
arkenv({
  PORT: "number.port = 3000",
  "email?": { SMTP_HOST: "string", SMTP_PASS: "string" },
});

arkenv({
  PORT: z.number().default(3000),
  email: z.object({ SMTP_HOST: z.string(), SMTP_PASS: z.string() }).optional(),
});

if (env.email) env.email.SMTP_PASS;
```

S4:

```ts
export const email = arkenv({ SMTP_HOST: "string", SMTP_PASS: "string" }, { allOrNone: true });

if (email) email.SMTP_PASS;
```

## Changelog of this note

- 2027-01-01: First write-up, with S1, S2 and S4 tried in code.
