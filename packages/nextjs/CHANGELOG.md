# @arkenv/nextjs

## 1.0.0

### Major Changes

- #### Remove the public `standard` option from `withArkEnv` _[`#2013`](https://github.com/yamcodes/arkenv/pull/2013) [`db358fe`](https://github.com/yamcodes/arkenv/commit/db358fe7bbcf229b3d2d887b442ea1f0d7ceb21e) [@yamcodes](https://github.com/yamcodes)_

	
	`withArkEnv` from `@arkenv/nextjs/config` no longer accepts `{ standard }`. Standard Schema codegen is selected by importing `withArkEnv` from `@arkenv/nextjs/standard/config`. That entry still forces generated `env.gen.ts` to import `@arkenv/nextjs/standard`.
	
	```ts
	import { withArkEnv } from "@arkenv/nextjs/standard/config";
	
	export default withArkEnv(nextConfig);
	```
	
	**BREAKING CHANGE**: `withArkEnv` no longer accepts `{ standard }`. Select Standard Schema codegen by importing from `@arkenv/nextjs/standard/config`.
- #### Move `arkenv` to peer dependencies in framework plugins _[`#1202`](https://github.com/yamcodes/arkenv/pull/1202) [`763270c`](https://github.com/yamcodes/arkenv/commit/763270c473767c144509fb5628327635274f4611) [@yamcodes](https://github.com/yamcodes)_

	
	Framework plugins no longer declare `arkenv` as a regular dependency. `arkenv` is now declared as a `peerDependency` with a caret range (`^1.0.0`), ensuring a single shared instance across all plugins and the host application.
	
	This change prevents duplicate instances of `arkenv` in `node_modules`, which could break ArkType structural typing and schema validation at runtime.
	
	Plugins affected:
	
	- `@arkenv/nextjs`
	- `@arkenv/nuxt`
	- `@arkenv/vite-plugin`
	- `@arkenv/bun-plugin`
	
	Before:
	
	```bash
	npm install @arkenv/nextjs
	```
	
	After:
	
	```bash
	npm install arkenv @arkenv/nextjs
	```
	
	**BREAKING CHANGE:** Users must now install `arkenv` alongside the plugin. Previously, `arkenv` was automatically pulled in as a regular dependency.
- #### Initialize v1.0.0-alpha pre-releases _[`0e86f0d`](https://github.com/yamcodes/arkenv/commit/0e86f0d511b4f9e647da0123025f45687d89a4ed) [@yamcodes](https://github.com/yamcodes)_

	
	Start the pre-release track for the official v1.0.0 release.
- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.
- #### Remove `ArkEnvScript` and `globalThis.__arkenv_env__` _[`#1930`](https://github.com/yamcodes/arkenv/pull/1930) [`46e140f`](https://github.com/yamcodes/arkenv/commit/46e140fe067bdcab5eda5b0d772a66f376568e36) [@yamcodes](https://github.com/yamcodes)_

	
	`<ArkEnvScript />` is no longer exported. Codegen `runtimeEnv` no longer
	reads `globalThis.__arkenv_env__`; client public values follow Next.js
	build-time inlining of `process.env.NEXT_PUBLIC_*`.
	
	**BREAKING CHANGE**: Delete any `<ArkEnvScript />` usage from your root
	layout. Rebuild (or retag) images when public client values change. For
	runtime public-env injection without a rebuild, use a dedicated
	ecosystem tool such as `next-runtime-env`, or keep dynamic public config
	on the server and pass it as props. See the Next.js and Docker guide.
- #### Remove the client/server key extractors _[`#2022`](https://github.com/yamcodes/arkenv/pull/2022) [`6370d28`](https://github.com/yamcodes/arkenv/commit/6370d289d2a657e7f45c368c3f09e0cba1143b3c) [@yamcodes](https://github.com/yamcodes)_

	
	`extractClientKeys` and `extractServerKeys` are no longer exported from `@arkenv/build`. `@arkenv/nextjs/config` and `@arkenv/nuxt` (including `@arkenv/nuxt/standard/config`) no longer re-export them. Flat-schema keys still come from `extractKeys` and `classifyEnvKeys`.
	
	**BREAKING CHANGE**: Those helpers scanned a schema file for an `arkenv()` block and returned its keys. Classify a flat `arkenv()` call instead.
	
	```ts
	import { classifyEnvKeys } from "@arkenv/build";
	
	const { clientKeys, serverKeys } = classifyEnvKeys(source, ["NEXT_PUBLIC_"]);
	```
- #### Remove framework `/shared` subpath exports _[`#1297`](https://github.com/yamcodes/arkenv/pull/1297) [`68ed78e`](https://github.com/yamcodes/arkenv/commit/68ed78ec8545b9b8bcc0c867033d6fa15b1caff9) [@yamcodes](https://github.com/yamcodes)_

	
	Drop the `./shared` export from `@arkenv/nextjs` and `@arkenv/nuxt`. Strict-layout internal schema modules should import `type` from `@arkenv/core` instead. `/client` and `/server` subpath exports are unchanged.
	
	**BREAKING CHANGE:** Remove `@arkenv/nextjs/shared` and `@arkenv/nuxt/shared` subpath exports.
	
	Migration:
	
	```ts
	// Before
	import { type } from "@arkenv/nextjs/shared";
	
	// After
	import { type } from "@arkenv/core";
	```
	
	Import mental model:
	
	- **Flat layout:** `import arkenv from "@arkenv/nextjs"` (or `@arkenv/nuxt`)
	- **Strict layout:** `@arkenv/nextjs/client` and `@arkenv/nextjs/server` (or Nuxt equivalents)
	- **Internal schema modules:** `import { type } from "@arkenv/core"`
- #### Remove nested bag API and expose/shared aliases _[`#1929`](https://github.com/yamcodes/arkenv/pull/1929) [`0d2f24b`](https://github.com/yamcodes/arkenv/commit/0d2f24b36a8a88af8bf1dad9ec80cbd1165551e8) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/nextjs` and `@arkenv/nuxt` no longer accept nested
	`arkenv({ server, client, shared, runtimeEnv })`. Flat
	`arkenv(schema, { exposeToClient, runtimeEnv })` is the only call
	shape. Option aliases `expose` and `shared` are gone — use
	`exposeToClient` only. Static key extraction in `@arkenv/build` (and
	Next codegen) rejects nested schema source with the same migration
	error.
	
	```ts
	import arkenv from "@arkenv/nextjs";
	
	export const env = arkenv(
	  {
	    DATABASE_URL: "string",
	    NEXT_PUBLIC_API_URL: "string",
	    NODE_ENV: "string",
	  },
	  {
	    runtimeEnv: {
	      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
	      NODE_ENV: process.env.NODE_ENV,
	    },
	  },
	);
	```
	
	**BREAKING CHANGE**: Nested bags and `expose` / `shared` aliases were
	removed.
	
	```diff
	- arkenv({ server: {…}, client: {…}, shared: {…}, runtimeEnv: {…} })
	- arkenv(schema, { expose: ["KEY"] })
	+ arkenv(schema, { exposeToClient: ["KEY"], runtimeEnv: {…} })
	```
- #### Remove the SharedSchema key extractors _[`#2011`](https://github.com/yamcodes/arkenv/pull/2011) [`9483c3c`](https://github.com/yamcodes/arkenv/commit/9483c3c31691dca544ac975c0dfcd9ec3d7b938e) [@yamcodes](https://github.com/yamcodes)_

	
	`extractSharedKeys` and `extractSharedBlock` are no longer exported from `@arkenv/build`. `@arkenv/nextjs/config` and `@arkenv/nuxt` (including `@arkenv/nuxt/standard/config`) no longer re-export `extractSharedKeys`. Shared keys in a flat `arkenv()` call still come from `extractKeys` and `classifyEnvKeys`.
	
	**BREAKING CHANGE**: Those helpers scanned source for a `SharedSchema = { ... }` assignment. Classify a flat `arkenv()` call instead.
	
	```ts
	import { classifyEnvKeys } from "@arkenv/build";
	
	const { sharedKeys } = classifyEnvKeys(source, ["NEXT_PUBLIC_"]);
	```
