---
"@arkenv/nextjs": patch
"@arkenv/nuxt": patch
---

#### Fix the types of `extends` in Standard Mode without ArkType

Keys that come from `extends` are now typed on `@arkenv/nextjs/standard` and `@arkenv/nuxt/standard` when ArkType isn't installed. Before, reading them was a type error:

```ts
import arkenv from "@arkenv/nextjs/standard";
import { z } from "zod";

const base = arkenv({ NEXT_PUBLIC_API_URL: z.url() });
const env = arkenv({ NEXT_PUBLIC_NAME: z.string() }, { extends: [base] });

env.NEXT_PUBLIC_API_URL; // string
```

The type files of both entries also no longer import `arktype`.
