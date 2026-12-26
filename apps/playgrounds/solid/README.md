# ArkEnv + Solid Example

This example demonstrates `@arkenv/vite-plugin` with [Solid 2](https://docs.solidjs.com) start mode (`@solidjs/vite-plugin`):

- A single `src/env.ts` is the typed source of truth (`import { env } from "./env"`)
- **Client graph**: the plugin inlines coerced `VITE_*` literals and guards server-only keys
- **SSR graph**: `src/env.ts` runs as-is for boot-time validation against the real environment
- Reading `env.DATABASE_URL` in the browser throws

## Setup

```ts title="src/env.ts"
import arkenv from "@arkenv/core";

export const env = arkenv({
  DATABASE_URL: "string = 'postgres://localhost:5432/solid'",
  VITE_TEST: "string = 'Hello from Solid'",
  VITE_NUMERIC: "string.numeric = '42'",
  VITE_BOOLEAN: "boolean = true",
  NODE_ENV: "'development' | 'production' | 'test' = 'development'",
});
```

```ts title="vite.config.ts"
import arkenvPlugin from "@arkenv/vite-plugin";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [solid({ start: true, ssr: true }), arkenvPlugin()],
});
```

Register `solid()` first and `arkenvPlugin()` last. Keep the ArkEnv schema at `src/env.ts` rather than the project root — Solid start mode probes root `env.ts` / `env.js` for its own `{ server, client }` Standard Schema maps. If you keep an `env.ts` file at the project root, pass `env: false` to `solid(...)` to disable Solid's probe, and do not run ArkEnv and Solid's env layer together.

## Usage

```tsx
import { env } from "./env";

env.VITE_TEST; // string (inlined on the client)
env.DATABASE_URL; // throws in the browser; works on the server
```

## Running the Example

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Locally preview production build
npm run preview
```

## Documentation

- [Vite guide](https://arkenv.js.org/docs/frameworks/vite)
- [`@arkenv/vite-plugin` reference](https://arkenv.js.org/docs/reference/vite-plugin)
