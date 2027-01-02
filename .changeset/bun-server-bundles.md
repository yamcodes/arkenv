---
"@arkenv/bun-plugin": patch
---

#### Keep the real schema in server bundles

With the plugin in a `Bun.build` for `target: "bun"` or `"node"`, server code got the version of `env.ts` meant for browsers: public values were fixed at build time, and reading any other key threw an error. Server code now keeps the real schema and validates when it starts. Pages in the same build still get the browser version.
