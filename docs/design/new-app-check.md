# Checking ArkEnv in new framework apps

Living evaluation, not an ADR. Update this file as options enter or leave the hat. Promoted decisions belong in `docs/adr/`.

**Status:** working note for [#2280](https://github.com/yamcodes/arkenv/issues/2280). **Chosen public story:** `A3 + A5 + A7`, `B4`, `C1`.

## Problem

Versions 1.0.0 and 1.0.1 had bugs that only appeared in a new app that installs ArkEnv from npm. All our tests passed, because the repo links its packages. A check has to find this kind of bug before a release, without slowing down everyday pull requests.

## Layer map

- **Layer A, when:** which events run the check?
- **Layer B, packages:** where do the apps install ArkEnv from?
- **Layer C, apps:** where do the apps come from?

The layers compose. Layer A can use more than one option.

## Metrics

| Metric     | Question                                                |
| ---------- | ------------------------------------------------------- |
| Real       | Does the app get what a user would get?                 |
| In time    | Is a bug found before it is published?                  |
| Cheap      | Do pull requests that can't cause such a bug stay fast? |
| Steady     | Does it fail only when something is wrong?              |
| Simplicity | How much do we have to write and maintain?              |

## The hat

### Layer A: when

| #  | Option                                | Notes                                         |
| -- | ------------------------------------- | --------------------------------------------- |
| A1 | Every pull request                    |                                               |
| A2 | Pull requests that change `packages/` | With a path filter                            |
| A3 | The "Version Packages" pull request   | The bot updates it after each merge to `main` |
| A4 | In `release.yml`, before publishing   |                                               |
| A5 | Weekly                                |                                               |
| A6 | After publishing, against npm         | What we did by hand for 1.0.1                 |
| A7 | By hand, on any branch                | `workflow_dispatch`                           |

### Layer B: packages

| #  | Option                       | Notes                                    |
| -- | ---------------------------- | ---------------------------------------- |
| B1 | Workspace links              | What the playgrounds use                 |
| B2 | Tarballs through `file:`     | What `test-e2e-package.js` uses          |
| B3 | `pkg.pr.new` previews        | Already published for each pull request  |
| B4 | A local registry (Verdaccio) | Started by the script, gone when it ends |

### Layer C: apps

| #  | Option                                | Notes                                |
| -- | ------------------------------------- | ------------------------------------ |
| C1 | Each framework's own create command   | Latest version, plus one old Next.js |
| C2 | Copies of those templates in the repo |                                      |
| C3 | The projects in `examples/`           | ArkEnv is already set up there       |

## Evaluation

**A1** finds bugs earliest, but adds a job per app to a typo fix. **A2** is better, yet most package changes can't cause these bugs.

**A3** runs on exactly what is about to be published, and because the bot updates that pull request after each merge, a bug shows up minutes after the change that caused it. Ordinary pull requests don't pay for it.

**A4** also runs in time, but a failure there leaves a half-finished release on `main`, and a short npm outage would block publishing.

**A5** catches what no change of ours causes. New `create-vite` and `create-rsbuild` templates broke `init` this way.

**A6** is too late. **A7** costs one line and lets someone try a fix before merging.

**B1** hid the bugs in the first place. **B2** can't work with `init`, which installs packages by name. **B3** has the same limit, and that service has outages. **B4** behaves like npm for every package manager. Except in the `-released` apps, which use the libraries on npm on purpose, ArkEnv's own packages are never fetched from npm, so an app can't install an older version by accident. Everything else comes from npm directly.

**C1** tests what a user has today. It can fail because a framework released something, which is what we want to know. **C2** is steadier but goes out of date unnoticed. **C3** skips `init`, and `test-e2e-package.js` already covers it. `init --example` is a different path, so one app, `example-pnpm`, creates the `basic` example with pnpm and starts it.

## Tier list

- **S:** `A3 + A5 + A7`, `B4`, `C1`.
- **A:** `A2`, limited to `packages/arkenv`, if bugs still reach `main` often.
- **B:** `A6`, `C2`.
- **C:** `A4`, `B2`, `B3`, `C3`.
- **D:** `A1`, `B1`.

## S and A usage

| Situation                            | S                                | A                        |
| ------------------------------------ | -------------------------------- | ------------------------ |
| Docs fix                             | Doesn't run                      | Doesn't run              |
| Change to `arkenv init`              | Runs after the merge, or by hand | Runs on the pull request |
| Release                              | Runs on "Version Packages"       | Same                     |
| A framework publishes a new template | Found by Monday                  | Same                     |

## Current lean

Require `new-apps-result`, the last job of the workflow, before merging into `main`. It fails when any app fails, so a red check stops a release. A `-released` app that also fails with the CLI on npm only prints a warning, because this build didn't cause it. On other pull requests it's skipped, which GitHub counts as passed.

A framework release or an npm outage can turn it red without a change of ours. For an outage, re-run the failed jobs. For a framework release, fix `init`, because new users hit the same problem.

## Changelog of this note

- 2026-12-27: First write-up.
- 2026-12-27: The check can be required, through `new-apps-result`.
- 2026-12-27: Three apps use the libraries from npm instead of `B4`, to check that `init` works with older ones. See [Keeping `arkenv init` and the libraries it installs compatible](./init-library-versions.md).
- 2026-12-28: Added `example-pnpm`, because `init --example` had failed with pnpm and no test noticed ([#2308](https://github.com/yamcodes/arkenv/issues/2308)). It's one app on purpose: other examples and package managers would mostly repeat the same path.
- 2026-12-28: Added `vite-yarn`, because `yarn dlx arkenv init` said it worked but left the app unchanged ([#2316](https://github.com/yamcodes/arkenv/issues/2316)). One Yarn 4 app is enough. Yarn 1 has no `dlx`, and its users run `npx` like everyone else.
- 2026-12-28: Added `nest`, because `init` set up new NestJS apps as Vite apps, with `env.ts` outside `src` ([#2327](https://github.com/yamcodes/arkenv/issues/2327)). It's the default NestJS 12 app only. The CommonJS variant would mostly repeat it.
- 2026-12-28: Added `next-docker`, because the Next.js and Docker guide had steps that didn't work, and one put local secrets in the image ([#2322](https://github.com/yamcodes/arkenv/issues/2322)). It uses the code on that page, so a change to the guide is tested too. One Docker app is enough: the other guides have no Dockerfile.
- 2026-12-28: Added `hono-bun`, because `init` refused new Hono apps on Bun ([#2338](https://github.com/yamcodes/arkenv/issues/2338)). It's the only app here whose template neither lists TypeScript nor sets `moduleResolution`.
- 2026-12-28: Added `hono-workers`, because `init` added the Vite plugin to a Worker without a frontend, and its build then needed the Worker's secrets ([#2336](https://github.com/yamcodes/arkenv/issues/2336)). Apps whose build doesn't validate now also have to build with an invalid value. Workers with a frontend are only covered by unit tests, because `vite` already runs the same setup.
- 2026-12-29: Added `vinext`, because `init` set up vinext apps as plain Vite apps, and `NEXT_PUBLIC_` variables then crashed the page in the browser ([#2344](https://github.com/yamcodes/arkenv/issues/2344)). It's the Node.js version only. The Cloudflare one gets the same setup from `init`.
- 2026-12-29: Added `nitro` and `nitro-vite`, because the new Nitro guide tells people to run `init` in both. They differ in what matters: the API server validates when it starts, and the Vite template also bundles `env` for the browser.
- 2026-12-29: Added `tanstack-start`, because `init` couldn't add the plugin to the Vite config that the TanStack CLI writes ([#2345](https://github.com/yamcodes/arkenv/issues/2345)). It's the only app here whose config exports a variable.
- 2026-12-29: Added `tanstack-addon`, because number and boolean keys failed in the add-on's Valibot schema ([#2350](https://github.com/yamcodes/arkenv/pull/2350)), and only a test by hand noticed. Nothing here used the add-on, or a validator other than ArkType. One app covers both. Zod gets the same setup from the add-on, and `init --yes` always picks ArkType.
- 2026-12-30: Added `tanstack-rsbuild`, because `init` set these apps up as Vite apps ([#2371](https://github.com/yamcodes/arkenv/issues/2371)). `tanstack-start` and `rsbuild` both passed, and only the combination failed.
