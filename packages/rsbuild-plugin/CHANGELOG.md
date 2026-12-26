# @arkenv/rsbuild-plugin

## 1.0.0

Part of the [ArkEnv 1.0.0](https://github.com/yamcodes/arkenv/releases/tag/arkenv%401.0.0) release. See [Migrating to v1](https://arkenv.js.org/docs/guides/migrating-to-v1) if upgrading from v0.

### Highlights

- Initial stable `1.0.0` release of the [Rsbuild integration](https://arkenv.js.org/docs/reference/rsbuild-plugin) (`arkenvPlugin` from `@arkenv/rsbuild-plugin` or `@arkenv/rsbuild-plugin/standard`).
- Transforms `env.ts` for client bundles by inlining public keys and [blocking client access to server-only env vars](https://arkenv.js.org/docs/core-concepts/client-vs-server).
- Supports `@rsbuild/core` 1 or 2, [ArkType 2 or 3](https://github.com/yamcodes/arkenv/pull/2129), and pure ESM output.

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

- #### Export only `arkenvPlugin` from the Rsbuild plugin _[`#2015`](https://github.com/yamcodes/arkenv/pull/2015) [`7417dd7`](https://github.com/yamcodes/arkenv/commit/7417dd7201c42e2cc987cb26c1763d7cbb9a56a2) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/rsbuild-plugin` and `@arkenv/rsbuild-plugin/standard` now export `arkenvPlugin` as the default and the only named export. The `arkenvRsbuildPlugin` alias has been removed.
	
	```ts
	import { arkenvPlugin } from "@arkenv/rsbuild-plugin";
	
	export default defineConfig({
	  plugins: [arkenvPlugin()],
	});
	```
	
	**BREAKING CHANGE**: `arkenvRsbuildPlugin` is no longer exported. Import `arkenvPlugin` instead.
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

## 1.0.0-alpha.1

### Minor Changes

- #### Add `@arkenv/rsbuild-plugin` for Rsbuild and TanStack Start _[`#1802`](https://github.com/yamcodes/arkenv/pull/1802) [`b13f263`](https://github.com/yamcodes/arkenv/commit/b13f263a5a4828c08adf5ca156b5171901da02b8) [@yamcodes](https://github.com/yamcodes)_

	
	The new `@arkenv/rsbuild-plugin` brings the same server/client env path as `@arkenv/vite-plugin` to Rsbuild projects, including TanStack Start apps built with Rsbuild:
	
	- **Client rewrite**: in `web` and `web-worker` environments, the `env.ts` module is replaced with a scrubbed client module — public/shared keys (default prefix `PUBLIC_`) are inlined as coerced literals and server-only keys become throwing getters, so secrets never reach the browser bundle.
	- **Server passthrough**: in `node` environments the real `env.ts` runs unchanged against the deployment environment.
	- **Build-time validation**: the schema is validated via `@arkenv/build` before each environment compiles; missing or invalid required variables fail the build before assets are emitted.
	- **Dev reload**: the schema and `.env*` files are registered as build dependencies, so edits re-validate and refresh inlined values during `rsbuild dev`.
	- **Standard Schema**: an `@arkenv/rsbuild-plugin/standard` entry mirrors the ArkType-free path of `@arkenv/vite-plugin/standard`.
	
	Usage:
	
	```ts
	// rsbuild.config.ts
	import { defineConfig } from "@rsbuild/core";
	import { arkenvPlugin } from "@arkenv/rsbuild-plugin";
	
	export default defineConfig({
	  plugins: [arkenvPlugin({ schemaPath: "src/env.ts" })],
	});
	```
	
	Install with `npm install @arkenv/rsbuild-plugin arktype`.
