---
"@arkenv/build": minor
"@arkenv/nextjs": minor
---

#### Precompile ArkType schemas in Next.js

`withArkEnv` now has a `precompile` option. `next build` compiles the schema in your `env.ts`, with Turbopack or webpack, so neither server nor client bundles include ArkType's parser. It needs ArkType 3, `@ark/aot` as a dev dependency, and a schema written with ArkType strings.

```ts
// next.config.ts
import { withArkEnv } from "@arkenv/nextjs/config";

export default withArkEnv(nextConfig, { precompile: true });
```

`@arkenv/build/precompile` can now compile a source that isn't on disk, and its new `findArkTypeImport` finds an import that would load ArkType's parser.

See [Precompiled mode](https://arkenv.js.org/docs/validators/arktype#with-nextjs).
