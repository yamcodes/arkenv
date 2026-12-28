---
"@arkenv/agent-plugin": minor
---

#### Audit Vue, Svelte, and Astro files

The `audit` tool and `auditProject` now also find raw environment access and secret leaks in `.vue`, `.svelte`, and `.astro` files. The plugin no longer installs TypeScript as a dependency, so it takes less space.
