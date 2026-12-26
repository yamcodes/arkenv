# @arkenv/core

<!-- arkenv-epoch -->
> **v1 package identity.** The runtime that published as `arkenv` on v0
> now publishes as `@arkenv/core`. The npm name `arkenv` is the CLI.
> [Migrate from v0](https://arkenv.js.org/docs/guides/migrating-to-v1).
<!-- /arkenv-epoch -->

## 1.0.0

### Major Changes

- #### Move issue helpers and safe parsing off the default import _[`#1767`](https://github.com/yamcodes/arkenv/pull/1767) [`fae7ca1`](https://github.com/yamcodes/arkenv/commit/fae7ca110e92aa0d74537ca8bb35667df8f186bf) [@yamcodes](https://github.com/yamcodes)_

	
	The default `@arkenv/core` and `@arkenv/standard` imports are now the throw
	path only. `formatIssues`, `getSchemaKeys`, and the `EnvIssue` types moved
	to `@arkenv/core/issues` (core). `{ safe: true }` is no longer accepted on
	either package's main `arkenv()`; import `arkenv` from `/safe` instead.
	
	```ts
	import arkenv from "@arkenv/core";
	import { formatIssues } from "@arkenv/core/issues";
	import arkenvSafe from "@arkenv/core/safe";
	
	export const env = arkenv({
	  PORT: "number.port = 3000",
	});
	
	const result = arkenvSafe(
	  { PORT: "number.port" },
	  { env: { PORT: "invalid" } },
	);
	
	if (!result.success) {
	  console.error(formatIssues(result.issues));
	}
	```
	
	`@arkenv/standard` mirrors the same shape:
	
	```ts
	import arkenv from "@arkenv/standard";
	import arkenvSafe from "@arkenv/standard/safe";
	```
	
	`@arkenv/core` now sets `"sideEffects": false` so bundlers can tree-shake
	unused subpaths. Framework packages (Next.js, Nuxt, Vite, Bun) do **not**
	ship a `/safe` subpath.
	
	**BREAKING CHANGE**: Issue helpers moved to `@arkenv/core/issues`.
	`{ safe: true }` on `arkenv()` is replaced by `arkenv` from
	`@arkenv/core/safe` / `@arkenv/standard/safe`.
	
	```diff
	- import arkenv, { formatIssues } from "@arkenv/core";
	- const result = arkenv(schema, { safe: true });
	+ import arkenv from "@arkenv/core";
	+ import { formatIssues } from "@arkenv/core/issues";
	+ import arkenvSafe from "@arkenv/core/safe";
	+ const result = arkenvSafe(schema);
	```
	
	```diff
	- import arkenv from "@arkenv/standard";
	- const result = arkenv(schema, { safe: true });
	+ import arkenv from "@arkenv/standard/safe";
	+ const result = arkenv(schema);
	```
- #### Initialize v1.0.0-alpha pre-releases _[`0e86f0d`](https://github.com/yamcodes/arkenv/commit/0e86f0d511b4f9e647da0123025f45687d89a4ed) [@yamcodes](https://github.com/yamcodes)_

	
	Start the pre-release track for the official v1.0.0 release.
- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.
- #### Remove reserved `safe` from main-factory config _[`#1924`](https://github.com/yamcodes/arkenv/pull/1924) [`ed09bb0`](https://github.com/yamcodes/arkenv/commit/ed09bb05c27b5409a49430c0f2897b28fe26484d) [@yamcodes](https://github.com/yamcodes)_

	
	`ArkEnvConfig` and `StandardEnvConfig` no longer declare the reserved
	`safe?: false` field. Safe-mode parsing stays on the `/safe` subpaths.
	
	```ts
	import arkenv from "@arkenv/core";
	import arkenvSafe from "@arkenv/core/safe";
	
	export const env = arkenv({
	  PORT: "number.port = 3000",
	});
	
	const result = arkenvSafe(
	  { PORT: "number.port" },
	  { env: { PORT: "invalid" } },
	);
	```
	
	`@arkenv/standard` mirrors the same shape via `@arkenv/standard/safe`.
	
	**BREAKING CHANGE**: Passing `safe: false` on the main `arkenv()` config
	is no longer accepted. Delete the property; use `/safe` for result-object
	parsing.
	
	```diff
	- export const env = arkenv(schema, { safe: false });
	+ export const env = arkenv(schema);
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

### Patch Changes

- #### Add `arkenv check` command and cross-module validation detection _[`#1632`](https://github.com/yamcodes/arkenv/pull/1632) [`01a028d`](https://github.com/yamcodes/arkenv/commit/01a028def38f5e440329f7eeef03773d4a76c46a) [@yamcodes](https://github.com/yamcodes)_

	
	- Add `arkenv check` CLI command to validate the active environment against the project's env schema, supporting `--schema` (`-s`), repeatable `--env-file`, `--json`, `--quiet`, and `--agent` with CI-friendly exit codes.
	- Add structural `ArkErrors` verification in `@arkenv/core` so cross-module-instance schema evaluation reliably surfaces validation issues.
- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).
- Fix Nuxt (and Core) client rebundles failing with `Identifier "h" has already been declared` by shipping unminified `@repo/utils` / `@arkenv/nuxt` ESM that alwaysBundle multi-entry utils chunks. _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_
- #### Fail closed when the CLI cannot inspect your schema _[`#1702`](https://github.com/yamcodes/arkenv/pull/1702) [`dcabf1f`](https://github.com/yamcodes/arkenv/commit/dcabf1fce08367529cb9a3de3101f0e6b2209901) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv example` and `arkenv check` now fail with a clear error when the schema module never calls `arkenv()`, the installed runtime is too old for inspect, the definition cannot be read as keys, or the module uses `env` values at load time — instead of treating those cases as an empty schema.
	
	Upgrade `@arkenv/core` or `@arkenv/standard` alongside the CLI so inspect works. Keep the schema declarative (`export const env = arkenv({ ... })`) and do not read `env` at module scope. `arkenv({})` remains a valid empty schema.
- #### Improve npm keywords across published packages for discoverability _[`#1387`](https://github.com/yamcodes/arkenv/pull/1387) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [@yamcodes](https://github.com/yamcodes)_

	
	Clean up and extend the `keywords` field of every published package so npm search, aggregators, and LLM-powered package discovery surface ArkEnv for the terms users actually search for.
	
	- Remove the misleading `pnpm` keyword from `@arkenv/core` and `@arkenv/standard`, and give every env-related package a shared baseline (`env`, `environment-variables`, `dotenv`, `config`, `validation`, `typesafe`, `standard-schema`) alongside their integration-specific terms.
	- Keep validator-specific terms where they belong: `arktype` on `@arkenv/core`, and `zod` + `valibot` on `@arkenv/standard`.
	- Deduplicate the repeated `arkenv` keyword in `@arkenv/vite-plugin`.
	- Extend the `arkenv` CLI keywords with `create`, `generator`, `env`, `environment-variables`, and `config`.
	- Add a keyword set to `@arkenv/fumadocs-ui`, which previously had none.
- #### Avoid Node-only `process` APIs in color detection _[`#1939`](https://github.com/yamcodes/arkenv/pull/1939) [`7684644`](https://github.com/yamcodes/arkenv/commit/76846449b8a634e24b59a6126958b2826cf975ef) [@yamcodes](https://github.com/yamcodes)_

	
	ANSI color helpers no longer read `process.versions` or `process.stdout` as static member expressions, so Next.js edge instrumentation no longer flags `@arkenv/core` when `env` is imported from edge files.
- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.
- #### Restore keyword suggestions inside inline schemas _[`#1975`](https://github.com/yamcodes/arkenv/pull/1975) [`089ef43`](https://github.com/yamcodes/arkenv/commit/089ef436d3e007fa636e3948734d3911b1065758) [@yamcodes](https://github.com/yamcodes)_

	
	A partial keyword in an inline schema string suggests ArkType keywords again. `arkenv({ PORT: "n" })` offers `never`, `null`, and `number`. The same suggestions are back on `arkenv` from `@arkenv/core/safe`.
	
	```ts
	import arkenv from "@arkenv/core";
	
	export const env = arkenv({
	  PORT: "number.port = 3000",
	});
	```
- #### Record the schema without reading the environment when a tool is inspecting it _[`#1622`](https://github.com/yamcodes/arkenv/pull/1622) [`a735e9a`](https://github.com/yamcodes/arkenv/commit/a735e9a7531e3d9fbf6013f1dd814c33b2c9c47a) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv()` now records the definition object instead of validating `process.env` when the ArkEnv CLI (or another in-process tool) is inspecting the schema. App validation is unchanged.
- #### Point StackBlitz README link at the v1 example _[`#1905`](https://github.com/yamcodes/arkenv/pull/1905) [`f71bee1`](https://github.com/yamcodes/arkenv/commit/f71bee184ed2f2abfbc69a514a551310d14b3ca5) [@yamcodes](https://github.com/yamcodes)_

	
	The core package README StackBlitz badge now opens `tree/v1/examples/stackblitz`, matching the v1 `@arkenv/core` playground instead of the stale `main` path.
- #### Support ArkType 3 _[`#2119`](https://github.com/yamcodes/arkenv/pull/2119) [`6a7d453`](https://github.com/yamcodes/arkenv/commit/6a7d453ac502b3903320224d024f97368df171c0) [@ssalbdivad](https://github.com/ssalbdivad)_

	
	An invalid environment no longer throws `TypeError: Cannot convert undefined or null to object` in place of its report with ArkType 3, whose `ArkErrors` is not an array and has no `byPath`. The report reads the same on ArkType 2 and 3: each line still ends with the value it got, like `PORT must be a number (was a string)`, though ArkType 3 leaves it out of its messages. `number.Infinity` and `number.NegativeInfinity` are coerced from strings on both.
	
	The `arktype` peer dependency now accepts `^3.0.0` beside `^2.1.22`.
- #### Sync the package README with the repo README _[`#1949`](https://github.com/yamcodes/arkenv/pull/1949) [`2fd0f33`](https://github.com/yamcodes/arkenv/commit/2fd0f335835f3c0918da7b547b6a43fed3dfa3d7) [@yamcodes](https://github.com/yamcodes)_

	
	The published `@arkenv/core` README now matches the root project README
	(v1 imports, validator examples, RC callout). The outdated demo GIF that
	showed a v0-shaped `import` is gone.

## 1.0.0-rc.5

### Patch Changes

- #### Support ArkType 3 _[`#2119`](https://github.com/yamcodes/arkenv/pull/2119) [`6a7d453`](https://github.com/yamcodes/arkenv/commit/6a7d453ac502b3903320224d024f97368df171c0) [@ssalbdivad](https://github.com/ssalbdivad)_

	
	An invalid environment no longer throws `TypeError: Cannot convert undefined or null to object` in place of its report with ArkType 3, whose `ArkErrors` is not an array and has no `byPath`. The report reads the same on ArkType 2 and 3: each line still ends with the value it got, like `PORT must be a number (was a string)`, though ArkType 3 leaves it out of its messages. `number.Infinity` and `number.NegativeInfinity` are coerced from strings on both.
	
	The `arktype` peer dependency now accepts `^3.0.0` beside `^2.1.22`.

## 1.0.0-rc.4

No changes in this release.

## 1.0.0-rc.3

### Patch Changes

- #### Restore keyword suggestions inside inline schemas _[`#1975`](https://github.com/yamcodes/arkenv/pull/1975) [`089ef43`](https://github.com/yamcodes/arkenv/commit/089ef436d3e007fa636e3948734d3911b1065758) [@yamcodes](https://github.com/yamcodes)_

	
	A partial keyword in an inline schema string suggests ArkType keywords again. `arkenv({ PORT: "n" })` offers `never`, `null`, and `number`. The same suggestions are back on `arkenv` from `@arkenv/core/safe`.
	
	```ts
	import arkenv from "@arkenv/core";
	
	export const env = arkenv({
	  PORT: "number.port = 3000",
	});
	```

## 1.0.0-rc.2

### Major Changes

- #### Remove reserved `safe` from main-factory config _[`#1924`](https://github.com/yamcodes/arkenv/pull/1924) [`ed09bb0`](https://github.com/yamcodes/arkenv/commit/ed09bb05c27b5409a49430c0f2897b28fe26484d) [@yamcodes](https://github.com/yamcodes)_

	
	`ArkEnvConfig` and `StandardEnvConfig` no longer declare the reserved
	`safe?: false` field. Safe-mode parsing stays on the `/safe` subpaths.
	
	```ts
	import arkenv from "@arkenv/core";
	import arkenvSafe from "@arkenv/core/safe";
	
	export const env = arkenv({
	  PORT: "number.port = 3000",
	});
	
	const result = arkenvSafe(
	  { PORT: "number.port" },
	  { env: { PORT: "invalid" } },
	);
	```
	
	`@arkenv/standard` mirrors the same shape via `@arkenv/standard/safe`.
	
	**BREAKING CHANGE**: Passing `safe: false` on the main `arkenv()` config
	is no longer accepted. Delete the property; use `/safe` for result-object
	parsing.
	
	```diff
	- export const env = arkenv(schema, { safe: false });
	+ export const env = arkenv(schema);
	```

### Patch Changes

- #### Avoid Node-only `process` APIs in color detection _[`#1939`](https://github.com/yamcodes/arkenv/pull/1939) [`7684644`](https://github.com/yamcodes/arkenv/commit/76846449b8a634e24b59a6126958b2826cf975ef) [@yamcodes](https://github.com/yamcodes)_

	
	ANSI color helpers no longer read `process.versions` or `process.stdout` as static member expressions, so Next.js edge instrumentation no longer flags `@arkenv/core` when `env` is imported from edge files.
- #### Point StackBlitz README link at the v1 example _[`#1905`](https://github.com/yamcodes/arkenv/pull/1905) [`f71bee1`](https://github.com/yamcodes/arkenv/commit/f71bee184ed2f2abfbc69a514a551310d14b3ca5) [@yamcodes](https://github.com/yamcodes)_

	
	The core package README StackBlitz badge now opens `tree/v1/examples/stackblitz`, matching the v1 `@arkenv/core` playground instead of the stale `main` path.
- #### Sync the package README with the repo README _[`#1949`](https://github.com/yamcodes/arkenv/pull/1949) [`2fd0f33`](https://github.com/yamcodes/arkenv/commit/2fd0f335835f3c0918da7b547b6a43fed3dfa3d7) [@yamcodes](https://github.com/yamcodes)_

	
	The published `@arkenv/core` README now matches the root project README
	(v1 imports, validator examples, RC callout). The outdated demo GIF that
	showed a v0-shaped `import` is gone.

## 1.0.0-rc.1

### Patch Changes

- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).

## 1.0.0-alpha.10

### Major Changes

