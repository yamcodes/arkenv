---
"arkenv": patch
---

#### Install the 1.x libraries in `arkenv init`

`init` now asks for version 1 of each ArkEnv library instead of the latest version:

```sh
pnpm add @arkenv/core@1 arktype
```

Package managers that skip versions published in the last day, such as pnpm and Nub, could otherwise install a version from before 1.0.
