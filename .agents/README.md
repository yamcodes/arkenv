{/* This file is for human eyes to understand the .agent directory structure and conventions */}

# Agent configuration & documentation

This directory is the central hub for AI agent metadata, configuration, and guidance. It is designed to keep the project root clean while providing agents with the context they need to operate effectively.

## Directory overview

### Core metadata

- **`skills`**: A link to the root `skills/` directory. `.github/skills` and `.claude/skills` link to the same place, so every agent reads one copy.

Instructions for agents live in the root [`AGENTS.md`](../AGENTS.md), including the "Agent skills" block that defines how skills like `triage`, `tdd`, and `diagnosing-bugs` operate in this repo. `CLAUDE.md` files only import the `AGENTS.md` next to them.

### Skill configuration (matt pocock's engineering skills)

Instructional documentation for automated skills, located in `.agents/docs/`:

- **`docs/issue-tracker.md`**: How to use the `gh` CLI to manage issues.
- **`docs/triage-labels.md`**: Mapping of canonical triage roles (e.g., `needs-triage`) to this repo's specific GitHub labels.
- **`docs/domain.md`**: Rules for consuming and contributing to the project's domain documentation (`docs/CONTEXT.md` and ADRs).

### Marketing context

- **`product-marketing.md`**: Where the `social` and `launch` skills find ArkEnv's facts, audience, and voice. It links to existing docs, so update those instead of copying facts into it.

### Archived platforms (`/platforms`)

Configuration for other AI platforms that are not currently the primary agent. To use these, move them to the root as described in their metadata:

- `.cursor/`: Cursor IDE configuration.
- `.claude/`: Claude Dev / Cline configuration.
- `copilot-instructions.md`: Custom instructions for GitHub Copilot.

## Documentation map

If you are looking for other types of documentation, please refer to:

- **Internal Project Docs**: Found at the repo root (e.g., `README.md`, `AGENTS.md`) or in the `docs/` directory (e.g., `docs/CONTRIBUTING.md`, `docs/TESTING.md`).
- **External/User Documentation**: For usage of public packages (like `arkenv`) or non-internal skills, see the documentation site content in `apps/www/content/docs/`.
- **Project Context**: The primary source of truth for the project's domain language is `docs/CONTEXT.md`.