- #### Move issue helpers and safe parsing off the default import _[`#1767`](https://github.com/yamcodes/arkenv/pull/1767) [`fae7ca1`](https://github.com/yamcodes/arkenv/commit/fae7ca110e92aa0d74537ca8bb35667df8f186bf) [@yamcodes](https://github.com/yamcodes)_

	
	The default `@arkenv/core` and `@arkenv/standard` imports are now the throw
	path only. `formatIssues`, `getSchemaKeys`, and the `EnvIssue` types moved
	to `@arkenv/core/issues` (core). `{ safe: true }` is no longer accepted on
	either package's main `arkenv()`; import `arkenv` from `/safe` instead.
	
	```ts
	import arkenv from "@arkenv/core";
	import { formatIssues } from "@arkenv/core/issues";
	import arkenvSafe from "@arkenv/core/safe";
	
	export const env = arkenv({
	  PORT: "number.port = 3000",
	});
	
	const result = arkenvSafe(
	  { PORT: "number.port" },
	  { env: { PORT: "invalid" } },
	);
	
	if (!result.success) {
	  console.error(formatIssues(result.issues));
	}
	```
	
	`@arkenv/standard` mirrors the same shape:
	
	```ts
	import arkenv from "@arkenv/standard";
	import arkenvSafe from "@arkenv/standard/safe";
	```
	
	`@arkenv/core` now sets `"sideEffects": false` so bundlers can tree-shake
	unused subpaths. Framework packages (Next.js, Nuxt, Vite, Bun) do **not**
	ship a `/safe` subpath.
	
	**BREAKING CHANGE**: Issue helpers moved to `@arkenv/core/issues`.
	`{ safe: true }` on `arkenv()` is replaced by `arkenv` from
	`@arkenv/core/safe` / `@arkenv/standard/safe`.
	
	```diff
	- import arkenv, { formatIssues } from "@arkenv/core";
	- const result = arkenv(schema, { safe: true });
	+ import arkenv from "@arkenv/core";
	+ import { formatIssues } from "@arkenv/core/issues";
	+ import arkenvSafe from "@arkenv/core/safe";
	+ const result = arkenvSafe(schema);
	```
	
	```diff
	- import arkenv from "@arkenv/standard";
	- const result = arkenv(schema, { safe: true });
	+ import arkenv from "@arkenv/standard/safe";
	+ const result = arkenv(schema);
	```
- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.

## 1.0.0-alpha.9

### Patch Changes

- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.

## 1.0.0-alpha.8

### Patch Changes

- #### Fail closed when the CLI cannot inspect your schema _[`#1702`](https://github.com/yamcodes/arkenv/pull/1702) [`dcabf1f`](https://github.com/yamcodes/arkenv/commit/dcabf1fce08367529cb9a3de3101f0e6b2209901) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv example` and `arkenv check` now fail with a clear error when the schema module never calls `arkenv()`, the installed runtime is too old for inspect, the definition cannot be read as keys, or the module uses `env` values at load time — instead of treating those cases as an empty schema.
	
	Upgrade `@arkenv/core` or `@arkenv/standard` alongside the CLI so inspect works. Keep the schema declarative (`export const env = arkenv({ ... })`) and do not read `env` at module scope. `arkenv({})` remains a valid empty schema.

## 1.0.0-alpha.7

### Patch Changes

- #### Add `arkenv check` command and cross-module validation detection _[`#1632`](https://github.com/yamcodes/arkenv/pull/1632) [`01a028d`](https://github.com/yamcodes/arkenv/commit/01a028def38f5e440329f7eeef03773d4a76c46a) [@yamcodes](https://github.com/yamcodes)_

  - Add `arkenv check` CLI command to validate the active environment against the project's env schema, supporting `--schema` (`-s`), repeatable `--env-file`, `--json`, `--quiet`, and `--agent` with CI-friendly exit codes.
  - Add structural `ArkErrors` verification in `@arkenv/core` so cross-module-instance schema evaluation reliably surfaces validation issues.

## 1.0.0-alpha.6

### Patch Changes

- #### Record the schema without reading the environment when a tool is inspecting it _[`#1622`](https://github.com/yamcodes/arkenv/pull/1622) [`a735e9a`](https://github.com/yamcodes/arkenv/commit/a735e9a7531e3d9fbf6013f1dd814c33b2c9c47a) [@yamcodes](https://github.com/yamcodes)_

  `arkenv()` now records the definition object instead of validating `process.env` when the ArkEnv CLI (or another in-process tool) is inspecting the schema. App validation is unchanged.

## 1.0.0-alpha.5

### Patch Changes

- Fix Nuxt (and Core) client rebundles failing with `Identifier "h" has already been declared` by shipping unminified `@repo/utils` / `@arkenv/nuxt` ESM that alwaysBundle multi-entry utils chunks. _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

## 1.0.0-alpha.4

### Patch Changes

- #### Improve npm keywords across published packages for discoverability _[`#1387`](https://github.com/yamcodes/arkenv/pull/1387) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [@yamcodes](https://github.com/yamcodes)_

  Clean up and extend the `keywords` field of every published package so npm search, aggregators, and LLM-powered package discovery surface ArkEnv for the terms users actually search for.

  - Remove the misleading `pnpm` keyword from `@arkenv/core` and `@arkenv/standard`, and give every env-related package a shared baseline (`env`, `environment-variables`, `dotenv`, `config`, `validation`, `typesafe`, `standard-schema`) alongside their integration-specific terms.
  - Keep validator-specific terms where they belong: `arktype` on `@arkenv/core`, and `zod` + `valibot` on `@arkenv/standard`.
  - Deduplicate the repeated `arkenv` keyword in `@arkenv/vite-plugin`.
  - Extend the `arkenv` CLI keywords with `create`, `generator`, `env`, `environment-variables`, and `config`.
  - Add a keyword set to `@arkenv/fumadocs-ui`, which previously had none.

## 1.0.0-alpha.2

### Major Changes

- #### Refactor error system to use normalized `EnvIssue` and add `{ safe: true }` API _[`#1157`](https://github.com/yamcodes/arkenv/pull/1157) [`427ced6`](https://github.com/yamcodes/arkenv/commit/427ced6bd9af4589c5fd696906bdf712104870bb) [@yamcodes](https://github.com/yamcodes)_

  Introduce a unified `EnvIssue` type for programmatic access to validation issues via `ArkEnvError.issues`, and add the non-throwing `{ safe: true }` configuration option to `arkenv`.

  Error messages now use ANSI colors instead of a bullet-point prefix:

  ```diff
  - - [PORT] must be a valid port number (was "invalid-port")
  + PORT must be a valid port number (was "invalid-port")
  ```

  Note: Header (red), variable path (yellow), and received value (cyan) are now styled with ANSI escape codes. Update any test suites asserting on exact error text.

  **BREAKING CHANGE**: `ValidationIssue` and `formatInternalErrors` removed. Use `EnvIssue` and `formatIssues` instead.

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

## 1.0.0-alpha.0

### Major Changes

- #### Initialize v1.0.0-alpha pre-releases _[`#1165`](https://github.com/yamcodes/arkenv/pull/1165) [`0e86f0d`](https://github.com/yamcodes/arkenv/commit/0e86f0d511b4f9e647da0123025f45687d89a4ed) [@yamcodes](https://github.com/yamcodes)_

  Start the pre-release track for the official v1.0.0 release.

### Patch Changes

- #### Unify environment variable coercion execution model _[`#1193`](https://github.com/yamcodes/arkenv/pull/1193) [`b666698`](https://github.com/yamcodes/arkenv/commit/b66669888cf2f8c756cce12fd6210c492146cd87) [@yamcodes](https://github.com/yamcodes)_

  Change the coercion mechanism for the default `arkenv` (ArkType) entry point to use a pre-coercion execution model, aligning it with the `arkenv/standard` entry point.

  - Prevent in-place mutation of the input environment object (like `process.env`) by applying coercion to a shallow copy of the object before validation.
  - Remove the `.pipe()` wrapper and unsafe type casting in the ArkType coercion path.

