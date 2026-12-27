---
"@arkenv/nuxt": patch
---

#### Fix ignored `logger` and `logLevel` options in the Nuxt module

The Nuxt module now sends validation errors from dev and build to your `logger`, and filters them by `logLevel`. Both options were accepted before but had no effect.

```ts
export default defineNuxtConfig({
  modules: ["@arkenv/nuxt/module"],
  arkenv: {
    logLevel: "silent",
  },
});
```

With either option set, the error that stops Nuxt no longer repeats the details. Without them, the output is unchanged.
