# ArkEnv with Nitro example

A [Nitro](https://nitro.build) 3 API server that validates its environment variables with ArkEnv before it starts.

- `env.ts` validates the environment variables and exports `env`.
- `server/plugins/env.ts` runs that check when the server starts, instead of at the first request.
- `server/api/books.get.ts` is a private route that uses `env`.
- `vitest.config.ts` has the values that the test uses.

## Running

Install the dependencies and add a token to `.env`, which `nitro dev` loads by itself:

```bash
npm install
echo "API_TOKEN=replace-with-a-long-token" > .env
npm run dev
```

Then send the token to the private route:

```bash
curl -H "Authorization: Bearer replace-with-a-long-token" http://localhost:3000/api/books
```

To see ArkEnv stop the production server, remove `API_TOKEN` from `.env`, then run `npm run build` and `npm run preview`.

See [Using ArkEnv with Nitro](https://arkenv.js.org/docs/guides/use-with-nitro) for Vite, Cloudflare Workers, and more.
