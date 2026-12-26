---
"@arkenv/core": major
"@arkenv/standard": major
---

#### Report the documented issue codes and limits

Issues in `ArkEnvError` and `/safe` results now have the `code` the docs describe, whichever validator you use:

- A failed host, IP address, URL, email, UUID, or other built-in format is `INVALID_FORMAT`. It used to be `INVALID_TYPE`, `PATTERN_MISMATCH`, or `CUSTOM`, depending on the format and validator.
- A failed regex is `PATTERN_MISMATCH`, and a failed custom check, such as a Zod `refine`, is `CUSTOM`.
- Valibot length and value limits are `VALUE_TOO_SMALL` or `VALUE_TOO_LARGE`.

Upper limits are now in `meta.max`. `@arkenv/core` used to put them in `meta.min`.

```ts
import arkenv from "@arkenv/core/safe";

const result = arkenv(
  { API_URL: "string.url", PORT: "number.port" },
  { env: { API_URL: "nope", PORT: "70000" } },
);

if (!result.success) {
  result.issues[0].code; // "INVALID_FORMAT", previously "CUSTOM"
  result.issues[1].meta; // { max: 65535 }, previously { min: 65535 }
}
```

**BREAKING CHANGE**: Some failures have a different `code`, and `@arkenv/core` reports upper limits in `meta.max` instead of `meta.min`. Update code that branches on either:

```diff
- if (issue.code === "CUSTOM") showFormatHelp(issue.path);
+ if (issue.code === "INVALID_FORMAT") showFormatHelp(issue.path);
```
