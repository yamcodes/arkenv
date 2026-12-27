---
"@arkenv/core": patch
"@arkenv/standard": patch
"arkenv": patch
---

#### Redact more secrets in validation errors

Values of variables such as `DB_PWD`, `PGPASSWORD`, `dbPassword` and `apiKey` are now redacted. `PWD` on its own is still shown.

For variables that aren't recognized as sensitive, the login in a URL is now redacted and the host is still shown:

```diff
- REDIS_URL must be a number (was "redis://:my-password@localhost")
+ REDIS_URL must be a number (was "redis://[REDACTED]@localhost")
```

This also covers logged `error.issues` and `arkenv check --json`.
