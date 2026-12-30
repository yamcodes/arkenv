---
"arkenv": patch
---

#### Set up the Rsbuild plugin in TanStack Start apps on Rsbuild

`arkenv init` treated every TanStack Start app as a Vite app. In an app with an `rsbuild.config.*` file and no Vite config, it now installs `@arkenv/rsbuild-plugin`, registers it in your Rsbuild config, and uses the `PUBLIC_` prefix for client variables.

```bash
npx @tanstack/cli create my-app --build-tool rsbuild
cd my-app
npx arkenv init
```