## 0.12.2

### Patch Changes

- #### Expose `getSchemaKeys` helper _[`#1191`](https://github.com/yamcodes/arkenv/pull/1191) [`a3e32db`](https://github.com/yamcodes/arkenv/commit/a3e32db63b0b694e11487950507c06fa7b1466b0) [@yamcodes](https://github.com/yamcodes)_

  Expose `getSchemaKeys` helper and widen `RuntimeEnvironment` type to support typed framework runtime configurations.

- #### Handle pre-parsed primitives gracefully in coercion logic _[`#1206`](https://github.com/yamcodes/arkenv/pull/1206) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1) [@yamcodes](https://github.com/yamcodes)_

  Updated the core coercion logic to defensively skip values that are not strings. This ensures ArkEnv won't crash or behave unpredictably when passed configuration objects that have already been parsed into numbers, booleans, or complex objects by other systems (such as Nuxt's `runtimeConfig`).

- #### Fix coercion to prevent in-place mutation of environment config objects _[`#1206`](https://github.com/yamcodes/arkenv/pull/1206) [`12ed4f3`](https://github.com/yamcodes/arkenv/commit/12ed4f3a6c056401404c543c5157011472771bf1) [@yamcodes](https://github.com/yamcodes)_

  Refactor `applyCoercion` to perform non-mutating updates on environment configuration data. Clone objects and arrays along the validation path instead of modifying them in-place, preventing runtime crashes on frozen configuration objects (e.g., framework runtime configurations) and avoiding side-effects on reusable config objects.

  Usage:

  ```ts
  import { createEnv } from "arkenv";

  const env = createEnv(
    { DATABASE: { port: "number" } },
    { env: { DATABASE: Object.freeze({ port: "3000" }) } } // Frozen object is now safely parsed without crashes!
  );
  ```

## 0.12.1

### Patch Changes

- #### Add `emptyAsUndefined` option to treat empty env values as missing _[`#1188`](https://github.com/yamcodes/arkenv/pull/1188) [`3bfbcb7`](https://github.com/yamcodes/arkenv/commit/3bfbcb7ee48439f0cfa71cc2f23c9555660cd905) [@yamcodes](https://github.com/yamcodes)_

  Add a new `emptyAsUndefined` configuration option to both `createEnv` (ArkType mode) and `arkenv/standard` (Standard Schema mode). When enabled, environment variables set to empty strings (e.g., `PORT=` in a `.env` file) are treated as if they were missing, allowing defaults to apply and preventing unnecessary validation errors for numeric, boolean, or array types.

  **Usage:**

  ```ts
  import arkenv from "arkenv";

  const env = arkenv(
    { PORT: "number = 3000", DEBUG: "boolean = false" },
    { emptyAsUndefined: true }
  );

  // Given PORT= and DEBUG= in the environment:
  // env.PORT  → 3000
  // env.DEBUG → false
  ```

  ```ts
  import arkenv from "arkenv/standard";
  import * as z from "zod";

  const env = arkenv(
    { PORT: z.coerce.number().default(3000) },
    { emptyAsUndefined: true }
  );
  ```

  - The default behavior remains unchanged (`emptyAsUndefined: false`).
  - Keys with empty values are removed from the input record before validation so that ArkType defaults and optional types work correctly.

## 0.12.0

### Minor Changes

- #### Add Standard JSON Schema coercion to `arkenv/standard` _[`#1154`](https://github.com/yamcodes/arkenv/pull/1154) [`88b0eee`](https://github.com/yamcodes/arkenv/commit/88b0eee7a87ffaf249d69035a747f1bb55f7079b) [@yamcodes](https://github.com/yamcodes)_

  Introduce opt-out type coercion for standard mode (`arkenv/standard`). This coercion only works if the validator is a standard JSON Schema compliant validator (e.g., Zod, Valibot, or custom schemas that implement the `StandardJSONSchemaV1` interface). This automatically enables coercion for environment variables without relying on ArkType's runtime footprint.

  If you need to disable coercion, explicitly pass `{ coerce: false }` in your configuration:

  ```ts
  import arkenv from "arkenv/standard";
  import * as z from "zod";

  const env = arkenv({ PORT: z.number() }, { coerce: false });
  ```

  BREAKING CHANGE: Coercion is now enabled by default in `arkenv/standard`. This will automatically coerce environment variables to their expected types (e.g., strings containing numbers, booleans, or dates will be converted to their respective types) based on the JSON Schema of your validators. It's unlikely to affect you unless you were relying on validation failing for uncoerced string inputs, or have custom schemas that expect raw strings instead of coerced values.

## 0.11.1

### Patch Changes

- #### Add `Infer<T>` helper to resolve environment variable types _[`#1092`](https://github.com/yamcodes/arkenv/pull/1092) [`c6c30ab`](https://github.com/yamcodes/arkenv/commit/c6c30abbc1df4bb74b2ab5c6f689fcae557ffb05) [@yamcodes](https://github.com/yamcodes)_

  Introduce the `Infer<T>` type helper, allowing developers to extract the inferred output types of their environment schemas. It supports both declarative schema shapes and compiled schemas (like Zod or ArkType types).

  Usage:

  ```ts
  import { createEnv, type Infer } from "arkenv";
  import { type } from "arktype";

  const schema = {
    PORT: type.number,
  };

  export type Env = Infer<typeof schema>;
  ```

## 0.11.0

### Minor changes

- #### Remove `ArkEnvError` import from "arkenv" _[`#815`](https://github.com/yamcodes/arkenv/pull/815) [`5e8025f`](https://github.com/yamcodes/arkenv/commit/5e8025fd53e5637cd326848f6e0e0d3a20fc1a8b) [@yamcodes](https://github.com/yamcodes)_

  The `ArkEnvError` class is now only available via:

  ```ts
  import { ArkEnvError } from "arkenv/core";
  ```

## 0.10.0

### Minor changes

- #### `arkenv/standard` import _[`#806`](https://github.com/yamcodes/arkenv/pull/806) [`f9010d0`](https://github.com/yamcodes/arkenv/commit/f9010d00c3f05dbd9862e4aeafab099a9dea4d25) [@yamcodes](https://github.com/yamcodes)_

  `arkenv` now ships three separate entry points:

  - **`arkenv`** (main): ArkType-first. Includes `createEnv` (aliased to `arkenv` default import), `type`, and `ArkEnvError`. Importing from this entry requires you to have ArkType installed.
  - **`arkenv/standard`**: ArkType-free. A standalone `createEnv` (aliased to `arkenv` default import) for Standard Schema validators (Zod, Valibot, etc.), not requiring ArkType.
  - **`arkenv/core`**: Mode-agnostic primitives - `ArkEnvError` and `ValidationIssue`.

  #### Breaking changes

  **1. `validator: "standard"` option removed; `arkenv` now statically requires ArkType.**
  The `validator` config option has been removed - ArkType is now always required when importing from `arkenv`. For a zero-ArkType bundle, use `arkenv/standard`:

  ```ts
  // ❌ Before
  import arkenv from "arkenv";
  import * as z from "zod";

  const env = arkenv({ PORT: z.coerce.number() }, { validator: "standard" });

  // ✅ After
  import arkenv from "arkenv/standard";
  import * as z from "zod";

  const env = arkenv({ PORT: z.coerce.number() });
  ```

  **2. `type` moved from `arkenv/arktype` to `arkenv`.**
  The `type` helper is now exported from the main entry. The `arkenv/arktype` sub-path is no longer public:

  ```ts
  // ❌ Before
  import { type } from "arkenv/arktype";

  // ✅ After
  import { type } from "arkenv"; // 'type' is the ArkEnv helper, not a TS type modifier
  ```

