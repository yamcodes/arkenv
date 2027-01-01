# AGENTS.md

## Cursor Cloud specific instructions

ArkEnv is a Nub + Turborepo monorepo for a TypeScript env-var validation library. **Nub is the package manager** (`packageManager: nub@…`, lockfile `nub.lock`, isolated `.store` via `nub.jsonc`) as well as the script runner — do not mix `pnpm install` into the same tree. There are no databases or external services; the product long-running process is the `www` docs site (Next.js). `apps/dash` is an optional maintainer dashboard and is not started by `nub run dev` / `nub run www`. Standard commands live in `package.json`, `docs/CONTRIBUTING.md`, and `docs/TESTING.md` — prefer those.

> `main` is the default branch, and `release` is what the live docs deploy from ([ADR 0037](docs/adr/0037-main-and-release-branches.md)). The package layout differs from v0, which is archived on the `v0` branch: here `packages/arkenv` is the **CLI** (published as `arkenv`) and the **core runtime** lives in `packages/core` (published as `@arkenv/core`). There is no `packages/cli`. While `.changeset/pre.json` exists, `main` is in pre-release mode and that file names the npm tag; without it, releases are stable.

### Read first, when it applies

- Before adding or editing a changeset or changelog, including choosing the bump: `skills/changeset/SKILL.md`.
- Before suggesting, planning or preparing a release: "When to release" in `docs/CONTRIBUTING.md`. Say whether you'd release or hold, and why. A maintainer decides.
- Before changing public API, generated code, or exported types: the ADRs for that area in `docs/adr/`, and `docs/CONTEXT.md`. How to use them: `.agents/docs/domain.md`.
- Once a design decision is made, including one made in chat: check it against "When to write an ADR" in `docs/adr/README.md`. If it fits, write the ADR in the same pull request as the change.
- Before changing anything under `apps/www`, including docs and homepage copy: `apps/www/AGENTS.md`.
- Before writing or reviewing a change under `.github/workflows` or `.github/actions`: `skills/github-actions-hardening/SKILL.md`. In a pull request review, check only what the pull request changes, and report findings in the review's usual format instead of the skill's.

### Services / apps

