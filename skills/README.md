# ArkEnv skills

This directory contains skills for AI agents to help them understand and use ArkEnv more effectively.

## Available skills

These skills are intended for users of ArkEnv to improve their development experience.

- [**arkenv**](./arkenv/SKILL.md): Core ArkEnv usage, schema definition, CLI commands, and best practices.

<details>
  <summary>Internal Skills</summary>

  These skills are optimized for contributors and maintainers of this repository. They are marked with `internal: true` in their metadata.

  Internal skills are automatically discovered by agents within this workspace via symlinks in `.agents/`, `.github/`, and `.claude/`.

  ### Design

  - [**the-hat**](./the-hat/SKILL.md): Hat → metrics → tier-list loop for comparing design alternatives across composing layers.

  ### Documentation

  - [**docs-writer**](./docs-writer/SKILL.md): Mechanics for writing, reviewing, and editing docs (links, wrapping, structure). Pair with **the-voice** for ArkEnv register.
  - [**writing-for-agents**](./writing-for-agents/SKILL.md): How to write skills, `AGENTS.md`, and other documents that agents read.

  ### GitHub workflows

  - [**changeset**](./changeset/SKILL.md): Creates changesets for semantic versioning, version bumps, and package releases.
  - [**forward-port**](./forward-port/SKILL.md): Ports merged `dev` (v0) changes onto `v1`, adapting paths and changeset names.
  - [**gh**](./gh/SKILL.md): GitHub's own guide to the GitHub CLI (`gh`): JSON output, search, `gh api`, and pull request events.
  - [**github-actions-hardening**](./github-actions-hardening/SKILL.md): Security review of workflows and actions: script injection, privileged triggers, token permissions, and action pinning.
  - [**point-latest-at-rc**](./point-latest-at-rc/SKILL.md): Point npm `latest` at current `@rc` using local npm auth (break-glass fallback when CI OIDC is unavailable).
  - [**tackle-issue**](./tackle-issue/SKILL.md): Standardized workflow for managing issues from start to Pull Request.

  ### Marketing

  Both read [`.agents/product-marketing.md`](../.agents/product-marketing.md) first, which points to ArkEnv's own docs and voice.

  - [**launch**](./launch/SKILL.md): Plans release announcements: which channels, what to prepare, and what to check on the day.
  - [**social**](./social/SKILL.md): Drafts posts for X, Reddit, LinkedIn, and similar sites, including posts from the commit log.

  ### Updating community skills

  `skills-lock.json` lists the skills that come from other repositories. The `skills` CLI overwrites local edits when it updates one, so reapply these afterwards:

  - The `metadata` block that the skill's `SKILL.md` had before the update.
  - **improve-codebase-architecture**: `securityLevel: "strict"` in `HTML-REPORT.md`. Upstream uses `"loose"`, which lets text from the repo render as HTML in the report.
  - **launch**: remove `evals/`. In `references/site-launch-qa.md`, the Verified Partner note names the upstream repository instead of "this repository".
  - **social**: remove `evals/`, `references/reverse-engineering.md`, and the Telegram section of `references/platforms.md` (skills.sh flags its links as phishing), plus every mention of them. In `SKILL.md`, the Magister note names Corey Haines. Links to `tools/` are full upstream URLs.
  - **triage**: never replace it with the upstream version. It has ArkEnv rules for `blocked`, `meta`, and rejections in `docs/adr/`.
</details>

## Installation

To add the official `arkenv` skill to your AI agent (like Cursor, Claude Code, etc.), run:

```bash
npx skills add yamcodes/arkenv
```

For more information about skills, visit [skills.sh](https://skills.sh).
