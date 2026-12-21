---
"@arkenv/tanstack-addon": patch
---

#### Normalize TanStack add-on snapshots to LF

The add-on compiler now writes LF line endings even when source templates are checked out with CRLF, so the published `info.json` / `add-on.json` bundles stay stable on Windows.
