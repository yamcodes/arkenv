# @arkenv/agent-plugin

Coding-agent plugin and MCP server for ArkEnv. It teaches assistants to use
`import { env } from "./env"` and actively flags raw `process.env` /
`import.meta.env` access, client-side secret leaks, public-prefix mistakes,
and leftover v0 ambient `.d.ts` augmentations.

## Install the plugin

The monorepo lists this package in `.claude-plugin/marketplace.json`, so the
plugins CLI installs `packages/agent-plugin` instead of treating the repo
root's `skills/` tree as a plugin:

```bash
npx plugins add yamcodes/arkenv
```

From a local clone:

```bash
npx plugins add ./packages/agent-plugin
```

Compatible agent runtimes expose `/arkenv:init` and `/arkenv:audit`.

The package also follows the
[Agent Plugins](https://agent-plugins.org/specification) 1.0.0 standard. Hosts
that read only the standard format load the skill and the MCP tools, but not the
slash commands.

## MCP server

After this package is published:

```bash
npx -y @arkenv/agent-plugin
```

From a local clone, build first and point MCP at the bin:

```bash
pnpm --filter @arkenv/agent-plugin build
node ./packages/agent-plugin/bin.mjs
```

Stdio MCP tools:

- **`init`** — runs `arkenv init --agent` in `cwd`
- **`audit`** — AST scan; returns `{ diagnostics: [{ file, line, character, severity, ruleId, message, suggestedFix }] }`

## Programmatic audit

```ts
import { auditProject } from "@arkenv/agent-plugin";

const { diagnostics } = await auditProject(process.cwd());
```
