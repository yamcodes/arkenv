# Which values to redact in errors

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for [#2240](https://github.com/yamcodes/arkenv/issues/2240), [#2257](https://github.com/yamcodes/arkenv/issues/2257) and [#2263](https://github.com/yamcodes/arkenv/issues/2263). **Chosen public story:** N1 + U4 + M1 + P1 + R1.

## Problem

A failed check must not print a secret, and must still show enough to fix the config. It has to work when the value is malformed, because errors are only written about invalid values. `@arkenv/core` has to stay under 3 kB.

## Layer map

- **Names (N):** which variables are hidden completely
- **URLs (U):** what is hidden in a URL whose variable isn't recognized
- **Malformed logins (M):** what is hidden after `//name:` when no `@` follows
- **Place (P):** where in the code the URL secrets are removed
- **Received (R):** what `issue.received` does when the value has a URL secret in it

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

### Malformed logins

| #  | Option                                                                |
| -- | --------------------------------------------------------------------- |
| M1 | Hide what follows the `:`, unless it can be a port, and keep the name |
| M2 | Hide the name too                                                     |
| M3 | Hide only when a letter follows the `:`                               |
| M4 | Hide nothing, and document the gap                                    |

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

**U1** covers any variable and keeps the host, which is usually what is wrong. **U2** also hides secrets in a query or path, but hides harmless values such as `APP_URL=localhost:3000`, and misses names such as `SENTRY_DSN`. **U3** hides no more secrets than a careful U1, apart from URLs that have both a login and another secret, and costs the host. **U4** also covers `?token=…`, and follows the same rules as names, so the docs need no second list. It didn't fit in core at first. Shortening the coercion and error code made the room. **U5** is smaller, but hides harmless settings such as `?sslmode=`. Neither covers secrets in a path, such as webhook URLs. **U6** fails on exactly the values that reach an error: an unescaped `/` or space in a password makes the URL invalid.

The U1 pattern therefore hides everything from `//` to the last `@` when there is a `:` between them that doesn't start another URL. A port of up to five digits, followed by a path with its only `@` right after a `/`, is not a login, so `http://localhost:3000/@user` keeps its host. `http://localhost:3000/a@b` still loses it, because it reads the same as a password that starts with digits. Without a `:`, a `/` or space ends the login, so that `https://example.com/@user` is still shown. A token with an unescaped `/` or space and no `:` can't be told apart from that, so it's shown and the docs say so.

In U4, a `-` separates words like a `_` does, and `pwd` counts on its own, because in a URL it isn't the shell's current directory. Parameters after `#` and `;` count too: OAuth puts tokens after `#`, and SQL Server's JDBC URLs separate settings with `;`. A `?` followed by a name starts the query of a nested URL. A value ends at a space, `"` or `&`, because the rest can be the explanation or the next parameter. Percent-encoded names aren't decoded. The rules for names also hide a few harmless settings, such as MongoDB's `authSource`.

**M1** hides `made-up` in `redis://user:made-up` and shows `redis://localhost:6379`. It keeps the name, because `http://localhost:$PORT` and other mistyped ports are common, and the name is then the host. A password that looks like a port is still shown. The hidden part ends at a space or `"`, because in a message the explanation follows there. **M2** costs the host. **M3** misses passwords such as `12ab` and `$ecret`. **M4** leaves a common mistake uncovered: a pasted URL without its host.

**P2** loses text: when a validator quotes the value and ArkEnv adds `(was …)`, one match runs from the first URL to the second and removes the explanation between them. **P3** misses a value that the schema changed first. **P1** has neither problem.

**R1** is the rule that sensitive names already follow. **R2** breaks code that reads the value. **R3** can't leak, but removes values such as `PORT` from logs, which people rely on.

## Tier list

**S (chosen)**

- **N1 + U4 + M1 + P1 + R1**: closes the reported gaps, keeps the host, and fits in core.

**A**

- **U1**: what 1.0.2 shipped. U4 adds to it.
- **N5** as a separate feature, if people ask for it.

**B**

- **M2**: hides a little more, but costs the host.
- **U3**: safe, but costs the host.
- **R3**: safest for logs, but a visible change for every variable.

**C**

- **U2**, **U5**, **M3**, **M4**, **P2**, **P3**

**D**

- **N2**, **N3**, **N4**, **U6**, **R2**

## S and A usage

```text
S    DB_PWD must be a number (was [REDACTED])
S    REDIS_URL must be a URL string (was "redis://[REDACTED]@localhost:6379")
S    RPC_URL must be a URL string (was "rpc.dev/?api-key=[REDACTED]")
S    CACHE_URL must be a URL string (was "redis://user:[REDACTED]")
A    CACHE_URL must be a URL string (was "redis://user:made-up")
```

## Current lean

Ship S. N5 isn't needed to close the change.

## Changelog of this note

- 2026-12-27: First write-up.
- 2026-12-27: U4 moves from A to S, now that core has room for it. Added the malformed logins layer.
