# Which values to redact in errors

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for [#2240](https://github.com/yamcodes/arkenv/issues/2240). **Chosen public story:** N1 + U1 + P1 + R1.

## Problem

A failed check must not print a secret, and must still show enough to fix the config. It has to work when the value is malformed, because errors are only written about invalid values. `@arkenv/core` has to stay under 3 kB.

## Layer map

- **Names (N):** which variables are hidden completely
- **URLs (U):** what is hidden in a URL whose variable isn't recognized
- **Place (P):** where in the code the URL login is removed
- **Received (R):** what `issue.received` does when the value has a login in it

Items on different layers compose.

## Metrics

| Metric           | Question                                      |
| ---------------- | --------------------------------------------- |
| Leaks            | Which realistic secrets still show?           |
| Malformed values | Does it hold when the value doesn't parse?    |
| Fixability       | Can you still see what is wrong?              |
| Predictability   | Can the docs state the rule in a line or two? |
| Size             | Does it fit in core?                          |

## The hat

### Names

| #  | Option                                                                                              |
| -- | --------------------------------------------------------------------------------------------------- |
| N1 | Split camelCase into words, match `password` and `api_key` anywhere, add `pwd` next to another word |
| N2 | Match every word anywhere, including `key`, `pass`, `auth` and `pwd`                                |
| N3 | Hide everything except a list of safe names                                                         |
| N4 | Detect secrets from the value, such as by its randomness                                            |
| N5 | Let users mark their own names                                                                      |

### URLs

| #  | Option                                                      |
| -- | ----------------------------------------------------------- |
| U1 | Hide the login, for any variable                            |
| U2 | Hide the whole value of every `*_URL`                       |
| U3 | Hide the whole value when the URL has a login               |
| U4 | U1, and also query values whose parameter name is sensitive |
| U5 | U1, and also the whole query string                         |
| U6 | Find the login with `new URL()` instead of a pattern        |

### Place

| #  | Option                                                         |
| -- | -------------------------------------------------------------- |
| P1 | In each known value first, then once over the finished message |
| P2 | Only once over the finished message                            |
| P3 | Only in the known values                                       |

### Received

| #  | Option                                                                                      |
| -- | ------------------------------------------------------------------------------------------- |
| R1 | Keep the raw value readable, but leave it out when logged or copied, as for sensitive names |
| R2 | Replace it with the redacted text                                                           |
| R3 | Leave it out of logs for every variable                                                     |

## Evaluation

**N1** hides all the reported names and still shows `PWD`, `KEYBOARD_LAYOUT` and `authorName`. **N2** is shorter, but hides `KEYBOARD_LAYOUT`, `AUTHOR` and `PWD`. **N3** leaks least, but hides most values people need to see. **N4** can't be explained, and misses weak passwords. **N5** composes with N1 and is a separate feature: it only helps people who already know about the gap.

**U1** covers any variable and keeps the host, which is usually what is wrong. **U2** also hides secrets in a query or path, but hides harmless values such as `APP_URL=localhost:3000`, and misses names such as `SENTRY_DSN`. **U3** hides no more secrets than a careful U1, apart from URLs that have both a login and another secret, and costs the host. **U4** also covers `?token=…`. It's the best addition, but takes 44 bytes and doesn't fit. **U5** takes 21 bytes, but hides harmless settings such as `?sslmode=`. Neither covers secrets in a path, such as webhook URLs. **U6** fails on exactly the values that reach an error: an unescaped `/` or space in a password makes the URL invalid.

The U1 pattern therefore hides everything from `//` to the last `@` when there is a `:` between them that doesn't start another URL. The cost is that `http://localhost:3000/@user` loses its host. Without a `:`, a `/` or space ends the login, so that `https://example.com/@user` is still shown. A token with an unescaped `/` or space and no `:`, or a password in a URL with no `@`, can't be told apart from a path or a port yet: [#2263](https://github.com/yamcodes/arkenv/issues/2263).

**P2** loses text: when a validator quotes the value and ArkEnv adds `(was …)`, one match runs from the first URL to the second and removes the explanation between them. **P3** misses a value that the schema changed first. **P1** has neither problem.

**R1** is the rule that sensitive names already follow. **R2** breaks code that reads the value. **R3** can't leak, but removes values such as `PORT` from logs, which people rely on.

## Tier list

**S (chosen)**

- **N1 + U1 + P1 + R1**: closes the reported gaps, keeps the host, and fits in core.

**A**

- **U4** as a later addition, once core has room for it: [#2257](https://github.com/yamcodes/arkenv/issues/2257).
- **N5** as a separate feature, if people ask for it.

**B**

- **U3**: safe, but costs the host.
- **R3**: safest for logs, but a visible change for every variable.

**C**

- **U2**, **U5**, **P2**, **P3**

**D**

- **N2**, **N3**, **N4**, **U6**, **R2**

## S and A usage

```text
S    DB_PWD must be a number (was [REDACTED])
S    REDIS_URL must be a number (was "redis://[REDACTED]@localhost:6379")
A    RPC_URL must be a number (was "https://rpc.dev/?api-key=[REDACTED]")
```

## Current lean

Ship S. U4 and N5 aren't needed to close the change.

## Changelog of this note

- 2026-12-27: First write-up.
