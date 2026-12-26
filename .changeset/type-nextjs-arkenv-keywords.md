---
"@arkenv/nextjs": patch
---

#### Fix `number.port` and `string.host` types in Next.js apps

In Next.js apps using ArkType, `env` values declared with ArkEnv's own keywords were typed as `never`. They now have the validated type:

```ts
import arkenv from "@/.arkenv";

export const env = arkenv({
  HOST: "string.host",
  PORT: "number.port = 3000",
});

env.PORT; // number, previously never
```

The generated `.arkenv/env.gen.ts` updates the next time you run `next dev` or `next build`.
