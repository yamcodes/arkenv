---
"arkenv": patch
---

#### Support Nub in `arkenv init`

`arkenv init` now installs with Nub in projects that use it. It used to run `npm install`, which can't install into the `node_modules` that Nub creates, so `init` stopped halfway.

```sh
nubx arkenv init
```

Nub is detected from the command that started `init`, the `packageManager` field in `package.json`, or `nub.lock`. In a Nub project, `npx arkenv init` also installs with Nub. New projects created from an example install with `nub install`.
