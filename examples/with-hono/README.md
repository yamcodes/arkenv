# ArkEnv with Hono example

A [Hono](https://hono.dev) app for Cloudflare Workers that validates its environment variables with ArkEnv when the Worker starts.

- `cloudflare.config.ts` declares the Worker's variables and secrets.
- `src/env.ts` validates them and exports `env`.
- `src/index.ts` is the Hono app.
- `vitest.config.ts` has the values that the test uses.

## Running

Install the dependencies and add a token to `.env`, which `cf dev` loads by itself:

```bash
npm install
echo "API_TOKEN=replace-with-a-long-token" > .env
npm run dev
```

Then send the token to the private route:

```bash
curl -H "Authorization: Bearer replace-with-a-long-token" http://localhost:5173/books
```

Remove `API_TOKEN` from `.env` and run `npm run dev` again to see ArkEnv stop the Worker before it starts.

See [Using ArkEnv with Hono](https://arkenv.js.org/docs/guides/use-with-hono) for Node.js, Bun, and more.
