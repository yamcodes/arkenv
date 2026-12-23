# ArkEnv Release Candidate checklist

Maintainer checklist for cutting the first `1.0.0-rc.n` from the `v1`
branch. Use it to park open work, flip the in-repo release channel, publish,
and smoke-test installs. It does **not** replace the GA launch steps in
[LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md).

Verified against tip `af94f540` on `v1` (2026-09-12). Re-check open
PRs, Discussions, and `ROADMAP_EXTRAS` before you execute a cut.

> **Note:** Shortest critical path: **A** (product freeze) → **B**
> (channel flip) → **C** (publish + smoke). Announce and social are a
> same-day pack after that (section E). Production already serves `v1`
> (`v0-archive-dns-cutover`). Root README links already use
> `https://arkenv.js.org` (`readme-prod-links`).

---

## Already true / done on v1 (as of writing)

Confirm these still hold on the tip you are about to cut from.

- [x] GitHub milestone **v1**
  ([milestone/1](https://github.com/yamcodes/arkenv/milestone/1))
  has **0 open** / **98 closed** issues.
- [x] Homepage “Works with” ticker
  ([`apps/www/components/page/works-with.tsx`](../apps/www/components/page/works-with.tsx))
  lists ArkType, Zod, Valibot, and hosts - **no Typia**.
- [x] Migration guide exists:
  [`apps/www/content/docs/guides/migrating-to-v1.mdx`](../apps/www/content/docs/guides/migrating-to-v1.mdx).
- [x] CLI library import guard throws in
  [`packages/arkenv/src/index.ts`](../packages/arkenv/src/index.ts)
  (covered by `packages/arkenv/src/smoke.test.ts`).
- [x] `ROADMAP_EXTRAS` already `done: true` in
  [`apps/www/lib/roadmap/config.ts`](../apps/www/lib/roadmap/config.ts):
  - `v0-alpha-banner` - v0 site Alpha banner
  - `cli-postinstall-guard` - CLI import guard for v0 upgrades
- [x] Changesets pre mode is **rc**:
  [`.changeset/pre.json`](../.changeset/pre.json) has `"tag": "rc"`.
- [x] Site release channel default is **rc**:
  [`apps/www/lib/config/release.ts`](../apps/www/lib/config/release.ts)
  falls back to `"rc"` when
  `NEXT_PUBLIC_ARKENV_RELEASE_TAG` / `ARKENV_RELEASE_TAG` are unset.
- [x] Vite startup-validation contract landed via
  [#1840](https://github.com/yamcodes/arkenv/pull/1840) (merged into
  `v1`).

---

## A. Product freeze

Decide what must land before the first RC publish, what parks, and what is
explicitly not an RC gate.

- [x] Review open PRs into `v1` and mark each **RC blocker** or **park**:
  - [x] [#1819](https://github.com/yamcodes/arkenv/pull/1819) -
    docs: overhaul TanStack Start guide (open) — **park** (docs
    rewrite; tip already has a TanStack Start guide + examples;
    open review nits can land post-RC)
  - [x] [#1807](https://github.com/yamcodes/arkenv/pull/1807) -
    docs(blog): TanStack Start post + author avatars + twoslash
    popovers (draft) — **park** (marketing / draft)
  - [x] [#1840](https://github.com/yamcodes/arkenv/pull/1840) -
    Vite startup validation / plugin contract - **merged**; not an
    open PR anymore
- [x] Leave
  [#1818](https://github.com/yamcodes/arkenv/issues/1818)
  (TanStack CLI upstream catalog add-on, label `blocked`) **out of
  RC** unless you explicitly promote it. Related Discussion:
  [#1817](https://github.com/yamcodes/arkenv/discussions/1817).
- [x] Write a short **Not-GA known gaps** list (paste into the RC GitHub
  Release notes or keep under this heading). Candidates to verify,
  not invent:
  - [x] Upstream TanStack CLI catalog (#1818) still blocked
  - [x] Docs AI-slop / voice pass - full human MDX rewrite is **not** an
    RC gate; do not hold the channel flip for it. Track as a known
    gap on the RC announce (see Explicitly not RC gates)
  - [x] Perfect completion of every `ROADMAP_EXTRAS` row before first
    `rc` publish (see Explicitly not RC gates)
  - [x] Any other parked surface from Discussion
    [#1709](https://github.com/yamcodes/arkenv/discussions/1709)
  - [x] ESM-only packaging
    ([#1750](https://github.com/yamcodes/arkenv/discussions/1750)) —
    shipped in [#1754](https://github.com/yamcodes/arkenv/pull/1754);
    discussion closed. `1.0.0-rc.2` stays ESM-only.
  - [x] ArkType ecosystem snippet still teaches
    `import arkenv from "arkenv"` — soft blocker for announce /
    day-of `latest` → rc only (section C)
  - [x] Open docs/marketing PRs parked (not API parity):
    [#1819](https://github.com/yamcodes/arkenv/pull/1819) TanStack
    Start guide overhaul;
    [#1807](https://github.com/yamcodes/arkenv/pull/1807) TanStack
    Start blog draft
- [x] Feature freeze after blockers are decided: no new surface area on
  `v1` until the next `rc.n` or GA unless it is a release-blocking
  bugfix. Open PRs `#1819` / `#1807` stay parked; `#1818` stays
  blocked/out of RC.

### Not-GA known gaps (RC announce copy)

Canonical paste for RC Release notes. The checked sub-bullets under
“Write a short Not-GA known gaps list” above are the verification
scratchpad; keep this block as the announce wording.

- Docs voice / AI-slop pass still owed — continuous / GA, not RC.
- Upstream TanStack CLI catalog (#1818) still blocked.
- ArkType.io ecosystem snippet updated via
  [arktypeio/arktype#1655](https://github.com/arktypeio/arktype/pull/1655)
  (`@arkenv/core` + `npx arkenv init`) — no longer a soft blocker.
- Remaining `ROADMAP_EXTRAS` (README prod links, changelog epoch, npm
  deprecate `@arkenv/cli`, GA release + announcement) are launch-ops,
  not first-RC gates. DNS cutover (`v0-archive-dns-cutover`) has landed.

---

## B. Switch release channel in-repo

Move packages and site copy from alpha to RC without pretending this is
GA. Keep [LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md) for the eventual
`1.0.0` + empty `RELEASE_TAG` cut.

### Changesets: alpha → rc

Documented in
[CONTRIBUTING.md](./CONTRIBUTING.md) (Use Case 4). Tip today:

```json
{ "mode": "pre", "tag": "rc" }
```

- [x] Exit alpha pre mode, then enter rc:

  ```bash
  pnpm changeset pre exit
  pnpm changeset pre enter rc
  ```

- [x] Confirm [`.changeset/pre.json`](../.changeset/pre.json) shows
  `"tag": "rc"`.

- [x] Run `pnpm changeset version` (or land the Version Packages PR) so
  publishable packages bump to `1.0.0-rc.n`.

### Publishable packages to bump (from `packages/*` on tip)

Private helpers under `packages/internal/*` are not listed. Tip versions
are `1.0.0-rc.n` after the channel flip:

| Package                  | Path                      |
| ------------------------ | ------------------------- |
| `arkenv`                 | `packages/arkenv`         |
| `@arkenv/core`           | `packages/core`           |
| `@arkenv/standard`       | `packages/standard`       |
| `@arkenv/nextjs`         | `packages/nextjs`         |
| `@arkenv/nuxt`           | `packages/nuxt`           |
| `@arkenv/vite-plugin`    | `packages/vite-plugin`    |
| `@arkenv/bun-plugin`     | `packages/bun-plugin`     |
| `@arkenv/rsbuild-plugin` | `packages/rsbuild-plugin` |
| `@arkenv/build`          | `packages/build`          |
| `@arkenv/fumadocs-ui`    | `packages/fumadocs-ui`    |
| `@arkenv/agent-plugin`   | `packages/agent-plugin`   |
| `@arkenv/tanstack-addon` | `packages/tanstack-addon` |

- [x] Every row above is on `1.0.0-rc.n` (or an intentional independent
  cadence you document in the Release notes).

### Site `RELEASE_TAG` / `INSTALL_TAG`

- [x] Flip default channel in
  [`apps/www/lib/config/release.ts`](../apps/www/lib/config/release.ts)
  from `"alpha"` → `"rc"`, **or** set
  `NEXT_PUBLIC_ARKENV_RELEASE_TAG=rc` on the v1 / preview deploy.
  `RELEASE_TAG` drives the Release Candidate badge and channel labeling.
- [x] Keep `INSTALL_TAG = ""` for bare homepage install pills, agent
  prompt, and MDX `package-install` tabs (`npx arkenv init`,
  `pnpm add @arkenv/*`). Ship that only after product `latest` → RC and
  the apex docs cutover (see AGENTS.md / release config JSDoc).

### Hardcoded `@alpha` / alpha copy (does not follow `INSTALL_TAG`)

- [x] [`README.md`](../README.md) - `npx arkenv@alpha init` and sibling
  package-manager lines
- [x] [`apps/www/content/docs/guides/migrating-to-v1.mdx`](../apps/www/content/docs/guides/migrating-to-v1.mdx)
  - lead still says packages ship as `1.0.0-alpha.x` under the
    `alpha` npm tag; update for RC
- [x] [`apps/www/content/docs/reference/agent-plugin.mdx`](../apps/www/content/docs/reference/agent-plugin.mdx)
  - `@arkenv/agent-plugin@alpha` in MCP-only host copy / JSON
- [x] [`packages/agent-plugin/README.md`](../packages/agent-plugin/README.md)
  - `npx -y @arkenv/agent-plugin@alpha` in the published-package setup
- [x] [`apps/www/content/docs/frameworks/tanstack-start.mdx`](../apps/www/content/docs/frameworks/tanstack-start.mdx)
  - `Pinning alphas` callout and exact `@arkenv/*` alpha-version guidance

### Explicit RC badge / banner on the site

- [x] Today the hero announcement slot is only
  [`RoadmapProgressCard`](../apps/www/components/page/roadmap-progress-card.tsx)
  on
  [`apps/www/app/(home)/page.tsx`](../apps/www/app/%28home%29/page.tsx)
  - there is **no** Release Candidate badge/banner yet. Add one (or
    extend the announcement chip) so the live site says Release
    Candidate while versions stay `-rc`.
    Landed as [`ReleaseChannelBadge`](../apps/www/components/page/release-channel-badge.tsx).

### Flip `ROADMAP_EXTRAS` as items ship

Remaining `done: false` on tip (do **not** mark these done until the
work lands):

- [x] `parity-audit` - Final v0 parity audit — see
  [`docs/design/v0-parity-audit.md`](./design/v0-parity-audit.md)
- [x] `readme-prod-links` - Update README links from alpha to production
  (root README uses `https://arkenv.js.org`; install commands are bare)
- [x] `changelog-epoch` - Prepend changelog epoch warnings
  (CLI and `@arkenv/core` changelogs; RC on `latest`, not held for GA)
- [x] `npm-deprecate-cli` - Deprecate `@arkenv/cli` on npm
  (all versions, including `0.5.4` and `1.0.0-alpha.0`)
- [x] `v0-archive-dns-cutover` - Park v0 on `arkenv-v0.vercel.app` and
  point Production / `arkenv.js.org` at `v1` (no js.org subdomain)
- [ ] `release-v1` - Release v1
- [ ] `v1-announcement` - Document v1 announcement

First RC publish does **not** require every row above. Production
already serves `v1`. README links already point at `arkenv.js.org`.

---

## C. Publish + install proof

### Dist-tag decision (document both; product path is explicit)

[CONTRIBUTING.md](./CONTRIBUTING.md) describes RC packages publishing to
the **`@rc`** npm dist-tag (`1.0.0-rc.n` under `@rc`) so pre-releases do
not disturb `latest`.

**Chosen product path for ArkEnv RC:** also point npm **`latest`** at
`1.0.0-rc.n` so bare `npx arkenv init` works for newcomers while the
semver version stays `-rc` and the site says Release Candidate. Keep the
`@rc` tag populated as well for callers who pin the channel. GA later
replaces `latest` with `1.0.0` per
[LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md) §2.

### Automation (rc.2+)

After Changesets publishes in pre mode with tag `rc`,
[`.github/workflows/release.yml`](../.github/workflows/release.yml) runs
`scripts/point-latest-at-rc.js` against the action's `published-packages`
output and sets `latest` on each published package.

- **Gate:** only while [`.changeset/pre.json`](../.changeset/pre.json)
  has `"mode": "pre"` and `"tag": "rc"`. Running
  `pnpm exec changeset pre exit` sets `"mode": "exit"` (the file is
  deleted later by `changeset version`), so the step no-ops without a
  separate flag.
- **npm binary:** the script resolves a real npm via
  `resolveSystemNpmInvocation` (Node-adjacent `npm-cli.js`, then PATH
  skipping `nub/shims`). Bare `npm` is intercepted by `nub pm shim` in
  this repo and refuses to run.
- **Auth:** Publish stays on OIDC trusted publishing. `npm dist-tag` is
  not covered by OIDC (the npm CLI still has no OIDC exchange for
  dist-tag), so the CI path is a granular access token in the
  **`NPM_TOKEN`** repository secret (`NODE_AUTH_TOKEN` in the job).
  Preferred token setup:
  - Permissions: **Read and write (stage only)** — can move dist-tags,
    cannot publish. Do not require a full publish-capable
    "Read and write" token for this secret.
  - Bypass 2FA: yes (required for CI).
  - Packages: `@arkenv` scope + unscoped `arkenv` only.
  - No organization write access.
  - Rotate about every 90 days (token expiry).
    If the secret is missing, the step warns and skips (publish still
    succeeds). CI needs `NPM_TOKEN`; the local path below does not.
- **One-shot promote (CI):** Actions → **release** → **Run workflow** →
  enable **promote_rc_to_latest** (points `latest` at current `@rc`
  without publishing). Same gate + `NPM_TOKEN` requirement. On `v1`,
  ordinary pushes also run `--from-rc` / `--from-workspace` recovery
  when the Changesets step did not publish (finishes a prior partial
  release without a manual dispatch). That every-push retag while
  `pre.json` is `pre`/`rc` is intentional: idempotent, keeps `latest`
  pinned to `@rc`, and soft-skips outside RC pre mode. Prefer a healthy
  stage-only `NPM_TOKEN` (expired/underscoped tokens fail the job on
  those pushes; a missing token still soft-skips). Both the primary
  (`published == 'true'`, including partial publish) and recovery
  (`published != 'true'`) retag steps use
  `!cancelled() && (success() || failure())` so a failed Changesets
  publish step can still retag on the same run.
- **Generated examples:** after a successful publish, the release
  workflow waits until the new versions resolve on npm, syncs generated
  examples to those dist-tags, and opens or updates a bot PR against
  the branch that just published. Merge that PR yourself; it is not
  auto-merged.
- **Local break-glass (no `NPM_TOKEN`):** after `npm login`, from the
  repo root:

  ```bash
  pnpm point-latest-at-rc -- --otp <code-from-authenticator>
  # or: NPM_CONFIG_OTP=<code> pnpm point-latest-at-rc
  ```

  Runs `node scripts/point-latest-at-rc.js --from-rc --local`. Uses your
  user npmrc. Prefer `--otp` / `NPM_CONFIG_OTP` so one OTP covers every
  package (npm otherwise prompts once per `dist-tag add`). Without a
  shared OTP, `dist-tag` writes inherit the TTY for interactive prompts
  (real terminal only). Same pre.json gate. Prefer CI
  **promote_rc_to_latest** when the secret works; this is escape-hatch
  only. Agent walkthrough:
  [skills/point-latest-at-rc/SKILL.md](../skills/point-latest-at-rc/SKILL.md).
- **Local dry-run:** `pnpm point-latest-at-rc --dry-run`

`1.0.0-rc.1` may still need a one-time retag if automation lands after
that publish: CI **promote_rc_to_latest** first (needs `NPM_TOKEN`), or
local break-glass `pnpm point-latest-at-rc`.

### GitHub Releases Latest (RC / v1 pre)

GitHub has one **Latest** badge per repository. That badge is separate
from npm's `latest` dist-tag. `changesets/action` creates one GitHub
Release per published package and, when the SemVer version contains
`-`, marks it `prerelease: true` without setting `make_latest`. GitHub
**forbids** Latest on prereleases (`make_latest` is ignored while
`prerelease: true`), so RC tags never become the Releases-page Latest
on their own.

**Chosen product path:** after a `v1` publish while Changesets pre mode
is active, [`.github/workflows/release.yml`](../.github/workflows/release.yml)
runs [`scripts/mark-github-releases-latest.js`](../scripts/mark-github-releases-latest.js).
The Releases UI treats the current product face as Latest:

1. PATCH each published SemVer-prerelease release to `prerelease: false`
   (required so Latest is allowed). Sibling releases in the same batch
   get `make_latest: "false"` so they cannot steal the badge.
2. Set `make_latest: "true"` on **`arkenv`** if that package is in this
   publish. The CLI is the repo name and the `npx arkenv init` entry
   point.
3. If `arkenv` is not in the batch, set Latest on **`@arkenv/core`**
   instead. Core is the runtime library; it is the fallback face when
   the CLI did not ship.
4. If neither `arkenv` nor `@arkenv/core` is in the publish set
   (plugin-only cut), clear the prerelease flag and **do not move
   Latest**. A framework plugin release must not become the repository
   Latest.

Packages version independently, so Latest can stay on
`arkenv@1.0.0-rc.4` while plugins ship `1.0.0-rc.6`. That is expected.

This step does not change npm dist-tags. One-shot (must run on the `v1`
branch): Actions → **release** → **Run workflow** → enable
**mark_github_pre_as_latest** (uses workspace package versions via
`--from-workspace`).

The mark step is gated on [`.changeset/pre.json`](../.changeset/pre.json)
`"mode": "pre"`. After `changeset pre exit`, it no-ops. See
[LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md) for GitHub Latest on GA day
and [ADR 0036](./adr/0036-github-releases-latest.md).

- [ ] Publish `1.0.0-rc.n` for the publishable packages in section B
- [ ] Confirm dist-tags: `@rc` → `1.0.0-rc.n`, and **`latest` → `1.0.0-rc.n`**
  (product path; automated on publish when `NPM_TOKEN` is set)
- [ ] Confirm Releases page **Latest**:
  - `arkenv@<version published in this cut>` when the CLI shipped
  - otherwise `@arkenv/core@<version>` when only core shipped
  - otherwise unchanged from the previous `arkenv` / `@arkenv/core`
    Latest (plugin-only cut)
- [ ] Smoke tests after publish:
  - [ ] Bare `npx arkenv init` (exercises `latest`)
  - [ ] `@arkenv/core` + `arktype` in a fresh Node app
  - [ ] `@arkenv/standard` + Zod in a fresh Node app
  - [ ] One framework example (Next.js, Nuxt, Vite, Bun, or Rsbuild)
  - [ ] Confirm `import … from "arkenv"` / `require("arkenv")` still
    throws the CLI import guard

### External deps (soft blocker for announce / day-of `latest` → rc)

- [x] **Soft blocker** - ArkType ecosystem snippet landed
  [arktypeio/arktype#1655](https://github.com/arktypeio/arktype/pull/1655)
  (merged 2026-09-17 by ssalbdivad). Source now uses `@arkenv/core` +
  `npx arkenv init`. No longer blocking announce / `latest` → rc.

---

## D. Import-guard / migration (product decisions)

- [ ] Hard throw in
  [`packages/arkenv/src/index.ts`](../packages/arkenv/src/index.ts)
  is enough to flip `latest` **if** docs and README stop teaching
  runtime import from `"arkenv"`.
- [ ] Update the guard message to link the absolute
  `https://arkenv.js.org/docs/guides/migrating-to-v1` (not the
  homepage). Apex serves v1, so the pre-DNS origin workaround
  (`getDocsUrl()` falling back to `https://arkenv-v1.vercel.app` so
  the link would not 404 on a v0 `arkenv.js.org`) is no longer needed.
- [ ] **No migration codemod for RC** - ship guard + migration guide +
  `arkenv init`. Revisit post-RC only if support volume warrants it.
- [x] `npm deprecate` `@arkenv/cli`
  (`ROADMAP_EXTRAS` id `npm-deprecate-cli`). Wording used:
  [LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md) §2.3.

---

## E. Site / GitHub cutover

These overlap GA ops. Apex already serves `v1`; `arkenv-v0.vercel.app`
is the archive. README links already point at `arkenv.js.org`. Full steps:
[LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md) §3.

**Phased cutover:** **Now (RC) = Option A** — keep branch names; `v1`
owns `--prod` / `arkenv.js.org`; `main` parks on `arkenv-v0.vercel.app`.
**Later (GA) = Option B** — rename so the v1 line becomes `main`/`dev`
and the old line becomes **`v0`**, then leave `--prod` on `main`. Do
not rename branches during RC.

- [x] `arkenv.js.org` → v1 `www` (`--prod` from `v1`); archive on
  `arkenv-v0.vercel.app`
- [x] Default GitHub branch → `v1` (already done)
- [ ] GitHub Release for `1.0.0-rc.n` + announce blog + tweet
  (include Not-GA known gaps from section A, including the docs
  voice / AI-slop pass)
- [x] Soft-blocker check from section C:
  [arktypeio/arktype#1655](https://github.com/arktypeio/arktype/pull/1655)
  merged; snippet uses `@arkenv/core`
- [ ] State the support window for alpha consumers and v0
  (`arkenv-v0.vercel.app` + last v0 npm lines)

---

## F. GitHub Discussions (required scan)

Walk **open Discussions**, not only Issues/PRs, before cut. Close or
supersede stale RFCs. Do not cut RC with undecided surface area unless
each item is marked won't-do-for-v1 (or parked in Not-GA known gaps).

Open on tip (re-verify):

- [x] [#1709](https://github.com/yamcodes/arkenv/discussions/1709) -
  Pre-v1 surface area - **park for RC**: outcomes already executed
  (preset AST removed, dotenv linter pruned; floating packages +
  keywords retained). No undecided API left for first `rc`.
- [x] [#1750](https://github.com/yamcodes/arkenv/discussions/1750) -
  ESM-only - **closed**. Shipped in
  [#1754](https://github.com/yamcodes/arkenv/pull/1754). `1.0.0-rc.2`
  stays ESM-only (`"type": "module"`, `.js` / `.d.ts`, no `require`
  condition).
- [x] [#1817](https://github.com/yamcodes/arkenv/discussions/1817) -
  TanStack CLI + Rsbuild - **not** an RC gate unless promoted
  (related issue [#1818](https://github.com/yamcodes/arkenv/issues/1818))
- [x] [#1798](https://github.com/yamcodes/arkenv/discussions/1798) -
  unplugin vs host plugins - **closed for v1**. Ship dedicated
  `@arkenv/vite-plugin`, `@arkenv/bun-plugin`, and
  `@arkenv/rsbuild-plugin`. Unplugin consolidation is post-v1
  exploration only.
- [x] [#1747](https://github.com/yamcodes/arkenv/discussions/1747) -
  TanStack Start strategy - **superseded for RC** by Vite example +
  Rsbuild path +
  [`apps/www/content/docs/frameworks/tanstack-start.mdx`](../apps/www/content/docs/frameworks/tanstack-start.mdx)
  (close/archive when convenient; not an RC blocker)
- [x] Docs feedback
  [#1533](https://github.com/yamcodes/arkenv/discussions/1533)
  through
  [#1575](https://github.com/yamcodes/arkenv/discussions/1575)
  - skim for install/import `"arkenv"` confusion
    (open on tip: 1533, 1534, 1545, 1574, 1575) — migration guide +
    CLI import guard cover the install path for RC; voice polish
    stays Not-GA

### Explicitly NOT RC gates (Discussions)

- [x] [#1688](https://github.com/yamcodes/arkenv/discussions/1688) Studio
- [x] [#1689](https://github.com/yamcodes/arkenv/discussions/1689) flags
- [x] [#1691](https://github.com/yamcodes/arkenv/discussions/1691) eslint
- [x] [#1710](https://github.com/yamcodes/arkenv/discussions/1710) dotenv
  linter

(Checked = agreed out of RC scope; Discussions may stay open.)

---

## Explicitly not RC gates

- TanStack Showcase / upstream catalog showcase work - parked
  ([#1818](https://github.com/yamcodes/arkenv/issues/1818) blocked)
- Docs AI-slop / voice pass - full human MDX rewrite; track as a Not-GA
  known gap on the RC announce, do not hold the channel flip
- Essay / Reddit / Habr timing - marketing schedule, not a publish gate
- Perfect completion of every `ROADMAP_EXTRAS` before first `rc` publish
- README production links — landed (`readme-prod-links`;
  `v0-archive-dns-cutover` has landed)
- ArkType ecosystem snippet - landed
  [arktypeio/arktype#1655](https://github.com/arktypeio/arktype/pull/1655);
  was never a reason to stay on alpha or delay tagging `rc`

---

## Shortest critical path

1. **A** - Freeze: blockers vs park; Not-GA gaps; Discussions scan (F).
2. **B** - Channel flip: changesets `rc`, versions, `RELEASE_TAG` (badge)
   - `INSTALL_TAG` (bare CTAs after `latest` → RC), hardcoded alpha copy,
     RC badge.
3. **C** - Publish `1.0.0-rc.n`, point `latest` + `@rc`, smoke tests.
4. Same-day pack after: import-guard URL polish (D), deprecate
   `@arkenv/cli` when ready, then DNS/announce (E) only if archive +
   production links are ready.

When you are ready for stable `1.0.0`, stop here and follow
[LAUNCH_RUNBOOK.md](./LAUNCH_RUNBOOK.md).
