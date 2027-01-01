---
"arkenv": patch
---

#### Keep tab indentation when `init` edits a config file

`arkenv init` no longer changes the indentation of Vite, Rsbuild, Next.js, and Nuxt config files that use tabs. It also leaves out the semicolon after the import it adds when the file doesn't use semicolons.

```ts
export default defineConfig({
  plugins: [react(), arkenvPlugin()],
  server: {
    port: 3000,
  },
});
```
