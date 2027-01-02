---
"@arkenv/build": minor
"@arkenv/bun-plugin": minor
"@arkenv/core": minor
"@arkenv/vite-plugin": minor
"arkenv": minor
---

#### Precompile ArkType schemas

Your `env.ts` can now be compiled as you build, with no change to it. ArkType's parser stays out of server bundles, and nothing is compiled at startup, so command-line tools and serverless functions start faster. It needs ArkType 3, and `@ark/aot` as a dev dependency.

With Vite or Bun, set `precompile` on the ArkEnv plugin:

```ts
// vite.config.ts
import arkenvPlugin from "@arkenv/vite-plugin";

export default {
  plugins: [arkenvPlugin({ precompile: true })],
};
```

With any other build, such as `tsc`, esbuild, or Wrangler, use the new `compile` command:

```sh
tsc && arkenv compile src/env.ts --out dist/env.js
```

See [Precompiled mode](https://arkenv.js.org/docs/validators/arktype#precompiled-mode).
