# CLI command that checks code against `env.ts`

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for [#2325](https://github.com/yamcodes/arkenv/issues/2325). **Public story:** N1 + F1 + S1 + I1 + P1, approved by the maintainer on 2026-12-28 and recorded in [ADR 0039](../adr/0039-audit-command.md).

## Problem

`arkenv check` tells you whether the values match the schema. Nothing tells you whether the code does: a variable can be read without being declared, or declared and never read. The answer has to be trustworthy enough to fail CI, in every framework ArkEnv supports, without making `npx arkenv` slower to install.

## Layer map

- **Name (N):** what you type
- **Failing (F):** which findings fail the command
- **Sharing (S):** how the CLI and the agent plugin use one scanner
- **Ignoring (I):** how you skip files
- **Parser (P):** what reads the code

Items on different layers compose.

## Metrics

| Metric       | Question                                             |
| ------------ | ---------------------------------------------------- |
| Trust        | Is a failing run always worth fixing?                |
| Clarity      | Can you guess what it does from the name and output? |
| Install size | What does it add to `npx arkenv`?                    |
| Coverage     | Does it work in Vue, Svelte and Astro files too?     |
| Upkeep       | Is there one scanner to fix, or two?                 |

## The hat

| #  | Option                                                              |
| -- | ------------------------------------------------------------------- |
| N1 | `arkenv audit`                                                      |
| N2 | `arkenv check --code`                                               |
| N3 | `arkenv lint`                                                       |
| N4 | An ESLint plugin (Discussion #1691)                                 |
| F1 | Errors for certain problems, warnings for the rest                  |
| F2 | Every finding fails                                                 |
| F3 | Nothing fails unless `--strict` is set                              |
| S1 | A private workspace package, bundled into both                      |
| S2 | The plugin runs `npx arkenv audit --json`                           |
| S3 | The CLI depends on `@arkenv/agent-plugin`                           |
| I1 | `--ignore <glob>`, with tests and config files skipped by default   |
| I2 | A comment in the code                                               |
| I3 | A config file                                                       |
| P1 | `@babel/parser`                                                     |
| P2 | `typescript`, as the plugin does today                              |
| P3 | Regular expressions, as `init` does today                           |

## Evaluation

**N1** matches the plugin's `/arkenv:audit` and Varlock's command. **N2** mixes two jobs and two sets of flags in one command. **N3** suggests `.env` files, which is the idea [#1717](https://github.com/yamcodes/arkenv/issues/1717) turned down. **N4** can't see variables that nothing reads, because ESLint looks at one file at a time.

**F1** fails only for a variable missing from the schema, a server variable in client code, and a public prefix on a secret. Unused variables stay a warning, because another package may read them. Reading a declared variable directly is a warning too: it works, but skips the parsed value. **F2** would fail CI on those guesses. **F3** makes the useful behavior something you have to discover.

**S1** keeps one scanner and the plugin's public `auditProject` function. **S2** would remove that function, which is a breaking change. **S3** adds the MCP SDK and TypeScript to every `npx arkenv`.

**I1** covers build scripts, the main source of noise in a trial on `apps/www` (9 of 13 findings). **I2** is useful for one-off cases, and can be added later without breaking anything. **I3** adds a file for one setting, and [ADR 0033](../adr/0033-cli-schema-location-no-package-json.md) already keeps CLI settings out of `package.json`.

**P1** is already installed with the CLI, through `magicast`. **P2** adds a large dependency to `npx arkenv`. **P3** also matches comments and strings, and can't see how `env` is used.

## Trial

A prototype with P1 on this repo, 2026-12-28:

- `apps/www`: 216 files in about 0.2 seconds. It found two variables in `lib/config/release.ts` that aren't in the schema, and three in the schema that nothing reads.
- `apps/dash`: `dashfy-server.ts` reads `HOST` and `PORT` directly.
- `examples/with-nextjs`: the server variable that the example reads in client code on purpose.
- `examples/with-nuxt`: three variables were wrongly reported as unused, because they are only read in the Vue template. The scanner has to read templates too.
- `NEXT_RUNTIME` was reported as missing, although Next.js sets it. The list of runtime variables needs it.

## Tier list

- **S:** N1 + F1 + S1 + I1 + P1
- **A:** I2, once someone asks for it
- **B:** N2, S2
- **C:** N4, F3, I3
- **D:** N3, F2, S3, P2, P3

## Usage

In CI:

```bash
arkenv audit
```

In an app with build scripts:

```bash
arkenv audit --ignore "bin/**"
```

## Changelog of this note

- 2026-12-28: First write-up, with a trial on this repo.
- 2026-12-28: N1 and F1 approved. Promoted to ADR 0039.
