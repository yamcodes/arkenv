---
"@arkenv/core": patch
---

#### Apply defaults when a variable is `undefined`

A variable that is in a custom `env` object with the value `undefined` is now treated as missing. Its default applies, and an optional key is accepted. Both used to fail validation.

```ts
arkenv(
  { PORT: "number = 3000", "HOST?": "string" },
  { env: { PORT: undefined, HOST: undefined } },
);
// { PORT: 3000 }
```
