---
"@arkenv/nextjs": patch
"@arkenv/nuxt": patch
"@arkenv/vite-plugin": patch
"@arkenv/bun-plugin": patch
"@arkenv/rsbuild-plugin": patch
---

#### Support ArkType 3

The optional `arktype` peer on the Next.js, Nuxt, Vite, Bun, and Rsbuild
plugins now accepts `^3.0.0` beside `^2.1.22`, matching `@arkenv/core`.
You can install a plugin next to ArkType 3.

```bash
npm install @arkenv/nextjs @arkenv/core arktype@3
```
