# ADR 0037: `main` and `release` branches

## Status

Accepted. Supersedes [ADR 0006](./0006-branching-and-release-flow.md).

## Context

ADR 0006 set two requirements for the docs, and both still hold:

1. The live docs only describe what is on npm.
2. A typo fix can go live without a package release.

It met them with a `dev` branch for work and a `main` branch for
production. The two had to be kept in sync in both directions, and the
workflows that did it stopped working once `dev` was gone. During the v1
release candidates, `v1` did both jobs and every docs merge went live at
once, so the first requirement was kept by holding pull requests back by
hand.

## Decision

Two long-lived branches, modeled on Vitest and on GitLab Flow's
production branch:

- **`main`** is the default branch. Every pull request targets it, and
  packages are published from it.
- **`release`** only points at the commit [arkenv.js.org](https://arkenv.js.org) deploys
  from. No packages are published from it, and nobody commits to it. After each stable publish, `release.yml` moves it to
  the published commit. Prerelease publishes don't move it.

The old v0 line is parked on **`v0`**, which deploys only to
[arkenv-v0.vercel.app](https://arkenv-v0.vercel.app).

### Docs fixes without a release

Add the `publish docs` label to the pull request and merge it to `main`.
`copy-docs-fix.yml` then cherry-picks that one commit onto `release`. It
refuses commits that aren't on `main` or that change anything outside
`apps/www`. If the label was added after the merge, a maintainer runs the
workflow by hand with the commit SHA.

This also works when `main` already has unreleased changes, because only
the chosen commit is copied. If an unreleased change touched the same
lines, the cherry-pick fails and nothing goes live. The fix then waits
for the next release.

A copied commit has a different hash on `release` than on `main`, so the
next release can't fast-forward. `release.yml` therefore moves the branch
by force. Nothing is lost, because every copied fix is already on `main`.

### Alternatives

- **Only `main`**: simplest, but docs for a feature go live when it
  merges, before it is on npm.
- **`dev` and `main`** (ADR 0006): meets both requirements, but needs
  merges back from `main` to `dev`, and contributors have to know that
  `main` is not where work goes.
- **Fast-forward `release` for docs fixes too**: avoids the force move,
  but only works while `main` has no unreleased changes.

## Consequences

- Contributors only need to know `main`.
- Every docs change waits for the next release unless its pull request has
  the label. That includes blog posts.
- The workflow can't tell a typo fix from docs for an unreleased feature
  that only touch `apps/www`. Whoever adds the label decides.
- The rules for `release` must let the ArkEnv bot force-push.

### Autofix and release safeguards

Two workflow guards must coexist so a `Version Packages` merge publishes
**exactly once**:

1. **`autofix.yml`** skips push events whose head commit message contains
   `Version Packages`. Without this, autofix can push a fixup that
   cancels the running release. The new release run is then skipped by
   guard 2, and nothing is published.
2. **`release.yml`** skips pushes whose sender is `autofix-ci[bot]`.
   Without this, an autofix push could trigger a second publish.

Both are documented next to the job-level `if` conditions in the
workflows.
