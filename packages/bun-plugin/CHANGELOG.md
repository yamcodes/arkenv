# @arkenv/bun-plugin

## 1.0.0

### Major Changes

- #### Export only `arkenvPlugin` from the Bun plugin _[`#2015`](https://github.com/yamcodes/arkenv/pull/2015) [`7417dd7`](https://github.com/yamcodes/arkenv/commit/7417dd7201c42e2cc987cb26c1763d7cbb9a56a2) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/bun-plugin` and `@arkenv/bun-plugin/standard` now export `arkenvPlugin` as the default and the only named export. The `arkenvBunPlugin` and `hybrid` aliases have been removed. `arkenvPlugin` is still both a factory and a plugin object with `name`, `target`, and `setup`.
	
	```ts
	import arkenvPlugin from "@arkenv/bun-plugin";
	
	await Bun.build({
	  plugins: [arkenvPlugin],
	});
	```
	
	**BREAKING CHANGE**: `arkenvBunPlugin` and `hybrid` are no longer exported. Use `arkenvPlugin` instead.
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
- #### Reject runtime options on bundler plugins _[`#2012`](https://github.com/yamcodes/arkenv/pull/2012) [`87f3743`](https://github.com/yamcodes/arkenv/commit/87f3743bf7da164476bc27c50d5090e5759093df) [@yamcodes](https://github.com/yamcodes)_

	
	Vite, Bun, and Rsbuild plugins now accept only `schemaPath`, `clientPrefix`, `logger`, and `logLevel`. The build validates the environment loaded for that compile. Variables already set on `process.env` win over env files.
	
	```ts
	import { arkenvPlugin } from "@arkenv/vite-plugin";
	
	export default {
	  plugins: [arkenvPlugin({ schemaPath: "src/env.ts" })],
	};
	```
	
	Set `env`, `coerce`, `onUndeclaredKey`, `arrayFormat`, `emptyAsUndefined`, `debugSecrets`, and `toJsonSchema` on `arkenv()` in `env.ts`. The plugin rejects those keys.
	
	```ts
	import arkenv from "@arkenv/core";
	
	export const env = arkenv(
	  { PORT: "number" },
	  { coerce: true, onUndeclaredKey: "reject" },
	);
	```
	
	**BREAKING CHANGE**: Plugin option types no longer include runtime `arkenv()` fields, including `env`. Passing them now throws.
	
	```diff
	- arkenvPlugin({ env: { PORT: "3000" }, coerce: true })
	+ arkenvPlugin({ schemaPath: "src/env.ts" })
	```
- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.
- #### Remove the schema/define plugin API _[`#1587`](https://github.com/yamcodes/arkenv/pull/1587) [`1f18aa7`](https://github.com/yamcodes/arkenv/commit/1f18aa7a0ab14482de1608490ba9dbd93c11e311) [@yamcodes](https://github.com/yamcodes)_

	
	The `arkenv(schema)` pattern has been dropped, along with native-accessor `define` rewriting and the ambient helpers (`ImportMetaEnvAugmented`, `ProcessEnvAugmented`). Vite and Bun plugins now only accept transform options and rewrite `env.ts` in the client graph.
	
	Usage:
	
	```ts
	import arkenv from "@arkenv/vite-plugin";
	
	export default {
	  plugins: [arkenv()],
	};
	```
	
	```ts
	import { env } from "./env";
	
	env.VITE_API_URL;
	```
	
	**BREAKING CHANGE**: `arkenv(schema)` plus `import.meta.env` / `process.env` is no longer supported. Use `arkenv()` and `import { env } from "./env"` instead.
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
- #### Rename Bun plugin exports to `arkenvPlugin` _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

	
	The primary exports from `@arkenv/bun-plugin` and `@arkenv/bun-plugin/standard` have been renamed to `arkenvPlugin`, with named aliases `arkenvBunPlugin` and `hybrid`. The previously exposed named `arkenv` export has been removed.
	
	The hybrid callable/zero-config interface for Bun continues to be supported on `arkenvPlugin` and the `hybrid` alias.
	
	Usage in Bun build scripts (`build.ts`):
	
	```ts
	import arkenvPlugin, { arkenvBunPlugin, hybrid } from "@arkenv/bun-plugin";
	
	await Bun.build({
	  entrypoints: ["./src/index.tsx"],
	  outdir: "./dist",
	  plugins: [arkenvPlugin],
	});
	```
	
	**BREAKING CHANGE:** Removed named `arkenv` export from `@arkenv/bun-plugin`. Use `arkenvPlugin`, `arkenvBunPlugin`, or `hybrid` instead.
	
	```diff
	- import { arkenv } from "@arkenv/bun-plugin";
	+ import { arkenvPlugin } from "@arkenv/bun-plugin";
	```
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

