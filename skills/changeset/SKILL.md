---
name: changeset
description: Creates changesets for semantic versioning. Use when adding changesets, preparing releases, determining version bumps (patch/minor/major), generating changelog entries, or documenting breaking changes.
metadata:
  author: Yam C Borodetsky
  original_author: Ollie Shop
  origin: github.com/ollieshop/creating-changesets
  version: 1.1.0
  internal: true
---

# Changeset & release manager

## Overview

Automate the creation and modification of changesets following project conventions, ensuring proper version bumps and well-documented release notes.

## When to use

- After completing a feature or fix
- Before creating a PR
- When updating or correcting an existing changeset
- When preparing a release
- To document breaking changes

## What is a changeset?

A changeset is a markdown file in the `.changeset/` directory that describes:

1. Which packages are affected
2. What type of version bump (patch/minor/major)
3. A description of the change

## Choosing the bump

All packages follow standard SemVer, also while `.changeset/pre.json` exists and releases are prereleases.

### Use `patch` for:

- Bug fixes that don't break anything
- Dependency updates (non-breaking)
- Performance improvements
- Code style/linting fixes
- Small documentation corrections

### Use `minor` for:

- **New features** (new CLI commands, new configuration options, enhanced functionality, non-breaking API additions, etc.)
- New exports or public APIs
- Significant documentation improvements

### Use `major` for:

- **Breaking changes** (any modification that requires consumers to change their code). You MUST include a `**BREAKING CHANGE**:` note at the bottom of the changeset with migration instructions.

**Note**: Purely internal refactorings (e.g., library switches, internal type cleanup) that offer no tangible benefit or change to the consumer should NOT be documented in a changeset. Do not clutter the changelog with changes that are meaningless to the end user.

### Dependency updates

An update needs a changeset (`patch`, unless it breaks or adds something for users) only when it changes what users of a published package get:

- **Changeset:** a new range in `dependencies` or `peerDependencies` of a published package, or a new version of a dependency that the package bundles (`alwaysBundle` in its `tsdown.config.ts`). Without a release, users keep the old version. Describe what changes for users, not the version number.
- **No changeset:** `devDependencies` that aren't bundled, examples, playgrounds, apps, GitHub Actions, and lockfile-only updates of dependencies that aren't bundled.

## Creating a changeset

### Title and body voice

- **Format**: All changeset descriptions MUST start with a `####` header.
- **Title mood**: The `####` header MUST use the **imperative mood** — a command to the codebase (e.g. "Add helper...", "Fix missing-schema errors...", "Remove the schema/define plugin API"). Indicative titles ("Adds...", "Removes...") and past-tense titles ("Added...", "Removed...") are invalid.
- **Body mood**: The paragraphs under the title are **changelog copy for users**, not commit-message commands. Prefer past tense or a present "now" statement (e.g. "The `arkenv(schema)` pattern has been dropped", "Removed the ambient helpers...", "Plugins now only accept transform options"). Do **not** write the body as imperative commands ("Drop X", "Replace Y", "Make Z"). Match the voice in existing `CHANGELOG.md` files.

  Good:

  ```markdown
  #### Remove the schema/define plugin API

  The `arkenv(schema)` pattern has been dropped. Plugins now only accept transform options.
  ```

  Bad (imperative body):

  ```markdown
  #### Remove the schema/define plugin API

  Drop `arkenv(schema)` and replace native-accessor reads with the env object.
  ```

### Usage examples

Always include usage examples or code snippets when adding new features or fixing bugs that affect how the library is used.

### Interactive method

```bash
nub run changeset
```

Follow the prompts:

1. Select affected packages (space to select)
2. Choose bump type for each package
3. Write a summary of changes (imperative `####` title; user-friendly past-tense / "now" body)

### Manual method

Create a file in **`.changeset/`** (at the root of `.changeset/`, **not** under `.changeset/pre/`) with a random kebab-case name:

````markdown
---
"@arkenv/core": minor
---

#### Add `/safe` import for non-throwing validation

`@arkenv/core/safe` now returns a result object instead of throwing when a variable is invalid.

Usage:

```ts
import arkenvSafe from "@arkenv/core/safe";

const result = arkenvSafe({ PORT: "number.port" });

if (!result.success) {
  console.error(result.issues);
}
```
````

### Pending vs `.changeset/pre/` (hard rule)

On a branch in Changesets **pre mode**, two folders look similar but mean opposite things:

| Path | Role | Who writes here |
| --- | --- | --- |
| `.changeset/<name>.md` | **Pending** — not applied until `changeset version` (but `changesets/action` does read these to open/update the Version Packages PR) | You / agents on feature PRs |
| `.changeset/pre/<name>.md` | **Consumed archive** — already applied by a Version Packages PR | Only `changeset version` / the release bot |

