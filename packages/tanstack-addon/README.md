# @arkenv/tanstack-addon

TanStack CLI add-on for ArkEnv environment variable validation.

## Usage with TanStack CLI

Create a new TanStack Start app with ArkEnv pre-configured:

```bash
tanstack create my-app --add-ons https://arkenv.js.org/tanstack/info.json
```

`@tanstack/cli` does not include an `arkenv` add-on yet, so `--add-ons arkenv` fails.

The CLI doesn't ask about the add-on's options when it's given a URL, and uses ArkType. To choose Zod or Valibot, or to skip the demo route, pass `--add-on-config`:

```bash
tanstack create my-app --add-ons https://arkenv.js.org/tanstack/info.json --add-on-config '{"arkenv":{"validator":"valibot","demo":"false"}}'
```

Or add to an existing project (ArkType only, because `tanstack add` has no `--add-on-config`):

```bash
tanstack add https://arkenv.js.org/tanstack/info.json
```

## Features

- **Multi-Validator Support**: Choose between ArkType (`@arkenv/core`), Zod (`@arkenv/standard`), or Valibot (`@arkenv/standard/valibot`).
- **Client/Server Isolation**: Inlines `VITE_` variables on the client and protects server secrets inside `createServerFn` handlers.
- **Interactive Demo**: Includes a `/demo/arkenv` route with a live client secret-leak button demonstrating runtime protection.
- **Vite Integration**: Automatically registers `arkenv()` in `vite.config.ts`.

## Development

```bash
# Compile add-on bundle and sync to apps/www/public/tanstack
pnpm build

# Run tests
pnpm test
```
