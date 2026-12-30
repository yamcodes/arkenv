---
"arkenv": patch
---

#### Skip redundant Next.js wrapping instructions for copied examples

`arkenv init --example with-nextjs` and `arkenv init --example with-nextjs-zod` now skip the manual `withArkEnv` step when the copied config already uses the wrapper.
