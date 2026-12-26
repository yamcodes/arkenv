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
  - [**groom-issue**](./groom-issue/SKILL.md): Interactive grilling session to clarify and flesh out poorly written issues.
  - [**point-latest-at-rc**](./point-latest-at-rc/SKILL.md): Point npm `latest` at current `@rc` using local npm auth (break-glass fallback when CI OIDC is unavailable).
  - [**tackle-issue**](./tackle-issue/SKILL.md): Standardized workflow for managing issues from start to Pull Request.

  ### Code quality & refactoring

  - [**modularize**](./modularize/SKILL.md): Refactoring and splitting large files to reduce duplication and preserve public APIs.
  - [**internalize-skill**](./internalize-skill/SKILL.md): Promoting externally installed skills to project-internal skills.
</details>

## Installation

To add the official `arkenv` skill to your AI agent (like Cursor, Claude Code, etc.), run:

```bash
npx skills add yamcodes/arkenv
```

For more information about skills, visit [skills.sh](https://skills.sh).
