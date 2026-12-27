---
"@arkenv/agent-plugin": minor
---

#### Support the Agent Plugins standard

The plugin now follows the [Agent Plugins](https://agent-plugins.org/specification) 1.0.0 standard, so any coding agent that supports it can load the ArkEnv skill and the `init` and `audit` MCP tools. The install command is the same:

```bash
npx plugins add yamcodes/arkenv
```

- The standard does not cover slash commands. Agents that read only the standard format do not get `/arkenv:init` and `/arkenv:audit`.
- The `init` and `audit` tools now ask for the project path when the agent starts the MCP server outside your project, instead of running in the plugin's own directory.
