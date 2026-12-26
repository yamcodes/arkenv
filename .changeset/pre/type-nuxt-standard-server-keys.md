---
"@arkenv/nuxt": patch
---

#### Type server keys in Nuxt apps that use Zod or Valibot

With `@arkenv/nuxt/standard`, `env` only had types for keys that client code can read, so using a server key in a server route was a type error. Every key in the schema is now typed as its validated output:

```ts
import arkenv from "@arkenv/nuxt/standard";
import * as z from "zod";

export const env = arkenv({
  DATABASE_URL: z.url(),
  NUXT_PUBLIC_API_URL: z.url(),
});

env.DATABASE_URL; // string, previously a type error
```

Reading a server key in client code still throws at runtime.
