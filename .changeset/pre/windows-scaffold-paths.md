---
"arkenv": patch
---

#### Fix CLI scaffolding path checks on Windows

`arkenv init` now treats existing `.env`, `.env.example`, and schema files as present when path separators differ, so Windows scaffolds no longer recreate files that are already there.
