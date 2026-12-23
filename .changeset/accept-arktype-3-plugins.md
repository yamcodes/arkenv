---
"@arkenv/nextjs": patch
"@arkenv/nuxt": patch
"@arkenv/vite-plugin": patch
"@arkenv/bun-plugin": patch
"@arkenv/rsbuild-plugin": patch
---

#### Accept ArkType 3 in framework plugins

The optional `arktype` peer on `@arkenv/nextjs`, `@arkenv/nuxt`,
`@arkenv/vite-plugin`, `@arkenv/bun-plugin`, and `@arkenv/rsbuild-plugin`
now matches `@arkenv/core` and accepts `^2.1.22 || ^3.0.0`. Installing a
plugin beside `arktype@3` no longer fails peer resolution or nests ArkType 2.

```bash
npm install @arkenv/nextjs @arkenv/core arktype@3
```
