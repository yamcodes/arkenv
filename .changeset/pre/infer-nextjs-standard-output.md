---
"@arkenv/nextjs": patch
---

#### Fix `env` types in Next.js apps that use Zod or Valibot

With `withArkEnv` from `@arkenv/nextjs/standard/config`, `env` values were typed as the schema instead of its output, and `next build` failed type checking. They now have the validated type:

```ts
import arkenv from "@/.arkenv";
import * as z from "zod";

export const env = arkenv({
  PORT: z.number().default(3000),
});

env.PORT; // number, previously ZodDefault<ZodNumber>
```

The generated `.arkenv/env.gen.ts` updates the next time you run `next dev` or `next build`.
