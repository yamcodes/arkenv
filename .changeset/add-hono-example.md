---
"arkenv": patch
---

#### Support the new Hono example in `arkenv init`

`arkenv init --example with-hono` now fills in `.env` for the new [Hono](https://hono.dev) example, so the Worker starts right away. The example is also listed when you're offline.

```bash
npx arkenv init my-app --example with-hono
```
