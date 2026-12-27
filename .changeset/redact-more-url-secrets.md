---
"@arkenv/core": patch
"@arkenv/standard": patch
"arkenv": patch
---

#### Redact more secrets in URLs

Validation errors, logged issues and `arkenv check` hid the login in a URL, but still showed secrets in its query string and in some malformed URLs.

Query parameters now follow the same rules as variable names, so `password`, `token` and `api-key` are redacted and `sslmode` is still shown. A password in a URL with no `@` is redacted too:

```txt
RPC_URL must be a URL string (was "rpc.dev/?api-key=[REDACTED]")
REDIS_URL must be a URL string (was "redis://user:[REDACTED]")
```

A URL with a port and an `@` in its path, such as `http://localhost:3000/@user`, no longer loses its host.
