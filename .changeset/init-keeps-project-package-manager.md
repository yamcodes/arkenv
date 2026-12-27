---
"arkenv": patch
---

#### Install with the project's own package manager under `npx`

`npx arkenv init` installed with npm in pnpm, Yarn, and Bun projects, and left a `package-lock.json` next to the project's own lockfile. It now uses the package manager from the `packageManager` field or the lockfile, also inside a workspace:

```sh
# In a project with a bun.lock
npx arkenv init # now runs `bun add`
```

npm projects still use npm. If the project's package manager is missing, or its version can't install the project, `init` warns and uses npm. If npm can't install into the existing `node_modules`, `init` stops before it changes any files.

`init` can now also add packages at the root of a pnpm or Nub workspace.