### Minor Changes

- #### Add `env.ts` transform for Bun fullstack apps _[`#1459`](https://github.com/yamcodes/arkenv/pull/1459) [`5fc1c6a`](https://github.com/yamcodes/arkenv/commit/5fc1c6a95a3d2a96ef7302750b1104188b230048) [@yamcodes](https://github.com/yamcodes)_

	
	Let the Bun plugin discover your `env.ts` and expose a shared `env` object that works in both client and server code. On the client (`Bun.build` / `[serve.static]`), public (`BUN_PUBLIC_*`) values are inlined at build time and server-only keys throw if read; on the server (`bun run` / `Bun.serve`), `env.ts` still runs normally and validates against the real environment at boot. The plugin does not rewrite your `env.ts` file on disk.
	
	Works with `@arkenv/bun-plugin` and `@arkenv/bun-plugin/standard`.
	
	Usage:
	
	```ts
	// bunfig.toml — zero-config browser transform
	// [serve.static]
	// plugins = ["@arkenv/bun-plugin"]
	
	// or explicitly in Bun.build:
	import arkenv from "@arkenv/bun-plugin";
	
	await Bun.build({
	  entrypoints: ["./src/index.html"],
	  target: "browser",
	  plugins: [arkenv], // finds src/env.ts or env.ts
	  // or: arkenv({ schemaPath: "src/env.ts", clientPrefix: "BUN_PUBLIC_" })
	});
	```
	
	```ts
	// src/env.ts
	import arkenv from "@arkenv/core";
	
	export const env = arkenv({
	  DATABASE_URL: "string",
	  BUN_PUBLIC_API_URL: "string",
	});
	```
	
	```ts
	import { env } from "./env";
	
	env.BUN_PUBLIC_API_URL; // available on client and server
	env.DATABASE_URL; // server only — throws if read in the browser
	```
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
- #### Add strict layout support and compile-time import blocking to Vite and Bun plugins _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

	
	Added strict layout (`env/client.ts`, `env/server.ts`) support to `@arkenv/vite-plugin` and `@arkenv/bun-plugin` with compile-time import blocking:
	
	- Configured `@arkenv/vite-plugin` to reject client-graph imports of server-only environment schemas during build with a descriptive error.
	- Enforced compile-time server schema import blocking in `@arkenv/bun-plugin` for `target: "browser"` builds.
	- Added strict layout resolution and server schema detection utilities to `@arkenv/build` to share security mechanisms across bundler integrations.
	- Preserved existing flat layout transform behavior and zero-validator client bundle inlining.

### Patch Changes

- #### Support ArkType 3 _[`#2129`](https://github.com/yamcodes/arkenv/pull/2129) [`247b3dc`](https://github.com/yamcodes/arkenv/commit/247b3dc026f0e9d08050e474762efa5510e028cd) [@yamcodes](https://github.com/yamcodes)_

	
	The optional `arktype` peer on the Next.js, Nuxt, Vite, Bun, and Rsbuild
	plugins now accepts `^3.0.0` beside `^2.1.22`, matching `@arkenv/core`.
	You can install a plugin next to ArkType 3.
	
	```bash
	npm install @arkenv/nextjs @arkenv/core arktype@3
	```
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
- #### Consolidate Vite and Bun plugin build plumbing into `@arkenv/build` _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

	
	Consolidated duplicated build-time utilities across `@arkenv/vite-plugin` and `@arkenv/bun-plugin` into `@arkenv/build` in accordance with ADR 0009:
	- Centralized env-module path resolution, module ID normalization, and dotenv detection helpers in `@arkenv/build`.
	- Moved schema key classification (`classifyEnvKeys`) and dynamic env module loading via `jiti` (`loadValidatedEnv`) into `@arkenv/build`.
	- Added shared prefix filtering (`filterEnvByPrefix`) and transform mode detection (`isTransformModeCall`).
	- Refactored both plugins to consume these shared utilities while preserving their public APIs and behaviors.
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
- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.
- #### Clarify Standard Mode missing-schema guidance with a Zod example _[`#1457`](https://github.com/yamcodes/arkenv/pull/1457) [`6cca0cf`](https://github.com/yamcodes/arkenv/commit/6cca0cf8459d6b2e75bd7b163388ab9d0a8bb782) [@yamcodes](https://github.com/yamcodes)_

	
	When `@arkenv/bun-plugin/standard` cannot find `env.ts`, show an illustrative Zod starter (any Standard Schema validator works — Zod is just the most common):
	
	```ts
	import arkenv from "@arkenv/standard";
	import * as z from "zod";
	
	export default arkenv({
	  BUN_PUBLIC_API_URL: z.string(),
	  BUN_PUBLIC_DEBUG: z.enum(["true", "false"]),
	});
	```
