---
"arkenv": patch
---

#### Fix `arkenv check` in fresh clones of Next.js projects

`arkenv check` now works before `next dev` or `next build` has created the `.arkenv` folder. It also works right after you add a `NEXT_PUBLIC_` variable, when that folder is out of date. Both cases failed with exit code `2`, which broke this build script on CI:

```json
{
  "scripts": {
    "build": "arkenv check && next build"
  }
}
```