**Never create, move, or commit a new changeset under `.changeset/pre/`.** `changesets/action` / `assemble-release-plan` only treat root `.changeset/*.md` as pending. A file that lands only in `pre/` is skipped (“No changesets found” when nothing else is pending) and will not bump packages or open/update a Version Packages PR (see the #2022 extractors miss, plus #2013 / #2014).

Also never hand-edit or delete files already in `pre/` to “fix” a missed release — restore a **copy** as a new pending file under `.changeset/` instead (or move an *orphaned* never-consumed file from `pre/` back to `.changeset/` in a dedicated fix PR).

**Orphaned vs deliberate deferral:** do not use `pre/` as a holding pen. If a change should not release yet, **do not add a changeset** (or keep the PR unmerged). A file under `pre/` that was added by a feature commit (not a Version Packages commit) is almost certainly an orphaned miss — move it back to `.changeset/`.

`pre.json` (`mode` / `tag`) is the pre-release channel config. It is unrelated to the `pre/` directory of consumed markdown.
### File format

```markdown
---
"package-name": patch|minor|major
---

#### Imperative title of the change (e.g., "Add helper" — MUST be imperative mood)

A concise, user-facing description of what changed (past tense or present "now", not imperative). Keep it brief, avoid long prose, and provide code snippets/usage examples where helpful.

Include:
- **Usage examples** (code blocks)
- Bullet points for details (same body voice: "Added…", "The plugin now…")
- Migration instructions for breaking changes (using `major` bump and you MUST include a `**BREAKING CHANGE**:` note at the bottom)

**Note**: Do NOT reference GitHub issues (e.g., #123) or internal developer documentation (e.g., ADRs like "ADR 0021", internal RFCs, or private discussion threads) directly in the changeset. Changesets are external, consumer-facing release notes published in CHANGELOGs; all copy should focus entirely on user-observable behavior, syntax, and migration steps.
**BREAKING CHANGE**: Place migration instructions or descriptions of breaking changes (using the `**BREAKING CHANGE**:` label) at the **end** of the changeset. Keep it concise - 1-2 lines max, 3 lines absolute maximum. Prefer using ```diff blocks to visually demonstrate syntax/behavior changes. Write this note for users too (e.g. "The `arkenv(schema)` pattern has been dropped" rather than "Drop the `arkenv(schema)` pattern").
```


## Modifying an existing changeset

### When to modify

- The bump type is wrong (e.g., used `minor` for a patch-level change)
- The title is not imperative, or the body is written as imperative commands instead of changelog prose
- Usage examples are missing or incorrect
- The changeset references GitHub issues directly
- A change is documented that should be excluded (internal-only refactoring with no consumer value)
- Multiple related changes exist across separate changesets that should be combined

### Process

1. **Read** the existing changeset file from `.changeset/`
2. **Assess** what needs to change: bump type, description, examples, or scope
3. **Edit** the file directly - changesets are plain markdown files
4. **Remove** the file entirely if the changeset no longer applies (e.g., the change was reverted)

### Validation checklist after modification

- [ ] File path is `.changeset/<name>.md` — **not** `.changeset/pre/<name>.md`
- [ ] Bump type matches the decision guide (patch/minor for non-breaking, major for breaking)
- [ ] Title starts with `####` header and uses imperative mood
- [ ] Body is user-facing changelog prose (past tense or "now"), not imperative commands
- [ ] Usage examples present for user-facing changes
- [ ] No GitHub issue references (# numbers) or internal documentation references (e.g. ADRs, internal RFCs)
- [ ] Breaking changes use `major` bump and include a `**BREAKING CHANGE**:` note at the bottom
## Release workflow

### 1. Create or modify changeset

```bash
# Create
nub run changeset

# Or modify manually
# Edit .changeset/<name>.md directly
```

### 2. Merge the feature pull request

The changeset is part of the feature pull request, so reviewers can suggest changes to the bump or the text. After the merge, the Changesets action opens or updates the "Version Packages" pull request with the version bumps and changelog entries.

### 3. Merge the "Version Packages" pull request

This publishes the bumped packages to npm.

## Pre-release versions

For managing alpha, beta, and release candidate (rc) pre-releases, we follow a strict versioning policy using the `alpha` ➔ `beta` ➔ `rc` progression.

The commands and naming rules are in the [Contributing Guide](../../docs/CONTRIBUTING.md#use-case-4-publishing-prereleases).

## Checking status

```bash
# See what changesets exist
nubx changeset status

# List all changeset files
ls .changeset/*.md
```

## Common mistakes

| Mistake | Issue | Fix |
| --- | --- | --- |
| Wrong bump type | Unexpected version | Review decision guide above |
| Vague description | Poor CHANGELOG | Be specific about changes |
| Missing changeset | No release notes | Always add before PR |
| **Writing under `.changeset/pre/`** | **Release ignores it (“No changesets found”); package never bumps** | **Put pending files only in `.changeset/<name>.md`. `pre/` is the consumed archive.** |
| Imperative body ("Drop X") | Reads like a commit, not a changelog | Rewrite in past tense / "now" for users |
| Past-tense title ("Removed…") | Title should be a command | Use imperative ("Remove…") |
| Not including context | Hard to understand | Explain *why* not just *what* |
| Meaningless changes | Cluttered CHANGELOG | Only document changes with consumer value |
| Including issue links | Redundant data | Remove # references; PR links them automatically |
| Referencing ADRs/internal docs | Unprofessional in consumer docs | Remove ADR / internal doc references; describe user-observable changes only |
## References

- [config.json](../../.changeset/config.json) - Changeset configuration
- Changesets docs: [https://github.com/changesets/changesets](https://github.com/changesets/changesets)

## Related skills

- **GitHub CLI**: See [gh](../gh/SKILL.md) for GitHub-related tasks.
- **Tackle Issue**: See [tackle-issue](../tackle-issue/SKILL.md) for the workflow of addressing issues.

## Credits

This skill was originally created by [Ollie Shop](https://github.com/ollieshop) and sourced from [github.com/ollieshop/creating-changesets](https://github.com/ollieshop/creating-changesets).
