---
"arkenv": patch
---

#### Read the variables of ArkType unions in `check --verify-example`

`arkenv check --verify-example` now looks for the variables of every branch of a schema made with `.or()`. It used to ask for ArkType's internal property names instead:

```ts title="env.ts"
import arkenv, { type } from "@arkenv/core";

export const env = arkenv(
  type({ STORAGE: "'s3'", S3_BUCKET: "string" }).or({
    STORAGE: "'local'",
    STORAGE_DIR: "string",
  }),
);
```

`.env.example` needs `STORAGE`, `S3_BUCKET` and `STORAGE_DIR` here. If the variables of a compiled schema can't be read, `check` now exits with an error that says so.