- #### Drop embedded env.ts starters and warn when the Nuxt module finds no schema _[`#1468`](https://github.com/yamcodes/arkenv/pull/1468) [`0150e73`](https://github.com/yamcodes/arkenv/commit/0150e73713facc58e05508a19f72042ac40c90e6) [@yamcodes](https://github.com/yamcodes)_

	
	Keep missing-schema guidance short and host-parity consistent: Bun no longer embeds ArkType/Zod starters in the hybrid discovery error (prefer `arkenv init` / docs). When the Nuxt module is registered but no schema file is found, log a build warning and skip setup instead of failing silently.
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

- #### Export only `arkenvPlugin` from the Bun plugin _[`#2015`](https://github.com/yamcodes/arkenv/pull/2015) [`7417dd7`](https://github.com/yamcodes/arkenv/commit/7417dd7201c42e2cc987cb26c1763d7cbb9a56a2) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/bun-plugin` and `@arkenv/bun-plugin/standard` now export `arkenvPlugin` as the default and the only named export. The `arkenvBunPlugin` and `hybrid` aliases have been removed. `arkenvPlugin` is still both a factory and a plugin object with `name`, `target`, and `setup`.
	
	```ts
	import arkenvPlugin from "@arkenv/bun-plugin";
	
	await Bun.build({
	  plugins: [arkenvPlugin],
	});
	```
	
	**BREAKING CHANGE**: `arkenvBunPlugin` and `hybrid` are no longer exported. Use `arkenvPlugin` instead.
