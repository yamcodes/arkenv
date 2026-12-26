---
"@arkenv/core": patch
"@arkenv/standard": patch
"arkenv": patch
---

#### Keep sensitive values out of logged errors

When validation failed, the error message showed `[REDACTED]` for a sensitive variable, but the raw value was still attached to the error's `issues`, so it could end up in logs.

For sensitive variables, `received` is now left out when an error or its issues are logged, copied, or turned into JSON. Reading `issue.received` in code still returns the raw value, and `debugSecrets` still shows it everywhere.

A sensitive value that a custom ArkType check writes into its `expected` description is now redacted too. So are values nested inside a sensitive variable, such as `API_KEY.url` or `API_KEY[0]`, including in `arkenv check`.

If a startup check failed on an earlier version, look for the value in your logs and rotate it if it's there.
