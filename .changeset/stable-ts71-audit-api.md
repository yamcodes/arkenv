---
"@arkenv/agent-plugin": patch
---

#### Parse audit sources with the stable TypeScript 7.1 API

The agent plugin audit now parses source files through `typescript/sync` and `typescript/ast`. The plugin depends on TypeScript 7.1.