## 0.9.3

### Patch changes

- #### Fix inline schema autocompletion _[`#797`](https://github.com/yamcodes/arkenv/pull/797) [`8f1b0dd`](https://github.com/yamcodes/arkenv/commit/8f1b0dd1c10773da60ea12362f162136c23ddac0) [@yamcodes](https://github.com/yamcodes)_

  Fixed a regression where editor autocompletion for ArkType DSL strings (e.g. `"string"`, `"number.port"`) stopped working when using `arkenv()` with an inline schema object. The `createEnv` overloads are now narrowed by `validator` config type, making them mutually exclusive and order-independent.

## 0.9.2

### Patch changes

- #### Fix CommonJS bundling compatibility _[`#756`](https://github.com/yamcodes/arkenv/pull/756) [`1901321`](https://github.com/yamcodes/arkenv/commit/1901321cb78c26a2e8c5ebde3dccd87941ac47bf) [@yamcodes](https://github.com/yamcodes)_

  Fixed a crash when ArkEnv is bundled into a CommonJS format using tools like esbuild. This improves compatibility with environments like AWS Lambda and ensures correct interoperability when ArkEnv is used as an external dependency in CommonJS bundles.

- #### Improve internal error handling types _[`#756`](https://github.com/yamcodes/arkenv/pull/756) [`1901321`](https://github.com/yamcodes/arkenv/commit/1901321cb78c26a2e8c5ebde3dccd87941ac47bf) [@yamcodes](https://github.com/yamcodes)_

  Refined internal error handling logic with better TypeScript typesafety and guards.

## 0.9.1

### Patch changes

- #### Fix Standard Schema type inference _[`#758`](https://github.com/yamcodes/arkenv/pull/758) [`3b747b0`](https://github.com/yamcodes/arkenv/commit/3b747b07660e035fda4a40ca90c630e283d6ba1c) [@yamcodes](https://github.com/yamcodes)_

  Fixed type inference when using `validator: "standard"` mode. The `env` object now correctly infers types from Standard Schema validators like Zod or Valibot.

## 0.9.0

### Minor changes

- #### ArkType is now an optional peer dependency _[`#723`](https://github.com/yamcodes/arkenv/pull/723) [`6bd0741`](https://github.com/yamcodes/arkenv/commit/6bd07410f97a8756366b9432be8504a8507d0876) [@yamcodes](https://github.com/yamcodes)_

  To achieve a true zero-dependency core, ArkType is now an optional peer dependency.

  - **Breaking Change**: The `type` export has been moved from the main `arkenv` entry point to `arkenv/arktype`.

  ```ts
  // ❌ Before
  import { type } from "arkenv";

  // ✅ After
  import { type } from "arkenv/arktype";
  ```

  - **Explicit Validator Modes**: ArkEnv now supports an explicit `validator` option.

    - **`validator: "arktype"` (default)**: Uses ArkType for validation and coercion. Requires `arktype` to be installed.
    - **`validator: "standard"`**: Uses Standard Schema validators directly (e.g., Zod, Valibot). Works without ArkType.

  Existing usage of `arkenv()` remains unchanged when ArkType is installed. Projects using ArkType features must now explicitly install `arktype` and import ArkType-land helpers from `arkenv/arktype`.

### Patch changes

- #### Remove internal `@repo/keywords` package _[`#726`](https://github.com/yamcodes/arkenv/pull/726) [`926ef9b`](https://github.com/yamcodes/arkenv/commit/926ef9b5a322187feef7fce3a842b04d5ec197fa) [@yamcodes](https://github.com/yamcodes)_

  The internal `@repo/keywords` package, which was compiled into the `arkenv` package, has been removed. The keywords are now either defined directly in the `arkenv` package or changed to pure functions.

  This change was made to simplify the package structure for the validator mode.

## 0.8.3

### Patch changes

- #### Object coercion _[`#694`](https://github.com/yamcodes/arkenv/pull/694) [`01c1704`](https://github.com/yamcodes/arkenv/commit/01c17041029a41f2dfcacd7dd7ed2d1cd5a8c058) [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)_

  ArkEnv now coerces objects when the `coerce` option is enabled (true by default).
  Objects are parsed from JSON strings, allowing for nested typesafe configuration.

  Example:

  ```dotenv
  DATABASE={"HOST": "localhost", "PORT": "5432"}
  ```

  ```ts
  const env = arkenv({
    DATABASE: {
      HOST: "string",
      PORT: "number",
    },
  });

  console.log(env.DATABASE.PORT); // 5432 (number)
  ```

## 0.8.2

### Patch changes

- #### Array coercion _[`#693`](https://github.com/yamcodes/arkenv/pull/693) [`7919b6d`](https://github.com/yamcodes/arkenv/commit/7919b6dcd171553d0e6e6e819a862408284e1f71) [@yamcodes](https://github.com/yamcodes)_

  ArkEnv now coerces arrays when the `coerce` option is enabled (true by default).
  Arrays are parsed using trimmed, comma-separated values by default.

  You can customize this behavior with the `arrayFormat` option:

  - `comma` (default): Strings are split by comma-separated values and trimmed.
  - `json`: Strings are parsed as JSON.

  Example:

  ```dotenv
  MY_ARRAY=one,two,three
  MY_JSON_ARRAY=["a", "b"]
  ```

  ```ts
  const env = arkenv(
    {
      MY_ARRAY: "string[]",
    },
    {
      // optional, 'comma' is default
      arrayFormat: "comma",
    }
  );

  console.log(env.MY_ARRAY); // ["one", "two", "three"]

  // Using JSON format
  const jsonEnv = arkenv(
    {
      MY_JSON_ARRAY: "string[]",
    },
    {
      arrayFormat: "json",
    }
  );

  console.log(jsonEnv.MY_JSON_ARRAY); // ["a", "b"]
  ```

## 0.8.1

### Patch changes

- #### Strip undeclared keys from output by default _[`#662`](https://github.com/yamcodes/arkenv/pull/662) [`d83d746`](https://github.com/yamcodes/arkenv/commit/d83d746e5f3672b97dea1d3eff0515a04af1d0e2) [@yamcodes](https://github.com/yamcodes)_

  Environment variables not defined in your schema are now stripped from the output object by default.

  You can customize this behavior using the new `onUndeclaredKey` option.

  For example, assuming this is your `.env` file:

  ```env
  MY_VAR=hello
  UNDECLARED_VAR=world
  ```

  And this is your schema:

  ```ts
  const env = arkenv({
    MY_VAR: type.string(),
  });

  console.log(env);
  ```

  Current output:

  ```ts
  {
    MY_VAR: "hello";
  }
  ```

  Previous output:

  ```ts
  {
  	MY_VAR: "hello",
  	UNDECLARED_VAR: "world"
  }
  ```

## 0.8.0

### Minor changes

