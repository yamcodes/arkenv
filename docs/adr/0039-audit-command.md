# ADR 0039: `arkenv audit` checks code against the schema

## Status

Accepted

## Context

`arkenv check` compares values with the schema. Nothing compared the code
with it: a variable could be read without being declared, or declared and
never read. The agent plugin had a scanner for raw access and secret leaks,
but it never loaded the schema and only ran through MCP.

The command's name, its exit codes, and what fails CI are public, so they are
hard to change. [#2325](https://github.com/yamcodes/arkenv/issues/2325) and
[the design note](../design/cli-audit.md) compare the options.

## Decision

1. **A separate command, `arkenv audit`.** It needs no environment values, so
   it doesn't belong on `check`.
2. **Only certain problems fail.** A variable that is missing from the schema,
   a server variable in client code, and a public prefix on a secret are
   errors (exit `4`). Unused variables, direct reads of declared variables, and
   files with syntax errors are warnings (exit `0`).
3. **Stay quiet when unsure.** Unused variables aren't reported when the
   whole `env` object is passed on or a file can't be parsed. Public names that
   end in `API_KEY` or `TOKEN` aren't reported, because some of those keys are
   meant for the browser.
4. **One scanner.** `packages/internal/audit` (`@repo/audit`) parses files with
   `@babel/parser` and is bundled into the CLI and `@arkenv/agent-plugin`. The
   plugin keeps its own rule IDs and its public `auditProject` function.
5. **Load the schema like `check` does.** `audit` uses the same discovery
   ([ADR 0033](0033-cli-schema-location-no-package-json.md)) and loader
   ([ADR 0027](0027-cli-schema-inspection.md)).
6. **`--ignore <glob>` is the only setting.** Tests and `*.config.*` files are
   ignored by default. What ignored files read still counts as used.

## Rejected alternatives

- **`arkenv check --code`.** Mixes two jobs and two sets of flags.
- **`arkenv lint`.** Suggests linting `.env` files, which ArkEnv leaves to
  other tools.
- **An ESLint plugin.** ESLint looks at one file at a time, so it can't find
  unused variables.
- **Failing on every finding.** CI would fail on guesses, and people would
  turn the command off.
- **Parsing with `typescript`.** It would be a large new dependency for
  `npx arkenv`. `@babel/parser` is already installed through `magicast`.

## Consequences

- Moving a finding from warning to error, or adding a new error, can break
  someone's CI. Add new findings as warnings, or save them for a major release.
- A new framework that uses its own file format needs support in
  `@repo/audit` before its unused variables can be trusted.
- On Next.js, `audit` needs the generated `.arkenv` folder, as `check` does.
