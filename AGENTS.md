# AGENTS.md

## Cursor Cloud specific instructions

ArkEnv is a Nub + Turborepo monorepo for a TypeScript env-var validation library. **Nub is the package manager** (`packageManager: nub@…`, lockfile `nub.lock`, isolated `.store` via `nub.jsonc`) as well as the script runner — do not mix `pnpm install` into the same tree. There are no databases or external services; the product long-running process is the `www` docs site (Next.js). `apps/dash` is an optional maintainer dashboard and is not started by `nub run dev` / `nub run www`. Standard commands live in `package.json`, `docs/CONTRIBUTING.md`, and `docs/TESTING.md` — prefer those.

> This is the `v1` branch, the repo's default. Its package layout differs from v0: here `packages/arkenv` is the **CLI** (published as `arkenv`) and the **core runtime** lives in `packages/core` (published as `@arkenv/core`). There is no `packages/cli` on `v1`. While `.changeset/pre.json` exists, `v1` is in pre-release mode and that file names the npm tag; without it, releases are stable.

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
- Pending changesets are **only** `.changeset/<name>.md`. Never write new ones under `.changeset/pre/` — that directory is the consumed archive filled by `changeset version` / Version Packages while `v1` is in pre mode. Files that only exist in `pre/` are skipped by release planning and will not version (when nothing else is pending, `changesets/action` logs “No changesets found”). See the changeset skill and `.agents/AGENTS.md` §6.
- Bun is required for `@arkenv/bun-plugin` and some bun playground/example flows, and CI installs the version pinned as `bun-version` in `.github/workflows/test.yml`. Where Bun is installed globally, it is at `~/.bun/bin` (on `PATH` via `~/.bashrc` for login shells); if a session's shell can't find `bun`, run `export PATH="$HOME/.bun/bin:$PATH"`. Bun is not needed for the core build / `nub run test` / running `www`.
- Node is pinned to an exact patch in `.node-version` (committed). CI jobs read that file; do not hardcode the pin or a Node major in workflows. Playground/example `engines.node` is `>=22`. tsdown warns on Node \< 22.18. Prefer `nub node` over `nvm`. Bare `ni`/`n` still use PATH Node if it is not the Nub shim.
- E2E must be run the CI way (against a production server), not against `nub run www`. The Playwright config uses `next start` when `CI` is set and `next dev` otherwise; the dev server emits console errors that the smoke test forbids and can be overwhelmed by parallel workers (`ERR_CONNECTION_REFUSED`). Build `www` first (`nub run build --filter=www...`), then run e.g. `CI=1 nubx playwright test --project=chromium` from `apps/playwright-www`. Playwright browsers must be installed once per VM: `nubx playwright install --with-deps chromium firefox` (webkit is macOS-only).
- The CLI tests print `fatal: not a git repository` / `Using 'master' as the name...` git hints while running — this is expected (they scaffold temp git repos) and does not indicate failure.
- To run a package that consumes the local (workspace) build, use a workspace playground (e.g. `apps/playgrounds/node`, which depends on `@arkenv/core: workspace:*`). Copy `.env.example` to `.env` first, then `nub run start` (scripts use Nub to run TypeScript and load `.env`). The `examples/*` projects are standalone npm projects that resolve the published packages (e.g. `@arkenv/core`) from npm, not the local build.

## Learned User Preferences

- Spell public copy as "Typesafe" (one word), not "Type-safe".
- Use the full phrase "environment variables" in headings and SEO-facing copy; "env vars" is fine in subheads and body.
- Nub ([https://nubjs.com/](https://nubjs.com/)) is a real Node toolkit the user likes; never treat "Nub" as a typo for Bun. Prefer it over `tsx` / `ts-node` / `tsconfig-paths` / `dotenv`, `pnpm run`, `npx` / `pnpm exec`, `pnpm install`, and `nvm` in this repo (scripts, CI, CONTRIBUTING, AGENTS) and in `examples/` / `apps/playgrounds/`. User-facing docs keep stock defaults selected (`npx` / `node --env-file` / `tsx`) and author `package-install` fences in npm form; the tabs also offer Nub (`nubx` / `nub add`). Do not replace npm-form fences with Nub-only copy except on the dedicated Using ArkEnv with Nub guide.
- Do not claim "zero dependencies" without "runtime" unless talking only about core/standard.
- When changing code, clean stale or redundant comments in the touched area. Drop historical incident notes, comments that restate a removed workaround, and comments that explain why a deleted line is gone. Keep comments that explain a current non-obvious constraint.

## Learned Workspace Facts

- Site design, homepage copy, and docs-voice notes live in `apps/www/AGENTS.md`. Read it before changing anything under `apps/www`.
- Site tagline (footer and similar surfaces): "Typesafe environment variables with ArkType, Zod, or Valibot."
- "Zero runtime dependencies" is true of `@arkenv/core` (peer arktype only) and `@arkenv/standard` (none). It is not true of the CLI or framework plugins (they depend on `@arkenv/build`, `jiti`, `chokidar`, etc.).