- #### Reject runtime options on bundler plugins _[`#2012`](https://github.com/yamcodes/arkenv/pull/2012) [`87f3743`](https://github.com/yamcodes/arkenv/commit/87f3743bf7da164476bc27c50d5090e5759093df) [@yamcodes](https://github.com/yamcodes)_

	
	Vite, Bun, and Rsbuild plugins now accept only `schemaPath`, `clientPrefix`, `logger`, and `logLevel`. The build validates the environment loaded for that compile. Variables already set on `process.env` win over env files.
	
	```ts
	import { arkenvPlugin } from "@arkenv/vite-plugin";
	
	export default {
	  plugins: [arkenvPlugin({ schemaPath: "src/env.ts" })],
	};
	```
	
	Set `env`, `coerce`, `onUndeclaredKey`, `arrayFormat`, `emptyAsUndefined`, `debugSecrets`, and `toJsonSchema` on `arkenv()` in `env.ts`. The plugin rejects those keys.
	
	```ts
	import arkenv from "@arkenv/core";
	
	export const env = arkenv(
	  { PORT: "number" },
	  { coerce: true, onUndeclaredKey: "reject" },
	);
	```
	
	**BREAKING CHANGE**: Plugin option types no longer include runtime `arkenv()` fields, including `env`. Passing them now throws.
	
	```diff
	- arkenvPlugin({ env: { PORT: "3000" }, coerce: true })
	+ arkenvPlugin({ schemaPath: "src/env.ts" })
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

### Patch Changes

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

## 1.0.0-alpha.14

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

## 1.0.0-alpha.13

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

## 1.0.0-alpha.12

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`e2e01f7`](https://github.com/yamcodes/arkenv/commit/e2e01f7edada5b3cbab3ff0479f3cdc2266dea5f)

</small>

- `@arkenv/build@1.0.0-alpha.5`

</details>

## 1.0.0-alpha.11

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

## 1.0.0-alpha.10

### Major Changes

- #### Rename Bun plugin exports to `arkenvPlugin` _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  The primary exports from `@arkenv/bun-plugin` and `@arkenv/bun-plugin/standard` have been renamed to `arkenvPlugin`, with named aliases `arkenvBunPlugin` and `hybrid`. The previously exposed named `arkenv` export has been removed.

  The hybrid callable/zero-config interface for Bun continues to be supported on `arkenvPlugin` and the `hybrid` alias.

  Usage in Bun build scripts (`build.ts`):

  ```ts
  import arkenvPlugin, { arkenvBunPlugin, hybrid } from "@arkenv/bun-plugin";

  await Bun.build({
    entrypoints: ["./src/index.tsx"],
    outdir: "./dist",
    plugins: [arkenvPlugin],
  });
  ```

  **BREAKING CHANGE:** Removed named `arkenv` export from `@arkenv/bun-plugin`. Use `arkenvPlugin`, `arkenvBunPlugin`, or `hybrid` instead.

  ```diff
  - import { arkenv } from "@arkenv/bun-plugin";
  + import { arkenvPlugin } from "@arkenv/bun-plugin";
  ```

### Minor Changes

- #### Add strict layout support and compile-time import blocking to Vite and Bun plugins _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  Added strict layout (`env/client.ts`, `env/server.ts`) support to `@arkenv/vite-plugin` and `@arkenv/bun-plugin` with compile-time import blocking:

  - Configured `@arkenv/vite-plugin` to reject client-graph imports of server-only environment schemas during build with a descriptive error.
  - Enforced compile-time server schema import blocking in `@arkenv/bun-plugin` for `target: "browser"` builds.
  - Added strict layout resolution and server schema detection utilities to `@arkenv/build` to share security mechanisms across bundler integrations.
  - Preserved existing flat layout transform behavior and zero-validator client bundle inlining.

### Patch Changes

- #### Clarify the error when client code reads a server-only env var _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  If a Client Component (or browser bundle) reads a server-only key, the overlay now says:

  ```txt
  Error: Do not access server-only key 'DATABASE_URL' on the client since it will leak sensitive data (prevented by ArkEnv)
  ```

- #### Consolidate Vite and Bun plugin build plumbing into `@arkenv/build` _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  Consolidated duplicated build-time utilities across `@arkenv/vite-plugin` and `@arkenv/bun-plugin` into `@arkenv/build` in accordance with ADR 0009:

  - Centralized env-module path resolution, module ID normalization, and dotenv detection helpers in `@arkenv/build`.
  - Moved schema key classification (`classifyEnvKeys`) and dynamic env module loading via `jiti` (`loadValidatedEnv`) into `@arkenv/build`.
  - Added shared prefix filtering (`filterEnvByPrefix`) and transform mode detection (`isTransformModeCall`).
  - Refactored both plugins to consume these shared utilities while preserving their public APIs and behaviors.

<details><summary>Updated 3 dependencies</summary>

<small>

[`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2)

</small>

- `@arkenv/build@0.1.0-alpha.3`
- `@arkenv/core@1.0.0-alpha.5`
- `@arkenv/standard@1.0.0-alpha.5`

</details>

## 1.0.0-alpha.9

### Major Changes

- #### Remove the schema/define plugin API _[`#1587`](https://github.com/yamcodes/arkenv/pull/1587) [`1f18aa7`](https://github.com/yamcodes/arkenv/commit/1f18aa7a0ab14482de1608490ba9dbd93c11e311) [@yamcodes](https://github.com/yamcodes)_

  The `arkenv(schema)` pattern has been dropped, along with native-accessor `define` rewriting and the ambient helpers (`ImportMetaEnvAugmented`, `ProcessEnvAugmented`). Vite and Bun plugins now only accept transform options and rewrite `env.ts` in the client graph.

  Usage:

  ```ts
  import arkenv from "@arkenv/vite-plugin";

  export default {
    plugins: [arkenv()],
  };
  ```

  ```ts
  import { env } from "./env";

  env.VITE_API_URL;
  ```

  **BREAKING CHANGE**: `arkenv(schema)` plus `import.meta.env` / `process.env` is no longer supported. Use `arkenv()` and `import { env } from "./env"` instead.

## 1.0.0-alpha.8

### Patch Changes

