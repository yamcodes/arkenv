---
"arkenv": patch
---

#### Install ArkType 2 on Next.js versions that can't bundle ArkType 3

`arkenv init` now installs `arktype@2` when your app uses Next.js 14.2.4 or earlier. It used to install ArkType 3, and `next build` then failed with `Module parse failed: Unexpected token`.

```bash
# In an app on Next.js 14.2.4 or earlier
npx arkenv init # installs arktype@2
```

Apps on Next.js 14.2.5 or later still get the latest ArkType. If your app already lists ArkType 3, `init` doesn't downgrade it.
