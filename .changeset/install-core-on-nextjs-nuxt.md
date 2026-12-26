---
"arkenv": patch
---

#### Install `@arkenv/core` on Next.js and Nuxt

With ArkType, `arkenv init` now adds `@arkenv/core` to your Next.js or Nuxt app. It used to be left out, so a new app failed to build with `Cannot find module '@arkenv/core'`.

If you already ran `init`, install it yourself:

```sh
npm install @arkenv/core
```
