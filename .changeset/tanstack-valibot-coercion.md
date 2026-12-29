---
"@arkenv/tanstack-addon": patch
---

#### Fix number and boolean keys in the TanStack add-on's Valibot schema

With the Valibot option, adding a key such as `v.number()` or `v.boolean()` to the generated `src/env.ts` failed validation, because the value stayed a string. The add-on now imports `arkenv` from `@arkenv/standard/valibot` and installs `@valibot/to-json-schema`, so these keys are coerced:

```ts
import arkenv from "@arkenv/standard/valibot";
import * as v from "valibot";

export const env = arkenv({
  RETRIES: v.optional(v.number(), 1),
  DEBUG: v.optional(v.boolean(), false),
});
```
