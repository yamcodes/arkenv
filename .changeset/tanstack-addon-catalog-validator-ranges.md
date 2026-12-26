---
"@arkenv/tanstack-addon": patch
---

#### Sync TanStack add-on validator ranges with the workspace catalog and update Zod scaffold to v4

Generated `package.json` files now install `arktype`, `zod`, and `valibot` ranges derived from the workspace catalog (`^<version>` for stable releases and exact pins for prereleases), keeping scaffolds aligned with current validator majors.

Choosing Zod now generates a Zod 4 schema using the v1 ArkEnv style without `z.coerce`:

```ts
import arkenv from "@arkenv/standard";
import * as z from "zod";

export const env = arkenv({
  PORT: z.int().min(1).max(65535).default(3000),
  VITE_API_URL: z.url().default("https://api.example.com"),
  DATABASE_URL: z.url().default("postgresql://postgres:postgres@localhost:5432/db"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});
```
