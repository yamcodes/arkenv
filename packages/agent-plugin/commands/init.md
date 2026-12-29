---
description: Scaffold ArkEnv with the CLI in agent mode.
---

Scaffold ArkEnv in the current project.

1. Prefer the MCP `init` tool. If MCP is unavailable, run `npx arkenv init --agent` in the project root.
2. Parse the CLI's JSON. It is on stdout, or in the `stdout` field of the MCP tool's result. Success is `"ok": true`.
3. On `"ok": true`, make every `edit-file` edit in `nextActions`. Those are steps `init` could not do, such as adding the plugin to the framework config.
4. On `"ok": false`, branch on `error.code` and only retry with a command from `nextActions`. Never pass `--force` unless a `nextActions` `run-command` includes it and the user accepts that refusal.
5. Otherwise, do not hand-write `env.ts` or framework config unless init fails.

After init, the only application surface is `import { env } from "./env"`. Do not read `process.env` or `import.meta.env` in application code. Do not add ambient `ProcessEnv` / `ImportMetaEnv` `.d.ts` augmentations.
