---
"@arkenv/core": patch
"@arkenv/standard": patch
---

#### Accept valid dates in date string schemas

Valid dates no longer fail with "must be a string (was an object)" when coercion is on, which is the default. Coercion used to turn them into a `Date` before the schema saw them. This affected ArkType's `string.date` keywords, and Zod and Valibot schemas such as `z.iso.date()` and `v.isoDate()`.

```ts
import arkenv from "@arkenv/core";

const env = arkenv({
  LAUNCH_DAY: "string.date", // "2026-01-01"
  LAUNCH_DATE: "string.date.parse", // Date
});
```
