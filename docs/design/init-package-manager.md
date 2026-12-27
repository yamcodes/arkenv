# How `arkenv init` picks a package manager

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for [#2230](https://github.com/yamcodes/arkenv/issues/2230), [#2256](https://github.com/yamcodes/arkenv/issues/2256), and [#2266](https://github.com/yamcodes/arkenv/issues/2266). **Chosen public story:** `A6 + B1 + C2`.

## Problem

`arkenv init` must finish in a project that uses Nub or pnpm, also when it was started with the documented `npx` command. It must also finish for a new project created from an example. npm can't install into the `node_modules` that Nub or pnpm creates, so choosing the wrong package manager ends in a crash after the schema has been written. In a pnpm, Yarn, or Bun project that has no `node_modules` yet, npm does work, but it leaves a second lockfile behind.

## Layer map

- **Layer A, detection:** which signal wins when the CLI was started by one package manager and the project uses another?
- **Layer B, build scripts:** `nub install` exits with an error when a dependency has a build script nobody approved. Who approves the ones in our examples?
- **Layer C, unusable package manager:** what happens when the project's package manager isn't installed, or can't install this project?

The layers compose. A complete answer picks one of each.

## Metrics

| Metric     | Question                                                          |
| ---------- | ----------------------------------------------------------------- |
| Works      | Does `init` finish for Nub and pnpm users, also on `npx`?         |
| Patch-safe | Can it change the outcome for a project where `init` works today? |
| Security   | Does it run only build scripts that we looked at?                 |
| Lasting    | Does the user's next `nub install` work too?                      |
| Simplicity | How much code and how many special cases does it add?             |

## The hat

### Layer A: detection

| #  | Option                                                  | Notes                                                        |
| -- | ------------------------------------------------------- | ------------------------------------------------------------ |
| A1 | The package manager that started the CLI always wins    | The behavior before this change, plus Nub's user agent       |
| A2 | Same, but a Nub project beats an npm user agent         |                                                              |
| A3 | Any package manager found in the project beats npm      | Also covers pnpm                                             |
| A4 | Ask in the wizard when the two disagree                 |                                                              |
| A5 | The package manager that wrote `node_modules` beats npm | pnpm and Nub name themselves in `node_modules/.modules.yaml` |
| A6 | A3 after A5, with npm's own traces protected            | See "How A6 decides"                                         |
| A7 | Keep npm, but add `--no-package-lock`                   |                                                              |

### Layer B: build scripts

| #  | Option                                                | Notes                                               |
| -- | ----------------------------------------------------- | --------------------------------------------------- |
| B1 | Commit `allowScripts` to the examples that need it    | A `package.json` field that both npm and Nub read   |
| B2 | Let the CLI write the approvals before it installs    | What `init` does for pnpm, in `pnpm-workspace.yaml` |
| B3 | Run `nub approve-builds --all` when the install fails |                                                     |
| B4 | Turn off `strictDepBuilds` for the install            |                                                     |

### Layer C: unusable package manager

| #  | Option                                       | Notes                                   |
| -- | -------------------------------------------- | --------------------------------------- |
| C1 | Run it anyway                                | Fails after the schema has been written |
| C2 | Warn and use npm, refuse when npm can't work | Checked before any file is written      |
| C3 | Always refuse                                |                                         |

## How A6 decides

A package manager other than npm that started the CLI wins. Under `npx`, or without a user agent, the first match decides. The project directory comes first, then the root of the workspace that includes it:

1. The package manager that last wrote `node_modules`, when that is npm, pnpm, or Nub. Bun leaves npm's marker in place, so npm doesn't count in a Bun project without an npm lockfile.
2. The `packageManager` field.
3. A lockfile, with npm's own first.

A parent directory counts only when its workspace patterns include the project.

## Evaluation

**A1** leaves `npx arkenv init`, the command in our docs, crashing in Nub projects.

**A2** fixes both commands. It only changes projects where npm crashes today, so it is safe in a patch. The cost is one special case.

**A3** is the more general rule, and `npx arkenv init` in a pnpm project does crash with the same npm error. But it also changes npm projects that work today: a leftover `yarn.lock`, or a `packageManager` field in a parent directory, would start to win over npm. A6 solves both.

**A4** can't help `--yes`, `--agent`, or CI, and asks a question whose answer the project already gives.

**A5** changes the outcome only where pnpm or Nub installed the project, which is where npm fails or mixes two layouts. When npm has installed there too, the last one to install wins. A leftover lockfile, a `packageManager` field, or an unrelated parent directory can't trigger it, so it is safe in a patch. It also covers Nub projects that keep an npm or pnpm lockfile, which A2 misses. It does nothing before the first install, where npm still works but adds a second lockfile.

**A6** covers projects that have not been installed yet, plus Yarn and Bun. npm's traces go first within each step, and unrelated parent directories don't count, so npm projects keep npm.

**A7** adds no lockfile, but the project's own lockfile then misses the new packages, and a frozen install in CI fails.

**B1** approves named packages in files we review, adds no CLI code, and keeps working for later installs and for people who copy an example by hand. New examples with build scripts need the field as well.

**B2** works, but adds a second list to keep in step with the examples, which are the only place it matters. Adding ArkEnv to an existing project brings in no build scripts.

**B3** approves scripts nobody looked at, which defeats the check.

**B4** gets `init` through, but the user's next `nub install` fails.

**C1** would break projects where `npx arkenv init` works today. For example, Yarn 1 exits with an error when the `packageManager` field names Yarn 4, and Yarn 1 rewrites a Yarn 4 lockfile in its own format.

**C2** keeps those working and tells the user why npm was used. It refuses only when pnpm or Nub wrote `node_modules`, where npm crashes.

**C3** is stricter, but blocks people for whom npm works.

## Tier list

- **S:** `A6 + B1 + C2`.
- **A:** `A2 + A5 + B1`, which shipped in 1.0.2 and 1.0.3. `C3`.
- **B:** `B2`, if examples ever stop being the only source of build scripts.
- **C:** `A1`, `A3`, `A7`, `B4`.
- **D:** `A4`, `B3`, `C1`.

## S and A usage

| `npx arkenv init` in                                      | S                       | A             |
| --------------------------------------------------------- | ----------------------- | ------------- |
| a Nub project                                             | `nub add`               | `nub add`     |
| a pnpm project                                            | `pnpm add`              | `pnpm add`    |
| a pnpm project without `node_modules`                     | `pnpm add`              | `npm install` |
| a Yarn or Bun project                                     | `yarn add` or `bun add` | `npm install` |
| an npm project with a leftover `yarn.lock`                | `npm install`           | `npm install` |
| a pnpm project without `node_modules`, pnpm not installed | `npm install`, warns    | `npm install` |

## Changelog of this note

- 2026-12-27: First write-up.
- 2026-12-27: Added A5 for pnpm projects.
- 2026-12-27: Added A6, A7, and Layer C for projects that have not been installed yet, Yarn, and Bun.
