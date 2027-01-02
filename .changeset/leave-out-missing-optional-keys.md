---
"@arkenv/standard": patch
---

#### Leave out optional variables that aren't set

A missing optional variable used to be in the result with the value `undefined`. Its key is now left out, as in `@arkenv/core`, so `"HOST" in env` is `false` and spreading `env` over your own defaults keeps them.

```ts
import arkenv from "@arkenv/standard";
import * as z from "zod";

const env = arkenv(
  { PORT: z.number(), HOST: z.string().optional() },
  { env: { PORT: "3000" } },
);
// { PORT: 3000 }, was { PORT: 3000, HOST: undefined }
```

A variable that you set to `undefined` in a custom `env` object still has its key.
