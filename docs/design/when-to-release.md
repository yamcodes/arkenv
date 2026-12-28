# When to release

Living evaluation, not an ADR. Update this file as options enter or leave the hat.

**Status:** working note. **Chosen public story:** undecided. The current lean is `A5 + B1`. It doesn't need an ADR, because changing our mind later costs nothing (the "hard to reverse" criterion).

## Problem

Merging the "Version Packages" pull request publishes to npm, but nothing says when to merge it. ArkEnv shipped five versions in about 20 hours (1.0.0 to 1.0.4), and 1.0.5 was planned with three small CLI fixes.

When we are done, a maintainer or an agent can look at that pull request and say "release" or "hold", with a reason. It has to be guidance, not a quota or a script.

## What other projects do

Stable releases on the newest version line, from the npm registry, for the 12 months up to 2026-12-28. "Gap" is the median number of days between a patch and the release before it.

| Project              | Minors | Patches | Gap  | Patches within 24 hours |
| -------------------- | ------ | ------- | ---- | ----------------------- |
| turbo                | 4      | 72      | 3.0  | 24%                     |
| nuxt                 | 4      | 14      | 8.9  | 0%                      |
| vite                 | 5      | 38      | 5.7  | 14%                     |
| vitest               | 3      | 20      | 11.8 | 0%                      |
| @nestjs/core         | 9      | 44      | 3.6  | 33%                     |
| @sveltejs/kit        | 29     | 32      | 3.6  | 16%                     |
| @hey-api/openapi-ts  | 10     | 27      | 3.1  | 26%                     |
| fumadocs-core        | 1      | 18      | 2.5  | 18%                     |
| nuqs                 | 2      | 12      | 5.3  | 0%                      |
| @clack/prompts       | 10     | 4       | 10.6 | 0%                      |
| publint              | 0      | 9       | 27.0 | 0%                      |

Changelog entries per patch, for the patches among the last 40 versions in each changelog:

| Project         | Median | Patches with one entry or none |
| --------------- | ------ | ------------------------------ |
| vite            | 11     | 3%                             |
| hey-api         | 5      | 17%                            |
| publint         | 2      | 40%                            |
| @clack/prompts  | 1      | 75%                            |
| fumadocs-core   | 1      | 72%                            |
| t3-env          | 1      | 92%                            |

What they write down:

