---
"@arkenv/core": minor
---

#### Precompile schemas with `@arkenv/core/aot`

`arkenv({ PORT: "number.port" })` can now be compiled as you build, with no change to `env.ts`. ArkType's parser stays out of the bundle, and nothing is compiled at startup. Replace ArkType's `precompile` plugin with the one from `@arkenv/core/aot`:

```ts
// vite.config.ts
import { precompile } from "@arkenv/core/aot";

export default {
  plugins: [precompile.vite()],
};
```

It supports Vite, Rolldown (and tsdown), and Rollup, and needs ArkType 3 and `@ark/aot`, a new optional peer dependency. See [Precompiled mode](https://arkenv.js.org/docs/validators/arktype#precompiled-mode).
