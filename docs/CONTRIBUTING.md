# Contributing to ArkEnv

Thank you for considering a contribution to ArkEnv! As an open source project, ArkEnv welcomes contributions of all kinds.

## Who can contribute

Human and agent-assisted contributions are equally welcome here. Whether you write every line by hand or lean on an AI agent, you're a first-class contributor, and a human maintainer reviews every pull request before it lands.

To help you find work, triaged issues carry a readiness label:

- **`ready for agent`** - Fully specified and ready for immediate implementation. Pick it up yourself or hand it to an agent; the requirements are clear enough to start coding right away.
- **`ready for human`** - Needs a judgment call or design decision before implementation. These aren't off-limits, they just want a person to weigh in on direction first.

Don't let the label names give you the wrong impression: `ready for agent` simply means "ready to build," not "reserved for bots." Feel free to grab either kind of issue.

An issue labeled **`blocked`** is not ready, even when the write-up is finished. Work is waiting on something else (an upstream release, an external issue) and cannot start. `blocked` does not sit on an issue that is also `ready for agent` or `ready for human`. When the blocker clears, the issue moves to one of those ready labels.

## Start with an issue

Unless your change is trivial, open an issue before you open a pull request, or pick an existing one. Agreeing on the problem and the approach first means you don't spend time on something we can't merge.