- **[Vite](https://github.com/vitejs/vite/blob/main/docs/releases.md)** and **[Vitest](https://github.com/vitest-dev/vitest/blob/main/docs/releases.md)**: no fixed cycle. Patches as needed, usually every week. Minors always contain new features, usually every two months.
- **[Nuxt](https://github.com/nuxt/nuxt/blob/main/docs/5.community/6.roadmap.md)**: patches every week or so, minors every month or so.
- **[Turborepo](https://github.com/vercel/turborepo/blob/main/RELEASE.md)**: how to release, but not when.
- **NestJS**: we found no written policy.

What we take from it:

- Small patches are normal for small projects, so a minimum number of changes would be the wrong rule.
- About a week is the common rhythm, and projects that write one down call it "usually".
- Follow-up patches within hours are normal after a big release. Turborepo 2.11.1 and 2.11.2 came out within five hours of 2.11.0.

We couldn't count the changes per release for Turborepo, Nuxt and NestJS.

## ArkEnv's constraints

- **One queue.** Every pending changeset ships together. An urgent fix also releases any feature already on `main`.
- **Independent versions** ([ADR 0012](../adr/0012-independent-versioning-strategy.md)). A release holds only the packages that changed. The others don't need filling.
- **The 24-hour wait** ([ADR 0038](../adr/0038-init-respects-release-age-limits.md)). For a day after each release, pnpm and Nub users get the version before it.
- **The live docs move with a release** ([ADR 0037](../adr/0037-main-and-release-branches.md)), but a docs fix can go live without one.

## Layer map

- **Layer A, trigger:** what makes us release?
- **Layer B, placement:** where does the guidance live?

## Metrics

| Metric      | Question                                               |
| ----------- | ------------------------------------------------------ |
| Speed       | Does a serious fix reach users right away?             |
| Worth it    | Is each update worth a user's attention?               |
| Flexible    | Does it leave room for judgment?                       |
| Clear       | Would two agents reach the same answer?                |
| Upkeep      | How much work does it add for one maintainer?          |

## The hat

### Layer A: trigger

| #  | Option                                        | Notes                                       |
| -- | --------------------------------------------- | ------------------------------------------- |
| A1 | After every merged fix                        | Close to 1.0.0 to 1.0.4                     |
| A2 | A minimum number of changes                   | The first reaction to a thin 1.0.5          |
| A3 | A fixed calendar                              | For example, every Monday                   |
| A4 | Only when the release has a theme             | An early idea, softened by Yam              |
| A5 | By urgency, with a loose weekly rhythm        | Vite, Vitest and Nuxt, plus an urgent path  |
| A6 | "As needed", and nothing more                 | Turborepo and NestJS, in effect             |

### Layer B: placement

| #  | Option                                                    | Notes                           |
| -- | --------------------------------------------------------- | ------------------------------- |
| B1 | A section in `CONTRIBUTING.md`, one pointer in `AGENTS.md` | Next to the release steps       |
| B2 | The full text in `AGENTS.md`                              | Loaded in every agent session   |
| B3 | A new release skill                                       |                                 |
| B4 | An ADR                                                    |                                 |
| B5 | A public "Releases" page on arkenv.js.org                 | Vite and Vitest have one        |
| B6 | A script or workflow that decides                         | Ruled out by Yam                |

## Evaluation

**A1 every fix** is the fastest, but most updates aren't worth a user's attention, and each one restarts the 24-hour wait.

**A2 minimum number** is clear but measures the wrong thing. It delays a lone important fix and approves five trivial ones.

**A3 calendar** is clear, but forces a release in a quiet week and still needs an exception for urgent fixes.

**A4 theme** gives good posts, but holds finished work back until a story appears. A theme works better as a bonus.

**A5 urgency and rhythm** keeps serious fixes fast and batches the rest. It needs some judgment about what is serious, which examples cover.

**A6 as needed** is flexible, but it's what we have now, and it didn't answer the question about 1.0.5.

**B1** keeps one copy where contributors already look for release steps, and agents still find it. **B2** costs context in every session. **B3** is too much for a few bullets. **B4** fails the "hard to reverse" criterion. **B5** makes a promise to users that a one-person project doesn't need to make yet. **B6** can't judge what is worth it.

## Tier list

- **S:** `A5 + B1`
- **A:** `B5` later, if users ask how often ArkEnv releases
- **B:** `A6`, `B2`
- **C:** `A1`, `A3`, `B3`
- **D:** `A2`, `A4`, `B4`, `B6`

## S usage

Proposed text for `CONTRIBUTING.md`, after "Releasing Packages to npm":

> #### When to release
>
> This is a guideline to strive towards, not a rule. Release when updating is worth it for users. There is no minimum number of changes.
>
> - **Serious problems** (a broken install, a crash, a leaked secret, wrong validation): release as soon as the fix is ready, even if it's the only change.
> - **Other fixes:** let them collect for about a week. If nothing in them is worth an update yet, wait longer.
> - **Features:** release a minor version when they're finished and documented. Several features together, or a theme, make a nicer release and blog post, but neither is required.
> - **Docs, tests, CI and refactors** aren't a reason to release.
>
> Everything on `main` ships together, so keep a feature's pull request open until it's fine to release it. Before announcing a version, let it be on npm for a day, because pnpm and Nub skip newer ones by default.

Proposed line for "Read first, when it applies" in `AGENTS.md`:

> - Before suggesting, planning or preparing a release: "When to release" in `docs/CONTRIBUTING.md`. Say whether you'd release or hold, and why. A maintainer decides.

### Use cases

- **1.0.4** (`init` crashed on Windows): release right away.
- **1.0.5 as it stands** (three CLI fixes): hold. Two of them only matter on the day of a release. The third, examples with pnpm 11 and later, already works with 1.0.4, because `init --example` downloads the examples from `main`.
- **1.1 with one finished feature:** fine to release, together with the fixes that are waiting.

## Changelog of this note

- 2026-12-28: First write-up. Themes are optional, at Yam's request.
