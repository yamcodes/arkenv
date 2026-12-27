---
"arkenv": patch
---

#### Fix `arkenv init` on Windows

`npx arkenv init` stopped at the install step on Windows with `spawn npm ENOENT`, after it had already written some files. It now installs the dependencies and finishes the setup:

```sh
npx arkenv init
npx arkenv init my-app --example basic
```
