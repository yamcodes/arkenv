---
"@arkenv/core": patch
"@arkenv/standard": patch
---

#### Stop coercing date-formatted strings into `Date` objects

Pre-coercion no longer turns JSON Schema `format: "date"` and `format: "date-time"` strings into `Date` objects before validation. String-date validators such as ArkType's `string.date` and `string.date.iso`, Zod's `z.iso.date()` and `z.iso.datetime()`, and Valibot's `v.isoDate()` and `v.isoTimestamp()` now receive the original string, while ArkType's `string.date.parse` and `string.date.iso.parse` still return a `Date` instance.

```ts
import arkenv from "@arkenv/core";

const env = arkenv(
  {
    LAUNCH: "string.date",
    LAUNCH_DATE: "string.date.parse",
  },
  {
    env: {
      LAUNCH: "2026-01-01",
      LAUNCH_DATE: "2026-01-01",
    },
  },
);
// env.LAUNCH === "2026-01-01"
// env.LAUNCH_DATE instanceof Date
```
