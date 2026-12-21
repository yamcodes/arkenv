---
"@arkenv/agent-plugin": patch
---

#### Fix env audits on Windows paths

The agent plugin audit now parses source files whose paths use Windows separators, so `audit` and MCP scans no longer fail with `Unable to parse` on `\repo\src\app.ts`-style paths.
