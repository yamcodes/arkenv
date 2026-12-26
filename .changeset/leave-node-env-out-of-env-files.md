---
"arkenv": patch
---

#### Leave `NODE_ENV` out of the generated `.env` files

`arkenv init` no longer writes `NODE_ENV=development` to `.env` and `.env.example`. Vite and Rsbuild read that value during a build, so production builds shipped the development version of React.

If you already ran `init`, remove the `NODE_ENV` line from your `.env`. The generated schema still defaults to `development` when `NODE_ENV` is not set.

`arkenv check --verify-example` no longer requires `NODE_ENV` in the example file. When `init` finds `NODE_ENV` in an existing project, the schema it writes for vanilla, Vite, Rsbuild, and Bun projects now defaults to `development` too.
