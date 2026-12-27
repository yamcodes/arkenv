# What the Nuxt module throws when a logger is set

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for `#2187`. **Chosen public story:** A2 + B1.

## Problem

With `logger` or `logLevel` set, the validation details must go to that logger and only there, and an invalid environment must still stop Nuxt. With neither set, the output must stay as it is.

Nuxt prints every error a module throws, so the thrown message is a second output channel that ArkEnv's logger does not control.

## Layer map

- **Failure (A):** how the module stops Nuxt after a validation error.
- **Trigger (B):** when the details go through the logger at all.

## Metrics

| Metric        | Question                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------- |
| Honesty       | Do `logger` and `logLevel` really control where the details show up?                     |
| Safety        | Does an invalid environment still stop dev and build, without breaking the host process? |
| Noise         | Are the details printed once?                                                            |
| Compatibility | Is the output unchanged when neither option is set?                                      |

## The hat

| #  | Option                                                      | Notes                                    |
| -- | ----------------------------------------------------------- | ---------------------------------------- |
| A1 | Log, then throw the full message                            | Same error as without options            |
| A2 | Log, then throw a short message                             | `[ArkEnv] Environment validation failed` |
| A3 | Log, then `process.exit(1)`                                 | What `@arkenv/nextjs` does               |
| A4 | Log, then throw a short message with the details in `cause` |                                          |
| B1 | Only when `logger` or `logLevel` is set                     |                                          |
| B2 | Always, through the default logger                          | What `@arkenv/nextjs` does               |

## Evaluation

**A1 Full message** — Safe, but not honest: `logLevel: "silent"` still shows every detail, because Nuxt prints the error. Other levels print the details twice.

**A2 Short message** — Honest and quiet: the details appear once, or not at all with `silent`. Nuxt still fails with a clear ArkEnv error. The cost is that `silent` hides which variable is wrong, which is what the user asked for.

**A3 Exit** — Honest, but it kills any process that loads Nuxt in code, such as a test runner, and skips Nuxt's own error handling. Next.js has no equivalent hook, so matching it here buys nothing.

**A4 Cause** — Keeps the details for code that catches the error, but error printers commonly include `cause`, which brings back A1's problem.

**B1 When set** — Keeps today's output for everyone else.

**B2 Always** — Changes the default output, which the issue rules out.

## Tier list

- **S:** A2 + B1. The only stack that passes every metric.
- **A:** none.
- **B:** A4 + B1. Useful to code that catches the error, but it can leak the details again.
- **C:** A1 + B1. The options would only half work.
- **D:** A3 with either trigger, and B2 with any failure.

## S usage

Send the details to your own logger:

```ts
arkenv: { logger: myLogger }
```

```text
(myLogger) ❌ [ArkEnv] Environment validation failed:
(myLogger) NUXT_PUBLIC_PORT must be a number (was a string)
ERROR  [ArkEnv] Environment validation failed
```

Hide the details:

```ts
arkenv: { logLevel: "silent" }
```

```text
ERROR  [ArkEnv] Environment validation failed
```

## Current lean

Ship A2 + B1. Nothing else is needed to close the issue.

## Changelog of this note

- 2026-12-27: First write-up.
