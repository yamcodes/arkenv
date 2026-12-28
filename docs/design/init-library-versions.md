# Keeping `arkenv init` and the libraries it installs compatible

Living evaluation, not an ADR. Update this file if the options are reopened.

**Status:** accepted as [ADR 0038](../adr/0038-init-respects-release-age-limits.md) for [#2299](https://github.com/yamcodes/arkenv/issues/2299). **Chosen public story:** `A3 + B2 + C1`.

## Problem

`npx arkenv init` runs the newest CLI, but the project's package manager may install older libraries. pnpm and Nub skip versions that are less than 24 hours old by default, and people can set a longer limit. When we are done, `init` must work with the versions the user gets, and must not get around their limit.

Nothing is broken today. Every stable 1.x library has all the entry points that `init` uses, and new Next.js, Nuxt and Vite apps built fine with older libraries (see [What we tested](#what-we-tested)). This is about the next feature, and the next major version.

## Layer map

- **Layer A, request:** which version does `init` ask the package manager for?
- **Layer B, compatibility:** how do we know the CLI works with an older library?
- **Layer C, message:** what does the user hear about it?

The layers compose. A complete answer picks one of each.

## Metrics

| Metric     | Question                                                       |
| ---------- | -------------------------------------------------------------- |
| Respects   | Does the user's age limit stay in force?                       |
| Works      | Does `init` give a working setup with whatever gets installed? |
| Majors     | Does it still hold in the days around 2.0.0?                   |
| Reach      | Does it help people with a limit longer than 24 hours?         |
| Speed      | Can we still ship an urgent fix right away?                    |
| Simplicity | How much code and routine work does it add?                    |

## The hat

### Layer A: request

| #  | Option                                      | Notes                                                                |
| -- | ------------------------------------------- | -------------------------------------------------------------------- |
| A1 | The bare name, `@arkenv/core`               | Today. Also TanStack, Tailwind's upgrade tool and Varlock            |
| A2 | The CLI's own version                       | create-next-app, Prisma, Storybook, create-turbo                     |
| A3 | The major version, `@arkenv/core@1`         | `init` already does this with `arktype@2` for older Next.js versions |
| A4 | A minimum for each package, `@^1.2.0`       | Raised when `init` needs something newer                             |
| A5 | Read the limit and pick a version ourselves | Angular's `ng update`                                                |
| A6 | Turn the limit off for ArkEnv               | Storybook, when it can't ask                                         |

### Layer B: compatibility

| #  | Option                                                   | Notes                                                |
| -- | -------------------------------------------------------- | ---------------------------------------------------- |
| B1 | Nothing                                                  | Today                                                |
| B2 | Test the new CLI with day-old libraries before a release | More apps in the [new-app check](./new-app-check.md) |
| B3 | A written rule only                                      | "Release the library a day before the CLI part"      |
| B4 | `init` checks the installed version and adapts           |                                                      |
| B5 | Move the CLI's `latest` tag a day after publishing       | `npx` then waits a day too                           |
| B6 | In a pnpm project, hand over to `pnpm dlx arkenv`        | pnpm applies its limit to the CLI too                |

### Layer C: message

| #  | Option                                     | Notes                                              |
| -- | ------------------------------------------ | -------------------------------------------------- |
| C1 | Nothing extra                              | The package manager's own output shows the version |
| C2 | Warn when an older version was installed   | Drafted, then dropped                              |
| C3 | Stop when the installed version is too old | Needs B4's version check                           |

## Evaluation

**A1** respects the limit, but it has no lower or upper bound. On the first day of 1.0.0, pnpm went back to a release candidate. On the first day of 2.0.0, the 2.x CLI would get 1.x libraries. If we publish the 2.0.0 libraries a day earlier instead, the 1.x CLI installs those.

**A2** always matches. It fails on Respects: pnpm installs the new version anyway and adds it to `minimumReleaseAgeExclude`, and Nub refuses to install. The packages also have their own version numbers ([ADR 0012](../adr/0012-independent-versioning-strategy.md)), so the CLI would have to carry a list.

**A3** respects the limit, because an older 1.x version satisfies it, and never crosses a major version. It costs one suffix. Its weak spot is the first day of a major: if the CLI and the libraries come out together, pnpm bypasses its limit and Nub refuses. Publishing the libraries a day earlier avoids both, because the 1.x CLI keeps asking for 1.x.

**A4** is A3 with a finer limit. It gives people with a long limit a clear error instead of a setup that doesn't work. A minimum that is too new brings back A2's problems, so it still needs B2. `^` also needs escaping on Windows, where package managers run through `cmd.exe`. It's worth it for one package once `init` needs a newer version of it, not for all of them now.

**A5** does what the package manager already does for a range. It would mean reading the settings of five package managers.

**A6** fails on Respects.

**B1** works until the first release where `init` needs a new library feature. Our other tests can't see the problem, because the new-app check turns the limit off and installs the new libraries.

**B2** catches that on the release pull request. The fix is to leave the CLI part out, release the library, and add the CLI part a day later. Urgent fixes are only held up when `init` needs a library change from the same release. It covers the 24-hour default, not longer limits. It runs next to the other apps, which take 1 to 3 minutes each.

**B3** is B2 without the check. Nobody would remember it.

**B4** is the most robust, also for long limits. It adds a second path to `init` for each new feature, and each path needs tests. No feature needs it yet.

**B5** makes the CLI wait like everything else, so it's the most literal version of "wait a day". But every CLI fix waits too: the Windows fix in 1.0.4 would have reached people a day later. It also needs a scheduled job and an extra npm permission, and doesn't help with longer limits.

**B6** gives a CLI and libraries of about the same age for any limit. But it starts a second CLI from the first one, only helps pnpm, and the two can still differ, because the packages are released separately.

**C1** is enough when the setup works. **C2** asks the user to fix something that isn't broken, after every release. **C3** only makes sense together with B4 or A4.

| Stack         | Respects | Works      | Majors | Reach  | Speed                 | Simplicity |
| ------------- | -------- | ---------- | ------ | ------ | --------------------- | ---------- |
| A1 + B1 (now) | Yes      | By luck    | No     | No     | Yes                   | Best       |
| A1 + B2       | Yes      | Yes        | No     | No     | Yes, with the B2 rule | Good       |
| **A3 + B2**   | Yes      | Yes        | Yes    | Partly | Yes, with the B2 rule | Good       |
| A4 + B2       | Yes      | Yes        | Yes    | Yes    | Yes, with the B2 rule | Fair       |
| A3 + B4       | Yes      | Yes        | Partly | Yes    | Yes                   | Poor       |
| A3 + B5       | Yes      | Yes        | Yes    | No     | No                    | Fair       |
| A2            | No       | Not on Nub | Yes    | No     | Yes                   | Fair       |

"Partly" for A3 + B2: with a longer limit people never get another major version, but could get a 1.x version that lacks a feature.

## Tier list

- **S:** `A3 + B2 + C1`.
- **A:** `A4`, for one package, once `init` needs a newer version of it.
- **B:** `A1 + B2`, `B4`, `B5`.
- **C:** `B6`, `A5`, `B3`, `C2`, `C3`.
- **D:** `A1 + B1`, `A2`, `A6`.

## S and A usage

### A normal release

**S:** `init` runs `pnpm add @arkenv/core@1 @arkenv/nextjs@1`. A pnpm user gets the newest 1.x version that is a day old, and the check has shown that it works.

### `init` needs a new feature in `@arkenv/nextjs` 1.2.0

**S:** the check fails on the release pull request. We release `@arkenv/nextjs` 1.2.0 first, and `init` starts using the feature in a CLI release at least a day later.

**A:** that CLI release also asks for `@arkenv/nextjs@^1.2.0`, so someone with a 7-day limit gets a clear error from their package manager instead of a broken setup.

### Version 2.0.0

**S:** the 2.0.0 libraries are published first. The 1.x CLI keeps installing 1.x. A day later, the 2.0.0 CLI asks for `@2`, and everyone can install it. With `A1`, the 1.x CLI would install the 2.0.0 libraries during that day.

## What we tested

On 2026-12-27, with `arkenv` 1.0.4, pnpm 12.31.0, Nub 0.11.8 and Bun 1.4.5. A limit of 240 minutes made 1.0.4 too new and 1.0.3 old enough.

- `init` in new Next.js, Nuxt and Vite apps with pnpm: installed `@arkenv/core` 1.0.3. `arkenv check` and the production build passed.

- `@arkenv/core@1`: pnpm, Nub and Bun installed 1.0.3. npm and Yarn 1, which have no limit, installed 1.0.4. Bun, Nub and Yarn write `"1"` to `package.json`, and pnpm and npm write `^1.0.3` and `^1.0.4`.

- `@arkenv/core@^1.0.4`, where only a too-new version matches: Nub, Bun and pnpm with a limit set in the project fail. pnpm with its built-in limit installs 1.0.4 and adds an exception to `pnpm-workspace.yaml`.

- `pnpm dlx arkenv` ran 1.0.3.

- B2: with a trial change that made `init` use a new entry point of `@arkenv/vite-plugin`, `vite` passed and `vite-released` failed.

## Current lean

`A3 + B2` ships: `init` asks for `@1`, and the new-app check has `next-released`, `nuxt-released` and `vite-released`. Leave `A4` until a feature needs it.

When one of those apps fails, the check runs it again with the CLI that is on npm. If that fails too, the released library is the problem, so it only prints a warning. Otherwise a broken library would block the release that fixes it. `@arkenv/nuxt` 1.0.0, whose production build failed with pnpm, is such a case.

For 2.0.0, publish the libraries before the CLI and change `ARKENV_MAJOR` in the CLI release. The other apps in the check only have the new libraries, so they can't pass while the CLI still asks for `@1`. Plan for that when the time comes.

## Changelog of this note

- 2026-12-27: First write-up.
- 2026-12-27: Chosen, with a second run on failure so that a broken library can't block its own fix.
- 2026-12-28: Decision promoted to [ADR 0038](../adr/0038-init-respects-release-age-limits.md).
