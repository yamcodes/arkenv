---
"@arkenv/nextjs": patch
---

#### Allow Next.js 13.4.9 and later again

Recent release candidates only accepted Next.js 16.3.8 and later, so npm refused to install `@arkenv/nextjs` in apps on older versions. That limit was a mistake: our dependency bot applied a Next.js security update and raised the supported range along with the version we develop against. ArkEnv doesn't need anything from 16.3.8.

The supported range is now `^13.4.9 || ^14.0.0 || ^15.0.0 || ^16.0.0-0`:

- Next.js 13.4.0 to 13.4.8 are no longer included, because builds with Zod fail there.
- ArkType 3 needs Next.js 14.2.5 or later. Older versions can't bundle it, so use ArkType 2 there.

The security update is still worth having. It fixes problems in Next.js itself, so keep your app on a patched Next.js release.
