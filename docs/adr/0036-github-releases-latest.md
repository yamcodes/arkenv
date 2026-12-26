# ADR 0036: GitHub Releases Latest badge

## Status

Accepted. Amended 2026-12-26: Latest is now set after every stable
publish, and prereleases no longer get it.

## Context

ArkEnv is a monorepo with independent package versions
([ADR 0012](./0012-independent-versioning-strategy.md)).
`changesets/action` creates one GitHub Release per published package.
GitHub still has a single **Latest** badge for the whole repository.
That badge is what `/releases/latest` and the Releases page highlight.
It is separate from npm's `latest` dist-tag.

Two GitHub rules make the default unsafe here:

1. Drafts and prereleases cannot be Latest. Changesets marks a release
   `prerelease: true` whenever the SemVer version contains `-`, and it
   does not pass `make_latest`. RC and alpha tags therefore never become
   Latest unless a later step clears the GitHub prerelease flag.
2. For a newly published full release, GitHub defaults `make_latest` to
   `true`. In a multi-package publish, the last release created in the
   batch can steal Latest, including a framework plugin.

The product faces of this repository are the CLI package `arkenv`
(repo name, `npx arkenv init`) and the runtime library `@arkenv/core`.

## Decision

After every stable publish, the `github-latest` job in
[`release.yml`](../../.github/workflows/release.yml) marks the current
**`arkenv`** release as Latest with `gh release edit --latest`. The
version comes from `packages/arkenv/package.json`, so this also holds when
only `@arkenv/core` or a plugin was published.

Prerelease publishes skip the job. GitHub doesn't let a prerelease be
Latest, so the badge stays on the last stable `arkenv` release.

npm dist-tags are unchanged.

### During the v1 release candidates

There was no stable v1 release yet, so a script cleared GitHub's
prerelease flag and put Latest on the newest `arkenv` release candidate,
or on `@arkenv/core` when only core shipped. It stopped working when pre
mode ended, and Latest had to be moved by hand for 1.0.0. The script is
gone, because a later prerelease shouldn't replace a stable release as
Latest.

### Alternatives

- **An option in `changesets/action`**: it has none for `make_latest`.
- **Creating the GitHub releases ourselves**: gives control over
  `make_latest`, but replaces something the action already does well.

## Consequences

- **Positive:** `/releases/latest` always points to the stable CLI
  release, and nobody moves the badge by hand.
- **Positive:** Prereleases show as Pre-release on GitHub.
- **Negative:** Latest can stay on an older `arkenv` release while core or
  a plugin ships a newer version. That is expected with independent
  versions.
- **Negative:** For a moment after a publish, until the job runs, Latest
  can be on another package.
