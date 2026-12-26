---
"@arkenv/standard": patch
"@arkenv/core": patch
---

#### Redact sensitive values inside validator messages

Validators such as Valibot write the received value into their own error message. For sensitive keys like `DATABASE_URL`, ArkEnv redacted its `(was …)` text but left the value in the rest of the message. Now both are redacted:

```diff
- DATABASE_URL Invalid URL: Received "postgres//admin:hunter2@db" (was [REDACTED])
+ DATABASE_URL Invalid URL: Received "[REDACTED]" (was [REDACTED])
```

Zod 3 enums and custom messages that include the value are redacted too, also when the value is trimmed, in another case, or written as JSON. `debugSecrets` still shows the values.
