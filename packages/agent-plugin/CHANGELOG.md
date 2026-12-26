# @arkenv/agent-plugin

## 1.0.0

### Major Changes

- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.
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

- #### Add a coding-agent plugin with MCP `init` and `audit` tools _[`#1624`](https://github.com/yamcodes/arkenv/pull/1624) [`da7419e`](https://github.com/yamcodes/arkenv/commit/da7419e2fbe35cc100702796b4fba309101ea38f) [@yamcodes](https://github.com/yamcodes)_

	
	`@arkenv/agent-plugin` is now available for coding agents. Install it with
	`npx plugins add yamcodes/arkenv`. Compatible runtimes expose `/arkenv:init`
	(delegates to `arkenv init --agent`) and `/arkenv:audit` (TypeScript AST scan
	for raw `process.env` / `import.meta.env` access, client secret leaks, public
	prefix mistakes, and leftover v0 ambient `.d.ts` augmentations).
	
	The stdio MCP server is available after publish:
	
	```bash
	npx -y @arkenv/agent-plugin@alpha
	```
	
	Audit a tree programmatically:
	
	```ts
	import { auditProject } from "@arkenv/agent-plugin";
	
	const { diagnostics } = await auditProject(".");
	```
- #### Drop pre-release tags from MCP spawn args _[`#1865`](https://github.com/yamcodes/arkenv/pull/1865) [`095a8ce`](https://github.com/yamcodes/arkenv/commit/095a8ce0e879971bd3a562e58fd0f160f2dbd127) [@yamcodes](https://github.com/yamcodes)_

	
	`.mcp.json` now spawns `@arkenv/agent-plugin` without `@alpha` or `@rc`, so MCP clients resolve the package from the default npm tag.
- #### Parse audit sources with the TypeScript 7 sync API _[`#1990`](https://github.com/yamcodes/arkenv/pull/1990) [`f3039bf`](https://github.com/yamcodes/arkenv/commit/f3039bf80847aacbc7eb9c66a569baaf864eee8a) [@yamcodes](https://github.com/yamcodes)_

	
	The agent plugin audit now parses source files through `typescript/unstable/sync` instead of the classic TypeScript compiler API.
- #### Point init refusals at nextActions _[`#1977`](https://github.com/yamcodes/arkenv/pull/1977) [`dd2fa82`](https://github.com/yamcodes/arkenv/commit/dd2fa8251c72d87c57668f404ec5b03dd9eddeb2) [@yamcodes](https://github.com/yamcodes)_

	
	Agent instructions now tell you to retry only when a refusal's `nextActions` include a `run-command` with `--force`.
- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).
- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.
- #### Add version freshness pre-flight check to CLI init _[`#1723`](https://github.com/yamcodes/arkenv/pull/1723) [`e2e01f7`](https://github.com/yamcodes/arkenv/commit/e2e01f7edada5b3cbab3ff0479f3cdc2266dea5f) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now performs a lightweight pre-flight version freshness check in interactive environments before scaffolding. When an outdated CLI version is detected, users are prompted to seamlessly run the latest release via their package manager's DLX runner (`pnpm dlx`, `bunx`, `yarn dlx`, or `npx`).
	
	- The pre-flight check queries the npm registry with a 1000ms timeout and fails open silently in offline or non-interactive/CI environments.
	- Confirmed upgrades invoke the latest version via the active package manager with full TTY stdio inheritance and signal forwarding (`SIGINT`/`SIGTERM`).
	- Marketing copy and missing-schema error hints now omit `@latest` across the ecosystem (e.g. `npx arkenv init`).
	
	Usage:
	
	```sh
	# Run init interactively (prompts automatically if outdated)
	npx arkenv init
	
	# Non-interactive / CI runs bypass the prompt automatically
	npx arkenv init --yes
	```
- #### Parse audit sources with the stable TypeScript 7.1 API _[`#2123`](https://github.com/yamcodes/arkenv/pull/2123) [`761745c`](https://github.com/yamcodes/arkenv/commit/761745c2e00c332a094906f098ee76049177d02e) [@yamcodes](https://github.com/yamcodes)_

	
	The agent plugin audit now parses source files through `typescript/sync` and `typescript/ast`. The plugin depends on TypeScript 7.1.
- #### Fix env audits on Windows paths _[`#2124`](https://github.com/yamcodes/arkenv/pull/2124) [`938481a`](https://github.com/yamcodes/arkenv/commit/938481abb9760c8e62ac8e79c8694dff57d54ea4) [@yamcodes](https://github.com/yamcodes)_

	
	The agent plugin audit now parses source files whose paths use Windows separators, so `audit` and MCP scans no longer fail with `Unable to parse` on `\repo\src\app.ts`-style paths.

## 1.0.0-rc.3

### Patch Changes

