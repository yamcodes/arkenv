---
"arkenv": patch
---

#### Report the Bun plugin step in `arkenv init --agent`

`arkenv init` installs `@arkenv/bun-plugin` but leaves registering it to you. The `--agent` and `--json` output now says so in `diagnostics`, and `nextActions` describes the edit for `bunfig.toml` or your `Bun.build` script. Projects that already register the plugin get no extra steps.

```json
{
  "kind": "edit-file",
  "label": "Add \"@arkenv/bun-plugin\" to `plugins` under `[serve.static]` in bunfig.toml (create the file if there is none)",
  "where": { "path": "bunfig.toml" }
}
```
