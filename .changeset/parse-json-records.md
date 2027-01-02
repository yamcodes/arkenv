---
"@arkenv/core": patch
"@arkenv/standard": patch
---

#### Coerce records, loose objects, nullable values and ArkType tuples

These schemas used to receive the raw string and fail. ArkEnv now parses the JSON of records and of objects with no known keys, converts the numbers and booleans inside, and converts Zod's nullable numbers and booleans and the items of ArkType tuples.

```ts
import arkenv from "@arkenv/standard";
import * as z from "zod";

const env = arkenv(
  {
    LIMITS: z.record(z.string(), z.number()),
    TIMEOUT: z.number().nullable(),
  },
  { env: { LIMITS: '{"eu":10,"us":"20"}', TIMEOUT: "30" } },
);
// { LIMITS: { eu: 10, us: 20 }, TIMEOUT: 30 }
```

Values that can also be strings stay as they are, so `z.union([z.string(), z.number()])` still returns `"30"`.
