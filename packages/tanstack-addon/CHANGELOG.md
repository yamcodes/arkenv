# @arkenv/tanstack-addon

## 1.0.2

### Patch Changes

- #### Fix number and boolean keys in the TanStack add-on's Valibot schema _[`#2350`](https://github.com/yamcodes/arkenv/pull/2350) [`d8a2928`](https://github.com/yamcodes/arkenv/commit/d8a2928f9b160813df3f219427c6e7fe80769601) [@yamcodes](https://github.com/yamcodes)_

	
	With the Valibot option, adding a key such as `v.number()` or `v.boolean()` to the generated `src/env.ts` failed validation, because the value stayed a string. The add-on now imports `arkenv` from `@arkenv/standard/valibot` and installs `@valibot/to-json-schema`, so these keys are coerced:
	
	```ts
	import arkenv from "@arkenv/standard/valibot";
	import * as v from "valibot";
	
	export const env = arkenv({
	  RETRIES: v.optional(v.number(), 1),
	  DEBUG: v.optional(v.boolean(), false),
	});
	```

## 1.0.1

### Patch Changes

- #### Leave `NODE_ENV` out of `.env.example` _[`#2232`](https://github.com/yamcodes/arkenv/pull/2232) [`4df7771`](https://github.com/yamcodes/arkenv/commit/4df7771cfeca42b71014ae096db4ad9ca6f18f14) [@yamcodes](https://github.com/yamcodes)_

	
	The add-on no longer adds `NODE_ENV=development` to `.env.example`. Copied to `.env`, that value made Vite production builds ship the development version of React.

## 1.0.0

Part of the [ArkEnv 1.0.0](https://github.com/yamcodes/arkenv/releases/tag/arkenv%401.0.0) release. See [Migrating to v1](https://arkenv.js.org/docs/guides/migrating-to-v1) if upgrading from v0.

### Highlights

- Initial stable `1.0.0` release of the official [TanStack CLI add-on](https://arkenv.js.org/docs/frameworks/tanstack-start#quickstart) (`npx @tanstack/cli create my-app --add-ons https://arkenv.js.org/tanstack/info.json`).
- Supports [ArkType](https://arkenv.js.org/docs/validators/arktype) (default, including ArkType 3), [Zod](https://arkenv.js.org/docs/validators/zod) (v4), and [Valibot](https://arkenv.js.org/docs/validators/valibot) validators.
- Scaffolds `src/env.ts`, wires `arkenvPlugin()` in `vite.config.ts`, pins `^1.0.0` ArkEnv dependencies, and adds a `/demo/arkenv` route demonstrating [server secret isolation](https://arkenv.js.org/docs/frameworks/tanstack-start#ssr-and-the-client-boundary).

## 1.0.0-rc.4

### Patch Changes

- #### Scaffold ArkType 3 in the TanStack add-on _[`#2149`](https://github.com/yamcodes/arkenv/pull/2149) [`bbebdf6`](https://github.com/yamcodes/arkenv/commit/bbebdf6f00a3f9c564782208ad117411f23a336c) [@renovate](https://github.com/apps/renovate)_

	
	The TanStack CLI add-on now writes `arktype@^3.0.6` into generated
	`package.json` files.
- #### Sync TanStack add-on validator ranges with the workspace catalog and update Zod scaffold to v4 _[`#2164`](https://github.com/yamcodes/arkenv/pull/2164) [`3bdb999`](https://github.com/yamcodes/arkenv/commit/3bdb99976cd303a3b191e600d9a49d42fe8374ae) [@yamcodes](https://github.com/yamcodes)_

	
	Generated `package.json` files now install `arktype`, `zod`, and `valibot` ranges derived from the workspace catalog (`^<version>` for stable releases and exact pins for prereleases), keeping scaffolds aligned with current validator majors.
	
	Choosing Zod now generates a Zod 4 schema using the v1 ArkEnv style without `z.coerce`:
	
	```ts
	import arkenv from "@arkenv/standard";
	import * as z from "zod";
	
	export const env = arkenv({
	  PORT: z.int().min(1).max(65535).default(3000),
	  VITE_API_URL: z.url().default("https://api.example.com"),
	  DATABASE_URL: z.url().default("postgresql://postgres:postgres@localhost:5432/db"),
	  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
	});
	```

## 1.0.0-rc.3

### Patch Changes

- #### Normalize TanStack add-on snapshots to LF _[`#2124`](https://github.com/yamcodes/arkenv/pull/2124) [`938481a`](https://github.com/yamcodes/arkenv/commit/938481abb9760c8e62ac8e79c8694dff57d54ea4) [@yamcodes](https://github.com/yamcodes)_

	
	The add-on compiler now writes LF line endings even when source templates are checked out with CRLF, so the published `info.json` / `add-on.json` bundles stay stable on Windows.

## 1.0.0-rc.2

### Patch Changes

- #### Scaffold `arkenvPlugin` in the TanStack add-on _[`#2015`](https://github.com/yamcodes/arkenv/pull/2015) [`7417dd7`](https://github.com/yamcodes/arkenv/commit/7417dd7201c42e2cc987cb26c1763d7cbb9a56a2) [@yamcodes](https://github.com/yamcodes)_

	
	The TanStack CLI add-on now registers the Vite plugin as `arkenvPlugin`.
	
	```ts
	import arkenvPlugin from "@arkenv/vite-plugin";
	
	export default defineConfig({
	  plugins: [arkenvPlugin()],
	});
	```
- #### Point TanStack add-on dependencies at the current release _[`#1978`](https://github.com/yamcodes/arkenv/pull/1978) [`888e6c2`](https://github.com/yamcodes/arkenv/commit/888e6c2a7f41576dd5f2bfb9a421cfcf9aad9ad3) [@yamcodes](https://github.com/yamcodes)_

	
	Scaffolded TanStack Start apps now install `@arkenv/core`, `@arkenv/standard`, and `@arkenv/vite-plugin` at `^1.0.0-rc.2`, which matches the versions on npm `latest` and still accepts `1.0.0` when it publishes.
	
	Usage:
	
	```bash
	npx @tanstack/cli create my-app --add-ons https://arkenv.js.org/tanstack/info.json
	```

## 1.0.0-rc.1

### Patch Changes

- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).

## 1.0.0-alpha.2

### Minor Changes

- #### Add official TanStack CLI add-on for ArkEnv _[`#1811`](https://github.com/yamcodes/arkenv/pull/1811) [`8dc35ec`](https://github.com/yamcodes/arkenv/commit/8dc35eccc078c0fb4b2fb5c1e33fdbabbc156c77) [@yamcodes](https://github.com/yamcodes)_

	
	The TanStack CLI add-on is now available for generating and configuring ArkEnv in TanStack Start applications.
	
	Features include:
	- Multi-validator support (ArkType by default; configurable for Zod or Valibot)
	- Automated `vite.config.ts` setup with `@arkenv/vite-plugin`
	- Typesafe `src/env.ts` schema definition with server secret isolation
	- Scaffolding of an interactive demo route at `/demo/arkenv` demonstrating client-side secret protection
	
	Usage:
	
	```bash
	npx @tanstack/cli create my-app --add-ons https://arkenv.js.org/tanstack/info.json
	```
	
	Or add to an existing project:
	
	```bash
	npx @tanstack/cli add https://arkenv.js.org/tanstack/info.json
	```
