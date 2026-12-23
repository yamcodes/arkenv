# ADR 0036: GitHub Releases Latest badge

## Status

Accepted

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

While Changesets pre mode is active on `v1`, the release workflow pins
GitHub Latest after publish
([`scripts/mark-github-releases-latest.js`](../../scripts/mark-github-releases-latest.js)):

1. Clear the GitHub `prerelease` flag on each published SemVer
   prerelease so Latest is allowed.
2. Set `make_latest: "true"` on **`arkenv`** when that package is in the
   publish set.
3. Otherwise set Latest on **`@arkenv/core`** when core published.
4. If neither package published, clear prerelease on the siblings and
   **do not move Latest**. Plugin-only cuts must not become the
   repository Latest.

Sibling releases in the same batch get `make_latest: "false"`. npm
dist-tags are unchanged. Independent versioning means Latest can stay
on an older `arkenv` tag while plugins ship a newer RC; that is
expected.

This automation is gated on `.changeset/pre.json` `"mode": "pre"`. After
`changeset pre exit` it currently no-ops, and GitHub's default
`make_latest: true` applies again. GA day therefore includes a manual
check that Latest is `arkenv@1.0.0` (see
[LAUNCH_RUNBOOK.md](../LAUNCH_RUNBOOK.md)).

## Consequences

- **Positive:** `/releases/latest` stays on the CLI, or on core when
  only the runtime shipped.
- **Positive:** Plugin-only publishes cannot steal the Releases-page
  badge during the RC window.
- **Positive:** npm `latest` and GitHub Latest can be reasoned about
  separately.
- **Negative:** Clearing the GitHub prerelease flag means RC tags no
  longer show as Pre-release in the GitHub UI, even though the SemVer
  version is still `-rc.n`.
- **Negative:** After pre mode ends, Latest is not pinned until a
  follow-up extends the same preference past GA.
