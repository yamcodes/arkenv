---
"arkenv": patch
---

#### Fix `arkenv init` in Cloudflare Workers without a frontend

`arkenv init` no longer installs `@arkenv/vite-plugin` in Workers that use Vite only to build the Worker, such as new [Hono](https://hono.dev) apps. The plugin validated during the build, but a Worker gets its secrets when it starts, so the build failed as soon as the schema had a required secret.

Workers with a frontend still get the plugin.

If `init` already added it to a Worker without a frontend, remove it from `vite.config.ts`:

```diff
-import arkenvPlugin from "@arkenv/vite-plugin";

 export default defineConfig({
-  plugins: [cloudflare(), arkenvPlugin()],
+  plugins: [cloudflare()],
 });
```
