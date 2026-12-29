---
"arkenv": patch
---

#### Fix `arkenv init` for Nuxt configs stored in a variable

`arkenv init` now registers the Nuxt module when `nuxt.config` assigns the config to a `const` before exporting it. Before, it printed a warning and left that step to you.

```ts
const config = defineNuxtConfig({
  modules: ["@arkenv/nuxt/module"],
});

export default config;
```
