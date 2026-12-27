---
"arkenv": patch
---

#### Ignore build output in `arkenv init`

`arkenv init` no longer adds Next.js internals such as `NEXT_OTEL_VERBOSE` to `env.ts` in an app that was already built. It now skips folders that start with a dot, such as `.next`, `.nuxt` and `.output`, when it looks for the variables your code uses.
