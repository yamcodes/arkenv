---
"arkenv": patch
---

#### Fix `npx arkenv init` in projects installed with pnpm

`npx arkenv init` now installs with pnpm when pnpm created the project's `node_modules`. It used to run `npm install` there, which failed after the schema had been written.

```sh
npx arkenv init
```

Projects that npm can install keep using npm.
