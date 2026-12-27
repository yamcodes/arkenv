# ArkEnv StackBlitz example

Minimal Node.js demo of `@arkenv/core` for the interactive StackBlitz playground.

> [!NOTE]
> This example is adapted for StackBlitz compatibility. It includes a few adjustments (like using [`tsx`](https://tsx.is/) instead of [Nub](https://nubjs.com/)) to work around current limitations in [stackblitz/webcontainer-core](https://github.com/stackblitz/webcontainer-core).
>
> It also leaves out `typescript`. StackBlitz swaps the package for a WebAssembly build that lags behind npm, and installs fail with `EIO` until the same version is published there. The editor brings its own TypeScript, and `tsx` doesn't need it.
>
> For the canonical minimal setup, see [examples/basic](../basic).
