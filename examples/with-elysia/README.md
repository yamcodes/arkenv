# ArkEnv with Elysia example

An [Elysia 2](https://elysiajs.com) server that validates its environment variables with ArkEnv before it starts. The files follow the structure that Elysia recommends:

- `src/env.ts` validates the environment variables and exports `env`.
- `src/app.ts` creates the Elysia app, so the test can import it without opening a port.
- `src/index.ts` starts the server.
- `.env.test` has the values that `bun test` uses.

## Running

Install the dependencies and add a token to `.env`, which Bun loads by itself:

```bash
bun install
echo "API_TOKEN=replace-with-a-long-token" > .env
bun dev
```

Then send the token to the private route:

```bash
curl -H "Authorization: Bearer replace-with-a-long-token" http://localhost:3000/private
```

Remove `API_TOKEN` from `.env` to see ArkEnv stop the server before it starts.

See [Using ArkEnv with Elysia](https://arkenv.js.org/docs/guides/use-with-elysia) for production builds and more.
