---
"@arkenv/nextjs": patch
---

#### Allow Next.js 13.4 and later again

Recent release candidates only accepted Next.js 16.3.8 and later, so npm refused to install `@arkenv/nextjs` in apps on older versions. The supported range is `^13.4.0 || ^14.0.0 || ^15.0.0 || ^16.0.0-0` again.