- #### Make missing-schema errors short and actionable across hosts _[`#1495`](https://github.com/yamcodes/arkenv/pull/1495) [`3785c6b`](https://github.com/yamcodes/arkenv/commit/3785c6bfa27888a669900045b5b326e7baa1558b) [@yamcodes](https://github.com/yamcodes)_

  When a host cannot find an env schema, throw a consistent message that names the expected path / `schemaPath` and points to `npx arkenv@latest init`, without embedding a starter `env.ts` module.

  Example:

  ```text
  [ArkEnv] Could not find schema file at src/env.ts or env.ts. Please specify 'schemaPath' in ArkEnv options (or run `npx arkenv@latest init`).
  ```

<details><summary>Updated 1 dependency</summary>

<small>

[`3785c6b`](https://github.com/yamcodes/arkenv/commit/3785c6bfa27888a669900045b5b326e7baa1558b) [`9bfe1c4`](https://github.com/yamcodes/arkenv/commit/9bfe1c4a6e278966ff2c0b2219d95e319888fb98)

</small>

- `@arkenv/build@0.0.2-alpha.2`

</details>

## 1.0.0-alpha.7

### Minor Changes

- #### Add `env.ts` transform for Bun fullstack apps _[`#1459`](https://github.com/yamcodes/arkenv/pull/1459) [`5fc1c6a`](https://github.com/yamcodes/arkenv/commit/5fc1c6a95a3d2a96ef7302750b1104188b230048) [@yamcodes](https://github.com/yamcodes)_

  Let the Bun plugin discover your `env.ts` and expose a shared `env` object that works in both client and server code. On the client (`Bun.build` / `[serve.static]`), public (`BUN_PUBLIC_*`) values are inlined at build time and server-only keys throw if read; on the server (`bun run` / `Bun.serve`), `env.ts` still runs normally and validates against the real environment at boot. The plugin does not rewrite your `env.ts` file on disk.

  Works with `@arkenv/bun-plugin` and `@arkenv/bun-plugin/standard`.

  Usage:

  ```ts
  // bunfig.toml — zero-config browser transform
  // [serve.static]
  // plugins = ["@arkenv/bun-plugin"]

  // or explicitly in Bun.build:
  import arkenv from "@arkenv/bun-plugin";

  await Bun.build({
    entrypoints: ["./src/index.html"],
    target: "browser",
    plugins: [arkenv], // finds src/env.ts or env.ts
    // or: arkenv({ schemaPath: "src/env.ts", clientPrefix: "BUN_PUBLIC_" })
  });
  ```

  ```ts
  // src/env.ts
  import arkenv from "@arkenv/core";

  export const env = arkenv({
    DATABASE_URL: "string",
    BUN_PUBLIC_API_URL: "string",
  });
  ```

  ```ts
  import { env } from "./env";

  env.BUN_PUBLIC_API_URL; // available on client and server
  env.DATABASE_URL; // server only — throws if read in the browser
  ```

  Passing a schema to `arkenv(schema)` (the previous `process.env` rewrite API) continues to work unchanged as SPA mode.

### Patch Changes

- #### Clarify Standard Mode missing-schema guidance with a Zod example _[`#1457`](https://github.com/yamcodes/arkenv/pull/1457) [`6cca0cf`](https://github.com/yamcodes/arkenv/commit/6cca0cf8459d6b2e75bd7b163388ab9d0a8bb782) [@yamcodes](https://github.com/yamcodes)_

  When `@arkenv/bun-plugin/standard` cannot find `env.ts`, show an illustrative Zod starter (any Standard Schema validator works — Zod is just the most common):

  ```ts
  import arkenv from "@arkenv/standard";
  import * as z from "zod";

  export default arkenv({
    BUN_PUBLIC_API_URL: z.string(),
    BUN_PUBLIC_DEBUG: z.enum(["true", "false"]),
  });
  ```

- #### Drop embedded env.ts starters and warn when the Nuxt module finds no schema _[`#1468`](https://github.com/yamcodes/arkenv/pull/1468) [`0150e73`](https://github.com/yamcodes/arkenv/commit/0150e73713facc58e05508a19f72042ac40c90e6) [@yamcodes](https://github.com/yamcodes)_

  Keep missing-schema guidance short and host-parity consistent: Bun no longer embeds ArkType/Zod starters in the hybrid discovery error (prefer `arkenv init` / docs). When the Nuxt module is registered but no schema file is found, log a build warning and skip setup instead of failing silently.

## 1.0.0-alpha.6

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

## 1.0.0-alpha.5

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

## 0.1.10

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`a3e32db`](https://github.com/yamcodes/arkenv/commit/a3e32db63b0b694e11487950507c06fa7b1466b0) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1)

</small>

- `arkenv@0.12.2`

</details>

## 0.1.9

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`3bfbcb7`](https://github.com/yamcodes/arkenv/commit/3bfbcb7ee48439f0cfa71cc2f23c9555660cd905)

</small>

- `arkenv@0.12.1`

</details>

## 0.1.8

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`88b0eee`](https://github.com/yamcodes/arkenv/commit/88b0eee7a87ffaf249d69035a747f1bb55f7079b)

</small>

- `arkenv@0.12.0`

</details>

## 0.1.7

### Patch Changes

<details><summary>Updated 1 dependency</summary>

<small>

[`c6c30ab`](https://github.com/yamcodes/arkenv/commit/c6c30abbc1df4bb74b2ab5c6f689fcae557ffb05)

</small>

- `arkenv@0.11.1`

</details>

## 0.1.6

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`5e8025f`](https://github.com/yamcodes/arkenv/commit/5e8025fd53e5637cd326848f6e0e0d3a20fc1a8b)

</small>

- `arkenv@0.11.0`

</details>

## 0.1.5

### Patch changes

- #### Support `NODE_ENV` in schema _[`#804`](https://github.com/yamcodes/arkenv/pull/804) [`6f8b4f0`](https://github.com/yamcodes/arkenv/commit/6f8b4f032d085c5079cf63abe17dce5e73d61f07) [@joakimbeng](https://github.com/joakimbeng)_

  When `NODE_ENV` is included in your schema, it is now validated at startup and correctly typed.

  ```ts
  // src/env.ts
  import { type } from "arkenv";

  export default type({
    BUN_PUBLIC_API_URL: "string.url",
    NODE_ENV: "'development' | 'production' | 'test'",
  });
  ```

  ```tsx
  // process.env.NODE_ENV is now typed as "development" | "production" | "test"
  <p>Mode: {process.env.NODE_ENV}</p>
  ```

## 0.1.4

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`f9010d0`](https://github.com/yamcodes/arkenv/commit/f9010d00c3f05dbd9862e4aeafab099a9dea4d25)

</small>

- `arkenv@0.10.0`

</details>

## 0.1.3

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`8f1b0dd`](https://github.com/yamcodes/arkenv/commit/8f1b0dd1c10773da60ea12362f162136c23ddac0)

</small>

- `arkenv@0.9.3`

</details>

## 0.1.2

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`1901321`](https://github.com/yamcodes/arkenv/commit/1901321cb78c26a2e8c5ebde3dccd87941ac47bf) [`1901321`](https://github.com/yamcodes/arkenv/commit/1901321cb78c26a2e8c5ebde3dccd87941ac47bf)

</small>

- `arkenv@0.9.2`

</details>

## 0.1.1

### Patch changes

- #### Support configuration _[`#763`](https://github.com/yamcodes/arkenv/pull/763) [`06de0ef`](https://github.com/yamcodes/arkenv/commit/06de0ef3febbfc685213043ad5454f6b9e8ab564) [@yamcodes](https://github.com/yamcodes)_

  Add support for an optional configuration object as the second argument. This allows you to set the `validator` mode to `"standard"`, enabling support for libraries like Zod or Valibot without an ArkType dependency.

  ```ts
  import * as z from "zod";
  import arkenv from "@arkenv/bun-plugin";

  arkenv(
    {
      BUN_PUBLIC_API_URL: z.url(),
    },
    {
      validator: "standard",
    }
  );
  ```

<details><summary>Updated 1 dependency</summary>

<small>

[`3b747b0`](https://github.com/yamcodes/arkenv/commit/3b747b07660e035fda4a40ca90c630e283d6ba1c)

</small>

- `arkenv@0.9.1`

</details>

## 0.1.0

### Minor changes

- #### Refactoring + remove `processEnvSchema` export _[`#739`](https://github.com/yamcodes/arkenv/pull/739) [`16c6047`](https://github.com/yamcodes/arkenv/commit/16c6047dad8d797b6e87d77ca413ba6582a16916) [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)_

  **Breaking change:** We've removed the `processEnvSchema` export from this library as it's an internal utility.

### Patch changes

- #### Support for `.mts` and `.cts` extensions _[`#739`](https://github.com/yamcodes/arkenv/pull/739) [`16c6047`](https://github.com/yamcodes/arkenv/commit/16c6047dad8d797b6e87d77ca413ba6582a16916) [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)_

  Updated the Bun plugin to correctly process and load `.mts` and `.cts` files. This ensures environment variables are properly injected when using these TypeScript file extensions.

<details><summary>Updated 1 dependency</summary>

<small>

</small>

- `arkenv@0.9.0`

</details>

## 0.0.9

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`6bd0741`](https://github.com/yamcodes/arkenv/commit/6bd07410f97a8756366b9432be8504a8507d0876) [`926ef9b`](https://github.com/yamcodes/arkenv/commit/926ef9b5a322187feef7fce3a842b04d5ec197fa)

</small>

- `arkenv@0.9.0`

</details>

## 0.0.8

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`01c1704`](https://github.com/yamcodes/arkenv/commit/01c17041029a41f2dfcacd7dd7ed2d1cd5a8c058)

</small>

- `arkenv@0.8.3`

</details>

## 0.0.7

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`7919b6d`](https://github.com/yamcodes/arkenv/commit/7919b6dcd171553d0e6e6e819a862408284e1f71)

</small>

- `arkenv@0.8.2`

</details>

## 0.0.6

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`d83d746`](https://github.com/yamcodes/arkenv/commit/d83d746e5f3672b97dea1d3eff0515a04af1d0e2)

</small>

- `arkenv@0.8.1`

</details>

## 0.0.5

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`adaada4`](https://github.com/yamcodes/arkenv/commit/adaada4d214c152e8d23c983aea1747d81a0e539) [`674a2ad`](https://github.com/yamcodes/arkenv/commit/674a2adfe8ffbb9bc3235f76c5d9d00e55ee37a4)

</small>

- `arkenv@0.8.0`

</details>

## 0.0.4

### Patch changes

- #### Internal refactoring to reduce type duplication _[`#544`](https://github.com/yamcodes/arkenv/pull/544) [`d4800f9`](https://github.com/yamcodes/arkenv/commit/d4800f97d162dbeb9030576f1e97a1f50d876bad) [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)_

  Refactor the plugins to re-use internal types like `FilterByPrefix` and `InferType`, defined in the core internal types package.

  This should have no effect for the end-user.

<details><summary>Updated 1 dependency</summary>

<small>

</small>

- `arkenv@0.7.8`

</details>

## 0.0.3

### Patch changes

<details><summary>Updated 1 dependency</summary>

<small>

[`e91a804`](https://github.com/yamcodes/arkenv/commit/e91a804dc6ec7d4a80d9bee94e87d3892f013729)

</small>

- `arkenv@0.7.8`

</details>

## 0.0.2

### Patch changes

- #### Fix "Type instantiation is excessively deep" error _[`1d86d18`](https://github.com/yamcodes/arkenv/commit/1d86d187b08aba7c6b83f7bdce2d47bae47c7eb9) [@yamcodes](https://github.com/yamcodes)_

  Fixed "Type instantiation is excessively deep and possibly infinite" errors when using ArkEnv with complex ArkType schemas. This was [reported](https://github.com/yamcodes/arkenv/issues/497) in the ArkEnv Vite Plugin along with [ArkType 2.1.28](https://github.com/arktypeio/arktype/blob/HEAD/ark/type/CHANGELOG.md#2128), and was fixed by an overall improvement of type stability including optimizing how generics are passed to the validation logic.

<details><summary>Updated 1 dependency</summary>

<small>

[`1d86d18`](https://github.com/yamcodes/arkenv/commit/1d86d187b08aba7c6b83f7bdce2d47bae47c7eb9)

</small>

- `arkenv@0.7.7`

</details>

## 0.0.1

### Patch changes

- Add Bun plugin for build-time environment variable validation and typesafe access, similar to the Vite plugin. _[`#439`](https://github.com/yamcodes/arkenv/pull/439) [`61a7c52`](https://github.com/yamcodes/arkenv/commit/61a7c522abb5a7e923d7c879bff1e80e6944cff2) [@yamcodes](https://github.com/yamcodes)_

  Check out the docs: https://arkenv.js.org/docs/bun-plugin
