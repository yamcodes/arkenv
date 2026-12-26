---
"@arkenv/core": patch
---

#### Report `UNDECLARED_KEY` for rejected undeclared keys

With ArkType 3 and `onUndeclaredKey: "reject"`, issues for undeclared
environment variables now have the documented `UNDECLARED_KEY` code instead of
`CUSTOM`. This applies to `@arkenv/core` and `@arkenv/core/safe`. ArkType 2 has
no dedicated error code for undeclared keys, so it still reports `CUSTOM`.

```ts
import arkenv from "@arkenv/core/safe";

const result = arkenv(
  { HOST: "string" },
  {
    env: { HOST: "localhost", EXTRA: "1" },
    onUndeclaredKey: "reject",
  },
);

if (!result.success) {
  result.issues[0].code; // "UNDECLARED_KEY"
  result.issues[0].path; // "EXTRA"
}
```
