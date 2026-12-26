---
"@arkenv/core": patch
"@arkenv/standard": patch
---

#### Fix a crash when a custom check only sets a message

With some ArkType 2 versions, such as 2.2.5, a custom check that called `ctx.reject({ message: "..." })` crashed with a `TypeError`. It now reports your message in an `ArkEnvError`, as it does on ArkType 3.
