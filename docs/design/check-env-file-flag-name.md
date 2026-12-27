# Flag for loading a `.env` file in `arkenv check`

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for [#2188](https://github.com/yamcodes/arkenv/issues/2188). **Chosen public story:** undecided. The current proposal is `--dotenv <file>`, with `--env-file` kept as an alias (stack A1 + B1).

## Problem

When we are done, `arkenv check` with a missing `.env` file gives the CLI's own error (JSON too) and exit code `2`, on every supported Node.js version and however people start the CLI. Commands that work today keep working.

Node.js 22, 24 and 26 look for `--env-file` in the whole command line, also after the script name, and exit with `9` if the file is missing. They stop looking at a bare `--`. No CLI code has run by then.

## Layer map

- **A, the way in:** how a file is passed so that the CLI always sees it.
- **B, the old flag:** what happens to `--env-file`.

A and B compose. The options that repair `--env-file` itself (A8 to A11) need no B.

## Metrics

| Metric        | Question                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| Reliability   | Does a missing file exit with `2` under `npx`, `pnpm exec`, `yarn`, `bunx`, `nubx` and package scripts? |
| Collision     | Does Node.js, or another ArkEnv flag, already use the name?                                             |
| Clarity       | Does the name say it takes a `.env` file, not an environment name or a schema?                          |
| Precedent     | Does a tool our users know use the name the same way?                                                   |
| Compatibility | Do existing commands keep working in a patch release?                                                   |
| Upkeep        | How much platform-specific behavior do we take on?                                                      |

## The hat

### Layer A: the way in

| #   | Option                                                | Notes                                          |
| --- | ----------------------------------------------------- | ---------------------------------------------- |
| A1  | `--dotenv <file>`                                     | From the issue triage.                         |
| A2  | `--file <file>` / `-f`                                | dotenvx documents it in place of `--env-file`. |
| A3  | `--env <file>`                                        | Short.                                         |
| A4  | `--env-path <file>`                                   | Close to the old name.                         |
| A5  | `--envfile <file>`                                    | The old name without a hyphen.                 |
| A6  | `--load <file>` / `--from <file>`                     | Generic verbs.                                 |
| A7  | `arkenv check <file>...`                              | Positional files, no flag.                     |
| A8  | Keep `--env-file`, document exit code `9`             | Option 2 in the issue.                         |
| A9  | Keep `--env-file`, add `--` to the shebang            | `#!/usr/bin/env -S node --`.                   |
| A10 | Keep `--env-file`, start Node.js from a launcher      | A shell or native binary as the bin.           |
| A11 | Tell people to write `npx arkenv -- check --env-file` | Uses Node.js's own stop marker.                |

### Layer B: the old flag

| #  | Option                               | Notes       |
| -- | ------------------------------------ | ----------- |
| B1 | Keep it as a documented alias        | No warning. |
| B2 | Keep it, print a deprecation warning |             |
| B3 | Remove it                            |             |

## Evaluation

**Tested on Node.js 22.24:** a small package whose bin has the A9 shebang, installed and run with a missing file.

| Started with                        | `--env-file`, A9 shebang | `--dotenv` |
| ----------------------------------- | ------------------------ | ---------- |
| `npx`                               | Node.js stops it         | CLI runs   |
| `pnpm exec`                         | Node.js stops it         | CLI runs   |
| `yarn`                              | Node.js stops it         | CLI runs   |
| `nubx`                              | Node.js stops it         | CLI runs   |
| `bunx`                              | CLI runs                 | CLI runs   |
| package script, `node_modules/.bin` | CLI runs                 | CLI runs   |

**A1 `--dotenv`:** Reliable everywhere above, and free in Node.js and ArkEnv. Nuxt's CLI has the same flag with the same meaning: a path to a `.env` file, repeatable, later files win. The one weakness is that it could be read as an on/off switch, which `<file>` in the help and the "Missing value" error cover.

**A2 `--file`:** Reliable, with dotenvx as precedent. For `check` it is unclear which file it means, since the command also takes a schema and an example file. The CLI has a test that rejects `--file` as a schema path, and `-f` is already `--force`.

**A3 `--env`:** Reliable today, but in most tools it names an environment (`--env production`). The CLI reserves `-e` for that reason.

**A4 `--env-path`:** Reliable and clear, with no precedent we found. It is close enough to `--env-file` to mix up, and says nothing about why there are two.

**A5 `--envfile`:** Reliable, but one hyphen from the broken flag. A typo brings the bug back silently.

**A6 `--load` / `--from`:** Reliable but vague. Neither says `.env`.

**A7 positional files:** Reliable and short. `arkenv check src/env.ts` looks like it picks the schema, and a positional argument is harder to take back or extend than a flag.

**A8 document it:** No code, but scripts and agents still get no JSON and the wrong exit code. It doesn't solve the problem.

**A9 shebang:** The only cheap repair of `--env-file`, and it works when the bin starts directly. It fails for `npx`, `pnpm exec`, `yarn` and `nubx`. `npx` is itself a Node.js script, so its own Node.js process stops before ArkEnv is involved, and nothing in our package can change that. It also depends on `env -S`, which not every `env` has.

**A10 launcher:** Fails under `npx` for the same reason, and adds a per-platform file to maintain.

**A11 bare `--`:** Works, but people have to know about it in advance, and its position depends on the runner.

**B1 alias:** Existing commands with a file that exists keep working. The reference page explains the exit code `9` case.

**B2 warning:** Adds noise to commands that work, and suits a later minor release better if we ever want to remove the alias.

**B3 removal:** Breaks working scripts, so it can't go in a patch or minor release.

## Tier list

**S (proposed)**

- **A1 + B1:** solves the problem under every runner, has precedent, and breaks nothing.

**A**

- **A4 + B1:** the runner-up. It behaves the same, but has no precedent and is easy to confuse with `--env-file`.

**B**

- **A2 + B1:** works, but it is unclear which file it means.
- **B2** instead of B1: possible later.

**C**

- **A7**, **A3**, **A6**, **A5:** work, but mislead or invite typos.
- **A9:** partial repair that misses `npx`.

**D**

- **A8**, **A10**, **A11**, **B3:** don't solve the problem, or cost more than it does.

## S and A usage

### One file in CI

**S:** `npx arkenv check --dotenv .env.production --json`

**A:** `npx arkenv check --env-path .env.production --json`

### Several files, later ones win

**S:** `npx arkenv check --dotenv .env --dotenv .env.local`

**A:** `npx arkenv check --env-path .env --env-path .env.local`

### An existing script

**S and A:** `arkenv check --env-file .env` keeps working while the file exists.

## Current lean

Not decided yet, and not part of 1.0.2. The lean is to ship `--dotenv` and keep `--env-file` as an alias. Don't add the shebang change on top: it would make the alias behave differently per runner.

## Changelog of this note

- 2026-12-27: First write-up. Reopened the same day: the maintainer has not settled the design.
