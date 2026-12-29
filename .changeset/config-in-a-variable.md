---
"arkenv": patch
---

#### Fix `arkenv init` for Vite and Rsbuild configs stored in a variable

`arkenv init` now adds the plugin when the config is assigned to a `const` before it's exported, as in new TanStack CLI apps. Before, it printed a warning and left that step to you.

```ts
const config = defineConfig({
  plugins: [tanstackStart(), viteReact(), arkenvPlugin()],
});

export default config;
```
