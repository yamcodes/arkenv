---
"@arkenv/core": patch
"arkenv": patch
---

#### Report missing secrets as missing

A missing variable with a sensitive name is now reported as missing with ArkType schemas and in `arkenv check --json`. Values that are set are still redacted.

```diff
- API_TOKEN must be a string (was [REDACTED])
+ API_TOKEN must be a string (was missing)
```