- `packages/*` — the publishable library packages: `arkenv` (the CLI, in `packages/arkenv/`), `@arkenv/core` (core runtime, in `packages/core/`), `@arkenv/standard` (in `packages/standard/`), plus `@arkenv/nextjs`, `@arkenv/nuxt`, `@arkenv/vite-plugin`, `@arkenv/bun-plugin`, `@arkenv/build`, `@arkenv/agent-plugin`, and `@arkenv/fumadocs-ui` (which live in the `nextjs/`, `nuxt/`, `vite-plugin/`, `bun-plugin/`, `build/`, `agent-plugin/`, and `fumadocs-ui/` directories), plus internal helpers under `packages/internal/*`. These are the core product.
- `apps/www` — the documentation website (Next.js 16 + Fumadocs). This is the product app.
- `apps/dash` — optional maintainer Dashfy dashboard (GitHub + npm). Not in CI. Run with `nub run dash` (Vite on [http://localhost:3001](http://localhost:3001), Dashfy server on [http://127.0.0.1:5001](http://127.0.0.1:5001)). Copy `apps/dash/.env.example` to `apps/dash/.env` first.
- `apps/playwright-www` — Playwright e2e suite targeting `www`.
- `apps/playgrounds/*` and `examples/*` — framework sandboxes / fixtures (optional).

### Common commands (run from repo root)

Prefer [Nub](https://nubjs.com/) (`nub run`, `nubx`, `nub install`, `nub` / `nub watch`, `nub node`). It replaces `tsx` / `ts-node` / `tsconfig-paths` / `dotenv`, `pnpm run`, `npx` / `pnpm exec`, `pnpm install`, and `nvm`.

- Install deps: `nub install`
- Build everything: `nub run build` · packages only: `nub run build:packages`
- Run docs site (dev): `nub run www` (serves on `http://localhost:3000`)
- Maintainer dashboard: `nub run dash` (Vite on `http://localhost:3001`; copy `apps/dash/.env.example` to `apps/dash/.env` first)
- Lint/format + workspace validation: `nub run check`
- Typecheck: `nub run typecheck`
- Unit/integration tests: `nub run test -- --run` (Vitest)
- E2E: see caveat below.

### Non-obvious caveats

- Changesets / `@manypkg` do not understand Nub identity. `scripts/ensure-manypkg-workspace.js` materializes a gitignored packages-only `pnpm-workspace.yaml` from `package.json` → `workspaces.packages` (postinstall, `nub run check` / `changeset` / `release`, and the Release workflow) so Changesets can discover packages. Do not commit that file or run `pnpm install` because of it. Release publish does not use pnpm: `scripts/changeset-publish.js` rewrites `workspace:` / `catalog:` to concrete versions, forces Changesets onto the npm publish tool, then runs `changeset publish` (avoids Nub’s broken lockfile-less `pnpm@latest` stub).
- Pending changesets are **only** `.changeset/<name>.md`. Never write new ones under `.changeset/pre/` — that directory is the consumed archive filled by `changeset version` / Version Packages while `v1` is in pre mode. Files that only exist in `pre/` are skipped by release planning and will not version (when nothing else is pending, `changesets/action` logs “No changesets found”). See the changeset skill and item 6 of the v1 migration rules below.
- Bun is required for `@arkenv/bun-plugin` and some bun playground/example flows, and CI installs the version pinned as `bun-version` in `.github/workflows/test.yml`. Where Bun is installed globally, it is at `~/.bun/bin` (on `PATH` via `~/.bashrc` for login shells); if a session's shell can't find `bun`, run `export PATH="$HOME/.bun/bin:$PATH"`. Bun is not needed for the core build / `nub run test` / running `www`.
- Node is pinned to an exact patch in `.node-version` (committed). CI jobs read that file; do not hardcode the pin or a Node major in workflows. Playground/example `engines.node` is `>=22`. tsdown warns on Node \< 22.18. Prefer `nub node` over `nvm`. Bare `ni`/`n` still use PATH Node if it is not the Nub shim.
- E2E must be run the CI way (against a production server), not against `nub run www`. The Playwright config uses `next start` when `CI` is set and `next dev` otherwise; the dev server emits console errors that the smoke test forbids and can be overwhelmed by parallel workers (`ERR_CONNECTION_REFUSED`). Build `www` first (`nub run build --filter=www...`), then run e.g. `CI=1 nubx playwright test --project=chromium` from `apps/playwright-www`. Playwright browsers must be installed once per VM: `nubx playwright install --with-deps chromium firefox` (webkit is macOS-only).
- The CLI tests print `fatal: not a git repository` / `Using 'master' as the name...` git hints while running — this is expected (they scaffold temp git repos) and does not indicate failure.
- To run a package that consumes the local (workspace) build, use a workspace playground (e.g. `apps/playgrounds/node`, which depends on `@arkenv/core: workspace:*`). Copy `.env.example` to `.env` first, then `nub run start` (scripts use Nub to run TypeScript and load `.env`). The `examples/*` projects are standalone npm projects that resolve the published packages (e.g. `@arkenv/core`) from npm, not the local build.

## Agent skills

### Issue tracker

GitHub issues tracked via the `gh` CLI. See `.agents/docs/issue-tracker.md`.

File an issue for every follow-up, known bug, and postponed piece of work, using the `write-issue` skill. Ideas and RFCs that a maintainer hasn't decided to do yet go in GitHub Discussions instead: see "Issue or discussion?" in `.agents/docs/issue-tracker.md`. Notes in a chat, a pull request, or an agent's own memory do not count as tracked.

### Pull requests

- One change per pull request. If you find another problem on the way, open a separate pull request or file an issue. Exceptions: very small related fixes, changes that can't work without each other, and rapid iteration the maintainer asked for.
- Write titles and commit messages in plain sentence-case imperative, with no `fix:` or `docs:` prefix. See "Commit & PR title style" in `docs/CONTRIBUTING.md`.
- Keep working on a pull request until CI is green and Pullfrog (the review bot) approves the latest commit with no open notes. Address nitpicks and non-blocking notes too, even when they come with an approval.
- After addressing Pullfrog's notes, comment on the pull request with what changed for each note, and mention `@pullfrog` to ask for a new approval.
- Never merge a pull request, including ones from contributors and bots. A maintainer merges.
- For a Renovate pull request:
  - Put a missing changeset, and any example sync you do by hand, in that pull request, as the last step before merging. Use a follow-up pull request only if it's already merged. For whether it needs a changeset, see "Dependency updates" in `skills/changeset/SKILL.md`.
  - Bring it up to date with `main` first, by ticking the rebase box in its description. Once you commit to its branch, Renovate stops updating it, and ticking the box discards your commits.
  - If it conflicts after that, merge `main` into the branch, take `nub.lock` from `main`, and run `nub install --prefer-frozen-lockfile`. It changes only the lockfile entries that the update needs.
  - Examples sync on their own after Renovate's and autofix.ci's commits. If `check-sync` still fails, run `nub run sync:examples` and commit the result.
- For a pull request from an outside contributor:
  - Once their pull request is merged, credit them with an `@all-contributors` comment on it. Do it right after the merge, without waiting for the release. The bot then opens its own pull request to `main`. Don't edit the contributors list by hand. See "All contributors" in `docs/CONTRIBUTING.md`.
  - Don't send it back for a tiny style fix, such as a changeset title. A maintainer edits the contributor's branch when possible. Otherwise, fix it in a small pull request after merging. Real code changes still go back to the contributor.

### Bug fixes

These rules also cover bugs you find by hand while building a feature. Before fixing a bug, read "Tests for bug fixes" in `docs/TESTING.md`.

- Fix a bug in the same pull request as a regression test that fails without the fix. If a test isn't worth automating, give the reason in the pull request.
- Ask why the existing tests missed the bug. If a whole kind of check is missing, add it when it's small, or file an issue.
- When reviewing, flag a bug fix that has neither a regression test nor a reason.

### Triage labels

Custom vocabulary mapped to GitHub labels (e.g., `needs triage`, `needs more info`). See `.agents/docs/triage-labels.md`.

### Domain docs

Skills from `mattpocock/skills` expect files and skills that this repo names differently:

- `GLOSSARY.md` means `docs/CONTEXT.md`. Read and update that file, and never create a root `GLOSSARY.md` or `GLOSSARY-MAP.md`. The skills' glossary format and rules apply only to its Language section. Leave the other sections as they are.
- For ADRs, follow `docs/adr/README.md` and the headings that existing ADRs use, not the skill's template. Mark a replaced ADR as superseded and keep it, instead of deleting it.
- The `code-review` skill that `tdd` mentions is not installed. Refactor as a separate step once the tests pass, before the pull request review.

### v1 Roadmap package migration rules

For all work transitioning or porting features from the `v0` branch to `main`, follow these policies:

1. **Changeset Translation Matrix (Dual-Tracking)**:
   - When importing changesets from `v0` to `v1`, you must translate the package names in the YAML frontmatter:
     - If the change is in the CLI/Scaffolding: `@arkenv/cli` (v0) ➔ `arkenv` (v1)
     - If the change is in the Core Validation engine: `arkenv` (v0) ➔ `@arkenv/core` (v1)

2. **Changelog Identity Swaps**:
   - `packages/cli/CHANGELOG.md` maps to `packages/arkenv/CHANGELOG.md`.
   - `packages/arkenv/CHANGELOG.md` (the old core) maps to `packages/core/CHANGELOG.md`.

3. **Changelog Epoch Warnings**:
   - `packages/arkenv/CHANGELOG.md` warns that `arkenv` is the CLI, not the library.
   - `packages/core/CHANGELOG.md` welcomes readers to the runtime that moved from `arkenv` to `@arkenv/core`.
   - Both banners sit in an `<!-- arkenv-epoch -->` block directly under the heading and link to the v1 migration guide. `changeset version` inserts the next release under the heading, so `scripts/changeset-version.js` hoists that block back to the top.

4. **CLI Import Restriction**:
   - The `arkenv` CLI package (`packages/arkenv`) must throw a clear error at runtime if imported or required as a library (using `require.main !== module`) to prevent accidental usage by users upgrading from `v0`.

5. **Release Channel vs Install CTAs (`RELEASE_TAG` / `INSTALL_TAG`)**:
   - Channel labeling (`"alpha"`, `"rc"`, `""` for GA) is controlled by `RELEASE_TAG` in `apps/www/lib/config/release.ts`. It drives the homepage announcement badge and channel copy — not install CTAs.
   - User-facing install / init / MDX `package-install` tabs use `INSTALL_TAG` (via `getPackageSpecifier`, `getInitCommand`, and `normalizePackageManagerCommand`). Empty `INSTALL_TAG` yields bare commands (`npx arkenv init`, `pnpm add @arkenv/core`).
   - Keep them independent. Flip `RELEASE_TAG` alone when graduating the badge/channel; flip `INSTALL_TAG` alone when you need tagged install copy again.

6. **Pending changesets vs `.changeset/pre/`** (hard rule on any pre-mode branch):
   - Write new changesets only as `.changeset/<name>.md`.
   - **Never** create pending changesets under `.changeset/pre/` — that folder is the consumed archive filled by `changeset version` / Version Packages PRs.
   - `changesets/action` / `assemble-release-plan` skip `pre/` for pending work, so the package never bumps (missed releases after #2022 / #2013 / #2014).
   - Follow the changeset skill (`.agents/skills/changeset/SKILL.md`) for voice, bumps, and this path rule. Do not use `pre/` as a deferral holding pen.

## Learned User Preferences

- Spell public copy as "Typesafe" (one word), not "Type-safe".
- Use the full phrase "environment variables" in headings and SEO-facing copy; "env vars" is fine in subheads and body.
- Nub ([https://nubjs.com/](https://nubjs.com/)) is a real Node toolkit the user likes; never treat "Nub" as a typo for Bun. Prefer it over `tsx` / `ts-node` / `tsconfig-paths` / `dotenv`, `pnpm run`, `npx` / `pnpm exec`, `pnpm install`, and `nvm` in this repo (scripts, CI, CONTRIBUTING, AGENTS) and in `examples/` / `apps/playgrounds/`. User-facing docs keep stock defaults selected (`npx` / `node --env-file` / `tsx`) and author `package-install` fences in npm form; the tabs also offer Nub (`nubx` / `nub add`). Do not replace npm-form fences with Nub-only copy except on the dedicated Using ArkEnv with Nub guide.
- Keep GitHub Actions workflows simple. Before writing a custom script, reuse what the repo already has, then look for a built-in feature or API of the tools in use (Turborepo, GitHub, Changesets), `actions/github-script`, or a trusted, well-known marketplace action.
- Automate recurring maintainer steps when a workflow can do them simply. When a step needs judgment, write a repo skill for it. Don't leave it as a manual step in the docs.
- Do not claim "zero dependencies" without "runtime" unless talking only about core/standard.
- When changing code, clean stale or redundant comments in the touched area. Drop historical incident notes, comments that restate a removed workaround, and comments that explain why a deleted line is gone. Keep comments that explain a current non-obvious constraint.

## Learned Workspace Facts

- Site tagline (footer and similar surfaces): "Typesafe environment variables with ArkType, Zod, or Valibot."
- "Zero runtime dependencies" is true of `@arkenv/core` (peer arktype only) and `@arkenv/standard` (none). It is not true of the CLI or framework plugins (they depend on `@arkenv/build`, `jiti`, `chokidar`, etc.).
