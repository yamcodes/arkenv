# Handling Renovate

[Renovate](https://docs.renovatebot.com/) opens pull requests for dependency updates. This page explains how we get them ready to merge, why the config looks the way it does, and what to do when an update is missing or wrong. The config itself is [`.github/renovate.json`](../.github/renovate.json), and its comments explain the individual rules.

## Getting a pull request ready

A maintainer merges these pull requests, except for the groups that merge themselves. Go through these steps in order, because Renovate stops updating a branch once someone else commits to it:

1. **Check what really changes.** One pull request often rewrites many lines of `nub.lock`. Look at the `package.json` files first, then at the versions under `importers` in the lockfile.
2. **Bring it up to date with `main`** by ticking the rebase box in its description. This throws away any commits that others made on the branch, so do it before adding yours. Renovate usually doesn't do this by itself here, because the autofix.ci commit counts as someone else's.
3. **Wait for the bots.** Renovate doesn't know Nub, so its own commit leaves `nub.lock` out of date, and the first CI run fails. autofix.ci then commits the new lockfile, and the `auto-sync` job updates the generated examples. If `check-sync` still fails after that, run `nub run sync:examples` and commit the result. If autofix.ci says it's "not allowed to modify the .github directory", it committed nothing, so the lockfile stays out of date. That happens when a new Biome version formats files there: update Biome in its own pull request first, with `nub run fix`, then rebase this one.
4. **Add a changeset if users get something different.** "Dependency updates" in the [changeset skill](../skills/changeset/SKILL.md#dependency-updates) says when. Put it in the Renovate pull request itself, as the last step. Use a follow-up pull request only if the Renovate one is already merged.
5. **Optional: run the new-app check early.** For a dependency that the CLI ships, run the [`new-apps` workflow](../.github/workflows/new-apps.yml) by hand on the branch. It's skipped on normal pull requests and otherwise runs only weekly and before a release.

### Merging several at once

Renovate pull requests that change `nub.lock` usually conflict with each other. Merge one, tick the rebase box on the next, and repeat.

If a branch already has your commits, don't tick the box. Instead:

1. Merge `main` into the branch and take `nub.lock` from `main`.
2. Run `nub install --prefer-frozen-lockfile`. It changes only the entries that the update needs, while `--no-frozen-lockfile` resolves everything again.

## Why it's set up this way

- **Merged by hand or not:** a group can merge itself only if it doesn't change the `package.json` of a published package. "The pnpm group" can, and those updates may need a changeset first, so a maintainer merges it.
- **No dashboard issue:** Renovate's Dependency Dashboard is off on purpose, because it keeps an extra issue open forever. See [Listing pending updates](#listing-pending-updates) for another way.
- **Fridays only:** regular updates arrive on Fridays, Almaty time, and wait a few days after their release. Security updates ignore the schedule.
- **Generated examples are off:** `nub run sync:examples` writes them from the playgrounds and the workspace catalog, so an update there would be overwritten. The same script maintains the list in `renovate.json`.
- **Peer dependencies are off:** their ranges say what we support, so we change them by hand. Security updates can still touch them.

## Updating the workspace catalog

Renovate can't see the shared versions under `workspaces.catalog` in the root `package.json`, so they only change by hand ([#2378](https://github.com/yamcodes/arkenv/issues/2378)):

1. Change the version in the root `package.json`.
2. Run `nub install --prefer-frozen-lockfile`.
3. Run `nub run sync:examples`.

Update `arktype` and `@ark/aot` together, to the same version: each `@ark/aot` release accepts only the ArkType version it came out with.

Security updates are the confusing case. They ignore the rule that turns off generated examples, so Renovate edits the examples, the sync undoes it, and the pull request ends up empty or without the version change. Update the catalog instead. [#2379](https://github.com/yamcodes/arkenv/pull/2379) is an example.

## Listing pending updates

Renovate's own CLI can list what's waiting, without changing anything. It takes about two minutes. Run it on a fresh clone of `main`:

```bash
git clone https://github.com/yamcodes/arkenv /tmp/arkenv-renovate
cd /tmp
RENOVATE_REPORT_TYPE=file RENOVATE_REPORT_PATH=/tmp/renovate-report.json \
  npx -y -p node@24 -p renovate@latest -c \
  'cd /tmp/arkenv-renovate && renovate --platform=local --dry-run=lookup'
```

The updates are in the report file, under `packageFiles`. Two details matter:

- Start it outside the repository. Inside it, npm stops on our `overrides`.
- Keep `@latest`. On an older Node version, npm otherwise picks an old Renovate that can't read our config.

The list leaves out GitHub Actions, which need a GitHub token, and catalog versions, which you can compare with `npm view <package> version`.

## When an expected update doesn't show up

The CLI shows that an update exists, but not why Renovate skipped it. Only the logs in the [Mend developer portal](https://developer.mend.io) show that, and a maintainer has to sign in to see them. Before that, check these causes:

- **It's too new,** or it isn't Friday yet.
- **It's in the workspace catalog.** See [Updating the workspace catalog](#updating-the-workspace-catalog).
- **Someone closed its pull request.** Renovate treats that as "don't suggest this again" for most updates. The pull request's description says so when it applies.
- **An old branch is in the way.** Look for a `renovate/*` branch whose pull request is already merged or closed. If the example sync pushes to a branch just after its merge, the branch comes back, and Renovate skips it because of the extra commits. Delete the branch to fix it. "The pnpm group" got no pull requests from September 2026 on for this reason, and [#2419](https://github.com/yamcodes/arkenv/pull/2419) arrived within minutes of deleting its old branch.

## Temporary workarounds

autofix.ci updates `nub.lock` only because the hosted Renovate app doesn't support Nub yet. [#2057](https://github.com/yamcodes/arkenv/issues/2057) tracks removing that step. Once Renovate supports Nub, check this page again, because the catalog and lockfile advice may change too.
