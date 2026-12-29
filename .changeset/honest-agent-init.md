---
"arkenv": patch
---

#### Report unfinished setup steps in `arkenv init --agent`

When `arkenv init` can't add ArkEnv to your framework config or turn on strict mode in `tsconfig.json`, the `--agent` and `--json` output now says so in `diagnostics`, and `nextActions` describes the edit to make. Before, the result looked like a full success.

```json
{
  "ok": true,
  "diagnostics": [
    { "code": "CLI.PLUGIN_NOT_REGISTERED", "where": { "path": "vite.config.ts" } }
  ],
  "nextActions": [
    { "kind": "edit-file", "where": { "path": "vite.config.ts" } }
  ]
}
```