- ### Coercion _[`#569`](https://github.com/yamcodes/arkenv/pull/569) [`adaada4`](https://github.com/yamcodes/arkenv/commit/adaada4d214c152e8d23c983aea1747d81a0e539) [@yamcodes](https://github.com/yamcodes)_

  Introduced **Schema-Directed Coercion**: now, environment variables defined as `number` or `boolean` in your schema are automatically parsed to their correct types.

  If you want to opt-out of this feature, pass `config.coerce: false` to `createEnv()` (`arkenv()`). Example:

  ```ts
  arkenv(schema, { coerce: false });
  ```

  To learn more about the new coercion system, read [the docs](https://arkenv.js.org/docs/arkenv/coercion).

  - **BREAKING**: The `createEnv()` function signature has changed to support a configuration object.
    Instead of `createEnv(schema, env)`, use `createEnv(schema, config)` where `config` includes `env` (`process.env` by default, like before) and the newly added `coerce` option (`true` by default).
    For example, Vite users might need to update their `vite.config.ts`:
    ```ts
    const env = arkenv(Env, { env: loadEnv(mode, process.cwd(), "") });
    ```
  - **BREAKING**: The custom `boolean` morph has been removed. We now use `arktype`'s standard `boolean` instead, which is coerced when used within `createEnv` / `arkenv`. This is only breaking if you specifically use `boolean` unrelated to `createEnv` / `arkenv` / our plugins and expect it to be coerced.
  - **BREAKING**: `number.port` is now a strict numeric refinement (0-65535). It no longer parses strings automatically outside of `createEnv` / `arkenv`. This is only breaking if you specifically use `port` unrelated to `createEnv` / `arkenv` / our plugins and expect it to be parsed as a number.

### Patch changes

- #### Fix error formatting _[`#582`](https://github.com/yamcodes/arkenv/pull/582) [`674a2ad`](https://github.com/yamcodes/arkenv/commit/674a2adfe8ffbb9bc3235f76c5d9d00e55ee37a4) [@aruaycodes](https://github.com/aruaycodes)_

  The ArkEnv error message is now formatted better, using correct spacing and removing the `f` prefix.

  Before:

  ```
  apps/playgrounds/node on  main [$] via 🤖 v24.11.1
  ❯ ns

  > node-playground@ start /Users/yamcodes/code/arkenv/apps/playgrounds/node
  > tsx --env-file .env index.ts

  /Users/yamcodes/code/arkenv/packages/arkenv/src/create-env.ts:49
                  throw new ArkEnvError(validatedEnv);
                        ^

  f [ArkEnvError]: Errors found while validating environment variables
    ZED_ENV must be present (was missing)

      at m (/Users/yamcodes/code/arkenv/packages/arkenv/src/create-env.ts:49:9)
      at <anonymous> (/Users/yamcodes/code/arkenv/apps/playgrounds/node/index.ts:4:13)
      at ModuleJob.run (node:internal/modules/esm/module_job:377:25)
      at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:671:26)
      at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

  Node.js v24.11.1
   ELIFECYCLE  Command failed with exit code 1.
  ```

  After:

  ```
  apps/playgrounds/node on  improve-error-formatting [$?] via 🤖 v24.11.1
  ❯ ns

  > node-playground@ start /Users/yamcodes/code/arkenv/apps/playgrounds/node
  > tsx --env-file .env index.ts

  /Users/yamcodes/code/arkenv/packages/arkenv/src/create-env.ts:49
                  throw new ArkEnvError(validatedEnv);
                        ^

  ArkEnvError: Errors found while validating environment variables
    ZED_ENV must be present (was missing)

      at m (/Users/yamcodes/code/arkenv/packages/arkenv/src/create-env.ts:49:9)
      at <anonymous> (/Users/yamcodes/code/arkenv/apps/playgrounds/node/index.ts:4:13)
      at ModuleJob.run (node:internal/modules/esm/module_job:377:25)
      at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:671:26)
      at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:101:5)

  Node.js v24.11.1
   ELIFECYCLE  Command failed with exit code 1.
  ```

## 0.7.8

### Patch changes

- #### Fix editor autocomplete for `createEnv` (`arkenv`) function _[`#531`](https://github.com/yamcodes/arkenv/pull/531) [`e91a804`](https://github.com/yamcodes/arkenv/commit/e91a804dc6ec7d4a80d9bee94e87d3892f013729) [@yamcodes](https://github.com/yamcodes)_

  Fix a signature issue where editor autocomplete was not working for the `createEnv` function.

## 0.7.7

### Patch changes

- #### Fix "Type instantiation is excessively deep" error _[`1d86d18`](https://github.com/yamcodes/arkenv/commit/1d86d187b08aba7c6b83f7bdce2d47bae47c7eb9) [@yamcodes](https://github.com/yamcodes)_

  Fixed "Type instantiation is excessively deep and possibly infinite" errors when using ArkEnv with complex ArkType schemas. This was [reported](https://github.com/yamcodes/arkenv/issues/497) in the ArkEnv Vite Plugin along with [ArkType 2.1.28](https://github.com/arktypeio/arktype/blob/HEAD/ark/type/CHANGELOG.md#2128), and was fixed by an overall improvement of type stability including optimizing how generics are passed to the validation logic.

## 0.7.6

### Patch changes

- #### Support type definitions for schema reuse _[`2424391`](https://github.com/yamcodes/arkenv/commit/24243912101b8a1ef944a3d4d15747196a1a2215) [@yamcodes](https://github.com/yamcodes)_

  `arkenv()` and `@arkenv/vite-plugin` now accept both raw schema objects and type definitions created with ArkType's `type()` function. This allows you to define your schema once and reuse it across your application, which is especially useful for multi-runtime setups like Vite where you need the same schema in both `vite.config.ts` and client code.

  ```ts
  import arkenv, { type } from "arkenv";

  // Define schema once
  const Env = type({
    PORT: "number.port",
    HOST: "string.host",
  });

  // Reuse it in multiple places
  const configEnv = arkenv(Env, process.env);
  const testEnv = arkenv(Env, { PORT: "3000", HOST: "localhost" });
  ```

## 0.7.5

### Patch changes

- #### Add declaration maps for better IDE experience _[`#360`](https://github.com/yamcodes/arkenv/pull/360) [`17c970f`](https://github.com/yamcodes/arkenv/commit/17c970fb6d8ac433669e9d42c21b5ce6002066dd) [@yamcodes](https://github.com/yamcodes)_

  Enable TypeScript declaration maps so that when you use "Go to Definition" in your IDE, it navigates directly to the original source code instead of the generated type definition files. This makes it easier to explore and understand how the packages work.

## 0.7.4

### Patch changes

- #### Enable minification to reduce bundle size _[`#336`](https://github.com/yamcodes/arkenv/pull/336) [`7236cb2`](https://github.com/yamcodes/arkenv/commit/7236cb25de07f7afcc571dd3364b1507544de523) [@yamcodes](https://github.com/yamcodes)_

  Enable minification in build output. Reduces bundle size from 711 B to 708 B. Comments are removed from the bundle but remain in source files.

- #### Fix browser compatibility by replacing `util.styleText` with cross-platform ANSI codes _[`#290`](https://github.com/yamcodes/arkenv/pull/290) [`bf465de`](https://github.com/yamcodes/arkenv/commit/bf465dee26cd20619455bcc77f66424ca48da0fe) [@yamcodes](https://github.com/yamcodes)_

  Replace Node.js `util.styleText` with cross-platform ANSI color codes to fix the "Module 'node:util' has been externalized for browser compatibility" error in browser environments. The library still maintains zero dependencies!

  **Changes:**

  - Replaced `node:util.styleText` with custom ANSI implementation
  - Added environment detection (uses ANSI in Node, plain text in browsers)
  - Respects `NO_COLOR`, `CI` environment variables, and TTY detection
  - Organized utilities into `lib/` folder with comprehensive tests

  ```ts
  // No longer throws "node:util has been externalized" error
  import { createEnv } from "arkenv";

  const env = createEnv({
    VITE_API_URL: "string",
    VITE_PORT: "number.port",
  });
  ```

## 0.7.3

### Patch changes

- #### Automatic boolean string conversion _[`#218`](https://github.com/yamcodes/arkenv/pull/218) [`e554e2b`](https://github.com/yamcodes/arkenv/commit/e554e2b41aab1b8e29d873982ea587c069f4732d) [@yamcodes](https://github.com/yamcodes)_

  The `boolean` type now accepts `"true"`/`"false"` strings from environment variables and converts them to actual boolean values. This also works with boolean defaults.

  Example:

  ```ts
  import arkenv from "arkenv";

  const env = arkenv({
    DEBUG: "boolean",
    ENABLE_FEATURE: "boolean = true",
  });

  console.log(env.DEBUG);
  console.log(env.ENABLE_FEATURE);
  ```

  Result:

  ```sh
  ❯ DEBUG=true npx tsx index.ts
  true
  true
  ```

## 0.7.2

### Patch changes

- #### Support array defaults using type().default() syntax _[`#199`](https://github.com/yamcodes/arkenv/pull/199) [`e50dba1`](https://github.com/yamcodes/arkenv/commit/e50dba1f19418f8fc007dc786df1172067e3d07c) [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)_

  Fix to an issue where `type("array[]").default(() => [...])` syntax was not accepted by `createEnv` due to overly restrictive type constraints. The function now accepts any string-keyed record while still maintaining typesafety through ArkType's validation system.

  ##### New features

  - Array defaults to empty using `type("string[]").default(() => [])` syntax
  - Support for complex array types with defaults
  - Mixed schemas combining string-based and type-based defaults

  ##### Example

  ```typescript
  const env = arkenv({
    ALLOWED_ORIGINS: type("string[]").default(() => ["localhost"]),
    FEATURE_FLAGS: type("string[]").default(() => []),
    PORT: "number.port",
  });
  ```

## 0.7.1

### Patch changes

- Export `ArkEnvError` _[`#161`](https://github.com/yamcodes/arkenv/pull/161) [`221f9ef`](https://github.com/yamcodes/arkenv/commit/221f9efdef65691b0c5155b12ec460404dddbe82) [@yamcodes](https://github.com/yamcodes)_

  You can now import `ArkEnvError` from `arkenv`:

  ```ts
  import { ArkEnvError } from "arkenv";
  ```

- Improve JSDoc _[`#161`](https://github.com/yamcodes/arkenv/pull/161) [`221f9ef`](https://github.com/yamcodes/arkenv/commit/221f9efdef65691b0c5155b12ec460404dddbe82) [@yamcodes](https://github.com/yamcodes)_

  The JSDoc for `arkenv` and `createEnv` is now more descriptive.

## 0.7.0

### Minor changes

- #### `EnvSchema` type now always uses ArkEnv scope _[`#149`](https://github.com/yamcodes/arkenv/pull/149) [`02698db`](https://github.com/yamcodes/arkenv/commit/02698db49d383c77e7356419e62e66b54c237b7e) [@yamcodes](https://github.com/yamcodes)_

  The `EnvSchema` type has been simplified and fixed to include the ArkEnv scope.

  Before:

  ```
  export type EnvSchema<def, $ = {}> = type.validate<def, $>;
  ```

  After:

  ```
  export type EnvSchema<def> = type.validate<def, (typeof $)["t"]>; // (Whereas $ is the ArkEnv scope)
  ```

  BREAKING CHANGE:

  We no longer allow specifying a custom scope in the `EnvSchema` type.

- #### `createEnv` signature simplified _[`#149`](https://github.com/yamcodes/arkenv/pull/149) [`02698db`](https://github.com/yamcodes/arkenv/commit/02698db49d383c77e7356419e62e66b54c237b7e) [@yamcodes](https://github.com/yamcodes)_

  The `createEnv` function now has a simpler signature:

  - No longer uses multiple overloads. Return type now always uses the ArkEnv scope

  BREAKING CHANGE:

  You can no longer rely on `EnvSchema` to type `createEnv` with a custom scope. Only the ArkEnv scope is supported.

### Patch changes

- #### Fix default export autocomplete for better developer experience _[`#147`](https://github.com/yamcodes/arkenv/pull/147) [`2ec4daa`](https://github.com/yamcodes/arkenv/commit/2ec4daae714f6fde09e75d9fae417015111ee007) [@yamcodes](https://github.com/yamcodes)_

  The default export now properly aliases as `arkenv` instead of `createEnv`, providing better autocomplete when importing.

  For example, in VS Code (and other IDEs that support autocomplete), when writing the following code:

  ```ts
  // top of file

  const env = arke;
  ```

  Your IDE will now show completion for `arkenv`, resulting in:

  ```ts
  // top of file
  import arkenv from "arkenv";

  const env = arkenv();
  ```

  This change maintains full backward compatibility - all existing imports continue to work unchanged (like `import { createEnv } from "arkenv";`).

- #### Replace Chalk dependency with Node.js built-in `util.styleText` _[`e6eca4f`](https://github.com/yamcodes/arkenv/commit/e6eca4f34eeed2bc2249c3a5a2fced9880bee081) [@yamcodes](https://github.com/yamcodes)_

  Remove the external `chalk` dependency and replace it with Node.js built-in `util.styleText`, available [from Node.js v20.12.0](https://nodejs.org/api/util.html#utilstyletextformat-text-options). This makes ArkEnv zero-dependency.

## 0.6.0

### Minor changes

- #### Expose `type` function _[`#139`](https://github.com/yamcodes/arkenv/pull/139) [`721c014`](https://github.com/yamcodes/arkenv/commit/721c014679983d18a235cece0259fe6940269b07) [@yamcodes](https://github.com/yamcodes)_

  ArkEnv now exposes a `type` function with built-in ArkEnv scope, providing access to environment-specific types like `string.host` and `number.port`.

  ```ts
  import { type } from "arkenv";

  const env = type({
    NODE_ENV: "string",
    HOST: "string.host",
    PORT: "number.port",
  });

  const result = env.assert({
    NODE_ENV: "development",
    HOST: "localhost",
    PORT: "3000",
  });
  ```

  This extends ArkType's `type` function with ArkEnv-specific validations for common environment variable patterns.

## 0.5.0

### Minor changes

- #### Export `createEnv` as the default export _[`#136`](https://github.com/yamcodes/arkenv/pull/136) [`2b06c4c`](https://github.com/yamcodes/arkenv/commit/2b06c4c09f3be7192dbd0e23a1bc78506a4d7293) [@yamcodes](https://github.com/yamcodes)_

  You can now import `createEnv` as the default export:

  ```ts
  import arkenv from "arkenv";
  ```

  This enables syntax highlighting along with the [ArkType VS Code extension](https://marketplace.visualstudio.com/items?itemName=arktypeio.arkdark):

  ![ArkType syntax highlighting in VS Code](https://arkenv.js.org/assets/dx.png)

  Note that named imports still work:

  ```ts
  import { createEnv } from "arkenv";
  ```

  **BREAKING CHANGE:** The default export now directly exports `createEnv` instead of an object containing all exports. If you previously used:

  ```ts
  import arkenv from "arkenv";
  const env = arkenv.createEnv({ ... });
  ```

  Update to:

  ```ts
  import arkenv from "arkenv";
  const env = arkenv({ ... });
  ```

## 0.4.0

### Minor changes

- ## Improved type inference and scope-based validation _[`#129`](https://github.com/yamcodes/arkenv/pull/129) [`dd15b60`](https://github.com/yamcodes/arkenv/commit/dd15b608281b04eaac1bf93d3911a234e7e7565d) [@yamcodes](https://github.com/yamcodes)_

  The `createEnv` function got a facelift with better TypeScript inference and introduced a new scope-based validation system.

  **Key improvements:**

  - **Better ecosystem integration**: Use `string.host` and `number.port` in your schemas, as if they were native ArkType keywords
  - **Cleaner API**: No need to awkwardly import `host` and `port` types anymore

  ### Before:

  `host` and `port` had to be manually imported from the `arkenv` package, and used as arguments to the `createEnv` function.

  ```ts
  import { createEnv, host, port } from "arkenv";

  const env = createEnv({
    HOST: host, // Validates IP addresses or "localhost"
    PORT: port, // Validates port numbers (0-65535)
    NODE_ENV: "string", // Standard string validation
  });
  ```

  ### After:

  Now you can use `string.host` and `number.port` in your schemas, in a way that is much more natural and idiomatic within the ArkType ecosystem.

  ```ts
  import { createEnv } from "arkenv";

  const env = createEnv({
    HOST: "string.host", // Validates IP addresses or "localhost"
    PORT: "number.port", // Validates port numbers (0-65535)
    NODE_ENV: "string", // Standard string validation
  });
  ```

  ### BREAKING CHANGE:

  - We are no longer exporting `host` and `port` types. Use `string.host` and `number.port` instead.

## 0.3.0

### Minor changes

- Rename `defineEnv` to `createEnv` _[`d46b233`](https://github.com/yamcodes/arkenv/commit/d46b23355546fd0531123cfaaffab95f74a472da) [@yamcodes](https://github.com/yamcodes)_

  The main API for building a validated env object is now `createEnv`.

  **Before**

  ```ts
  import { defineEnv } from "arkenv";

  const env = defineEnv({
    NODE_ENV: "'development' | 'production' | 'test'",
  });
  ```

  **After**

  ```ts
  import { createEnv } from "arkenv";

  const env = createEnv({
    NODE_ENV: "'development' | 'production' | 'test'",
  });
  ```

  This aligns better with the actual behavior: ArkEnv creates, validates, and returns a typesafe env object.

  BREAKING CHANGE: `defineEnv` has been removed in favor of `createEnv`.

## 0.2.0

### Minor changes

- Rename from `ark.env` to `arkenv` _[`#102`](https://github.com/yamcodes/arkenv/pull/102) [`dfdc17f`](https://github.com/yamcodes/arkenv/commit/dfdc17f3510a9c07586201ecaf310cba3b22d67f) [@yamcodes](https://github.com/yamcodes)_

  BREAKING CHANGE:

  Package renamed from `ark.env` to `arkenv`, main export renamed from `env` to `defineEnv`.

  Before:

  ```ts
  import ark, { host, port } from "ark.env";
  const env = ark.env({
    HOST: host,
    PORT: port,
  });
  ```

  After:

  ```ts
  import { defineEnv, host, port } from "arkenv";
  const env = defineEnv({
    HOST: host,
    PORT: port,
  });
  ```

## 0.1.5

### Patch changes

- Switch from picocolors to Chalk _[`f7c6501`](https://github.com/yamcodes/arkenv/commit/f7c6501272064d13a6f048d68ba826d58eb2eee7) [@yamcodes](https://github.com/yamcodes)_

  Switch the CLI coloring tool from [picocolors](https://github.com/alexeyraspopov/picocolors) to [Chalk](https://github.com/chalk/chalk). Chalk is a much more popular library that is already included in our lockfile, and is more modern [by being ESM](https://github.com/chalk/chalk#install).

## 0.1.4

### Patch changes

- Fix badges in README _[`9e07e48`](https://github.com/yamcodes/arkenv/commit/9e07e4872ece404fe2075af55c4d14dd1944bd93) [@yamcodes](https://github.com/yamcodes)_

## 0.1.3

### Patch changes

- Fix Node 18 build issue _[`97424ef`](https://github.com/yamcodes/arkenv/commit/97424ef331d6ce1a9f26c9b50c5cc43d7d0547bb) [@yamcodes](https://github.com/yamcodes)_

  Fix picocolors imports causing arkenv to not work in Node 18

## 0.1.2

### Patch changes

- Fix npm README _[`cddd970`](https://github.com/yamcodes/arkenv/commit/cddd970e9d8f0213ece7b8b8cb3d6cf47fbbeecd) [@yamcodes](https://github.com/yamcodes)_

  This is just a documentation fix to display the correct README.md file in the npm registry.

## 0.1.1

### Patch changes

- Fix build exports _[`05f60dd`](https://github.com/yamcodes/arkenv/commit/05f60ddb4f2869f2a6a771dd6aa4b79d4b4cb738) [@yamcodes](https://github.com/yamcodes)_

  Fix the built package by modifying the exports to the correct path.

## 0.1.0

### Minor changes

- Rename main function to `env` and use support a default export _[`ba5bee4`](https://github.com/yamcodes/arkenv/commit/ba5bee435154b183e0973ec1e17e5739473af866) [@yamcodes](https://github.com/yamcodes)_

  This change allows importing and using the library in the following way:

  ```ts
  import ark from "arkenv";

  const env = arkenv({
    HOST: host,
    PORT: port,
  });
  ```

  You can also import the `env` function (and any other exports) directly:

  ```ts
  import { env } from "arkenv";
  ```

## 0.0.5

### Patch changes

- Throw custom ArkEnvError _[`f6e4856`](https://github.com/yamcodes/arkenv/commit/f6e485620aa7f27d6674e1828afd61be023cea99) [@yamcodes](https://github.com/yamcodes)_

  Improve error handling by throwing ArkEnvError when environment validation fails

## 0.0.4

### Patch changes

- Fix `port` type _[`6be6305`](https://github.com/yamcodes/arkenv/commit/6be630501af6b69bfaebd438814dfe5ab4dcacd3) [@yamcodes](https://github.com/yamcodes)_

  Fix the `port` type to be a `number`.

- Better error handling _[`80052dd`](https://github.com/yamcodes/arkenv/commit/80052dd9ba5e46ac8233d37cb47d40b5177b521f) [@yamcodes](https://github.com/yamcodes)_

  Error handling has been overhauled. Now, errors are thrown (instead of crashing the process) when the environment variables are invalid. The errors are formatted with colors and indentation for better readability.

## 0.0.3

### Patch changes

- Support custom user environments _[`dfa942b`](https://github.com/yamcodes/arkenv/commit/dfa942b7eaa9f49dae2a968c4cb24f6c90bfa3f4) [@yamcodes](https://github.com/yamcodes)_

  We've added a new optional parameter to `env` to allow for custom environment variables. This can be used for example in Vite apps by passing `import.meta.env` as the second parameter.

## 0.0.2

### Patch changes

- Add `host` and `port` utility types _[`e41bf8e`](https://github.com/yamcodes/arkenv/commit/e41bf8ee3d95c9c96105d53aa19d7b77c3e4dd28) [@yamcodes](https://github.com/yamcodes)_

  We're adding utility types with this feature, the first are `host` and `port`.

  `host`: An IP address or `localhost`

  `port`: A `string` that can be parsed into a `number` between 0 and 65535

- TypeScript inference _[`f9297e0`](https://github.com/yamcodes/arkenv/commit/f9297e05438f2a43c0a5855567b5fbf3d529cfd6) [@yamcodes](https://github.com/yamcodes)_

  \*\* ArkEnv now supports TypeScript inference\*\* - check out this quick example:

  ```ts
  const { HOST } = env({
    HOST: "string.ip",
  });
  console.log(HOST); // <-- the type is "string"!
  ```

  The above program will error out if the environment variable is set to anything other than a valid IP address.

## 0.0.1

### Patch changes

- 207971d: Basic env validation

  This release brings the ability to validate environment variables against a schema.
