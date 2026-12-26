# ArkEnv v1.0.0 launch operations runbook

This runbook outlines the verified two-day operational plan for shipping
ArkEnv `v1.0.0` GA from `v1` without disrupting existing users. Publish
`1.0.0` from `v1` on Day 1 using the proven release pipeline, then run GA
announcement comms and the Option B branch cutover on Day 2.

For the earlier **Release Candidate** cut (`1.0.0-rc.n`, channel flip,
install smoke tests, Discussions scan), use
[RC_CHECKLIST.md](./RC_CHECKLIST.md). Don't treat this GA runbook as the
RC checklist, and don't treat the RC checklist as a substitute for these
`1.0.0` steps.

---

## Current baseline (verified December 26, 2026)

Everything on the feature roadmap is complete. All 135 issues in
[v1 milestone #1](https://github.com/yamcodes/arkenv/milestone/1) are
closed, `/roadmap` sits at 114 of 116 items (leaving only `release-v1`
and `v1-announcement`), and all 12 publishable packages are live on
`1.0.0-rc.*` with npm `latest` already matching `rc`.

The following launch prerequisites are already done on `v1`:

- [x] **v0 parity audit and milestone issues**: All 135 issues in
  [v1 milestone #1](https://github.com/yamcodes/arkenv/milestone/1) are
  closed. Feature-surface audit:
  [`design/v0-parity-audit.md`](./design/v0-parity-audit.md).
- [x] **Release v0 docs archive to `arkenv-v0.vercel.app`**: The v0
  documentation line is live at `https://arkenv-v0.vercel.app` (preview
  alias from `main`, not `--prod`), with
  `https://arkenv-dev.vercel.app` and `https://arkenv-v1.vercel.app`
  kept in place and no `js.org` subdomain PR.
- [x] **Apex domain cutover (`arkenv.js.org`)**: Production already
  serves `v1` via `--prod` (Option A).
- [x] **Alpha banner on legacy v0 site**: Live on
  `https://arkenv-v0.vercel.app`.
- [x] **README and production links**: Root README and docs links point
  at `https://arkenv.js.org` with bare install commands
  (`INSTALL_TAG = ""`).
- [x] **Changelog epoch banners**: `<!-- arkenv-epoch -->` identity
  banners are prepended in
  [`packages/arkenv/CHANGELOG.md`](../packages/arkenv/CHANGELOG.md) and
  [`packages/core/CHANGELOG.md`](../packages/core/CHANGELOG.md).
  `scripts/changeset-version.js` hoists them above each new release.
- [x] **`@arkenv/cli` deprecation**: All 35 published versions
  (`0.0.1`–`0.5.4` and `1.0.0-alpha.0`) are deprecated on npm (wording
  preserved in Step 2.3).
- [x] **Local installation standard**: Docs and the onboarding agent
  prompt recommend installing `arkenv` as a local `devDependency`
  alongside `@arkenv/core` or `@arkenv/standard` for lockfile-pinned CI
  builds.

---

## 1. Day 1: Pre-GA prep PR on `v1`

Before leaving Changesets pre-release mode, confirm `v1` CI is green and
land one small Pre-GA prep PR on `v1` to remove remaining RC copy, pin
GA templates, and decouple the CLI registry URL from the `v1` branch
name.

- [ ] **Confirm `v1` CI is green**: Wait for the latest `test` and
  `Deploy www` runs on `v1` to finish green before cutting `1.0.0`.
- [ ] **Hide the site's RC chrome**: Change the `RELEASE_TAG` fallback
  in [`apps/www/lib/config/release.ts`](../apps/www/lib/config/release.ts)
  from `"rc"` to `""`, and update
  [`apps/www/lib/config/release.test.ts`](../apps/www/lib/config/release.test.ts).
  This removes both the `"v1 RC is here"` hero badge and the `RC` chip
  next to the wordmark. Keep `INSTALL_TAG = ""` so homepage CTAs, AI
  prompts, and docs `package-install` tabs stay bare `npx arkenv init`.
  Verify that `NEXT_PUBLIC_ARKENV_RELEASE_TAG` and `ARKENV_RELEASE_TAG`
  aren't set to `"rc"` in Vercel Production environment variables.
- [ ] **Remove the RC notice in the README**: Edit
  [`packages/core/README.md`](../packages/core/README.md) directly (root
  `README.md` is a symlink to it; keep the symlink intact) to remove
  `"ArkEnv v1 is in RC. Read the release notes and migration guide."` so
  npm and GitHub don't display RC copy on launch day.
- [ ] **Update the migration guide intro**: Replace the RC-era sentences
  on lines 12–14 of
  [`apps/www/content/docs/guides/migrating-to-v1.mdx`](../apps/www/content/docs/guides/migrating-to-v1.mdx)
  with GA wording.
- [ ] **Bump TanStack add-on templates to `^1.0.0`**: Replace
  `1.0.0-rc.2` / `^1.0.0-rc.2` with `1.0.0` / `^1.0.0` in
  [`packages/tanstack-addon/.add-on/info.json`](../packages/tanstack-addon/.add-on/info.json),
  [`packages/tanstack-addon/.add-on/package.json.ejs`](../packages/tanstack-addon/.add-on/package.json.ejs),
  and
  [`packages/tanstack-addon/tests/templates.test.ts`](../packages/tanstack-addon/tests/templates.test.ts),
  then run `nub run --filter=@arkenv/tanstack-addon build` so
  `apps/www/public/tanstack/` regenerates.
- [ ] **Add the migration guide URL to the CLI import guard**: Include
  `https://arkenv.js.org/docs/guides/migrating-to-v1` in the runtime
  error thrown by
  [`packages/arkenv/src/index.ts`](../packages/arkenv/src/index.ts) when
  someone imports `arkenv` directly.
- [ ] **Decouple the CLI registry URL from the `v1` branch name**:
  Change `REGISTRY_URL` in
  [`packages/arkenv/src/shared/clients/registry.client.ts`](../packages/arkenv/src/shared/clients/registry.client.ts)
  from `/v1/examples/registry.json` to `/HEAD/examples/registry.json`.
  This keeps `arkenv@1.0.0` from hitting a 404 when the `v1` branch is
  renamed on Day 2.
- [ ] **Update `/roadmap`**: Set `release-v1` to `done: true` in
  [`apps/www/lib/roadmap/config.ts`](../apps/www/lib/roadmap/config.ts)
  (and `v1-announcement` too if you include the GA blog post in this
  PR).

---

## 2. Day 1: Package publication and verification

Once the Pre-GA prep PR merges to `v1`, exit Changesets pre-release
mode, publish all 12 packages as `1.0.0` under `@latest`, pin GitHub
Releases Latest, merge `sync-examples`, run smoke tests, and close
milestone #1.

### Step 2.1: Exit pre-release mode in Changesets

Use Nub and the repo wrapper scripts rather than `pnpm` or raw
`changeset version`. Never run `pnpm install`.

1. Materialize the gitignored workspace shim for Changesets / `@manypkg`
   and exit pre-release mode:

   ```bash
   node scripts/ensure-manypkg-workspace.js
   nubx changeset pre exit
   ```

   This sets `.changeset/pre.json` `"mode"` to `"exit"` (it doesn't
   delete the file yet). Both RC-only post-publish scripts
   (`scripts/point-latest-at-rc.js` and
   `scripts/mark-github-releases-latest.js`) check `mode === "pre"`, so
   they no-op automatically without a separate flag.

2. Generate the `1.0.0` package versions and changelogs with the repo
   wrapper script:

   ```bash
   node scripts/changeset-version.js
   ```

   This runs `nubx changeset version` (deleting `.changeset/pre.json`
   and `.changeset/pre/`) and runs `scripts/hoist-changelog-epoch.js` so
   the `<!-- arkenv-epoch -->` identity banners stay above `## 1.0.0` in
   `packages/arkenv/CHANGELOG.md` and `packages/core/CHANGELOG.md`.

3. Inspect the diff before opening the **Version Packages** PR:
   - Run `git diff packages/*/package.json` and confirm all 12
     publishable packages land on `1.0.0`. Pay extra attention to
     `@arkenv/tanstack-addon`, whose pre-release changesets contain only
     minor and patch bumps while already on `1.0.0-rc.3`.
   - Confirm the `<!-- arkenv-epoch -->` banners stayed at the top of
     `packages/arkenv/CHANGELOG.md` and `packages/core/CHANGELOG.md`.

4. Open the **Version Packages** PR against `v1`, wait for CI to pass,
   and merge it. Merging triggers
   [`.github/workflows/release.yml`](../.github/workflows/release.yml)
   (`nub run --no-check release`, backed by
   `scripts/changeset-publish.js` on npm OIDC), which publishes all 12
   packages to npm under `@latest` (`1.0.0`).

### Step 2.2: Verify all 12 packages on npm `@latest`

After the release workflow finishes, verify that npm reports
`latest: 1.0.0` for all 12 publishable packages under `packages/*`.
Private helpers under `packages/internal/*` aren't published.

| Package                  | Path                      | Role                                               |
| ------------------------ | ------------------------- | -------------------------------------------------- |
| `arkenv`                 | `packages/arkenv`         | Interactive CLI (`npx arkenv init`)                |
| `@arkenv/core`           | `packages/core`           | Core runtime (ArkType)                             |
| `@arkenv/standard`       | `packages/standard`       | Standard Schema runtime (Zod, Valibot, and more)   |
| `@arkenv/nextjs`         | `packages/nextjs`         | Next.js integration                                |
| `@arkenv/nuxt`           | `packages/nuxt`           | Nuxt integration                                   |
| `@arkenv/vite-plugin`    | `packages/vite-plugin`    | Vite plugin                                        |
| `@arkenv/bun-plugin`     | `packages/bun-plugin`     | Bun plugin                                         |
| `@arkenv/rsbuild-plugin` | `packages/rsbuild-plugin` | Rsbuild plugin                                     |
| `@arkenv/build`          | `packages/build`          | Shared build utilities                             |
| `@arkenv/fumadocs-ui`    | `packages/fumadocs-ui`    | Fumadocs UI components                             |
| `@arkenv/agent-plugin`   | `packages/agent-plugin`   | Coding-agent MCP plugin (`1.0.0`, no longer `0.x`) |
| `@arkenv/tanstack-addon` | `packages/tanstack-addon` | TanStack CLI add-on                                |

### Step 2.2.1: Pin GitHub Releases Latest manually

GitHub **Latest** is one badge for the whole repository and is separate
from the npm `latest` dist-tag. After `changeset pre exit`,
`scripts/mark-github-releases-latest.js` becomes a no-op
([ADR 0036](./adr/0036-github-releases-latest.md)). GitHub then marks
the last package created in the GA publish batch as Latest, which is
likely a plugin.

1. Open [GitHub Releases](https://github.com/yamcodes/arkenv/releases)
   immediately after the GA publish finishes.
2. Confirm **Latest** is `arkenv@1.0.0`. If a sibling package took the
   badge, edit `arkenv@1.0.0` (or `@arkenv/core@1.0.0` if the CLI didn't
   publish) and select **Set as the latest release**. Editing the GitHub
   release doesn't change npm dist-tags.

### Step 2.2.2: Merge the automated `sync-examples` PR

After `1.0.0` resolves on npm, the `sync-examples` job in
[`.github/workflows/release.yml`](../.github/workflows/release.yml)
opens a bot PR (`chore(examples): sync generated examples`) updating
`examples/**` from `1.0.0-rc.*` to `^1.0.0`. That PR isn't auto-merged.

- [ ] Review and merge the `chore(examples): sync generated examples` PR
  into `v1` once CI is green.

### Step 2.3: Deprecate `@arkenv/cli` (completed)

All 35 published versions (`0.0.1`–`0.5.4` and `1.0.0-alpha.0`) of
`@arkenv/cli` are already deprecated on npm. Keep the command below as
the canonical record of the deprecation wording referenced by
[RC_CHECKLIST.md](./RC_CHECKLIST.md) §D.

- [x] Deprecate `@arkenv/cli` on npm:

  ```bash
  npm deprecate @arkenv/cli "This package was renamed to 'arkenv' in v1. Please update your dependencies: 'npm i -D arkenv' and use '@arkenv/core' for runtime validation."
  ```

### Step 2.4: Post-publish smoke tests and milestone close

Run these verification checks on the published `1.0.0` packages and
close the `v1` milestone before ending Day 1.

- [ ] **npm dist-tags**: Confirm `npm view <pkg> dist-tags` reports
  `latest: 1.0.0` for all 12 packages in Step 2.2.
- [ ] **CLI scaffolding**: Run `npx arkenv init` in a fresh temporary
  folder and verify it runs without errors.
- [ ] **CLI import guard**: Verify that importing `arkenv` as a library
  (`import arkenv from "arkenv"` / `import "arkenv"`) throws the runtime
  error directing users to `@arkenv/core` and
  `https://arkenv.js.org/docs/guides/migrating-to-v1`.
- [ ] **Runtime validation**: Smoke-test `@arkenv/core` with `arktype`,
  `@arkenv/standard` with `zod`, and one framework build.
- [ ] **Live website**: Open `https://arkenv.js.org` and confirm both
  the `"v1 RC is here"` hero badge and the wordmark `RC` chip are gone.
- [ ] **Close GitHub milestone**: Close
  [v1 milestone #1](https://github.com/yamcodes/arkenv/milestone/1) (all
  135 issues are already closed).

---

## 3. Day 2: Website, domain, and Option B branch cutover

Production apex (`https://arkenv.js.org`) already serves `v1` under
Option A, so Day 1 publishes `1.0.0` from `v1` with zero branch-rename
risk. Run Option B branch cutover on Day 2 after `1.0.0` is published
and verified.

### Step 3.1: Phased cutover — Option A (completed) and Option B (Day 2)

Option A is live and verified. Option B moves the `v1` line onto `main`
(plus `dev`, if restoring dual-branch) and parks the old `main` line on
`v0`.

| Phase              | Strategy                         | Status and effect                                                                                                                                                     |
| ------------------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **RC (completed)** | **Option A** — keep branch names | Done. `v1` → `vercel --prod` (`arkenv.js.org`) + `arkenv-v1.vercel.app`. `main` → `arkenv-v0.vercel.app` (preview alias, not `--prod`). `arkenv-dev.vercel.app` kept. |
| **GA Day 2**       | **Option B** — rename branches   | Run after `1.0.0` publishes from `v1`. Park old `main` on `v0`, move the v1 line onto `main` (and `dev` if restoring dual-branch), and leave `--prod` on `main`.      |

Follow these steps to execute Option B on Day 2:

1. **Decide branching topology first**: Choose whether to stay on a
   single `main` branch (simplifying dormant `dev` workflows and
   amending [ADR 0006](./adr/0006-branching-and-release-flow.md)) or
   restore the two-branch `dev` + `main` setup from ADR 0006
   (`origin/dev` doesn't currently exist).
2. **Swap branches with rulesets relaxed**: Three GitHub rulesets block
   naive renames (`17328695` on `main`, `9837238` on `dev`, and
   `3406654` on `~DEFAULT_BRANCH`). Temporarily relax `17328695` (and
   `9837238` if restoring `dev`), create `v0` from current `main`, move
   `main` to `v1` (and create `dev` at `v1` if restoring dual-branch),
   switch GitHub's default branch, rename ruleset `3406654`, and protect
   `v0`.
3. **Land the workflow and link cleanup PR**:
   - Update [`.changeset/config.json`](../.changeset/config.json)
     (`"baseBranch": "v1"` → `"main"` or `"dev"`).
   - Update the 16 GitHub workflow files referencing `v1`, `main`, or
     `dev` (`deploy-www.yml`, `deploy-www-manual.yml`, `release.yml`,
     `test.yml`, `tests-badge.yml`, `autofix.yml`, `pullfrog.yml`,
     `pkg-pr-new.yml`, `size-limit.yml`, `sync-examples.yml`,
     `sync-contributors.yml`, `preview-www-default.yml`,
     `preview-www-reusable.yml`, `reconcile.yml`, `sync-main.yml`,
     `sync-pr.yml`).
   - Cherry-pick the updated
     [`.github/workflows/deploy-www.yml`](../.github/workflows/deploy-www.yml)
     onto `v0` so pushes to `v0` deploy only to `arkenv-v0.vercel.app`
     and never overwrite `arkenv.js.org`.
   - Update hardcoded `/tree/v1` and `/blob/v1` links across READMEs
     (`packages/core/README.md`, `examples/**`, `apps/playgrounds/**`),
     docs (`apps/www/content/**`, `docs/**`),
     `apps/www/lib/stackblitz.ts`, `apps/www/components/site-footer.tsx`,
     `apps/playwright-www/tests/docs-toc.test.ts`, and
     `.agents/skills/` / `skills/` (retire `point-latest-at-rc` and
     `forward-port` if v0 dual-tracking ends).
4. **Preserve archive and aliases**: Don't open a `js.org` subdomain PR,
   and don't delete `arkenv-v0.vercel.app`, `arkenv-v1.vercel.app`, or
   `arkenv-dev.vercel.app`.
5. **Optional security cleanup**: Confirm no legacy `NPM_TOKEN`
   repository secret remains (both publishing and RC `dist-tag`
   retagging run on npm OIDC trusted publishing with `Allow npm dist-tag`).

See also [CONTRIBUTING.md](./CONTRIBUTING.md) (Preview deployments) and
[RC_CHECKLIST.md](./RC_CHECKLIST.md) §E.

### Step 3.2: Verify live URLs and key routes

Confirm the production and archive hosts respond cleanly after Day 1
publish and again after the Day 2 Option B cutover.

```bash
curl -I https://arkenv.js.org
curl -I https://arkenv-v0.vercel.app
curl -I https://arkenv-v1.vercel.app
curl -I https://arkenv-dev.vercel.app
```

Verify these key routes in a browser:

- [ ] Homepage: `https://arkenv.js.org` (no RC badge or wordmark `RC`
  chip)
- [ ] Migration guide:
  `https://arkenv.js.org/docs/guides/migrating-to-v1`
- [ ] Getting started: `https://arkenv.js.org/docs/getting-started`
- [ ] Framework guides: Next.js, Nuxt, Vite, Bun, TanStack Start
  (`/docs/frameworks/*`) and Rsbuild plugin reference
  (`/docs/reference/rsbuild-plugin`)
- [ ] Roadmap: `https://arkenv.js.org/roadmap` (100% once `release-v1`
  and `v1-announcement` are done)
- [ ] Legacy v0 archive: `https://arkenv-v0.vercel.app`

---

## 4. Day 2: Launch announcements and deferrable items

Ship GA comms once `1.0.0` is live on npm and GitHub Releases Latest is
pinned to `arkenv@1.0.0`. Leave non-blocking work for post-launch
follow-ups.

### Step 4.1: Publish GA announcement comms

Coordinate the blog post, GitHub Release notes, Announcement Discussion,
and social posts so every link points at `1.0.0`.

- [ ] **GA blog post**: Write and publish
  `apps/www/content/blog/arkenv-v1.mdx` and set `v1-announcement` to
  `done: true` in
  [`apps/www/lib/roadmap/config.ts`](../apps/www/lib/roadmap/config.ts)
  so `/roadmap` hits 100% (116 of 116).
- [ ] **GitHub Release notes and Announcement Discussion**: Polish the
  `arkenv@1.0.0` release notes and post a GitHub Announcement Discussion
  highlighting `arkenv` (CLI), `@arkenv/core`, and `@arkenv/standard`,
  mentioning the v0 archive at `https://arkenv-v0.vercel.app` and the
  final `0.5.x` npm line.
- [ ] **Social posts**: Share on X (`@_yamcodes`), Discord, Reddit, and
  Bluesky.
- [ ] **Post-launch triage**: Monitor GitHub Issues for unexpected
  upgrade regressions or caching issues.

### Step 4.2: Safe to defer past launch

Don't hold `1.0.0` for any of these items; revisit them after launch.

- **Renovate PRs**:
  [#2149](https://github.com/yamcodes/arkenv/pull/2149) (`arktype` v3,
  failing CI with conflicts; `@arkenv/core` already supports `^3.0.0`)
  and [#2151](https://github.com/yamcodes/arkenv/pull/2151) (`solid-js`
  v2 / hold on 1.9 until SolidStart supports Solid 2).
- **Draft blog posts**: `apps/www/content/blog/arkenv-tanstack-start.mdx`
  and `apps/www/content/blog/use-with-nub.mdx` work well as launch-week
  follow-ups.
- **Archive site banner polish**: `arkenv-v0.vercel.app` still displays
  `"New ArkEnv v1 is in alpha!"` and links to `arkenv-v1.vercel.app`.
  Updating it to point at `arkenv.js.org` is a one-line post-launch
  commit on `v0`.
- **Blocked issues and open discussions**: Non-milestone `blocked`
  issues ([#2004](https://github.com/yamcodes/arkenv/issues/2004),
  [#2057](https://github.com/yamcodes/arkenv/issues/2057),
  [#2101](https://github.com/yamcodes/arkenv/issues/2101)) and the 9
  open discussions don't block GA.

---

## 5. Rollback and emergency response

If an emergency regression occurs immediately after publish, roll back
the docs deployment and npm dist-tags independently.

1. **Docs rollback**: Redeploy the last good SHA to Production
   (**Actions → Deploy www (manual SHA)** → `arkenv.js.org`, or promote
   that deployment in the Vercel UI). Manual apex deploys label Vercel
   git metadata as `v1` by default (until Option B moves Production
   ownership to `main`). A `main`/`v0` rollback SHA may still show `v1`
   in the dashboard; the deployed tree is the SHA you chose.
2. **npm rollback**: Check existing dist-tags
   (`npm view @arkenv/core dist-tags`) and repoint dist-tags on npm:

   ```bash
   npm dist-tag add arkenv@<last-good-version> latest
   npm dist-tag add @arkenv/core@<last-good-version> latest
   ```