- #### Parse audit sources with the stable TypeScript 7.1 API _[`#2123`](https://github.com/yamcodes/arkenv/pull/2123) [`761745c`](https://github.com/yamcodes/arkenv/commit/761745c2e00c332a094906f098ee76049177d02e) [@yamcodes](https://github.com/yamcodes)_

	
	The agent plugin audit now parses source files through `typescript/sync` and `typescript/ast`. The plugin depends on TypeScript 7.1.
- #### Fix env audits on Windows paths _[`#2124`](https://github.com/yamcodes/arkenv/pull/2124) [`938481a`](https://github.com/yamcodes/arkenv/commit/938481abb9760c8e62ac8e79c8694dff57d54ea4) [@yamcodes](https://github.com/yamcodes)_

	
	The agent plugin audit now parses source files whose paths use Windows separators, so `audit` and MCP scans no longer fail with `Unable to parse` on `\repo\src\app.ts`-style paths.

## 1.0.0-rc.2

### Patch Changes

- #### Parse audit sources with the TypeScript 7 sync API _[`#1990`](https://github.com/yamcodes/arkenv/pull/1990) [`f3039bf`](https://github.com/yamcodes/arkenv/commit/f3039bf80847aacbc7eb9c66a569baaf864eee8a) [@yamcodes](https://github.com/yamcodes)_

	
	The agent plugin audit now parses source files through `typescript/unstable/sync` instead of the classic TypeScript compiler API.
- #### Point init refusals at nextActions _[`#1977`](https://github.com/yamcodes/arkenv/pull/1977) [`dd2fa82`](https://github.com/yamcodes/arkenv/commit/dd2fa8251c72d87c57668f404ec5b03dd9eddeb2) [@yamcodes](https://github.com/yamcodes)_

	
	Agent instructions now tell you to retry only when a refusal's `nextActions` include a `run-command` with `--force`.

## 1.0.0-rc.1

### Patch Changes

- #### Drop pre-release tags from MCP spawn args _[`#1865`](https://github.com/yamcodes/arkenv/pull/1865) [`095a8ce`](https://github.com/yamcodes/arkenv/commit/095a8ce0e879971bd3a562e58fd0f160f2dbd127) [@yamcodes](https://github.com/yamcodes)_

	
	`.mcp.json` now spawns `@arkenv/agent-plugin` without `@alpha` or `@rc`, so MCP clients resolve the package from the default npm tag.
- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).

## 1.0.0-alpha.2

### Major Changes

- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.

## 0.1.1-alpha.1

### Patch Changes

- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.

## 0.1.1-alpha.0

### Patch Changes

- #### Add version freshness pre-flight check to CLI init _[`#1723`](https://github.com/yamcodes/arkenv/pull/1723) [`e2e01f7`](https://github.com/yamcodes/arkenv/commit/e2e01f7edada5b3cbab3ff0479f3cdc2266dea5f) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now performs a lightweight pre-flight version freshness check in interactive environments before scaffolding. When an outdated CLI version is detected, users are prompted to seamlessly run the latest release via their package manager's DLX runner (`pnpm dlx`, `bunx`, `yarn dlx`, or `npx`).
	
	- The pre-flight check queries the npm registry with a 1000ms timeout and fails open silently in offline or non-interactive/CI environments.
	- Confirmed upgrades invoke the latest version via the active package manager with full TTY stdio inheritance and signal forwarding (`SIGINT`/`SIGTERM`).
	- Marketing copy and missing-schema error hints now omit `@latest` across the ecosystem (e.g. `npx arkenv init`).
	
	Usage:
	
	```sh
	# Run init interactively (prompts automatically if outdated)
	npx arkenv init
	
	# Non-interactive / CI runs bypass the prompt automatically
	npx arkenv init --yes
	```

## 1.0.0-alpha.1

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

## 0.0.1-alpha.0

### Patch Changes

- #### Add a coding-agent plugin with MCP `init` and `audit` tools _[`#1624`](https://github.com/yamcodes/arkenv/pull/1624) [`da7419e`](https://github.com/yamcodes/arkenv/commit/da7419e2fbe35cc100702796b4fba309101ea38f) [@yamcodes](https://github.com/yamcodes)_

  `@arkenv/agent-plugin` is now available for coding agents. Install it with
  `npx plugins add yamcodes/arkenv`. Compatible runtimes expose `/arkenv:init`
  (delegates to `arkenv init --agent`) and `/arkenv:audit` (TypeScript AST scan
  for raw `process.env` / `import.meta.env` access, client secret leaks, public
  prefix mistakes, and leftover v0 ambient `.d.ts` augmentations).

  The stdio MCP server is available after publish:

  ```bash
  npx -y @arkenv/agent-plugin@alpha
  ```

  Audit a tree programmatically:

  ```ts
  import { auditProject } from "@arkenv/agent-plugin";

  const { diagnostics } = await auditProject(".");
  ```
