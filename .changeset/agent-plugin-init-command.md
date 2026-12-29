---
"@arkenv/agent-plugin": patch
---

#### Fix how `/arkenv:init` reads the result

The `/arkenv:init` command now looks for `"ok": true` in the CLI's JSON instead of the older `"status": "success"`. It also makes the edits that `init` lists in `nextActions`, such as adding the plugin to a framework config that couldn't be updated automatically. The plugin's skill and MCP `init` tool say the same.
