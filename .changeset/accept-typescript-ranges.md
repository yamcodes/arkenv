---
"arkenv": patch
---

#### Accept TypeScript `^5` in `arkenv init`

`arkenv init` now runs whenever your TypeScript range allows 5.1.0 or later, such as `^5`, `5.x` or `>=4.7`. It used to stop with "Technical requirements not met" on new `create-next-app` projects.

For values that aren't a version range, such as `latest` or `catalog:`, `init` now shows a warning and continues.
