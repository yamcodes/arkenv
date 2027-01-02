---
"@arkenv/standard": patch
---

#### Accept schemas that JSON Schema can't describe

Schemas such as `z.coerce.date()` failed the whole parse while coercion was on, because JSON Schema has no type for them. ArkEnv now passes them the original string, and still coerces everything else.

```ts
import arkenv from "@arkenv/standard";
import { z } from "zod";

const env = arkenv({
  PORT: z.number(),
  LAUNCH: z.coerce.date(), // used to fail
});
```

This also fixes `z.coerce.bigint()` and `z.custom()` in Zod 4 and Zod Mini, and pipes with `v.check()` or `v.brand()` in `@arkenv/standard/valibot`.

With any other validator, a JSON Schema converter that fails only turns off coercion for that variable. If the value then fails validation, the message says why it wasn't coerced.
