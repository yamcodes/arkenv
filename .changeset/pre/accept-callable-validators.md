---
"@arkenv/standard": patch
---

#### Accept callable Standard Schema validators

`@arkenv/standard` and `@arkenv/standard/safe` now accept validators that are functions carrying a `~standard` property, such as ArkType 3 `type(...)` instances. They were previously rejected with `INVALID_SCHEMA`.

```ts
import arkenv from "@arkenv/standard";
import { type } from "arktype";

export const env = arkenv({
  PORT: type("0 <= number.integer <= 65535"),
  API_URL: type("string.url"),
});
```

Values of sensitive keys are now also redacted when a validator writes the received value into its own error message.