- #### Remove the dedicated strict layout engine _[`#1703`](https://github.com/yamcodes/arkenv/pull/1703) [`dd2b9bd`](https://github.com/yamcodes/arkenv/commit/dd2b9bd3419a14eac38c5a4b1d65932e29693b9e) [@yamcodes](https://github.com/yamcodes)_

	
	Flat `env.ts` is now the only first-class path ([ADR 0020](https://github.com/yamcodes/arkenv/blob/v1/docs/adr/0020-strict-layout-complexity-budget.md)). Scaffolding no longer asks for layout; `--strict` / `--simple` are unknown arguments. `resolveLayout` no longer auto-detects `env/client.ts` + `env/server.ts`, and `package.json` `"arkenv.layout"` is gone. `@arkenv/nextjs` and `@arkenv/nuxt` no longer export `/client`, `/server`, or Standard Schema twins; auto-extend (`#arkenv/client-env`) and Vite/Bun/Nuxt compile-time server-schema import blockers are removed. Presets target a single flat schema file (no `:client` / `:server` markers).
	
	Name/type isolation is a documented two-module recipe: two imports, optional `extends: [clientEnv]`. On Next, the server module can use `@arkenv/core` plus optional `import "server-only"`. On Nuxt, never import the server module from client code. Flat-layout value safety (prefixes, proxy, client transform, Next conditional exports on the single `env.ts`) is unchanged.
	
	**BREAKING CHANGE:** Remove first-class strict layout.
	
	Migration for prior `--strict` users:
	
	```ts
	// client module — withArkEnv / plugin schemaPath points here
	import arkenv from "@/.arkenv";
	
	export const env = arkenv({
	  NEXT_PUBLIC_API_URL: "string",
	});
	```
	
	```ts
	// server module
	import "server-only"; // optional; Next’s package, not ArkEnv’s
	import arkenv from "@arkenv/core";
	import { env as clientEnv } from "./client";
	
	export const env = arkenv(
	  {
	    DATABASE_URL: "string",
	  },
	  {
	    extends: [clientEnv],
	  },
	);
	```
	
	See [Client vs server](https://arkenv.js.org/docs/validating-your-environment/client-vs-server) and the alpha hard-cut section in [Migrating to v1](https://arkenv.js.org/docs/guides/migrating-to-v1).
- #### Rename `createEnv` function to `arkenv` _[`#1203`](https://github.com/yamcodes/arkenv/pull/1203) [`235ad48`](https://github.com/yamcodes/arkenv/commit/235ad482270f2078ed7a166e863edfb6908a8adf) [@yamcodes](https://github.com/yamcodes)_

	
	**BREAKING CHANGE**: Rename the primary environment variable validation function from `createEnv` to `arkenv` across all packages in the ecosystem, and expose it as both the default export and a named export.
	
	Update all usages:
	
	```ts
	// Before
	import { createEnv } from "arkenv";
	
	export const env = createEnv({
	  NODE_ENV: "'development' | 'production' | 'test'",
	});
	
	// After
	import arkenv from "arkenv";
	// or: import { arkenv } from "arkenv";
	
	export const env = arkenv({
	  NODE_ENV: "'development' | 'production' | 'test'",
	});
	```
	
	Migration Steps:
	- Replace all imports and invocations of `createEnv` with `arkenv`.
	- Update config generators and plugins (Next.js config templates, Nuxt module templates, Vite plugin, Bun plugin) to use `arkenv`.
- #### Split core engine into `@arkenv/core` and `@arkenv/standard` and add standard subpath exports to framework plugins _[`#1225`](https://github.com/yamcodes/arkenv/pull/1225) [`44c840f`](https://github.com/yamcodes/arkenv/commit/44c840ff95931310be965262b0c7c3e94c80f8d8) [@yamcodes](https://github.com/yamcodes)_

	
	Introduce `@arkenv/standard` as a dependency-free validation engine for Standard Schema validators (e.g., Zod, Valibot), rename the main `arkenv` package to `@arkenv/core` (with `arktype` as a required peer dependency), and rename the CLI package `@arkenv/cli` to `arkenv`.
	
	Framework plugins (`@arkenv/nextjs`, `@arkenv/nuxt`, `@arkenv/vite-plugin`, `@arkenv/bun-plugin`) now export a `/standard` subpath to allow using Standard Schema mode without any dependency on `arktype`.
	
	Example using `@arkenv/standard`:
	
	```ts
	import arkenv from "@arkenv/standard";
	import * as z from "zod";
	
	export const env = arkenv({
	  PORT: z.coerce.number().default(3000),
	});
	```
	
	Example of Vite plugin configuration in Standard Mode:
	
	```ts
	import arkenv from "@arkenv/vite-plugin/standard";
	import { defineConfig } from "vite";
	
	export default defineConfig({
	  plugins: [arkenv()],
	});
	```
	
	**BREAKING CHANGE:** The package `arkenv` has been renamed to `@arkenv/core`, and the CLI package `@arkenv/cli` has been renamed to `arkenv`. Framework plugins now list `@arkenv/core` and `@arkenv/standard` as optional peer dependencies. You must install either `@arkenv/core` (if using ArkType) or `@arkenv/standard` (if using Standard Schema).
- #### Stop re-exporting `type` and `Infer` from framework integrations _[`#1594`](https://github.com/yamcodes/arkenv/pull/1594) [`9ab8f48`](https://github.com/yamcodes/arkenv/commit/9ab8f483da826de0eeb034692265efaa138b3d3f) [@yamcodes](https://github.com/yamcodes)_

	
	Removed redundant `type` and `Infer` re-exports from `@arkenv/nextjs` (root, `/client`, `/server`, `/react-server`) and `@arkenv/nuxt` (root). Next.js codegen templates (`env.gen.ts`) also stopped emitting `export { type }`.
	
	Schema definition helpers (`type`, `Infer`) are now imported directly from `@arkenv/core`:
	
	```ts
	// Before
	import { type, Infer } from "@arkenv/nextjs";
	// or
	import { type } from "@arkenv/nextjs/client";
	
	// After
	import { type, type Infer } from "@arkenv/core";
	```
	
	**BREAKING CHANGE:** Removed `type` and `Infer` re-exports from `@arkenv/nextjs` and `@arkenv/nuxt`. Import schema helpers directly from `@arkenv/core`.

### Minor Changes

- #### Add configurable build logging to framework integrations _[`#1312`](https://github.com/yamcodes/arkenv/pull/1312) [`a16e2ec`](https://github.com/yamcodes/arkenv/commit/a16e2eca0a263c2bb9006c0d869ee20608a16ccb) [@yamcodes](https://github.com/yamcodes)_

	
	Add optional `logger` and `logLevel` to Next.js, Nuxt, Vite, and Bun integrations. Set `ARKENV_LOG_LEVEL` when no custom logger is provided.
	
	```ts
	import { withArkEnv } from "@arkenv/nextjs/config";
	
	export default withArkEnv(nextConfig, {
	  logLevel: "warn",
	});
	```
	
	```ts
	import arkenv from "@arkenv/vite-plugin";
	
	export default defineConfig({
	  plugins: [arkenv(Env, { logLevel: "silent" })],
	});
	```
	
	```ts
	import arkenv from "@arkenv/bun-plugin";
	
	await Bun.build({
	  plugins: [arkenv(Env, { logLevel: "warn" })],
	});
	```
	
	Note: `@arkenv/build` is an internal package; consumers should configure logging via the framework integrations rather than importing internal helpers.
- #### Add virtual `.arkenv/` artifact placement _[`#1613`](https://github.com/yamcodes/arkenv/pull/1613) [`20d5c9d`](https://github.com/yamcodes/arkenv/commit/20d5c9d8bdb3d450b5e46d44fdf51591eec2dd97) [@yamcodes](https://github.com/yamcodes)_

	
	The Next.js integration now emits its generated runtime factory into a hidden `.arkenv/` directory at the project root rather than writing into your editable `src/` source tree.
	
	The `withArkEnv` configuration wrapper automatically configures Turbopack and Webpack aliases so you can import directly from `@/.arkenv`. In strict layout, an ambient `.d.ts` declaration is also generated so server schemas automatically inherit client variables without manual `extends` configuration.
	
	Existing projects specifying a custom `outputPath` in `withArkEnv` continue to work unchanged.
	
	Usage:
	
	```ts
	// next.config.ts
	import type { NextConfig } from "next";
	import { withArkEnv } from "@arkenv/nextjs/config";
	
	const nextConfig: NextConfig = {};
	
	export default withArkEnv(nextConfig);
	```
	
	```ts
	// src/env.ts
	import arkenv from "@/.arkenv";
	
	export const env = arkenv({
	  DATABASE_URL: "string",
	  NEXT_PUBLIC_API_URL: "string",
	});
	```
	
	```tsx
	// src/app/page.tsx
	import { env } from "@/env";
	
	export default function Page() {
	  return <h1>API URL: {env.NEXT_PUBLIC_API_URL}</h1>;
	}
	```
- #### Add a `react-server` condition to `@arkenv/nextjs/standard` _[`#2028`](https://github.com/yamcodes/arkenv/pull/2028) [`81785c4`](https://github.com/yamcodes/arkenv/commit/81785c4a4fd30f14a53a17e99db748cca8073020) [@yamcodes](https://github.com/yamcodes)_

	
	Server Components and Route Handlers can read server-only keys such as `DATABASE_URL` from `@arkenv/nextjs/standard`. Client Components and SSR still see public keys only. Reading a server-only key on the client throws.
	
	```ts
	import arkenv from "@arkenv/nextjs/standard";
	import * as z from "zod";
	
	export const env = arkenv({
	  DATABASE_URL: z.url(),
	  NEXT_PUBLIC_API_URL: z.url(),
	});
	```
- #### Auto-extend client env in Next.js strict layout _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/nextjs/server` (and the Standard Schema server entry) now merges the client env automatically in strict layout when `extends` is omitted. `withArkEnv` registers a `#arkenv/client-env` alias (webpack + Turbopack) pointing at your `env/client.ts`.
	
	```ts
	import arkenv from "@arkenv/nextjs/server";
	
	export const env = arkenv({
	  DATABASE_URL: "string",
	});
	```
	
	Pass an explicit `extends` list (including `extends: []`) to opt out. Flat/simple layout is unchanged. CLI strict scaffolds and docs match the simplified server template.
- #### Add flat-layout overload to standard mode integrations _[`#1249`](https://github.com/yamcodes/arkenv/pull/1249) [`a6ed115`](https://github.com/yamcodes/arkenv/commit/a6ed11524629bc1620b364c4cf5931b99820b0b4) [@yamcodes](https://github.com/yamcodes)_

	
	Introduce flat-layout signature overloads to `@arkenv/nextjs/standard` and `@arkenv/nuxt/standard`, enabling Standard Schema users (e.g., Zod, Valibot) to use the same flat environment structure as the core ArkType mode.
	
	Usage:
	
	```ts
	import arkenv from "@arkenv/nextjs/standard";
	import * as z from "zod";
	
	export const env = arkenv({
	  DATABASE_URL: z.url(),
	  NEXT_PUBLIC_API_URL: z.url(),
	}, {
	  runtimeEnv: {
	    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
	  },
	});
	```
- #### Support function-form `next.config` in `withArkEnv` _[`#1621`](https://github.com/yamcodes/arkenv/pull/1621) [`f079663`](https://github.com/yamcodes/arkenv/commit/f0796639c910ad6bce472b9311bd8f9d13ac93aa) [@yamcodes](https://github.com/yamcodes)_

	
	`withArkEnv` now accepts Next.js function-form configs (sync or async). The wrapper awaits the user's factory with the `phase` and context Next.js provides, then applies strict-layout and `.arkenv/` aliases to the resolved object.
	
	```ts
	import { withArkEnv } from "@arkenv/nextjs/config";
	
	export default withArkEnv(async (phase, { defaultConfig }) => ({
	  ...defaultConfig,
	  reactStrictMode: phase !== "phase-test",
	}));
	```

### Patch Changes

- #### Support ArkType 3 _[`#2129`](https://github.com/yamcodes/arkenv/pull/2129) [`247b3dc`](https://github.com/yamcodes/arkenv/commit/247b3dc026f0e9d08050e474762efa5510e028cd) [@yamcodes](https://github.com/yamcodes)_

	
	The optional `arktype` peer on the Next.js, Nuxt, Vite, Bun, and Rsbuild
	plugins now accepts `^3.0.0` beside `^2.1.22`, matching `@arkenv/core`.
	You can install a plugin next to ArkType 3.
	
	```bash
	npm install @arkenv/nextjs @arkenv/core arktype@3
	```
- #### Align missing-schema errors with short, actionable host guidance _[`#1488`](https://github.com/yamcodes/arkenv/pull/1488) [`9d5bdbb`](https://github.com/yamcodes/arkenv/commit/9d5bdbbeaf2fdddf69f5bcc47a7d79b15a51ece3) [@yamcodes](https://github.com/yamcodes)_

	
	Point missing-schema errors at checked paths / `schemaPath` and `arkenv init`, matching the Bun plugin style, without embedding starter `env.ts` modules.
- #### Make missing-schema errors short and actionable across hosts _[`#1495`](https://github.com/yamcodes/arkenv/pull/1495) [`3785c6b`](https://github.com/yamcodes/arkenv/commit/3785c6bfa27888a669900045b5b326e7baa1558b) [@yamcodes](https://github.com/yamcodes)_

	
	When a host cannot find an env schema, throw a consistent message that names the expected path / `schemaPath` and points to `npx arkenv@latest init`, without embedding a starter `env.ts` module.
	
	Example:
	
	```text
	[ArkEnv] Could not find schema file at src/env.ts or env.ts. Please specify 'schemaPath' in ArkEnv options (or run `npx arkenv@latest init`).
	```
- #### Clarify the error when client code reads a server-only env var _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

	
	If a Client Component (or browser bundle) reads a server-only key, the overlay now says:
	
	```txt
	Error: Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)
	```
- #### Include 1.0.0 prereleases in framework plugin core peers _[`#2069`](https://github.com/yamcodes/arkenv/pull/2069) [`222d8e9`](https://github.com/yamcodes/arkenv/commit/222d8e90b608a506aa1e42dd71d793c962d85168) [@yamcodes](https://github.com/yamcodes)_

	
	Optional `@arkenv/core` and `@arkenv/standard` peers on the Next.js, Nuxt,
	Vite, Bun, and Rsbuild plugins now use `^1.0.0-0`. Installing a plugin
	together with `@arkenv/core@1.0.0-rc.4` and `@arkenv/standard@1.0.0-rc.4`
	resolves on npm 11. The peers stay optional. The range matches `1.0.0`
	prereleases and stable 1.x below `2.0.0`.
	
	```bash
	npm install @arkenv/nuxt @arkenv/core@1.0.0-rc.4 @arkenv/standard@1.0.0-rc.4
	```
	
	```json
	{
	  "peerDependencies": {
	    "@arkenv/core": "^1.0.0-0",
	    "@arkenv/standard": "^1.0.0-0"
	  },
	  "peerDependenciesMeta": {
	    "@arkenv/core": { "optional": true },
	    "@arkenv/standard": { "optional": true }
	  }
	}
	```
- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).
- #### Improve npm keywords across published packages for discoverability _[`#1387`](https://github.com/yamcodes/arkenv/pull/1387) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [@yamcodes](https://github.com/yamcodes)_

	
	Clean up and extend the `keywords` field of every published package so npm search, aggregators, and LLM-powered package discovery surface ArkEnv for the terms users actually search for.
	
	- Remove the misleading `pnpm` keyword from `@arkenv/core` and `@arkenv/standard`, and give every env-related package a shared baseline (`env`, `environment-variables`, `dotenv`, `config`, `validation`, `typesafe`, `standard-schema`) alongside their integration-specific terms.
	- Keep validator-specific terms where they belong: `arktype` on `@arkenv/core`, and `zod` + `valibot` on `@arkenv/standard`.
	- Deduplicate the repeated `arkenv` keyword in `@arkenv/vite-plugin`.
	- Extend the `arkenv` CLI keywords with `create`, `generator`, `env`, `environment-variables`, and `config`.
	- Add a keyword set to `@arkenv/fumadocs-ui`, which previously had none.
- #### Align Next.js onboarding with `@/.arkenv` _[`#1639`](https://github.com/yamcodes/arkenv/pull/1639) [`cc87d51`](https://github.com/yamcodes/arkenv/commit/cc87d51a69d54e43d4c1a11759d78fb97031234f) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now scaffolds Next.js schemas that import the codegen factory from `@/.arkenv`, writes that factory to `.arkenv/env.gen.ts`, gitignores `.arkenv/`, and maps the specifier in `tsconfig.json`. Docs, READMEs, and examples match that path instead of `./generated/env.gen`.
	
	```ts
	import arkenv from "@/.arkenv";
	
	export const env = arkenv({
	  DATABASE_URL: "string",
	  NEXT_PUBLIC_API_URL: "string",
	});
	```
	
	Existing `outputPath` overrides still work. Keep importing `@/.arkenv`. `withArkEnv` aliases the specifier for bundlers, and codegen keeps `.arkenv/index.ts` re-exporting the file so `tsc --noEmit` resolves it too.
- #### Make `env/internal/shared.ts` optional in strict layout _[`#1505`](https://github.com/yamcodes/arkenv/pull/1505) [`9bfe1c4`](https://github.com/yamcodes/arkenv/commit/9bfe1c4a6e278966ff2c0b2219d95e319888fb98) [@yamcodes](https://github.com/yamcodes)_

	
	Strict layout now works with just `client.ts` and `server.ts`. Omit `internal/shared.ts` when you have nothing to share — shared keys are treated as empty.
	
	```ts
	// env/client.ts + env/server.ts alone is enough
	export default withArkEnv(nextConfig, {
	  layout: "strict",
	});
	```
	
	The CLI still scaffolds `shared.ts` by default for convenience.
- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.
- #### Widen the React peer dependency range _[`#1877`](https://github.com/yamcodes/arkenv/pull/1877) [`c18c102`](https://github.com/yamcodes/arkenv/commit/c18c10271b3fe731fd008100e173835b39df58c3) [@yamcodes](https://github.com/yamcodes)_

	
	Allow `@arkenv/nextjs` to work with React 18.2.0 and later in the React 18 line,
	as well as every React 19 release, instead of requiring React 19.2.5. Install it
	alongside a supported React version, such as `pnpm add @arkenv/nextjs react@^18.2.0`.
<details><summary>Updated 3 dependencies</summary>

<small>

[`3785c6b`](https://github.com/yamcodes/arkenv/commit/3785c6bfa27888a669900045b5b326e7baa1558b) [`01a028d`](https://github.com/yamcodes/arkenv/commit/01a028def38f5e440329f7eeef03773d4a76c46a) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`fae7ca1`](https://github.com/yamcodes/arkenv/commit/fae7ca110e92aa0d74537ca8bb35667df8f186bf) [`ba9f903`](https://github.com/yamcodes/arkenv/commit/ba9f9030e8291a3bc315b164012eb825693e22ba) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`dcabf1f`](https://github.com/yamcodes/arkenv/commit/dcabf1fce08367529cb9a3de3101f0e6b2209901) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [`0e86f0d`](https://github.com/yamcodes/arkenv/commit/0e86f0d511b4f9e647da0123025f45687d89a4ed) [`a16e2ec`](https://github.com/yamcodes/arkenv/commit/a16e2eca0a263c2bb9006c0d869ee20608a16ccb) [`61c79f6`](https://github.com/yamcodes/arkenv/commit/61c79f6846a4accff8985733884a271b69466436) [`87f3743`](https://github.com/yamcodes/arkenv/commit/87f3743bf7da164476bc27c50d5090e5759093df) [`90ac1e1`](https://github.com/yamcodes/arkenv/commit/90ac1e180c6c9e43651313f705b354eb9818d0ce) [`9bfe1c4`](https://github.com/yamcodes/arkenv/commit/9bfe1c4a6e278966ff2c0b2219d95e319888fb98) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [`7684644`](https://github.com/yamcodes/arkenv/commit/76846449b8a634e24b59a6126958b2826cf975ef) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [`6370d28`](https://github.com/yamcodes/arkenv/commit/6370d289d2a657e7f45c368c3f09e0cba1143b3c) [`0d2f24b`](https://github.com/yamcodes/arkenv/commit/0d2f24b36a8a88af8bf1dad9ec80cbd1165551e8) [`ed09bb0`](https://github.com/yamcodes/arkenv/commit/ed09bb05c27b5409a49430c0f2897b28fe26484d) [`9483c3c`](https://github.com/yamcodes/arkenv/commit/9483c3c31691dca544ac975c0dfcd9ec3d7b938e) [`dd2b9bd`](https://github.com/yamcodes/arkenv/commit/dd2b9bd3419a14eac38c5a4b1d65932e29693b9e) [`089ef43`](https://github.com/yamcodes/arkenv/commit/089ef436d3e007fa636e3948734d3911b1065758) [`e2e01f7`](https://github.com/yamcodes/arkenv/commit/e2e01f7edada5b3cbab3ff0479f3cdc2266dea5f) [`a735e9a`](https://github.com/yamcodes/arkenv/commit/a735e9a7531e3d9fbf6013f1dd814c33b2c9c47a) [`f71bee1`](https://github.com/yamcodes/arkenv/commit/f71bee184ed2f2abfbc69a514a551310d14b3ca5) [`3a7b92f`](https://github.com/yamcodes/arkenv/commit/3a7b92f1ff6f078f3a197d32bed277232d1db7c2) [`44c840f`](https://github.com/yamcodes/arkenv/commit/44c840ff95931310be965262b0c7c3e94c80f8d8) [`6d2e3c7`](https://github.com/yamcodes/arkenv/commit/6d2e3c740f4db54767987973d946ddcbd04fe22f) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`6a7d453`](https://github.com/yamcodes/arkenv/commit/6a7d453ac502b3903320224d024f97368df171c0) [`2fd0f33`](https://github.com/yamcodes/arkenv/commit/2fd0f335835f3c0918da7b547b6a43fed3dfa3d7) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2)

</small>

- `@arkenv/build@1.0.0`
- `@arkenv/core@1.0.0`
- `@arkenv/standard@1.0.0`

</details>

## 1.0.0-rc.6

### Patch Changes

- #### Support ArkType 3 _[`#2129`](https://github.com/yamcodes/arkenv/pull/2129) [`247b3dc`](https://github.com/yamcodes/arkenv/commit/247b3dc026f0e9d08050e474762efa5510e028cd) [@yamcodes](https://github.com/yamcodes)_

	
	The optional `arktype` peer on the Next.js, Nuxt, Vite, Bun, and Rsbuild
	plugins now accepts `^3.0.0` beside `^2.1.22`, matching `@arkenv/core`.
	You can install a plugin next to ArkType 3.
	
	```bash
	npm install @arkenv/nextjs @arkenv/core arktype@3
	```

## 1.0.0-rc.5

### Patch Changes

- #### Include 1.0.0 prereleases in framework plugin core peers _[`#2069`](https://github.com/yamcodes/arkenv/pull/2069) [`222d8e9`](https://github.com/yamcodes/arkenv/commit/222d8e90b608a506aa1e42dd71d793c962d85168) [@yamcodes](https://github.com/yamcodes)_

	
	Optional `@arkenv/core` and `@arkenv/standard` peers on the Next.js, Nuxt,
	Vite, Bun, and Rsbuild plugins now use `^1.0.0-0`. Installing a plugin
	together with `@arkenv/core@1.0.0-rc.4` and `@arkenv/standard@1.0.0-rc.4`
	resolves on npm 11. The peers stay optional. The range matches `1.0.0`
	prereleases and stable 1.x below `2.0.0`.
	
	```bash
	npm install @arkenv/nuxt @arkenv/core@1.0.0-rc.4 @arkenv/standard@1.0.0-rc.4
	```
	
	```json
	{
	  "peerDependencies": {
	    "@arkenv/core": "^1.0.0-0",
	    "@arkenv/standard": "^1.0.0-0"
	  },
	  "peerDependenciesMeta": {
	    "@arkenv/core": { "optional": true },
	    "@arkenv/standard": { "optional": true }
	  }
	}
	```

## 1.0.0-rc.4

### Major Changes

- #### Remove the public `standard` option from `withArkEnv` _[`#2013`](https://github.com/yamcodes/arkenv/pull/2013) [`db358fe`](https://github.com/yamcodes/arkenv/commit/db358fe7bbcf229b3d2d887b442ea1f0d7ceb21e) [@yamcodes](https://github.com/yamcodes)_

	
	`withArkEnv` from `@arkenv/nextjs/config` no longer accepts `{ standard }`. Standard Schema codegen is selected by importing `withArkEnv` from `@arkenv/nextjs/standard/config`. That entry still forces generated `env.gen.ts` to import `@arkenv/nextjs/standard`.
	
	```ts
	import { withArkEnv } from "@arkenv/nextjs/standard/config";
	
	export default withArkEnv(nextConfig);
	```
	
	**BREAKING CHANGE**: `withArkEnv` no longer accepts `{ standard }`. Select Standard Schema codegen by importing from `@arkenv/nextjs/standard/config`.
- #### Remove the client/server key extractors _[`#2022`](https://github.com/yamcodes/arkenv/pull/2022) [`6370d28`](https://github.com/yamcodes/arkenv/commit/6370d289d2a657e7f45c368c3f09e0cba1143b3c) [@yamcodes](https://github.com/yamcodes)_

	
	`extractClientKeys` and `extractServerKeys` are no longer exported from `@arkenv/build`. `@arkenv/nextjs/config` and `@arkenv/nuxt` (including `@arkenv/nuxt/standard/config`) no longer re-export them. Flat-schema keys still come from `extractKeys` and `classifyEnvKeys`.
	
	**BREAKING CHANGE**: Those helpers scanned a schema file for an `arkenv()` block and returned its keys. Classify a flat `arkenv()` call instead.
	
	```ts
	import { classifyEnvKeys } from "@arkenv/build";
	
	const { clientKeys, serverKeys } = classifyEnvKeys(source, ["NEXT_PUBLIC_"]);
	```

### Minor Changes

- #### Add a `react-server` condition to `@arkenv/nextjs/standard` _[`#2028`](https://github.com/yamcodes/arkenv/pull/2028) [`81785c4`](https://github.com/yamcodes/arkenv/commit/81785c4a4fd30f14a53a17e99db748cca8073020) [@yamcodes](https://github.com/yamcodes)_

	
	Server Components and Route Handlers can read server-only keys such as `DATABASE_URL` from `@arkenv/nextjs/standard`. Client Components and SSR still see public keys only. Reading a server-only key on the client throws.
	
	```ts
	import arkenv from "@arkenv/nextjs/standard";
	import * as z from "zod";
	
	export const env = arkenv({
	  DATABASE_URL: z.url(),
	  NEXT_PUBLIC_API_URL: z.url(),
	});
	```

### Patch Changes

<details><summary>Updated 3 dependencies</summary>

<small>

[`6370d28`](https://github.com/yamcodes/arkenv/commit/6370d289d2a657e7f45c368c3f09e0cba1143b3c) [`3a7b92f`](https://github.com/yamcodes/arkenv/commit/3a7b92f1ff6f078f3a197d32bed277232d1db7c2)

</small>

- `@arkenv/build@1.0.0-rc.4`
- `@arkenv/standard@1.0.0-rc.4`
- `@arkenv/core@1.0.0-rc.4`

</details>

## 1.0.0-rc.3

### Major Changes

- #### Remove the SharedSchema key extractors _[`#2011`](https://github.com/yamcodes/arkenv/pull/2011) [`9483c3c`](https://github.com/yamcodes/arkenv/commit/9483c3c31691dca544ac975c0dfcd9ec3d7b938e) [@yamcodes](https://github.com/yamcodes)_

	
	`extractSharedKeys` and `extractSharedBlock` are no longer exported from `@arkenv/build`. `@arkenv/nextjs/config` and `@arkenv/nuxt` (including `@arkenv/nuxt/standard/config`) no longer re-export `extractSharedKeys`. Shared keys in a flat `arkenv()` call still come from `extractKeys` and `classifyEnvKeys`.
	
	**BREAKING CHANGE**: Those helpers scanned source for a `SharedSchema = { ... }` assignment. Classify a flat `arkenv()` call instead.
	
	```ts
	import { classifyEnvKeys } from "@arkenv/build";
	
	const { sharedKeys } = classifyEnvKeys(source, ["NEXT_PUBLIC_"]);
	```

### Patch Changes

<details><summary>Updated 3 dependencies</summary>

<small>

[`87f3743`](https://github.com/yamcodes/arkenv/commit/87f3743bf7da164476bc27c50d5090e5759093df) [`9483c3c`](https://github.com/yamcodes/arkenv/commit/9483c3c31691dca544ac975c0dfcd9ec3d7b938e) [`089ef43`](https://github.com/yamcodes/arkenv/commit/089ef436d3e007fa636e3948734d3911b1065758)

</small>

- `@arkenv/build@1.0.0-rc.3`
- `@arkenv/core@1.0.0-rc.3`
- `@arkenv/standard@1.0.0-rc.3`

</details>

## 1.0.0-rc.2

### Major Changes

- #### Remove `ArkEnvScript` and `globalThis.__arkenv_env__` _[`#1930`](https://github.com/yamcodes/arkenv/pull/1930) [`46e140f`](https://github.com/yamcodes/arkenv/commit/46e140fe067bdcab5eda5b0d772a66f376568e36) [@yamcodes](https://github.com/yamcodes)_

	
	`<ArkEnvScript />` is no longer exported. Codegen `runtimeEnv` no longer
	reads `globalThis.__arkenv_env__`; client public values follow Next.js
	build-time inlining of `process.env.NEXT_PUBLIC_*`.
	
	**BREAKING CHANGE**: Delete any `<ArkEnvScript />` usage from your root
	layout. Rebuild (or retag) images when public client values change. For
	runtime public-env injection without a rebuild, use a dedicated
	ecosystem tool such as `next-runtime-env`, or keep dynamic public config
	on the server and pass it as props. See the Next.js and Docker guide.
- #### Remove nested bag API and expose/shared aliases _[`#1929`](https://github.com/yamcodes/arkenv/pull/1929) [`0d2f24b`](https://github.com/yamcodes/arkenv/commit/0d2f24b36a8a88af8bf1dad9ec80cbd1165551e8) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/nextjs` and `@arkenv/nuxt` no longer accept nested
	`arkenv({ server, client, shared, runtimeEnv })`. Flat
	`arkenv(schema, { exposeToClient, runtimeEnv })` is the only call
	shape. Option aliases `expose` and `shared` are gone — use
	`exposeToClient` only. Static key extraction in `@arkenv/build` (and
	Next codegen) rejects nested schema source with the same migration
	error.
	
	```ts
	import arkenv from "@arkenv/nextjs";
	
	export const env = arkenv(
	  {
	    DATABASE_URL: "string",
	    NEXT_PUBLIC_API_URL: "string",
	    NODE_ENV: "string",
	  },
	  {
	    runtimeEnv: {
	      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
	      NODE_ENV: process.env.NODE_ENV,
	    },
	  },
	);
	```
	
	**BREAKING CHANGE**: Nested bags and `expose` / `shared` aliases were
	removed.
	
	```diff
	- arkenv({ server: {…}, client: {…}, shared: {…}, runtimeEnv: {…} })
	- arkenv(schema, { expose: ["KEY"] })
	+ arkenv(schema, { exposeToClient: ["KEY"], runtimeEnv: {…} })
	```

### Patch Changes

- #### Widen the React peer dependency range _[`#1877`](https://github.com/yamcodes/arkenv/pull/1877) [`c18c102`](https://github.com/yamcodes/arkenv/commit/c18c10271b3fe731fd008100e173835b39df58c3) [@yamcodes](https://github.com/yamcodes)_

	
	Allow `@arkenv/nextjs` to work with React 18.2.0 and later in the React 18 line,
	as well as every React 19 release, instead of requiring React 19.2.5. Install it
	alongside a supported React version, such as `pnpm add @arkenv/nextjs react@^18.2.0`.
<details><summary>Updated 3 dependencies</summary>

<small>

[`7684644`](https://github.com/yamcodes/arkenv/commit/76846449b8a634e24b59a6126958b2826cf975ef) [`0d2f24b`](https://github.com/yamcodes/arkenv/commit/0d2f24b36a8a88af8bf1dad9ec80cbd1165551e8) [`ed09bb0`](https://github.com/yamcodes/arkenv/commit/ed09bb05c27b5409a49430c0f2897b28fe26484d) [`f71bee1`](https://github.com/yamcodes/arkenv/commit/f71bee184ed2f2abfbc69a514a551310d14b3ca5) [`2fd0f33`](https://github.com/yamcodes/arkenv/commit/2fd0f335835f3c0918da7b547b6a43fed3dfa3d7)

</small>

- `@arkenv/core@1.0.0-rc.2`
- `@arkenv/standard@1.0.0-rc.2`
- `@arkenv/build@1.0.0-rc.2`

</details>

## 1.0.0-rc.1

### Patch Changes

- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).
<details><summary>Updated 3 dependencies</summary>

<small>

[`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738)

</small>

- `@arkenv/core@1.0.0-rc.1`
- `@arkenv/standard@1.0.0-rc.1`
- `@arkenv/build@1.0.0-rc.1`

</details>

## 1.0.0-alpha.17

### Major Changes

- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.

### Patch Changes

<details><summary>Updated 3 dependencies</summary>

<small>

[`fae7ca1`](https://github.com/yamcodes/arkenv/commit/fae7ca110e92aa0d74537ca8bb35667df8f186bf) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df)

</small>

- `@arkenv/core@1.0.0-alpha.10`
- `@arkenv/standard@1.0.0-alpha.10`
- `@arkenv/build@1.0.0-alpha.7`

</details>

## 1.0.0-alpha.16

### Patch Changes

- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.
<details><summary>Updated 3 dependencies</summary>

<small>

[`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede)

</small>

- `@arkenv/core@1.0.0-alpha.9`
- `@arkenv/standard@1.0.0-alpha.9`
- `@arkenv/build@1.0.0-alpha.6`

</details>

## 1.0.0-alpha.15

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`e2e01f7`](https://github.com/yamcodes/arkenv/commit/e2e01f7edada5b3cbab3ff0479f3cdc2266dea5f)

</small>

- `@arkenv/build@1.0.0-alpha.5`

</details>

## 1.0.0-alpha.14

### Major Changes

- #### Remove the dedicated strict layout engine _[`#1703`](https://github.com/yamcodes/arkenv/pull/1703) [`dd2b9bd`](https://github.com/yamcodes/arkenv/commit/dd2b9bd3419a14eac38c5a4b1d65932e29693b9e) [@yamcodes](https://github.com/yamcodes)_

	
	Flat `env.ts` is now the only first-class path ([ADR 0020](https://github.com/yamcodes/arkenv/blob/v1/docs/adr/0020-strict-layout-complexity-budget.md)). Scaffolding no longer asks for layout; `--strict` / `--simple` are unknown arguments. `resolveLayout` no longer auto-detects `env/client.ts` + `env/server.ts`, and `package.json` `"arkenv.layout"` is gone. `@arkenv/nextjs` and `@arkenv/nuxt` no longer export `/client`, `/server`, or Standard Schema twins; auto-extend (`#arkenv/client-env`) and Vite/Bun/Nuxt compile-time server-schema import blockers are removed. Presets target a single flat schema file (no `:client` / `:server` markers).
	
	Name/type isolation is a documented two-module recipe: two imports, optional `extends: [clientEnv]`. On Next, the server module can use `@arkenv/core` plus optional `import "server-only"`. On Nuxt, never import the server module from client code. Flat-layout value safety (prefixes, proxy, client transform, Next conditional exports on the single `env.ts`) is unchanged.
	
	**BREAKING CHANGE:** Remove first-class strict layout.
	
	Migration for prior `--strict` users:
	
	```ts
	// client module — withArkEnv / plugin schemaPath points here
	import arkenv from "@/.arkenv";
	
	export const env = arkenv({
	  NEXT_PUBLIC_API_URL: "string",
	});
	```
	
	```ts
	// server module
	import "server-only"; // optional; Next’s package, not ArkEnv’s
	import arkenv from "@arkenv/core";
	import { env as clientEnv } from "./client";
	
	export const env = arkenv(
	  {
	    DATABASE_URL: "string",
	  },
	  {
	    extends: [clientEnv],
	  },
	);
	```
	
	See [Client vs server](https://arkenv.js.org/docs/validating-your-environment/client-vs-server) and the alpha hard-cut section in [Migrating to v1](https://arkenv.js.org/docs/guides/migrating-to-v1).

### Patch Changes

<details><summary>Updated 3 dependencies</summary>

<small>

[`dcabf1f`](https://github.com/yamcodes/arkenv/commit/dcabf1fce08367529cb9a3de3101f0e6b2209901) [`61c79f6`](https://github.com/yamcodes/arkenv/commit/61c79f6846a4accff8985733884a271b69466436) [`dd2b9bd`](https://github.com/yamcodes/arkenv/commit/dd2b9bd3419a14eac38c5a4b1d65932e29693b9e)

</small>

- `@arkenv/core@1.0.0-alpha.8`
- `@arkenv/standard@1.0.0-alpha.8`
- `@arkenv/build@1.0.0-alpha.4`

</details>

## 1.0.0-alpha.13

### Patch Changes

- #### Align Next.js onboarding with `@/.arkenv` _[`#1639`](https://github.com/yamcodes/arkenv/pull/1639) [`cc87d51`](https://github.com/yamcodes/arkenv/commit/cc87d51a69d54e43d4c1a11759d78fb97031234f) [@yamcodes](https://github.com/yamcodes)_

  `arkenv init` now scaffolds Next.js schemas that import the codegen factory from `@/.arkenv`, writes that factory to `.arkenv/env.gen.ts`, gitignores `.arkenv/`, and maps the specifier in `tsconfig.json`. Docs, READMEs, and examples match that path instead of `./generated/env.gen`.

  ```ts
  import arkenv from "@/.arkenv";

  export const env = arkenv({
    DATABASE_URL: "string",
    NEXT_PUBLIC_API_URL: "string",
  });
  ```

  Existing `outputPath` overrides still work. Keep importing `@/.arkenv`. `withArkEnv` aliases the specifier for bundlers, and codegen keeps `.arkenv/index.ts` re-exporting the file so `tsc --noEmit` resolves it too.

<details><summary>Updated 2 dependencies</summary>

<small>

[`01a028d`](https://github.com/yamcodes/arkenv/commit/01a028def38f5e440329f7eeef03773d4a76c46a) [`ba9f903`](https://github.com/yamcodes/arkenv/commit/ba9f9030e8291a3bc315b164012eb825693e22ba)

</small>

- `@arkenv/core@1.0.0-alpha.7`
- `@arkenv/standard@1.0.0-alpha.7`

</details>

## 1.0.0-alpha.12

### Minor Changes

- #### Support function-form `next.config` in `withArkEnv` _[`#1621`](https://github.com/yamcodes/arkenv/pull/1621) [`f079663`](https://github.com/yamcodes/arkenv/commit/f0796639c910ad6bce472b9311bd8f9d13ac93aa) [@yamcodes](https://github.com/yamcodes)_

  `withArkEnv` now accepts Next.js function-form configs (sync or async). The wrapper awaits the user's factory with the `phase` and context Next.js provides, then applies strict-layout and `.arkenv/` aliases to the resolved object.

  ```ts
  import { withArkEnv } from "@arkenv/nextjs/config";

  export default withArkEnv(async (phase, { defaultConfig }) => ({
    ...defaultConfig,
    reactStrictMode: phase !== "phase-test",
  }));
  ```

### Patch Changes

<details><summary>Updated 2 dependencies</summary>

<small>

[`a735e9a`](https://github.com/yamcodes/arkenv/commit/a735e9a7531e3d9fbf6013f1dd814c33b2c9c47a) [`6d2e3c7`](https://github.com/yamcodes/arkenv/commit/6d2e3c740f4db54767987973d946ddcbd04fe22f)

</small>

- `@arkenv/core@1.0.0-alpha.6`
- `@arkenv/standard@1.0.0-alpha.6`

</details>

## 1.0.0-alpha.11

### Minor Changes

- #### Auto-extend client env in Next.js strict layout _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  `@arkenv/nextjs/server` (and the Standard Schema server entry) now merges the client env automatically in strict layout when `extends` is omitted. `withArkEnv` registers a `#arkenv/client-env` alias (webpack + Turbopack) pointing at your `env/client.ts`.

  ```ts
  import arkenv from "@arkenv/nextjs/server";

  export const env = arkenv({
    DATABASE_URL: "string",
  });
  ```

  Pass an explicit `extends` list (including `extends: []`) to opt out. Flat/simple layout is unchanged. CLI strict scaffolds and docs match the simplified server template.

### Patch Changes

- #### Clarify the error when client code reads a server-only env var _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  If a Client Component (or browser bundle) reads a server-only key, the overlay now says:

  ```txt
  Error: Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)
  ```

<details><summary>Updated 3 dependencies</summary>

<small>

[`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2)

</small>

- `@arkenv/build@0.1.0-alpha.3`
- `@arkenv/core@1.0.0-alpha.5`
- `@arkenv/standard@1.0.0-alpha.5`

</details>

## 1.0.0-alpha.10

### Major Changes

- #### Stop re-exporting `type` and `Infer` from framework integrations _[`#1594`](https://github.com/yamcodes/arkenv/pull/1594) [`9ab8f48`](https://github.com/yamcodes/arkenv/commit/9ab8f483da826de0eeb034692265efaa138b3d3f) [@yamcodes](https://github.com/yamcodes)_

  Removed redundant `type` and `Infer` re-exports from `@arkenv/nextjs` (root, `/client`, `/server`, `/react-server`) and `@arkenv/nuxt` (root). Next.js codegen templates (`env.gen.ts`) also stopped emitting `export { type }`.

  Schema definition helpers (`type`, `Infer`) are now imported directly from `@arkenv/core`:

  ```ts
  // Before
  import { type, Infer } from "@arkenv/nextjs";
  // or
  import { type } from "@arkenv/nextjs/client";

  // After
  import { type, type Infer } from "@arkenv/core";
  ```

  **BREAKING CHANGE:** Removed `type` and `Infer` re-exports from `@arkenv/nextjs` and `@arkenv/nuxt`. Import schema helpers directly from `@arkenv/core`.

## 1.0.0-alpha.9

### Patch Changes

- #### Align missing-schema errors with short, actionable host guidance _[`#1488`](https://github.com/yamcodes/arkenv/pull/1488) [`9d5bdbb`](https://github.com/yamcodes/arkenv/commit/9d5bdbbeaf2fdddf69f5bcc47a7d79b15a51ece3) [@yamcodes](https://github.com/yamcodes)_

  Point missing-schema errors at checked paths / `schemaPath` and `arkenv init`, matching the Bun plugin style, without embedding starter `env.ts` modules.

- #### Make missing-schema errors short and actionable across hosts _[`#1495`](https://github.com/yamcodes/arkenv/pull/1495) [`3785c6b`](https://github.com/yamcodes/arkenv/commit/3785c6bfa27888a669900045b5b326e7baa1558b) [@yamcodes](https://github.com/yamcodes)_

  When a host cannot find an env schema, throw a consistent message that names the expected path / `schemaPath` and points to `npx arkenv@latest init`, without embedding a starter `env.ts` module.

  Example:

  ```text
  [ArkEnv] Could not find schema file at src/env.ts or env.ts. Please specify 'schemaPath' in ArkEnv options (or run `npx arkenv@latest init`).
  ```

- #### Make `env/internal/shared.ts` optional in strict layout _[`#1505`](https://github.com/yamcodes/arkenv/pull/1505) [`9bfe1c4`](https://github.com/yamcodes/arkenv/commit/9bfe1c4a6e278966ff2c0b2219d95e319888fb98) [@yamcodes](https://github.com/yamcodes)_

  Strict layout now works with just `client.ts` and `server.ts`. Omit `internal/shared.ts` when you have nothing to share — shared keys are treated as empty.

  ```ts
  // env/client.ts + env/server.ts alone is enough
  export default withArkEnv(nextConfig, {
    layout: "strict",
  });
  ```

  The CLI still scaffolds `shared.ts` by default for convenience.

<details><summary>Updated 1 dependency</summary>

<small>

[`3785c6b`](https://github.com/yamcodes/arkenv/commit/3785c6bfa27888a669900045b5b326e7baa1558b) [`9bfe1c4`](https://github.com/yamcodes/arkenv/commit/9bfe1c4a6e278966ff2c0b2219d95e319888fb98)

</small>

- `@arkenv/build@0.0.2-alpha.2`

</details>

## 1.0.0-alpha.8

### Patch Changes

- #### Improve npm keywords across published packages for discoverability _[`#1387`](https://github.com/yamcodes/arkenv/pull/1387) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [@yamcodes](https://github.com/yamcodes)_

  Clean up and extend the `keywords` field of every published package so npm search, aggregators, and LLM-powered package discovery surface ArkEnv for the terms users actually search for.

  - Remove the misleading `pnpm` keyword from `@arkenv/core` and `@arkenv/standard`, and give every env-related package a shared baseline (`env`, `environment-variables`, `dotenv`, `config`, `validation`, `typesafe`, `standard-schema`) alongside their integration-specific terms.
  - Keep validator-specific terms where they belong: `arktype` on `@arkenv/core`, and `zod` + `valibot` on `@arkenv/standard`.
  - Deduplicate the repeated `arkenv` keyword in `@arkenv/vite-plugin`.
  - Extend the `arkenv` CLI keywords with `create`, `generator`, `env`, `environment-variables`, and `config`.
  - Add a keyword set to `@arkenv/fumadocs-ui`, which previously had none.

<details><summary>Updated 2 dependencies</summary>

<small>

[`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7)

</small>

- `@arkenv/core@1.0.0-alpha.4`
- `@arkenv/standard@1.0.0-alpha.4`

</details>

## 1.0.0-alpha.7

### Minor Changes

- #### Add configurable build logging to framework integrations _[`#1312`](https://github.com/yamcodes/arkenv/pull/1312) [`a16e2ec`](https://github.com/yamcodes/arkenv/commit/a16e2eca0a263c2bb9006c0d869ee20608a16ccb) [@yamcodes](https://github.com/yamcodes)_

  Add optional `logger` and `logLevel` to Next.js, Nuxt, Vite, and Bun integrations. Set `ARKENV_LOG_LEVEL` when no custom logger is provided.

  ```ts
  import { withArkEnv } from "@arkenv/nextjs/config";

  export default withArkEnv(nextConfig, {
    logLevel: "warn",
  });
  ```

  ```ts
  import arkenv from "@arkenv/vite-plugin";

  export default defineConfig({
    plugins: [arkenv(Env, { logLevel: "silent" })],
  });
  ```

  ```ts
  import arkenv from "@arkenv/bun-plugin";

  await Bun.build({
    plugins: [arkenv(Env, { logLevel: "warn" })],
  });
  ```

  Note: `@arkenv/build` is an internal package; consumers should configure logging via the framework integrations rather than importing internal helpers.

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`a16e2ec`](https://github.com/yamcodes/arkenv/commit/a16e2eca0a263c2bb9006c0d869ee20608a16ccb)

</small>

- `@arkenv/build@0.0.2-alpha.1`

</details>

## 1.0.0-alpha.6

### Major Changes

- #### Remove framework `/shared` subpath exports _[`#1297`](https://github.com/yamcodes/arkenv/pull/1297) [`68ed78e`](https://github.com/yamcodes/arkenv/commit/68ed78ec8545b9b8bcc0c867033d6fa15b1caff9) [@yamcodes](https://github.com/yamcodes)_

  Drop the `./shared` export from `@arkenv/nextjs` and `@arkenv/nuxt`. Strict-layout internal schema modules should import `type` from `@arkenv/core` instead. `/client` and `/server` subpath exports are unchanged.

  **BREAKING CHANGE:** Remove `@arkenv/nextjs/shared` and `@arkenv/nuxt/shared` subpath exports.

  Migration:

  ```ts
  // Before
  import { type } from "@arkenv/nextjs/shared";

  // After
  import { type } from "@arkenv/core";
  ```

  Import mental model:

  - **Flat layout:** `import arkenv from "@arkenv/nextjs"` (or `@arkenv/nuxt`)
  - **Strict layout:** `@arkenv/nextjs/client` and `@arkenv/nextjs/server` (or Nuxt equivalents)
  - **Internal schema modules:** `import { type } from "@arkenv/core"`

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`90ac1e1`](https://github.com/yamcodes/arkenv/commit/90ac1e180c6c9e43651313f705b354eb9818d0ce)

</small>

- `@arkenv/build@0.0.2-alpha.0`

</details>

## 1.0.0-alpha.5

### Minor Changes

- #### Add flat-layout overload to standard mode integrations _[`#1249`](https://github.com/yamcodes/arkenv/pull/1249) [`a6ed115`](https://github.com/yamcodes/arkenv/commit/a6ed11524629bc1620b364c4cf5931b99820b0b4) [@yamcodes](https://github.com/yamcodes)_

  Introduce flat-layout signature overloads to `@arkenv/nextjs/standard` and `@arkenv/nuxt/standard`, enabling Standard Schema users (e.g., Zod, Valibot) to use the same flat environment structure as the core ArkType mode.

  Usage:

  ```ts
  import arkenv from "@arkenv/nextjs/standard";
  import * as z from "zod";

  export const env = arkenv(
    {
      DATABASE_URL: z.url(),
      NEXT_PUBLIC_API_URL: z.url(),
    },
    {
      runtimeEnv: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
      },
    }
  );
  ```

## 1.0.0-alpha.4

### Major Changes

- #### Split core engine into `@arkenv/core` and `@arkenv/standard` and add standard subpath exports to framework plugins _[`#1225`](https://github.com/yamcodes/arkenv/pull/1225) [`44c840f`](https://github.com/yamcodes/arkenv/commit/44c840ff95931310be965262b0c7c3e94c80f8d8) [@yamcodes](https://github.com/yamcodes)_

  Introduce `@arkenv/standard` as a dependency-free validation engine for Standard Schema validators (e.g., Zod, Valibot), and rename the main `arkenv` package to `@arkenv/core` (with `arktype` as a required peer dependency).

  Framework plugins (`@arkenv/nextjs`, `@arkenv/nuxt`, `@arkenv/vite-plugin`, `@arkenv/bun-plugin`) now export a `/standard` subpath to allow using Standard Schema mode without any dependency on `arktype`.

  Example using `@arkenv/standard`:

  ```ts
  import arkenv from "@arkenv/standard";
  import * as z from "zod";

  export const env = arkenv({
    PORT: z.coerce.number().default(3000),
  });
  ```

  Example of Vite plugin configuration in Standard Mode:

  ```ts
  import arkenv from "@arkenv/vite-plugin/standard";
  import { defineConfig } from "vite";

  export default defineConfig({
    plugins: [arkenv()],
  });
  ```

  **BREAKING CHANGE:** The package `arkenv` has been renamed to `@arkenv/core`. Framework plugins now list `@arkenv/core` and `@arkenv/standard` as optional peer dependencies. You must install either `@arkenv/core` (if using ArkType) or `@arkenv/standard` (if using Standard Schema).

### Patch Changes

<details><summary>Updated 2 dependencies</summary>

<small>

[`44c840f`](https://github.com/yamcodes/arkenv/commit/44c840ff95931310be965262b0c7c3e94c80f8d8)

</small>

- `@arkenv/core@1.0.0-alpha.3`
- `@arkenv/standard@1.0.0-alpha.3`

</details>

## 1.0.0-alpha.3

### Major Changes

- #### Move `arkenv` to peer dependencies in framework plugins _[`#1202`](https://github.com/yamcodes/arkenv/pull/1202) [`763270c`](https://github.com/yamcodes/arkenv/commit/763270c473767c144509fb5628327635274f4611) [@yamcodes](https://github.com/yamcodes)_

  Framework plugins no longer declare `arkenv` as a regular dependency. `arkenv` is now declared as a `peerDependency` with a caret range (`^1.0.0`), ensuring a single shared instance across all plugins and the host application.

  This change prevents duplicate instances of `arkenv` in `node_modules`, which could break ArkType structural typing and schema validation at runtime.

  Plugins affected:

  - `@arkenv/nextjs`
  - `@arkenv/nuxt`
  - `@arkenv/vite-plugin`
  - `@arkenv/bun-plugin`

  Before:

  ```bash
  npm install @arkenv/nextjs
  ```

  After:

  ```bash
  npm install arkenv @arkenv/nextjs
  ```

  **BREAKING CHANGE:** Users must now install `arkenv` alongside the plugin. Previously, `arkenv` was automatically pulled in as a regular dependency.

## 1.0.0-alpha.2

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`427ced6`](https://github.com/yamcodes/arkenv/commit/427ced6bd9af4589c5fd696906bdf712104870bb)

</small>

- `arkenv@1.0.0-alpha.2`

</details>

## 1.0.0-alpha.1

### Major Changes

- #### Rename `createEnv` function to `arkenv` _[`#1203`](https://github.com/yamcodes/arkenv/pull/1203) [`235ad48`](https://github.com/yamcodes/arkenv/commit/235ad482270f2078ed7a166e863edfb6908a8adf) [@yamcodes](https://github.com/yamcodes)_

  **BREAKING CHANGE**: Rename the primary environment variable validation function from `createEnv` to `arkenv` across all packages in the ecosystem, and expose it as both the default export and a named export.

  Update all usages:

  ```ts
  // Before
  import { createEnv } from "arkenv";

  export const env = createEnv({
    NODE_ENV: "'development' | 'production' | 'test'",
  });

  // After
  import arkenv from "arkenv";
  // or: import { arkenv } from "arkenv";

  export const env = arkenv({
    NODE_ENV: "'development' | 'production' | 'test'",
  });
  ```

  Migration Steps:

  - Replace all imports and invocations of `createEnv` with `arkenv`.
  - Update config generators and plugins (Next.js config templates, Vite plugin, Bun plugin) to use `arkenv`.

## 0.1.2

### Patch Changes

- #### Add build-time environment variable validation _[`#1233`](https://github.com/yamcodes/arkenv/pull/1233) [`6386076`](https://github.com/yamcodes/arkenv/commit/63860766932ad9a7fd7e754e52b55faa5ab92f8c) [@yamcodes](https://github.com/yamcodes)_

  Automatically validate all required environment variables at build time (e.g. during `next build`) inside the config plugin. Missing or malformed environment variables will cause the build to fail immediately with a clear, actionable ArkEnv error, preventing runtime failures.

- #### Add `codegen: false` option to `@arkenv/nextjs/config` _[`#1236`](https://github.com/yamcodes/arkenv/pull/1236) [`062034f`](https://github.com/yamcodes/arkenv/commit/062034f17fa63393a2943fa176975e8096be9efd) [@yamcodes](https://github.com/yamcodes)_

  Add a `codegen` option to `withArkEnv` and `setupArkEnv` that disables automatic `env.gen.ts` generation while keeping build-time environment validation active.

  Usage:

  ```ts title="next.config.ts"
  import { withArkEnv } from "@arkenv/nextjs/config";
  import type { NextConfig } from "next";

  const nextConfig: NextConfig = {};
  export default withArkEnv(nextConfig, { codegen: false });
  ```

  When `codegen` is `false`, provide a manual `runtimeEnv` mapping in your schema file. The CLI's `--no-codegen` flag now also skips generating `env.gen.ts` during scaffolding while still wrapping `next.config.ts` with `withArkEnv(nextConfig, { codegen: false })`.

## 0.1.1

### Patch Changes

- #### Add Flat Layout Mode for Next.js integration _[`#1218`](https://github.com/yamcodes/arkenv/pull/1218) [`2343378`](https://github.com/yamcodes/arkenv/commit/234337898e2bca93a3a326a0daaa4d2dd5306b08) [@yamcodes](https://github.com/yamcodes)_

  Introduce a new "Flat" layout mode for `@arkenv/nextjs`. The Flat API allows developers to define a flat schema mapping directly to their `.env` file structure:

  ```ts
  import arkenv from "./generated/env.gen";

  export const env = arkenv(
    {
      DATABASE_URL: "string",
      NEXT_PUBLIC_API_URL: "string",
      NODE_ENV: "'development' | 'production' | 'test' = 'development'",
      CUSTOM_VAR: "string",
    },
    {
      exposeToClient: ["CUSTOM_VAR"],
    }
  );
  ```

  - Automatically expose `NEXT_PUBLIC_` variables and custom keys specified in `options.exposeToClient` to the client.
  - Secure server-only variables at runtime via a Proxy that throws on unauthorized client access.
  - Share `NODE_ENV` implicitly to match [standard Next.js build-time inlining behavior.](https://nextjs.org/docs/app/guides/environment-variables)
  - Rename the configuration `layout` option value from `"simple"` to `"flat"`. `"simple"` is kept as a deprecated runtime alias and will be removed in the next major version.
  - Update CLI scaffolding to generate the Flat layout by default.
  - Update documentation and playground/example apps to use and recommend the Flat layout strategy.

- #### Deprecate Next.js nested layout and add CLI `--flat` flag _[`#1218`](https://github.com/yamcodes/arkenv/pull/1218) [`2343378`](https://github.com/yamcodes/arkenv/commit/234337898e2bca93a3a326a0daaa4d2dd5306b08) [@yamcodes](https://github.com/yamcodes)_

  - Deprecate the legacy nested options overload signature of `createEnv` in `@arkenv/nextjs`.
  - Add a one-time development-only runtime warning nudge when the legacy nested layout format is detected.
  - Add the `--flat` flag to `@arkenv/cli` to scaffold the recommended flat layout for Next.js.
  - **BREAKING CHANGE**: Drop support for the `@arkenv/cli` `--simple` flag on Next.js projects; passing it now hard-fails with an error. Run `npx arkenv init` instead (the flat layout is now the default).
  - Remove the nested layout choice from the Next.js interactive CLI prompt, defaulting to flat.
  - Remove the standalone nested layout documentation page and redirect its URL to the FAQ.
  - Update the documentation to guide users from the legacy nested layout to the recommended flat layout.

- #### Add standalone setup API and dynamic client environment variables support _[`#1218`](https://github.com/yamcodes/arkenv/pull/1218) [`2343378`](https://github.com/yamcodes/arkenv/commit/234337898e2bca93a3a326a0daaa4d2dd5306b08) [@yamcodes](https://github.com/yamcodes)_

  Improve the Next.js developer experience with the following enhancements:

  - Expose `setupArkEnv` from `@arkenv/nextjs/config` as a non-wrapping alternative to `withArkEnv`. Use it directly when you are already juggling multiple config wrappers and want to avoid another `withX(...)` layer.
  - Remove the `@arkenv/nextjs/register` side-effect import; use `withArkEnv` for the idiomatic wrapper path or `setupArkEnv` for the non-wrapping path.
  - Support runtime-injectable client-side variables via a new `<ArkEnvScript />` component, enabling containerized deployments to configure public client-side variables dynamically without rebuilds.
  - Fix typesafety for the flat layout so that `env` returns a strongly-typed schema (rather than resolving to `any`) and server-side variables can be accessed in server components without TypeScript compile errors.

  Usage:

  ```ts
  // next.config.ts
  import { withArkEnv } from "@arkenv/nextjs/config";
  import type { NextConfig } from "next";

  const nextConfig: NextConfig = {};
  export default withArkEnv(nextConfig);
  ```

  ```tsx
  // app/layout.tsx
  import { ArkEnvScript } from "@arkenv/nextjs";

  export default function RootLayout({ children }) {
    return (
      <html lang="en">
        <body>
          <ArkEnvScript />
          {children}
        </body>
      </html>
    );
  }
  ```

## 0.1.0

### Minor Changes

- #### Enforce strict intersection typing on `runtimeEnv` and reject legacy configs _[`#1206`](https://github.com/yamcodes/arkenv/pull/1206) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1) [@yamcodes](https://github.com/yamcodes)_

  Restored strict intersection types (`Record<RequiredKeys, unknown> & Record<string, unknown>`) on the Next.js `createEnv` adapter to guarantee compile-time enforcement of required schema keys. Additionally, narrowed the accepted `runtimeEnv` record value type to `string | undefined` to actively reject invalid configurations.

  **BREAKING CHANGE**: If you were using the legacy Next.js `env` object configuration (e.g., passing a nested object to `runtimeEnv`), or if you were failing to explicitly map all required keys into `runtimeEnv`, your build will now fail with a TypeScript error. You must explicitly map all variables referenced in your schema as `string | undefined`.

  Usage:

  ```ts
  import { createEnv } from "@arkenv/nextjs";

  export const env = createEnv({
    client: { NEXT_PUBLIC_API: "string" },
    runtimeEnv: {
      // TypeScript will error if NEXT_PUBLIC_API is missing,
      // and will also error if you try to pass an object or array.
      NEXT_PUBLIC_API: process.env.NEXT_PUBLIC_API,
    },
  });
  ```

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`235ad48`](https://github.com/yamcodes/arkenv/commit/235ad482270f2078ed7a166e863edfb6908a8adf)

</small>

- `arkenv@1.0.0-alpha.1`

</details>

## 1.0.0-alpha.0

### Major Changes

- #### Initialize v1.0.0-alpha pre-releases _[`#1165`](https://github.com/yamcodes/arkenv/pull/1165) [`0e86f0d`](https://github.com/yamcodes/arkenv/commit/0e86f0d511b4f9e647da0123025f45687d89a4ed) [@yamcodes](https://github.com/yamcodes)_

  Start the pre-release track for the official v1.0.0 release.

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`0e86f0d`](https://github.com/yamcodes/arkenv/commit/0e86f0d511b4f9e647da0123025f45687d89a4ed) [`b666698`](https://github.com/yamcodes/arkenv/commit/b66669888cf2f8c756cce12fd6210c492146cd87)

</small>

- `arkenv@1.0.0-alpha.0`

</details>

## 0.1.0

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`a3e32db`](https://github.com/yamcodes/arkenv/commit/a3e32db63b0b694e11487950507c06fa7b1466b0) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1)

</small>

- `arkenv@0.12.2`

</details>

## 0.0.9

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`3bfbcb7`](https://github.com/yamcodes/arkenv/commit/3bfbcb7ee48439f0cfa71cc2f23c9555660cd905)

</small>

- `arkenv@0.12.1`

</details>

## 0.0.8

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`88b0eee`](https://github.com/yamcodes/arkenv/commit/88b0eee7a87ffaf249d69035a747f1bb55f7079b)

</small>

- `arkenv@0.12.0`

</details>

## 0.0.7

### Patch Changes

- #### Fix development watcher memory and file descriptor leak _[`#1136`](https://github.com/yamcodes/arkenv/pull/1136) [`593509a`](https://github.com/yamcodes/arkenv/commit/593509a471c51b452477b0abb92053819333e91e) [@yamcodes](https://github.com/yamcodes)_

  Store the active `chokidar` watcher instance on `globalThis.__arkenv_watcher__` and close it when configuring a new watcher instance.

- #### Remove `@deprecated` JSDoc tag from `createEnv` and `arkenv` in the main and react-server entries _[`#1139`](https://github.com/yamcodes/arkenv/pull/1139) [`fae4c1f`](https://github.com/yamcodes/arkenv/commit/fae4c1fb911a59bbb2e5d43f58961ba84c6623a8) [@yamcodes](https://github.com/yamcodes)_

  Avoid warning users when they call `createEnv` manually without using the codegen workflow.

## 0.0.6

### Patch Changes

- #### Fix env.gen import path in strict layout and export default alias _[`#1121`](https://github.com/yamcodes/arkenv/pull/1121) [`e75194e`](https://github.com/yamcodes/arkenv/commit/e75194e8883abea2ca2dd1b598b880977052d14f) [@yamcodes](https://github.com/yamcodes)_

  Correct the hardcoded import path to generated factory in Next.js 3-file strict mode client template. Also export `createEnv` as default export (aliased as `arkenv`) in the generated `env.gen.ts` file.

## 0.0.5

### Patch Changes

- #### Generate tailored `createEnv` factory in Next.js strict layout _[`#1116`](https://github.com/yamcodes/arkenv/pull/1116) [`b62ebbd`](https://github.com/yamcodes/arkenv/commit/b62ebbd316db239295884a32348d1a496e8cd49b) [@yamcodes](https://github.com/yamcodes)_

  Generate a tailored `createEnv` factory helper in `env.gen.ts` when using the strict split-schema layout (instead of exporting a raw `runtimeEnv` object).

  This eliminates the need to manually declare or reference the `runtimeEnv` object inside the client schema `client.ts` file, aligning it closer to the core `arkenv` experience of simply calling `createEnv(schema, options)`.

  Example usage in `client.ts`:

  ```ts
  import { createEnv } from "./generated/env.gen";
  import { SharedSchema } from "./internal/shared";

  export const env = createEnv(
    {
      NEXT_PUBLIC_API_URL: "string",
    },
    {
      extends: [SharedSchema],
    }
  );
  ```

- #### Support split schema layout in Next.js config wrapper _[`#1116`](https://github.com/yamcodes/arkenv/pull/1116) [`b62ebbd`](https://github.com/yamcodes/arkenv/commit/b62ebbd316db239295884a32348d1a496e8cd49b) [@yamcodes](https://github.com/yamcodes)_

  Add support for the strict split schema layout in the Next.js `withArkEnv` configuration wrapper and update CLI scaffolding instructions:

  - Add a `layout` option (`"simple" | "strict"`) to `withArkEnv` configuration, which defaults to auto-detecting the strict layout if split files (`env/internal/shared.ts`, `env/client.ts`, `env/server.ts`) exist.
  - Implement key extraction from strict client and shared schema files.
  - Update CLI next-steps messages to include `withArkEnv` wrapping instructions for strict layout nextjs projects.

## 0.0.4

### Patch Changes

- #### Implement Next.js separate files mode, shared entry point, and native extends API _[`#1084`](https://github.com/yamcodes/arkenv/pull/1084) [`d921785`](https://github.com/yamcodes/arkenv/commit/d92178567ed4cdd5227cc107bf98d148e5fae0c1) [@yamcodes](https://github.com/yamcodes)_

  Introduce dedicated entry points for `@arkenv/nextjs/server`, `@arkenv/nextjs/client`, and `@arkenv/nextjs/shared` to prevent metadata leakage and support compile-time bundler-enforced isolation. Add a native `extends` API to merge validated outputs of extended proxies while maintaining proxy-level protections.

  Also update the CLI `init` wizard to support interactive layout selection (Strict 3-file vs Simple 1-file) and `--strict` / `--simple` flags to bypass interactive selection.

  Example server usage:

  ```ts
  import { createEnv } from "@arkenv/nextjs/server";
  import { env as clientEnv } from "./env.client";

  export const env = createEnv(
    { DATABASE_URL: "string" },
    { extends: [clientEnv] }
  );
  ```

  Example client usage:

  ```ts
  import { createEnv } from "@arkenv/nextjs/client";

  export const env = createEnv(
    { NEXT_PUBLIC_API_URL: "string" },
    {
      runtimeEnv: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
      },
    }
  );
  ```

- #### Add `withArkEnv` configuration helper for Next.js _[`#1092`](https://github.com/yamcodes/arkenv/pull/1092) [`c6c30ab`](https://github.com/yamcodes/arkenv/commit/c6c30abbc1df4bb74b2ab5c6f689fcae557ffb05) [@yamcodes](https://github.com/yamcodes)_

  Add a Next.js configuration wrapper in `@arkenv/nextjs/config` that automates client-side and shared environment variable destructuring in the `runtimeEnv` block:

  ```typescript
  // next.config.ts
  import { withArkEnv } from "@arkenv/nextjs/config";
  import type { NextConfig } from "next";

  const nextConfig: NextConfig = {
    reactStrictMode: true,
  };

  export default withArkEnv(nextConfig);
  ```

  Key features:

  - **Zero-Boilerplate Destructuring**: Statically extract `client` and `shared` keys from your `env.ts` schema and generate a tailored `createEnv` factory in `generated/env.gen.ts` that pre-fills the `runtimeEnv` block.
  - **Development Watcher**: Automatically start a lightweight file watcher in development mode to regenerate `generated/env.gen.ts` on the fly when `env.ts` changes.
  - **Customizable Output**: Support custom schema and output paths, enabling developers to write generated files to a dedicated folder (e.g., `src/generated/env.gen.ts`).
  - **Deprecate Direct Exports**: Mark direct `createEnv` and default `arkenv` exports from the main and `react-server` entry points as deprecated to steer developers toward the new codegen workflow.

  Example usage in `env.ts`:

  ```typescript
  // env.ts
  import { createEnv } from "./generated/env.gen";

  export const env = createEnv({
    client: {
      NEXT_PUBLIC_API_URL: "string",
    },
    shared: {
      NODE_ENV: "string",
    },
  });
  ```

<details><summary>Updated 1 dependency</summary>

<small>

[`c6c30ab`](https://github.com/yamcodes/arkenv/commit/c6c30abbc1df4bb74b2ab5c6f689fcae557ffb05)

</small>

- `arkenv@0.11.1`

</details>

## 0.0.3

### Patch changes

- #### Fix Next.js schema string autocomplete _[`#1079`](https://github.com/yamcodes/arkenv/pull/1079) [`bbab725`](https://github.com/yamcodes/arkenv/commit/bbab725cc4817053fb0bfb693deaadee4a5f1519) [@pullfrog](https://github.com/apps/pullfrog)_

  Provide ArkType DSL contextual typing for `server`, `client`, and `shared` schema values.

## 0.0.2

### Patch changes

- #### Fix client variable type inference _[`3531758`](https://github.com/yamcodes/arkenv/commit/3531758d720c465693299bca850c7e2ce2213fcf) [@yamcodes](https://github.com/yamcodes)_

  Client environment variables now correctly infer their validated type instead of resolving to `never` for non-`NEXT_PUBLIC_` keys.

  ```ts
  const env = createEnv({
    client: {
      NEXT_PUBLIC_API_URL: "string",
    },
    runtimeEnv: {
      NEXT_PUBLIC_API_URL: "https://api.example.com",
    },
  });

  env.NEXT_PUBLIC_API_URL; // previously `never`, now `string`
  ```

## 0.0.1

### Patch changes

- #### Initial release _[`#1067`](https://github.com/yamcodes/arkenv/pull/1067) [`a0a4cff`](https://github.com/yamcodes/arkenv/commit/a0a4cffbbbf5706bd8035d842975dde446ebb147) [@yamcodes](https://github.com/yamcodes)_
