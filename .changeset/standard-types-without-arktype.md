---
"@arkenv/standard": patch
---

#### Remove the `arktype` import from the published types

The type files of `@arkenv/standard` no longer import `arktype`, which the package doesn't depend on. Projects without ArkType now pass type checking on TypeScript 6 and later with `skipLibCheck` turned off:

```json
{
  "compilerOptions": {
    "skipLibCheck": false
  }
}
```
