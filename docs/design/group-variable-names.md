# Variable names in groups

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for the prototype in `prototypes/groups`. Neither `group()` nor this naming is decided. **Suggested public story:** `D1 + O1 + O2 + C1`. If `group()` ships, the naming needs an ADR, because changing it later breaks people's variables.

## Problem

`group()` gives values short names, such as `env.stripe.secretKey`. Someone has to be able to tell which variable that reads, without looking it up, and use the variables they already have.

## Layer map

- **Default name (D):** which variable a path reads
- **Override (O):** how you change it
- **Clashes (C):** what happens when two paths give the same name

Items on different layers compose.

## What we found

Checked on 2027-01-01.

- Almost nobody writes these variables with two underscores. GitHub code search in `.env.example` files, as approximate counts:

  | Variable | `_` | `__` |
  | --- | --- | --- |
  | Stripe secret key | 56,320 | 17 |
  | Stripe webhook secret | 47,744 | 21 |
  | AWS access key ID | 256,000 | 16 |

- pydantic-settings, zod-config and .NET start from the variable and split it into a path. With one underscore, `STRIPE_SECRET_KEY` could be `stripe.secret.key` or `stripe.secretKey`, so they use a separator that names don't contain.
- Effect and Nuxt start from the schema and look up one name, as `group()` does. They use one underscore.
- Go's `env` and pydantic use a prefix exactly as written, including its underscore.

## Metrics

| Metric | Question |
| --- | --- |
| Existing names | Does it read the variables people, hosts and SDKs already use? |
| Predictable | Can you guess the variable from the path, and the path from the variable? |
| Clashes | Can two values read the same variable by accident? |
| Simple | How much is there to learn and configure? |
| Room to change | Can we add or change it later without breaking anyone? |

## The hat

| # | Option |
| --- | --- |
| D1 | One underscore: `STRIPE_SECRET_KEY` |
| D2 | Two underscores between levels: `STRIPE__SECRET_KEY` |
| D3 | Accept both |
| D4 | No default: every name is written by hand |
| D5 | Full variable names as keys: `env.stripe.STRIPE_SECRET_KEY` |
| O1 | `names`, one full name per value |
| O2 | `prefix`, used exactly as written |
| O3 | A `separator` option for all of `arkenv()` |
| C1 | An error at startup, unless one of the two is named by hand |
| C2 | Nothing |

## Evaluation

| | Existing names | Predictable | Clashes | Simple |
| --- | --- | --- | --- | --- |
| D1 | Yes | Path to variable only | Possible, C1 catches them | Yes |
| D2 | No | Both ways | Very rare | Yes, but a new convention |
| D3 | Yes | No, two answers | Possible, and both can be set | No |
| D4 | Yes | Written down | Only by mistake | Repetitive |
| D5 | Yes | Same name | Only by mistake | Repetitive |

**D1** works with an existing `.env` file, hosting integrations that set `STRIPE_SECRET_KEY`, and SDKs that read their own variables. In a `.env` file, you can't see where the group ends.

**D2** is the better notation. The group is visible in the `.env` file, and `DB__URL` can't be confused with a top-level `DB_URL`. Its main reason in other libraries, splitting a name into a path, doesn't apply here. The cost is that nearly every existing variable needs a rename in every environment, or a `names` entry, which brings back the repetition that `group()` removes.

**D3** needs a rule for when both are set, and errors have to pick one name to show.

**D4** and **D5** keep names searchable, but repeat the group's name on every line. The maintainer preferred the form without repetition.

**O1** and **O2** cover different cases: one odd name, or a whole group. As written, `prefix` also covers `PGHOST`, and D2 for one group with `prefix: "STRIPE__"`.

**O3** gives D2 to a whole project. It's one more setting, and can be added later without breaking anyone.

**C1** makes the weak point of D1 safe: a clash is an error that names both paths. **C2** would let two values silently read one variable.

## Tier list

- **S:** D1 + O1 + O2 + C1
- **A:** O3, once someone asks for it
- **B:** D2 + O1
- **C:** D4, D5
- **D:** D3, C2

## Usage

Default:

```ts
stripe: group({ secretKey: "string" }) // STRIPE_SECRET_KEY
```

One odd name:

```ts
db: group({ url: "string.url", poolSize: "number" }, { names: { url: "DATABASE_URL" } })
```

A whole group, including two underscores:

```ts
stripe: group({ secretKey: "string" }, { prefix: "STRIPE__" }) // STRIPE__SECRET_KEY
```

If O3 is added:

```ts
arkenv({ stripe: group({ secretKey: "string" }) }, { separator: "__" })
```

## Changelog of this note

- 2027-01-01: First write-up.
