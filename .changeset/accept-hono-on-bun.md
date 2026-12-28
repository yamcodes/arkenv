---
"arkenv": patch
---

#### Fix `arkenv init` in new Hono apps on Bun

`arkenv init` no longer stops when `package.json` doesn't list `typescript` and `tsconfig.json` doesn't set `moduleResolution`, as in Hono's Bun template. It still stops on an unsupported value, such as `"moduleResolution": "node"`.