1. [Search the issues](https://github.com/yamcodes/arkenv/issues) and [discussions](https://github.com/yamcodes/arkenv/discussions) for your bug or idea.
2. If there isn't one, [open an issue](https://github.com/yamcodes/arkenv/issues/new) for a bug, or [a discussion](https://github.com/yamcodes/arkenv/discussions/new?category=ideas) for a new feature or a design change. A few sentences are enough. A discussion becomes an issue once a maintainer decides to go ahead.
3. If the change involves a design choice, wait for a maintainer to agree on the direction before you write the code. For a clear bug, you can start right away.
4. Link the issue in the pull request's description, with `Fixes #123` if the pull request completes it.

A change is **trivial** when there is nothing to decide: it doesn't change how a package behaves, its public API or the code it generates, and a reviewer can see at a glance that it's right. Typos, broken links, small docs corrections and small cleanups are all trivial, so go straight to a pull request. Pull requests that bots open for routine updates don't need an issue either.

Not sure if your change is trivial? Open an issue and ask. If you already opened a pull request without one, leave it open and add the issue now.

## Development setup

1. ### Install Nub

   [Nub](https://nubjs.com/) is the package manager and toolchain for this
   repo (`packageManager: nub@…`, lockfile `nub.lock`). It replaces
   `tsx` / `ts-node` / `tsconfig-paths` / `dotenv`, `pnpm run`,
   `npx` / `pnpm exec`, `pnpm install`, and `nvm` for local work.
   Node is pinned to an exact patch in `.node-version`. Nub provisions
   that version on the next `nub` command; optional `nub node shim`
   makes bare `node` follow the same pin.

   Do **not** run `pnpm install` (or npm/yarn) in this tree — Corepack
   hard-errors on the Nub pin, and a `preinstall` guard fails fast with
   a pointer to `nub install`. Mixing package managers shatters module
   resolution under Turbo. After install, a gitignored
   `pnpm-workspace.yaml` may appear — generated from
   `package.json` → `workspaces.packages` so Changesets / `@manypkg`
   can discover packages. Do not commit it. Release publish rewrites
   `workspace:` / `catalog:` in `scripts/changeset-publish.js` and
   does not run pnpm.

   ```sh
   curl -fsSL https://nubjs.com/install.sh | bash
   ```

   (Or `npm install -g @nubjs/nub`. See the [Nub docs](https://nubjs.com/docs).
   If Corepack is enabled and blocks you, run `corepack disable`.)

2. ### Clone the repository

   ```sh
   git clone https://github.com/yamcodes/arkenv.git
   cd arkenv
   ```

3. ### Install dependencies

   ```sh
   nub install
   ```

4. ### Run the docs site

   ```sh
   nub run www
   ```

   This starts a single `next dev` server at
   [http://localhost:3000](http://localhost:3000).

## Making changes

1. Unless the change is trivial, [start with an issue](#start-with-an-issue)
2. Fork the repository and create your branch from `main`
3. If you've added code that should be tested, add tests
4. Ensure the test suite passes
5. Update the documentation if needed. The root `README.md` is a symlink
   to `packages/core/README.md` (so GitHub and the npm package page stay
   in sync). Edit `packages/core/README.md` when changing the README —
   GitHub's blob **Edit** on the root path overwrites the symlink with a
   copy and reintroduces drift.
6. Create a changeset for your changes:
   ```sh
   nub run changeset
   ```
   This will prompt you to:
   - Select which packages you want to release
   - Choose the type of version bump (major/minor/patch)
   - Provide a summary of the changes
7. Commit the generated changeset file along with your changes
8. Open that pull request, and link the issue if there is one!

## Commit & PR title style

We **do not use Conventional Commits** (`feat:`, `fix:`, `chore:`, etc.). Instead, we write commit messages and PR titles in plain **sentence-case imperative style**:

- Start with a capital letter
- Use the imperative mood ("Add", "Fix", "Update", not "Added" or "Adds")
- Keep the rest of the message in normal sentence case (not ALL CAPS or Title Case)
- No trailing period

**Examples:**

```
✅ Add support for custom error messages
✅ Fix type inference for optional variables
✅ Update README with Bun integration example

❌ feat: add support for custom error messages
❌ added support for custom error messages
❌ Add Support For Custom Error Messages
```

## Imports and comments

- In new code, use relative paths for files in the same directory or below it (`./core`, `./utils/errors`). In a package that defines a path alias, use the alias instead of `../` (`@/core`).
- Leave `index` out of new directory imports (`@/coercion`, not `@/coercion/index`). A file that imports its own directory's index can keep `./index`.
- Leave existing imports as they are unless you are already changing them.
- Write maintainer notes above an export as `/* ... */` or `//`, not `/** ... */`. JSDoc comments end up in the published `.d.ts` files and show in users' editors.

## Branching & Release Workflow

`main` is the default branch. Every pull request targets it. [ADR 0037](./adr/0037-main-and-release-branches.md) explains the setup, which follows Vitest's.

### Release branches

Packages are always published from `main`. The `release` branch is only for the docs: it marks the commit that [arkenv.js.org](https://arkenv.js.org) shows, so the live docs never describe something that isn't on npm.

| Branch    | What it's for                                                               | Who moves it                               |
| --------- | --------------------------------------------------------------------------- | ------------------------------------------ |
| `main`    | All work, and npm publishes                                                 | Merged pull requests                       |
| `release` | The live docs at [arkenv.js.org](https://arkenv.js.org)                     | `release.yml` and `copy-docs-fix.yml` only |
| `v0`      | The v0 docs archive at [arkenv-v0.vercel.app](https://arkenv-v0.vercel.app) | Maintainers, rarely                        |

Don't open pull requests against `release` or push to it. After each stable publish, `release.yml` moves it to the published commit, and anything that is only on `release` is dropped.

### Key Workflows

#### Use Case 1: Developing a New Feature

1. [Start with an issue](#start-with-an-issue).
2. Create a branch off `main`.
3. Commit your code and run `nub run changeset` to generate a version bump file.
4. Open a pull request targeting `main` and link the issue. Docs for the feature can go in the same pull request.
5. Merging updates [arkenv-main.vercel.app](https://arkenv-main.vercel.app), which shows unreleased docs. The live docs don't change yet.

#### Use Case 2: Releasing Packages to npm

1. Review the "Version Packages" pull request that Changesets keeps open against `main`.
2. Merge it. `release.yml` publishes the packages to npm, then moves `release` to the published commit, which deploys the live docs.
3. After the new versions resolve on npm, the same workflow syncs generated examples and opens or updates a bot pull request against `main`. Merge that one yourself. The examples sync check fails other pull requests until the examples match npm.

#### When to release

This is a guideline to strive towards, not a rule. Release when updating is worth it for users. There is no minimum number of changes.

- **Serious problems** (a broken install, a crash, a leaked secret, wrong validation): release as soon as the fix is ready, even if it's the only change.
- **Other fixes:** let them collect for about a week. If nothing in them is worth an update yet, wait longer.
- **Features:** release a minor version when they're finished and documented. Several features together, or a theme, make a nicer release and blog post, but neither is required.
- **Docs, tests, CI and refactors** aren't a reason to release.

Everything on `main` ships together, so keep a feature's pull request open until it's fine to release it. Before announcing a version, let it be on npm for a day, because pnpm and Nub skip newer ones by default.

For a minor or major release, also update the homepage announcement. See "Homepage announcement" in [`apps/www/AGENTS.md`](../apps/www/AGENTS.md).

[The design note](./design/when-to-release.md) compares the options and shows how similar projects release.

#### Use Case 3: Fixing the Live Docs Without a Release

1. Open a pull request against `main` that only changes files in `apps/www`, and add the `publish docs` label. Unless the fix is trivial, [start with an issue](#start-with-an-issue).
2. Merge it. `copy-docs-fix.yml` copies that one commit to `release`, which deploys the live docs.

Only that commit goes live, so this is safe when `main` has unreleased changes. Don't label docs for a feature that isn't on npm yet: the workflow can't tell. Agents follow the [`publish-docs`](../skills/publish-docs/SKILL.md) skill.

Escape hatches:

- **The label was added after the merge, or a release dropped the fix**: run **Actions → Copy docs fix to release** with the commit's SHA on `main`. A fix is dropped when it merges while a release is still publishing, because `release` then moves to the older published commit.
- **The copy reports a conflict**: an unreleased change touched the same lines. The fix goes live with the next release.
- **The fix was wrong**: revert it on `main` in a pull request with the `publish docs` label.
- **The live site is broken and can't wait**: run **Actions → Deploy www (manual SHA)** with the last good commit on `release` and the target `arkenv.js.org`. Don't use a commit from `main`, which can include unreleased docs. This doesn't move `release`, so also revert the bad change on `main` as above, or the next deploy brings it back.

#### Use Case 4: Publishing Prereleases

To publish prerelease packages from `main` without affecting the npm `latest` tag, enter Changesets pre mode with the phase. The live docs stay on the last stable release. While pre mode is on, `main` can't publish stable versions.

- **Alpha** (Initial unstable integration): `nubx changeset pre enter alpha` (produces `1.0.0-alpha.0`, `1.0.0-alpha.1`, etc. published to `@alpha`)
- **Beta** (Feature complete, testing needed): `nubx changeset pre enter beta` (produces `1.0.0-beta.0`, `1.0.0-beta.1`, etc. published to `@beta`)
- **Release Candidate** (API frozen, final validation): `nubx changeset pre enter rc` (produces `1.0.0-rc.0`, `1.0.0-rc.1`, etc. published to `@rc`)

GitHub's **Latest** badge is separate from the npm `latest` tag. After every stable publish, the release workflow puts it on the current **`arkenv`** release. Prereleases never get it. See [ADR 0036](./adr/0036-github-releases-latest.md).

> [!IMPORTANT]
> **SemVer Pre-release Identifiers vs Build Metadata**:
> Always use dot-separated pre-release identifiers (e.g., `1.0.0-alpha.0`, `1.0.0-alpha.1`) to track sequential builds. Do NOT use build metadata with a plus sign (e.g., `1.0.0-alpha.0+build.1`), because the SemVer specification and npm ignore build metadata when determining version precedence. Npm will not allow publishing multiple packages with versions that differ only by build metadata.

To go back to stable releases, run `nubx changeset pre exit` and merge the next "Version Packages" pull request.

## Preview deployments

PR previews for the `www` app are opt-in. A maintainer (triage+) applies the `preview` label to trigger a Vercel preview deployment when the label is added, and again on subsequent `synchronize` / `ready_for_review` events while the label remains (a preview is only produced when the `www` app is actually affected). Only branches in this repository get previews. PRs from forks skip the preview job, even with the label, because GitHub doesn't give their runs the repository's secrets.

Stable www URLs (GitHub Actions + Vercel CLI, not native Vercel Git builds):

| Branch / action    | Target                                                                          |
| ------------------ | ------------------------------------------------------------------------------- |
| `release` moves    | Production (`arkenv.js.org`) via `--prod`                                       |
| Push to **`main`** | Alias `https://arkenv-main.vercel.app` (unreleased docs)                        |
| Push to **`v0`**   | Archive alias `https://arkenv-v0.vercel.app` (preview deploy, **not** `--prod`) |
| Labeled PR         | Ephemeral preview URL only (does not take over the aliases above)               |

To redeploy an older commit to a stable URL without moving the branch, maintainers can run **Actions → Deploy www (manual SHA)** and choose `arkenv-main.vercel.app`, `arkenv-v0.vercel.app`, or production `arkenv.js.org`.

**Nub identity and Vercel CLI builds:** Root `packageManager` is `nub@…`. Corepack does not know `nub`, and Vercel does not treat `nub.lock` as a recognized lockfile. Actions already run `nub install` before `vercel build`, so `scripts/vercel-wrapper.cjs` disables Corepack (`ENABLE_EXPERIMENTAL_COREPACK=0`) and marks install complete (`VERCEL_INSTALL_COMPLETED=1`) for build only — otherwise the CLI runs `corepack enable nub` (fatal) or falls back to `npm install` (breaks `workspace:*`). Do not re-enable Corepack on the Vercel project for these CLI builds. If a future `vercel` pin stops honoring `VERCEL_INSTALL_COMPLETED`, set the project Install Command to empty or `nub install` via the dashboard/API.

## Changesets

[Changesets](https://github.com/changesets/changesets) is used to manage versions and changelogs. Each PR that makes changes to the functionality of the package should include a changeset.

To create a changeset:

1. Run `nub run changeset`
2. Follow the prompts to describe your changes
3. Commit the generated **`.changeset/<name>.md`** file (at the root of `.changeset/`, not under `pre/`)

**Pending vs `.changeset/pre/`:** while `main` is in Changesets pre mode (`pre.json`), `changeset version` moves applied files into `.changeset/pre/`. That directory is a **consumed archive**, not where new changesets go. Always add pending changesets as `.changeset/<name>.md` (at the root of `.changeset/`, not under `pre/`). Files that only exist under `pre/` are skipped by `assemble-release-plan` and will not release (when nothing else is pending, the action logs “No changesets found”).

The changeset will be automatically used to bump versions and update the changelog when your PR is merged.

## Dependency updates

[Renovate](https://docs.renovatebot.com/) opens pull requests for dependency updates. [Handling Renovate](./RENOVATE.md) explains how we get them ready to merge.

## All contributors

We use the [All Contributors](https://allcontributors.org/) specification to recognize all contributions.

If you've contributed to the project, please add yourself! We have a bot setup to make this easy. Once your Pull Request is merged, comment on it (or on your Issue) with:

`@all-contributors please add @<your-username> for <contributions>`

For example:

`@all-contributors please add @yamcodes for code, doc`

For a full list of contribution types and more details on how to use the bot, please refer to the [bot usage documentation](https://allcontributors.org/bot/usage).

## License

By contributing your code to the ArkEnv GitHub repository, you agree to
license your contributions under the MIT License, except for `apps/dash`,
which is AGPL-3.0-or-later because it depends on Dashfy.
