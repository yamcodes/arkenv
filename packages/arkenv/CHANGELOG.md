# arkenv

<!-- arkenv-epoch -->
> **v1 package identity.** On the v1 line, including release candidates
> on `latest`, `arkenv` is the CLI. Use it to scaffold and check
> environment variables. Runtime validation lives in `@arkenv/core`
> (ArkType) or `@arkenv/standard` (Zod, Valibot, and other Standard
> Schema validators). Importing this package as a library throws.
> [Migrate from v0](https://arkenv.js.org/docs/guides/migrating-to-v1).
<!-- /arkenv-epoch -->

## 1.0.11

### Patch Changes

- #### Fix the CLI hanging when its output is cut short _[`#2449`](https://github.com/yamcodes/arkenv/pull/2449) [`c2ebd18`](https://github.com/yamcodes/arkenv/commit/c2ebd18a26996217d3ef0bc489a9904e2d5fe5a0) [@yamcodes](https://github.com/yamcodes)_

	
	Commands such as `arkenv --help 2>&1 | head -1` no longer hang and use up memory, and `arkenv --help | head -1` no longer prints a stack trace. The command now runs to the end without output and keeps its exit code.
	
	```sh
	npx arkenv check 2>&1 | head -1
	```

## 1.0.10

### Patch Changes

- #### Suggest the right file in `arkenv check --json` with `--env-file` _[`#2402`](https://github.com/yamcodes/arkenv/pull/2402) [`b2fc1cb`](https://github.com/yamcodes/arkenv/commit/b2fc1cbb9d16c6455e7cf694545cd266d7ffbd65) [@AzazelSensei](https://github.com/AzazelSensei)_

	
	The advice in `nextActions` always named `.env` (`.env.local` in Next.js projects). With `--env-file`, it now names the file that the invalid value came from. For a missing variable or a value from the shell, it names the last file passed.
	
	```bash
	arkenv check --env-file .env --env-file .env.local --json
	```
- #### Read the variables of ArkType unions in `check --verify-example` _[`#2403`](https://github.com/yamcodes/arkenv/pull/2403) [`1e3ea90`](https://github.com/yamcodes/arkenv/commit/1e3ea900cbe84e1f82b62d8029d0f6865e0848f0) [@6londe](https://github.com/6londe)_

	
	`arkenv check --verify-example` now looks for the variables of every branch of a schema made with `.or()`. It used to ask for ArkType's internal property names instead:
	
	```ts title="env.ts"
	import arkenv, { type } from "@arkenv/core";
	
	export const env = arkenv(
	  type({ STORAGE: "'s3'", S3_BUCKET: "string" }).or({
	    STORAGE: "'local'",
	    STORAGE_DIR: "string",
	  }),
	);
	```
	
	`.env.example` needs `STORAGE`, `S3_BUCKET` and `STORAGE_DIR` here. If the variables of a compiled schema can't be read, `check` now exits with an error that says so.
- #### Keep tab indentation when `init` edits a config file _[`#2396`](https://github.com/yamcodes/arkenv/pull/2396) [`22b45b9`](https://github.com/yamcodes/arkenv/commit/22b45b9f50e65bce2f5522398e2bde5340fc9b5d) [@renovate](https://github.com/apps/renovate)_

	
	`arkenv init` no longer changes the indentation of Vite, Rsbuild, Next.js, and Nuxt config files that use tabs. It also leaves out the semicolon after the import it adds when the file doesn't use semicolons.

## 1.0.9

### Patch Changes

- #### Report the Bun plugin step in `arkenv init --agent` _[`#2369`](https://github.com/yamcodes/arkenv/pull/2369) [`0c50510`](https://github.com/yamcodes/arkenv/commit/0c505109df63366794f186c4fddeb05106542cd5) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` installs `@arkenv/bun-plugin` but leaves registering it to you. The `--agent` and `--json` output now says so in `diagnostics`, and `nextActions` describes the edit for `bunfig.toml` or your `Bun.build` script. Projects that already register the plugin get no extra steps.
	
	```json
	{
	  "kind": "edit-file",
	  "label": "Add \"@arkenv/bun-plugin\" to `plugins` under `[serve.static]` in bunfig.toml (create the file if there is none)",
	  "where": { "path": "bunfig.toml" }
	}
	```
- #### Resolve the cloned example's schema path before printing `arkenv init --example` next steps _[`#2368`](https://github.com/yamcodes/arkenv/pull/2368) [`31db144`](https://github.com/yamcodes/arkenv/commit/31db14485faff46a584361fbf8deb7e8c689dba3) [@satuo761156030-afk](https://github.com/satuo761156030-afk)_

	
	Examples that keep `env.ts` in the project root (such as `with-nextjs`, `with-nextjs-zod`, `with-nuxt`, and `with-nitro`) now report `./env.ts` and `./env` instead of `./src/env.ts`, and examples without a flat schema file omit the schema and import steps.
- #### Fix `arkenv init` for Nuxt configs stored in a variable _[`#2367`](https://github.com/yamcodes/arkenv/pull/2367) [`449b597`](https://github.com/yamcodes/arkenv/commit/449b5974380efdf80d6f0716084484a61162a419) [@satuo761156030-afk](https://github.com/satuo761156030-afk)_

	
	`arkenv init` now registers the Nuxt module when `nuxt.config` assigns the config to a `const` before exporting it. Before, it printed a warning and left that step to you.
	
	```ts
	const config = defineNuxtConfig({
	  modules: ["@arkenv/nuxt/module"],
	});
	
	export default config;
	```
- #### Skip redundant Next.js wrapping instructions for copied examples _[`#2382`](https://github.com/yamcodes/arkenv/pull/2382) [`a87109a`](https://github.com/yamcodes/arkenv/commit/a87109a7220e4744b056396b764479d2cf781320) [@akzarma](https://github.com/akzarma)_

	
	`arkenv init --example with-nextjs` and `arkenv init --example with-nextjs-zod` now skip the manual `withArkEnv` step when the copied config already uses the wrapper.
- #### Set up the Rsbuild plugin in TanStack Start apps on Rsbuild _[`#2376`](https://github.com/yamcodes/arkenv/pull/2376) [`ecceb99`](https://github.com/yamcodes/arkenv/commit/ecceb99ee1ac0d689db4c0dbc5a8d4ef0d38c023) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` treated every TanStack Start app as a Vite app. In an app with an `rsbuild.config.*` file and no Vite config, it now installs `@arkenv/rsbuild-plugin`, registers it in your Rsbuild config, and uses the `PUBLIC_` prefix for client variables.
	
	```bash
	npx @tanstack/cli create my-app --build-tool rsbuild
	cd my-app
	npx arkenv init
	```

## 1.0.8

### Patch Changes

- #### Support the new Nitro example in `arkenv init` _[`#2348`](https://github.com/yamcodes/arkenv/pull/2348) [`912a00f`](https://github.com/yamcodes/arkenv/commit/912a00f356d89a7a500c7623c766dc84c21f5415) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init --example with-nitro` now fills in `.env` for the new [Nitro](https://nitro.build) 3 example, so the server starts right away. The example is also listed when you're offline.
	
	```bash
	npx arkenv init my-app --example with-nitro
	```
- #### Fix `arkenv init` in servers that use Vite without a frontend _[`#2354`](https://github.com/yamcodes/arkenv/pull/2354) [`f1eaa87`](https://github.com/yamcodes/arkenv/commit/f1eaa87ad77c151f69e6ce991bc7df06210bd26b) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` added `@arkenv/vite-plugin` to [Nitro](https://nitro.build) API servers with a `vite.config.ts`, so their build failed without the server's secrets. It now only creates `env.ts` there, and the variables are validated when the server starts.
	
	Projects that have `vite` only to run Vitest, without a Vite config or an `index.html`, are no longer set up as Vite apps either.
- #### Fix `arkenv init` for Vite and Rsbuild configs stored in a variable _[`#2352`](https://github.com/yamcodes/arkenv/pull/2352) [`75df356`](https://github.com/yamcodes/arkenv/commit/75df3569f3640f692359c89ed793a6b6d4491cd8) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now adds the plugin when the config is assigned to a `const` before it's exported, as in new TanStack CLI apps. Before, it printed a warning and left that step to you.
	
	```ts
	const config = defineConfig({
	  plugins: [tanstackStart(), viteReact(), arkenvPlugin()],
	});
	
	export default config;
	```
- #### Report unfinished setup steps in `arkenv init --agent` _[`#2364`](https://github.com/yamcodes/arkenv/pull/2364) [`e51e7cc`](https://github.com/yamcodes/arkenv/commit/e51e7ccdda1c30c01e713b3a055c4bd4175c8c16) [@yamcodes](https://github.com/yamcodes)_

	
	When `arkenv init` can't add ArkEnv to your framework config or turn on strict mode in `tsconfig.json`, the `--agent` and `--json` output now says so in `diagnostics`, and `nextActions` describes the edit to make. Before, the result looked like a full success.
	
	```json
	{
	  "ok": true,
	  "diagnostics": [
	    { "code": "CLI.PLUGIN_NOT_REGISTERED", "where": { "path": "vite.config.ts" } }
	  ],
	  "nextActions": [
	    { "kind": "edit-file", "where": { "path": "vite.config.ts" } }
	  ]
	}
	```
- #### Fix `arkenv init` in vinext apps _[`#2349`](https://github.com/yamcodes/arkenv/pull/2349) [`f0ce6cd`](https://github.com/yamcodes/arkenv/commit/f0ce6cd66bab0b91eca4234bbb902819c831bc69) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now sets up [vinext](https://github.com/cloudflare/vinext) apps like Next.js apps, with `withArkEnv` in `next.config.ts`. Before, it set them up as plain Vite apps, so the page crashed in the browser when a Client Component read a `NEXT_PUBLIC_` variable.
	
	If `init` already added `@arkenv/vite-plugin` to a vinext app, remove it from `vite.config.ts` and follow the [Next.js guide](https://arkenv.js.org/docs/frameworks/nextjs#manual-installation).

## 1.0.7

### Patch Changes

- #### Fix `arkenv init` in new Hono apps on Bun _[`#2340`](https://github.com/yamcodes/arkenv/pull/2340) [`4f82b52`](https://github.com/yamcodes/arkenv/commit/4f82b525457831d60e5311e25c43e90396db5bce) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer stops when `package.json` doesn't list `typescript` and `tsconfig.json` doesn't set `moduleResolution`, as in Hono's Bun template. It still stops on an unsupported value, such as `"moduleResolution": "node"`.
- #### Support the new Hono example in `arkenv init` _[`#2339`](https://github.com/yamcodes/arkenv/pull/2339) [`828cdfb`](https://github.com/yamcodes/arkenv/commit/828cdfb9fd87a3112d213bf86b456009dfaafb71) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init --example with-hono` now fills in `.env` for the new [Hono](https://hono.dev) example, so the Worker starts right away. The example is also listed when you're offline.
	
	```bash
	npx arkenv init my-app --example with-hono
	```
- #### Fix `arkenv init` in Cloudflare Workers without a frontend _[`#2341`](https://github.com/yamcodes/arkenv/pull/2341) [`0f93702`](https://github.com/yamcodes/arkenv/commit/0f93702e9c4a899839b6275618bf1ffe8175eeb3) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer installs `@arkenv/vite-plugin` in Workers that use Vite only to build the Worker, such as new [Hono](https://hono.dev) apps. The plugin validated during the build, but a Worker gets its secrets when it starts, so the build failed as soon as the schema had a required secret.
	
	Workers with a frontend still get the plugin.
	
	If `init` already added it to a Worker without a frontend, remove it from `vite.config.ts`:
	
	```diff
	-import arkenvPlugin from "@arkenv/vite-plugin";
	
	 export default defineConfig({
	-  plugins: [cloudflare(), arkenvPlugin()],
	+  plugins: [cloudflare()],
	 });
	```

## 1.0.6

### Patch Changes

- #### Support the new Elysia example in `arkenv init` _[`#2335`](https://github.com/yamcodes/arkenv/pull/2335) [`4c00918`](https://github.com/yamcodes/arkenv/commit/4c00918e414ba3e256f5dd9b4e78f08f0fb409d0) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init --example with-elysia` now fills in `.env` for the new [Elysia](https://elysiajs.com) example, so the server starts right away. The example is also listed when you're offline.
	
	```bash
	bunx arkenv init my-server --example with-elysia
	```
- #### Fix `arkenv init` in NestJS projects _[`#2331`](https://github.com/yamcodes/arkenv/pull/2331) [`d933ede`](https://github.com/yamcodes/arkenv/commit/d933ede61484a341fd53b20a282b1fc9a495641f) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer installs `@arkenv/vite-plugin` in NestJS 12 apps, which have Vite only to run their tests.
	
	It also creates the schema in `src/env.ts` when `tsconfig.json` sets `"rootDir": "."` and the project has a `src` folder. Before, `env.ts` ended up outside the folder that NestJS builds.
- #### Fix `arkenv check` in fresh clones of Next.js projects _[`#2330`](https://github.com/yamcodes/arkenv/pull/2330) [`0b3209c`](https://github.com/yamcodes/arkenv/commit/0b3209c0bb63cde1fe74cd0c702be8cc9f5b3b17) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv check` now works before `next dev` or `next build` has created the `.arkenv` folder. It also works right after you add a `NEXT_PUBLIC_` variable, when that folder is out of date. Both cases failed with exit code `2`, which broke this build script on CI:
	
	```json
	{
	  "scripts": {
	    "build": "arkenv check && next build"
	  }
	}
	```

## 1.0.5

### Patch Changes

- #### Fix `arkenv init --example` with pnpm _[`#2309`](https://github.com/yamcodes/arkenv/pull/2309) [`0a89d5b`](https://github.com/yamcodes/arkenv/commit/0a89d5b79c6593b2eddc0d842f3a020cbba884cf) [@yamcodes](https://github.com/yamcodes)_

	
	With pnpm 11 and later, `arkenv init --example basic` failed with `ERR_PNPM_IGNORED_BUILDS`. The examples now approve the build scripts they need in `pnpm-workspace.yaml`. With other package managers, `init` leaves that file out.
- #### Fix `arkenv init --example` on the day of a release _[`#2312`](https://github.com/yamcodes/arkenv/pull/2312) [`c5a286c`](https://github.com/yamcodes/arkenv/commit/c5a286c34f179d80cf7a7d855fcd9c771471111e) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init --example` no longer requires the newest ArkEnv version. When that version was less than a day old, Nub couldn't install the example, and pnpm bypassed its own release age limit.
- #### Install the 1.x libraries in `arkenv init` _[`#2305`](https://github.com/yamcodes/arkenv/pull/2305) [`f9748c3`](https://github.com/yamcodes/arkenv/commit/f9748c3cc14c8c3091e5b6d601367038b4da5ba9) [@yamcodes](https://github.com/yamcodes)_

	
	`init` now asks for version 1 of each ArkEnv library instead of the latest version:
	
	```sh
	pnpm add @arkenv/core@1 arktype
	```
	
	Package managers that skip versions published in the last day, such as pnpm and Nub, could otherwise install a version from before 1.0.
- #### Fix `yarn dlx arkenv` with Yarn 2 and later _[`#2317`](https://github.com/yamcodes/arkenv/pull/2317) [`053b1d0`](https://github.com/yamcodes/arkenv/commit/053b1d078f5eacb69d9e7244d984d35821b4b1b2) [@yamcodes](https://github.com/yamcodes)_

	
	`yarn dlx arkenv init` reported success but set up ArkEnv in Yarn's temporary folder, so nothing changed in the project. `yarn dlx arkenv check` couldn't find the schema for the same reason. Both now use the folder you run them in.

## 1.0.4

### Patch Changes

- #### Install with the project's own package manager under `npx` _[`#2295`](https://github.com/yamcodes/arkenv/pull/2295) [`c1ca07b`](https://github.com/yamcodes/arkenv/commit/c1ca07bf4e02a43c6794f7dab7b3d60ebaaf0971) [@yamcodes](https://github.com/yamcodes)_

	
	`npx arkenv init` installed with npm in pnpm, Yarn, and Bun projects, and left a `package-lock.json` next to the project's own lockfile. It now uses the package manager from the `packageManager` field or the lockfile, also inside a workspace:
	
	```sh
	# In a project with a bun.lock
	npx arkenv init # now runs `bun add`
	```
	
	npm projects still use npm. If the project's package manager is missing, or its version can't install the project, `init` warns and uses npm. If npm can't install into the existing `node_modules`, `init` stops before it changes any files.
	
	`init` can now also add packages at the root of a pnpm or Nub workspace.
- #### Fix `arkenv init` on Windows _[`#2295`](https://github.com/yamcodes/arkenv/pull/2295) [`c1ca07b`](https://github.com/yamcodes/arkenv/commit/c1ca07bf4e02a43c6794f7dab7b3d60ebaaf0971) [@yamcodes](https://github.com/yamcodes)_

	
	`npx arkenv init` stopped at the install step on Windows with `spawn npm ENOENT`, after it had already written some files. It now installs the dependencies and finishes the setup:
	
	```sh
	npx arkenv init
	npx arkenv init my-app --example basic
	```
- #### Redact more secrets in URLs _[`#2296`](https://github.com/yamcodes/arkenv/pull/2296) [`74fd537`](https://github.com/yamcodes/arkenv/commit/74fd537939d8e9c5177f4c7dd0e6ec0ff252d725) [@yamcodes](https://github.com/yamcodes)_

	
	Validation errors, logged issues and `arkenv check` hid the login in a URL, but still showed secrets in its query string and in some malformed URLs.
	
	Query parameters now follow the same rules as variable names, so `password`, `token` and `api-key` are redacted and `sslmode` is still shown. A password in a URL with no `@` is redacted too:
	
	```txt
	RPC_URL must be a URL string (was "rpc.dev/?api-key=[REDACTED]")
	REDIS_URL must be a URL string (was "redis://user:[REDACTED]")
	```
	
	A URL with a port and an `@` in its path, such as `http://localhost:3000/@user`, no longer loses its host.

## 1.0.3

### Patch Changes

- #### Check server-only variables in Next.js projects _[`#2271`](https://github.com/yamcodes/arkenv/pull/2271) [`5fbf144`](https://github.com/yamcodes/arkenv/commit/5fbf144d955734bf97ca4ebd2e1e87a727284130) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv check` now validates the server-only variables of schemas that use `@arkenv/nextjs` or `@arkenv/nextjs/standard`. Before, it only validated the public ones, and reported "No issues found" when a variable such as `DATABASE_URL` was missing or invalid.
	
	```bash
	npx arkenv check --env-file .env
	```
	
	`arkenv check --verify-example` now also finds server-only variables that are missing from `.env.example`.
- #### Fix builds after `arkenv init` with a Vercel or Netlify preset _[`#2268`](https://github.com/yamcodes/arkenv/pull/2268) [`24ab124`](https://github.com/yamcodes/arkenv/commit/24ab12449190723c2831f2d61b7dffa1d9adb62c) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init --preset vercel` wrote an empty `VERCEL_ENV` to `.env`, and `--preset netlify` an empty `CONTEXT`. The generated schema rejects empty values there, so Vite and Rsbuild builds failed. The env files now have the value each host uses for local development:
	
	```dotenv
	VERCEL_ENV=development
	```
	
	The Netlify preset also accepts `dev`, the value `CONTEXT` has in local development.
- #### Fix the first run of the Zod and Valibot examples _[`#2264`](https://github.com/yamcodes/arkenv/pull/2264) [`037d257`](https://github.com/yamcodes/arkenv/commit/037d257b409224cc04deb885ddfe440880027ea4) [@yamcodes](https://github.com/yamcodes)_

	
	New projects from `arkenv init --example with-zod` and `--example with-valibot` failed the first time they ran, because the generated `.env` file left out required variables. The file now includes them.
- #### Fix `npx arkenv init` in projects installed with pnpm _[`#2267`](https://github.com/yamcodes/arkenv/pull/2267) [`80a355a`](https://github.com/yamcodes/arkenv/commit/80a355ac2c418b8f49f8fbeae5ba18e82523dcf5) [@yamcodes](https://github.com/yamcodes)_

	
	`npx arkenv init` now installs with pnpm when pnpm created the project's `node_modules`. It used to run `npm install` there, which failed after the schema had been written.
	
	```sh
	npx arkenv init
	```
	
	Projects that npm can install keep using npm.
- #### Report missing secrets as missing _[`#2273`](https://github.com/yamcodes/arkenv/pull/2273) [`650f2b3`](https://github.com/yamcodes/arkenv/commit/650f2b3204c20ae2b98cdb54950970aca38b5e59) [@yamcodes](https://github.com/yamcodes)_

	
	A missing variable with a sensitive name is now reported as missing with ArkType schemas and in `arkenv check --json`. Values that are set are still redacted.
	
	```diff
	- API_TOKEN must be a string (was [REDACTED])
	+ API_TOKEN must be a string (was missing)
	```
- #### Ignore build output in `arkenv init` _[`#2282`](https://github.com/yamcodes/arkenv/pull/2282) [`c55f8b2`](https://github.com/yamcodes/arkenv/commit/c55f8b285b46f0cf9589a2ea206068fdbeaa944e) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer adds Next.js internals such as `NEXT_OTEL_VERBOSE` to `env.ts` in an app that was already built. It now skips folders that start with a dot, such as `.next`, `.nuxt` and `.output`, when it looks for the variables your code uses.

## 1.0.2

### Patch Changes

- #### Fix `arkenv check` in Nuxt projects _[`#2255`](https://github.com/yamcodes/arkenv/pull/2255) [`268b3d4`](https://github.com/yamcodes/arkenv/commit/268b3d44cfb15206e6c5d7fa494c28f85932060f) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv check` and `arkenv check --verify-example` now read schemas that use `@arkenv/nuxt` or `@arkenv/nuxt/standard`. Before, both commands reported that no schema was found.
	
	```bash
	npx arkenv check --env-file .env
	```
- #### Match the env files and schema `arkenv init` writes _[`#2252`](https://github.com/yamcodes/arkenv/pull/2252) [`826b316`](https://github.com/yamcodes/arkenv/commit/826b3165b3ae65dcdea7e69310050a53cd8c0faf) [@yamcodes](https://github.com/yamcodes)_

	
	In new Vite, Rsbuild and Bun full-stack apps, `arkenv init` now writes the same variables to `env.ts`, `.env` and `.env.example`. `env.ts` used to declare `PORT`, which the env files didn't have, so `arkenv check --verify-example` failed right after setup.
	
	For example, the schema in a new Vite app is now:
	
	```ts
	export const env = arkenv({
	  DATABASE_URL: "string = 'postgres://localhost:5432/mydb'",
	  VITE_API_URL: "string = 'https://api.example.com'",
	  NODE_ENV: "'development' | 'production' | 'test' = 'development'",
	});
	```
	
	With a hosting preset, the env files now also include the default variables, not only the preset's.
- #### Redact more secrets in validation errors _[`#2258`](https://github.com/yamcodes/arkenv/pull/2258) [`41e543e`](https://github.com/yamcodes/arkenv/commit/41e543e24d7c2b79b043bf6e8b5d917d06b8573a) [@yamcodes](https://github.com/yamcodes)_

	
	Values of variables such as `DB_PWD`, `PGPASSWORD`, `dbPassword` and `apiKey` are now redacted. `PWD` on its own is still shown.
	
	For variables that aren't recognized as sensitive, the login in a URL is now redacted and the host is still shown:
	
	```diff
	- REDIS_URL must be a number (was "redis://:my-password@localhost")
	+ REDIS_URL must be a number (was "redis://[REDACTED]@localhost")
	```
	
	This also covers logged `error.issues` and `arkenv check --json`.
- #### Support Nub in `arkenv init` _[`#2261`](https://github.com/yamcodes/arkenv/pull/2261) [`d035b52`](https://github.com/yamcodes/arkenv/commit/d035b52229b207dce20eade83fd8eb4a157cad96) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now installs with Nub in projects that use it. It used to run `npm install`, which can't install into the `node_modules` that Nub creates, so `init` stopped halfway.
	
	```sh
	nubx arkenv init
	```
	
	Nub is detected from the command that started `init`, the `packageManager` field in `package.json`, or `nub.lock`. In a Nub project, `npx arkenv init` also installs with Nub. New projects created from an example install with `nub install`.

## 1.0.1

### Patch Changes

- #### Accept TypeScript `^5` in `arkenv init` _[`#2223`](https://github.com/yamcodes/arkenv/pull/2223) [`22238d7`](https://github.com/yamcodes/arkenv/commit/22238d70e05d46b2fa87b7f8c0b465e5e247b3c2) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now runs whenever your TypeScript range allows 5.1.0 or later, such as `^5`, `5.x` or `>=4.7`. It used to stop with "Technical requirements not met" on new `create-next-app` projects.
	
	For values that aren't a version range, such as `latest` or `catalog:`, `init` now shows a warning and continues.
- #### Run `arkenv init` in new Vite, Rsbuild and Nuxt apps _[`#2228`](https://github.com/yamcodes/arkenv/pull/2228) [`4b51d1e`](https://github.com/yamcodes/arkenv/commit/4b51d1e526f839d35424d5ca0d11cba7018dbc11) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer stops with "Strict mode must be enabled" in new apps from these templates:
	
	- **Vite and Rsbuild:** TypeScript 6 and later turn on `strict` by default, so `init` now accepts a `tsconfig` that leaves it out.
	- **Vite:** the generated `env.ts` no longer has an unused import, which failed the type check in `npm run build`.
	- **Nuxt:** `init` now reads the app config that the root `tsconfig.json` references.
- #### Install `@arkenv/core` on Next.js and Nuxt _[`#2221`](https://github.com/yamcodes/arkenv/pull/2221) [`dde16c8`](https://github.com/yamcodes/arkenv/commit/dde16c8a8c5d45b800418d76519a61994eb60cca) [@yamcodes](https://github.com/yamcodes)_

	
	With ArkType, `arkenv init` now adds `@arkenv/core` to your Next.js or Nuxt app. It used to be left out, so a new app failed to build with `Cannot find module '@arkenv/core'`.
	
	If you already ran `init`, install it yourself:
	
	```sh
	npm install @arkenv/core
	```
- #### Keep sensitive values out of logged errors _[`#2227`](https://github.com/yamcodes/arkenv/pull/2227) [`a934952`](https://github.com/yamcodes/arkenv/commit/a934952a40b5232a7cf6bfc2d1cefe07501e471d) [@yamcodes](https://github.com/yamcodes)_

	
	When validation failed, the error message showed `[REDACTED]` for a sensitive variable, but the raw value was still attached to the error's `issues`, so it could end up in logs.
	
	For sensitive variables, `received` is now left out when an error or its issues are logged, copied, or turned into JSON. Reading `issue.received` in code still returns the raw value, and `debugSecrets` still shows it everywhere.
	
	A sensitive value that a custom ArkType check writes into its `expected` description is now redacted too. So are values nested inside a sensitive variable, such as `API_KEY.url` or `API_KEY[0]`, including in `arkenv check`.
	
	If a startup check failed on an earlier version, look for the value in your logs and rotate it if it's there.
- #### Leave `NODE_ENV` out of the generated `.env` files _[`#2232`](https://github.com/yamcodes/arkenv/pull/2232) [`4df7771`](https://github.com/yamcodes/arkenv/commit/4df7771cfeca42b71014ae096db4ad9ca6f18f14) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer writes `NODE_ENV=development` to `.env` and `.env.example`. Vite and Rsbuild read that value during a build, so production builds shipped the development version of React.
	
	If you already ran `init`, remove the `NODE_ENV` line from your `.env`. The generated schema still defaults to `development` when `NODE_ENV` is not set.
	
	`arkenv check --verify-example` no longer requires `NODE_ENV` in the example file. When `init` finds `NODE_ENV` in an existing project, the schema it writes for vanilla, Vite, Rsbuild, and Bun projects now defaults to `development` too.
- #### Install ArkType 2 on Next.js versions that can't bundle ArkType 3 _[`#2216`](https://github.com/yamcodes/arkenv/pull/2216) [`d84be02`](https://github.com/yamcodes/arkenv/commit/d84be0298e008c53fd8213e52ffb3917fb9506fa) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now installs `arktype@2` when your app uses Next.js 14.2.4 or earlier. It used to install ArkType 3, and `next build` then failed with `Module parse failed: Unexpected token`.
	
	```bash
	# In an app on Next.js 14.2.4 or earlier
	npx arkenv init # installs arktype@2
	```
	
	Apps on Next.js 14.2.5 or later still get the latest ArkType. If your app already lists ArkType 3, `init` doesn't downgrade it.

## 1.0.0

Typesafe environment variables for TypeScript with ArkType, Zod, or Valibot.

[Documentation](https://arkenv.js.org/docs) | [Getting started](https://arkenv.js.org/docs/getting-started) | [Migrating from v0 to v1](https://arkenv.js.org/docs/guides/migrating-to-v1)

### Quick start

```bash
npx arkenv init
```

### Highlights

- **[CLI and runtime split](https://arkenv.js.org/docs/guides/migrating-to-v1#package-names):** `arkenv` is now the interactive CLI ([`arkenv init`](https://arkenv.js.org/docs/reference/init), [`arkenv check`](https://arkenv.js.org/docs/reference/check), including `--verify-example`), while runtime validation lives in [`@arkenv/core`](https://arkenv.js.org/docs/reference/core) (ArkType) and [`@arkenv/standard`](https://arkenv.js.org/docs/reference/standard) (Standard Schema).
- **[Bring your own validator](https://arkenv.js.org/docs/validators):** Validate with ArkType 2 or 3 via `@arkenv/core`, or Zod (including Zod Mini) and Valibot via `@arkenv/standard`, both with zero runtime dependencies.
- **[One canonical `env` module](https://arkenv.js.org/docs/core-concepts/defining-your-schema):** Define your schema in `env.ts` and `import { env } from "./env"` across Node.js, Next.js, Nuxt, Vite, Bun, Rsbuild, and TanStack Start.
- **[Full-stack secret isolation](https://arkenv.js.org/docs/core-concepts/client-vs-server):** Framework integrations inline public keys and block client access to server-only env vars.
- **Hosting presets and agent tooling:** Scaffold [hosting presets](https://arkenv.js.org/docs/core-concepts/hosting-presets) (Vercel, Cloudflare, Railway, Render, Fly.io) with `arkenv init --preset`, or run MCP `init` and AST `audit` via [`@arkenv/agent-plugin`](https://arkenv.js.org/docs/reference/agent-plugin).

### Breaking changes from v0

- [`arkenv` is now the CLI](https://arkenv.js.org/docs/guides/migrating-to-v1#package-names) (replacing `@arkenv/cli`). Importing `arkenv` as a library throws with a migration pointer to `@arkenv/core`.
- Runtime validation moved from `arkenv` to `@arkenv/core` (ArkType) and `@arkenv/standard` (Standard Schema).
- `createEnv` was [renamed to `arkenv`](https://github.com/yamcodes/arkenv/pull/1203), and `@arkenv/vite-plugin` and `@arkenv/bun-plugin` are now [transform-only plugins](https://arkenv.js.org/docs/guides/migrating-to-v1#canonical-env-object) (no schema argument or ambient `.d.ts` merges).
- All packages now ship [pure ESM only](https://github.com/yamcodes/arkenv/pull/1754) (`moduleResolution: "bundler"`, `"node16"`, or `"nodenext"`).
- See the [Migrating to v1](https://arkenv.js.org/docs/guides/migrating-to-v1) guide for full upgrade steps.

### Upgrading from a release candidate

Some issue codes changed after `1.0.0-rc.5`. If your code reads `code` or `meta` from `ArkEnvError` issues, see the breaking changes in [`@arkenv/core`](https://github.com/yamcodes/arkenv/releases/tag/%40arkenv%2Fcore%401.0.0) and [`@arkenv/standard`](https://github.com/yamcodes/arkenv/releases/tag/%40arkenv%2Fstandard%401.0.0).

### Packages in 1.0.0

| Package | Role | Changelog |
| --- | --- | --- |
| `arkenv` | Interactive CLI (`init`, `check`) | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/arkenv/CHANGELOG.md) |
| `@arkenv/core` | Core runtime (ArkType) | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/core/CHANGELOG.md) |
| `@arkenv/standard` | Standard Schema runtime (Zod, Valibot) | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/standard/CHANGELOG.md) |
| `@arkenv/nextjs` | Next.js integration | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/nextjs/CHANGELOG.md) |
| `@arkenv/nuxt` | Nuxt integration | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/nuxt/CHANGELOG.md) |
| `@arkenv/vite-plugin` | Vite plugin | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/vite-plugin/CHANGELOG.md) |
| `@arkenv/bun-plugin` | Bun plugin | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/bun-plugin/CHANGELOG.md) |
| `@arkenv/rsbuild-plugin` | Rsbuild plugin | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/rsbuild-plugin/CHANGELOG.md) |
| `@arkenv/tanstack-addon` | TanStack CLI add-on | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/tanstack-addon/CHANGELOG.md) |
| `@arkenv/build` | Shared build and codegen utilities | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/build/CHANGELOG.md) |
| `@arkenv/agent-plugin` | Coding-agent MCP plugin | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/agent-plugin/CHANGELOG.md) |
| `@arkenv/fumadocs-ui` | Fumadocs UI components | [CHANGELOG](https://github.com/yamcodes/arkenv/blob/arkenv@1.0.0/packages/fumadocs-ui/CHANGELOG.md) |

**Full Changelog:** https://github.com/yamcodes/arkenv/compare/arkenv@0.12.3...arkenv@1.0.0

## 1.0.0-rc.4

### Patch Changes

- #### Fix CLI scaffolding path checks on Windows _[`#2124`](https://github.com/yamcodes/arkenv/pull/2124) [`938481a`](https://github.com/yamcodes/arkenv/commit/938481abb9760c8e62ac8e79c8694dff57d54ea4) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now treats existing `.env`, `.env.example`, and schema files as present when path separators differ, so Windows scaffolds no longer recreate files that are already there.

## 1.0.0-rc.3

### Minor Changes

- #### Stop installing the agent skill during init _[`#1984`](https://github.com/yamcodes/arkenv/pull/1984) [`2c1dd0f`](https://github.com/yamcodes/arkenv/commit/2c1dd0f240be7f3e03acef4fff55b6035c9835b5) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer prompts for or installs the ArkEnv agent skill, including under `--yes`. When the skill is not already in the project, the next-steps note still prints `npx skills add yamcodes/arkenv`. `@arkenv/agent-plugin` already includes the skill.
- #### Scaffold `arkenvPlugin` in Vite and Rsbuild configs _[`#2015`](https://github.com/yamcodes/arkenv/pull/2015) [`7417dd7`](https://github.com/yamcodes/arkenv/commit/7417dd7201c42e2cc987cb26c1763d7cbb9a56a2) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now writes `arkenvPlugin` into new Vite and Rsbuild config entries. Vite binds the default import as `arkenvPlugin`. Rsbuild imports the named `arkenvPlugin`.
	
	```ts
	import arkenvPlugin from "@arkenv/vite-plugin";
	
	export default defineConfig({
	  plugins: [arkenvPlugin()],
	});
	```

### Patch Changes

- #### Scaffold Zod and Valibot init on standard mode _[`#2020`](https://github.com/yamcodes/arkenv/pull/2020) [`a3815e6`](https://github.com/yamcodes/arkenv/commit/a3815e6ddd8843f7ae1227e49d0947da35f99b94) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer installs `arktype` when you choose Zod or Valibot. Next.js, Nuxt, Vite, Rsbuild, and Bun now scaffold the `/standard` integration entry, and Next.js and Nuxt also install `@arkenv/standard`.
	
	```ts
	import arkenv from "@arkenv/nuxt/standard";
	import * as z from "zod";
	
	export const env = arkenv({
	  DATABASE_URL: z.url(),
	});
	```
	
	Re-running init replaces the other engine's entry. A Nuxt app that still registers `@arkenv/nuxt/module` switches to `@arkenv/nuxt/standard/module` when you choose Zod or Valibot, and the same replacement applies to the Next.js, Vite, and Rsbuild imports. Choosing ArkType switches those entries back.
	
	ArkType init is unchanged: it still installs `arktype` and uses the ArkType integration entry.

## 1.0.0-rc.2

### Major Changes

- #### Remove the `--host-preset` / `-H` init aliases _[`#1927`](https://github.com/yamcodes/arkenv/pull/1927) [`9fd608a`](https://github.com/yamcodes/arkenv/commit/9fd608a1c502b35c05029fba39b9d170ae0cb6e7) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now accepts only `--preset` / `-P` for hosting presets. The older
	`--host-preset` and `-H` forms are rejected as unknown arguments.
	
	**BREAKING CHANGE**: Rename the flag in scripts and docs:
	
	```diff
	- arkenv init --host-preset vercel
	- arkenv init -H vercel
	+ arkenv init --preset vercel
	+ arkenv init -P vercel
	```
- #### Remove package.json `"arkenv"` schema pointer from CLI discovery _[`#1909`](https://github.com/yamcodes/arkenv/pull/1909) [`a98f6c0`](https://github.com/yamcodes/arkenv/commit/a98f6c03cfeea73af60fda2874c667f276f5659b) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` no longer writes a `package.json` `"arkenv"` field, and CLI
	schema discovery no longer reads one. Location is `--schema` / `-s`, then
	convention paths (`env.ts`, `src/env.ts`, …). Leftover `"arkenv"` keys are
	ignored.
	
	**BREAKING CHANGE**: If you relied on `package.json` `"arkenv"` (string or
	`{ "schema": "…" }`) for `arkenv check`, put the path on `--schema` in your
	scripts instead:
	
	```json
	{
	  "scripts": {
	    "check": "arkenv check --schema config/env.ts"
	  }
	}
	```
- #### Stop probing `env/server.ts` in CLI schema discovery _[`#1925`](https://github.com/yamcodes/arkenv/pull/1925) [`53098ef`](https://github.com/yamcodes/arkenv/commit/53098ef8182c504189c50bacbc4ddc64b3670963) [@yamcodes](https://github.com/yamcodes)_

	
	Convention discovery no longer auto-resolves leftover split-layout filenames
	(`env/server.ts`, `src/env/server.ts`). Location remains `--schema` / `-s`,
	then flat convention paths (`env.ts`, `src/env.ts`, and related extensions).
	
	**BREAKING CHANGE**: If `arkenv check` previously found your schema only
	because `env/server.ts` (or `src/env/server.ts`) existed, point `--schema`
	at a module the CLI can load — typically the recipe's client schema, or add
	a flat `env.ts` / `src/env.ts`. Do not pass a server module that imports
	`server-only`; Jiti loads schemas in plain Node and that import throws
	outside the `react-server` condition.
	
	```json
	{
	  "scripts": {
	    "check": "arkenv check --schema env/client.ts"
	  }
	}
	```

### Patch Changes

- #### Stop writing pnpm onlyBuiltDependencies into package.json _[`#1955`](https://github.com/yamcodes/arkenv/pull/1955) [`ae3039a`](https://github.com/yamcodes/arkenv/commit/ae3039ad7a28ef9fa295a2ed9d6beb32d0928f33) [@yamcodes](https://github.com/yamcodes)_

	
	When scaffolding with pnpm, ArkEnv now only updates `pnpm-workspace.yaml` with `allowBuilds` for approved native deps (such as `esbuild`). It no longer mutates `package.json#pnpm.onlyBuiltDependencies`, which pnpm 11+ ignores. The yaml `allowBuilds` path applies from pnpm 10.26.0 onward.
- #### Fetch the example registry from the `v1` branch _[`#1903`](https://github.com/yamcodes/arkenv/pull/1903) [`e6c8f78`](https://github.com/yamcodes/arkenv/commit/e6c8f78fe7118abc4110ee657fd16211b433351e) [@yamcodes](https://github.com/yamcodes)_

	
	The CLI example registry URL pointed at the archived `main` (v0) line. It now loads `examples/registry.json` from `v1`.

## 1.0.0-rc.1

### Patch Changes

- #### Enter the release candidate channel _[`#1858`](https://github.com/yamcodes/arkenv/pull/1858) [`430b692`](https://github.com/yamcodes/arkenv/commit/430b692a858e7b22b30b16f06abcaacb31f97738) [@yamcodes](https://github.com/yamcodes)_

	
	Packages now ship as `1.0.0-rc.n` under the `rc` npm tag (product path also points `latest` at the RC).

## 1.0.0-alpha.22

### Minor Changes

- #### feat(cli): Rsbuild template detection and scaffolding in `arkenv init` _[`#1809`](https://github.com/yamcodes/arkenv/pull/1809) [`6be3c3a`](https://github.com/yamcodes/arkenv/commit/6be3c3ad010e44078377f51272c0c0d51df65d6e) [@yamcodes](https://github.com/yamcodes)_

	
	Added first-class support for Rsbuild in `arkenv init`:
	- Detects `@rsbuild/core` in project dependencies or `rsbuild.config.*` files.
	- Adds `@arkenv/rsbuild-plugin` to project dependencies during initialization.
	- Bootstraps `rsbuild.config.*` files by injecting `arkenvRsbuildPlugin()`.
	- Sets default client prefix to `PUBLIC_`.

## 1.0.0-alpha.21

### Major Changes

- #### Migrate all packages to pure ESM-only output _[`#1754`](https://github.com/yamcodes/arkenv/pull/1754) [`e29b46c`](https://github.com/yamcodes/arkenv/commit/e29b46c98f733980f55e1fff727c01ac0abee7df) [@yamcodes](https://github.com/yamcodes)_

	
	Every package now ships standard `.js` and `.d.ts` files under `"type": "module"`. The dual-published `.mjs`, `.cjs`, `.d.mts`, and `.d.cts` artifacts have been removed, and package `exports` no longer carry `require` conditions.
	
	CommonJS consumers keep working through Node's native `require(esm)`, which resolves each package through its `"default"` export condition. Bundlers (esbuild, Vite, Rollup, webpack) continue to transpile and inline the ESM output cleanly.
	
	**BREAKING CHANGE**: ArkEnv packages no longer ship `.cjs` builds. `require()` now returns the ESM namespace (for example, `require("@arkenv/core").default` is the `arkenv` function) and requires Node.js 20.19+, 22.12+, or 24. Projects that load ArkEnv from CommonJS on older Node versions need to upgrade Node or move to `import` syntax.

### Minor Changes

- #### Detect TanStack Start projects and recommend the Vite plugin _[`#1773`](https://github.com/yamcodes/arkenv/pull/1773) [`776349f`](https://github.com/yamcodes/arkenv/commit/776349ff543ac68efa68cac1a20bb438a7b6ea8a) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv init` now recognizes `@tanstack/react-start` and `@tanstack/start` in
	project dependencies. TanStack Start projects are detected through the Vite
	integration and scaffold `@arkenv/vite-plugin` with a `VITE_` client prefix,
	matching plain Vite projects.

## 1.0.0-alpha.20

### Major Changes

- #### Remove programmatic AST schema mutation and preset command _[`#1736`](https://github.com/yamcodes/arkenv/pull/1736) [`e117bbd`](https://github.com/yamcodes/arkenv/commit/e117bbd70aa463fe40639e11841f2704e403384d) [@yamcodes](https://github.com/yamcodes)_

	
	The `arkenv preset apply` and `arkenv preset remove` commands, along with programmatic AST and comment-marker schema mutation, have been removed from the CLI.
	
	Hosting presets (Vercel, Netlify, Cloudflare, Railway, Render, Fly.io) remain available during initial project scaffolding via `arkenv init --preset <name>` and are documented as copyable code snippets in the docs.
	
	**BREAKING CHANGE**: The `arkenv preset` command and `// @arkenv-preset-start` comment marker management have been removed. Use `arkenv init --preset <provider>` when scaffolding new projects, or copy provider variable definitions directly into `./env.ts` for existing schemas.

## 1.0.0-alpha.19

### Major Changes

- #### Drop `arkenv example` command and add `--verify-example` check flag _[`#1733`](https://github.com/yamcodes/arkenv/pull/1733) [`da1b241`](https://github.com/yamcodes/arkenv/commit/da1b2415797232f12d9423258bbe17568b3c6868) [@yamcodes](https://github.com/yamcodes)_

	
	The `arkenv example` command and AST block merger engine have been dropped. A new read-only `--verify-example` flag has been added to `arkenv check` to strictly verify that all declared schema keys are present in `.env.example` (or a custom example file path) without mutating files on disk.
	
	Usage:
	
	```sh
	# Verify .env.example contains all schema keys
	npx arkenv@latest check --verify-example
	
	# Verify custom example file
	npx arkenv@latest check --verify-example .env.example.production
	```
	
	**BREAKING CHANGE**: The `arkenv example` command has been removed. Use `arkenv check --verify-example` to verify `.env.example` in CI and pre-commit workflows.

### Patch Changes

- #### Reduce package install sizes by omitting sourcemaps and externalizing core types _[`#1734`](https://github.com/yamcodes/arkenv/pull/1734) [`190b652`](https://github.com/yamcodes/arkenv/commit/190b652e7314e443b6a8f182c14fa57920058ede) [@yamcodes](https://github.com/yamcodes)_

	
	Published packages now omit declaration maps (`.d.ts.map`, `.d.mts.map`, `.d.cts.map`) and runtime JavaScript sourcemaps (`*.map`) across the monorepo, significantly reducing npm install footprints and package archive sizes. Both are loss-free removals: declaration maps are inert without the raw `.ts` sources they point to (which are never published), and runtime sourcemaps only re-map minified code (which ArkEnv does not ship).
	
	In addition, public ArkType type contracts in `@arkenv/core` declarations are now externalized rather than recursively expanded by the compiler, shrinking `@arkenv/core` declaration files and preventing internal AST definitions from being inlined into consumer type builds. The public type surface is unchanged — only how `tsc` encodes it on disk.

## 1.0.0-alpha.18

### Minor Changes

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

## 1.0.0-alpha.17

### Patch Changes

- #### Remove ambient `.d.ts` append for Vite and Bun _[`#1714`](https://github.com/yamcodes/arkenv/pull/1714) [`d206baf`](https://github.com/yamcodes/arkenv/commit/d206baf31329a881bb3972e23c4cc8d4dc07a366) [@yamcodes](https://github.com/yamcodes)_

	
	Scaffolding for Vite and Bun projects now configures `env.ts` directly without creating or modifying ambient type definition files (`vite-env.d.ts` / `bun-env.d.ts`).

## 1.0.0-alpha.16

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

### Minor Changes

- #### Fail closed when the CLI cannot inspect your schema _[`#1702`](https://github.com/yamcodes/arkenv/pull/1702) [`dcabf1f`](https://github.com/yamcodes/arkenv/commit/dcabf1fce08367529cb9a3de3101f0e6b2209901) [@yamcodes](https://github.com/yamcodes)_

	
	`arkenv example` and `arkenv check` now fail with a clear error when the schema module never calls `arkenv()`, the installed runtime is too old for inspect, the definition cannot be read as keys, or the module uses `env` values at load time — instead of treating those cases as an empty schema.
	
	Upgrade `@arkenv/core` or `@arkenv/standard` alongside the CLI so inspect works. Keep the schema declarative (`export const env = arkenv({ ... })`) and do not read `env` at module scope. `arkenv({})` remains a valid empty schema.

## 1.0.0-alpha.15

### Major Changes

- #### Replace `--json` payloads with settlement envelopes _[`#1633`](https://github.com/yamcodes/arkenv/pull/1633) [`02a5a32`](https://github.com/yamcodes/arkenv/commit/02a5a3275cd1f38fdfa65a759a4af6667d568b8c) [@yamcodes](https://github.com/yamcodes)_

  `--json` / `--agent` now write an `ok`-discriminated settlement document to stdout instead of `{ status, code, message, retryWith }`. Human-readable output is unchanged. JSON stays on stdout; logs stay on stderr. Secret values are redacted in `meta`, `summary`, and `why`.

  Completed runs use `ok: true` (including `arkenv check` findings, which still set `exitCode: 4`). Aborts use `ok: false` with a dotted `CLI.*` or `ENV.*` code. `nextActions` is always present (`[]` when there is nothing to do). Commands in `nextActions` resolve to the invoked runner (`pnpm arkenv`, `npx arkenv`, `bunx arkenv`, and so on).

  Example refusal:

  ```json
  {
    "ok": false,
    "commandId": "init",
    "error": {
      "code": "CLI.GIT_TREE_DIRTY",
      "severity": "error",
      "summary": "Git working tree is not clean.",
      "nextActions": [
        {
          "kind": "run-command",
          "label": "Re-run with --force to bypass this check",
          "command": "npx arkenv init --force"
        }
      ]
    },
    "diagnostics": [],
    "nextActions": [
      {
        "kind": "run-command",
        "label": "Re-run with --force to bypass this check",
        "command": "npx arkenv init --force"
      }
    ]
  }
  ```

  **BREAKING CHANGE**: Agents must switch from `status` / `retryWith` to `ok` / `error.code` / `nextActions`. Flat codes such as `GIT_TREE_DIRTY` are now dotted (`CLI.GIT_TREE_DIRTY`).

  ```diff
  - { "status": "error", "code": "GIT_TREE_DIRTY", "retryWith": ["--force"] }
  + { "ok": false, "error": { "code": "CLI.GIT_TREE_DIRTY", "nextActions": [{ "kind": "run-command", "command": "npx arkenv init --force" }] } }
  ```

### Minor Changes

- #### Add `arkenv check` command and cross-module validation detection _[`#1632`](https://github.com/yamcodes/arkenv/pull/1632) [`01a028d`](https://github.com/yamcodes/arkenv/commit/01a028def38f5e440329f7eeef03773d4a76c46a) [@yamcodes](https://github.com/yamcodes)_

  - Add `arkenv check` CLI command to validate the active environment against the project's env schema, supporting `--schema` (`-s`), repeatable `--env-file`, `--json`, `--quiet`, and `--agent` with CI-friendly exit codes.
  - Add structural `ArkErrors` verification in `@arkenv/core` so cross-module-instance schema evaluation reliably surfaces validation issues.

- #### Add `arkenv example` to update `.env.example` from the schema _[`#1643`](https://github.com/yamcodes/arkenv/pull/1643) [`de8add3`](https://github.com/yamcodes/arkenv/commit/de8add319be8710deb2b83a73442291e65241723) [@yamcodes](https://github.com/yamcodes)_

  `arkenv example` now loads the project schema and writes `.env.example`
  with every declared key. Existing comments and values are preserved
  for keys that remain in the schema; removed keys are dropped; new keys
  are appended. `arkenv init` reuses the same path after scaffolding an
  existing project.

  Usage:

  ```sh
  npx arkenv@latest example
  npx arkenv@latest example --schema ./src/env.ts --json
  ```

### Patch Changes

- #### Drop default `z.coerce` from Zod product samples and scaffold templates _[`#1631`](https://github.com/yamcodes/arkenv/pull/1631) [`ba9f903`](https://github.com/yamcodes/arkenv/commit/ba9f9030e8291a3bc315b164012eb825693e22ba) [@yamcodes](https://github.com/yamcodes)_

  Scaffolded Zod templates, `@arkenv/standard` JSDoc examples, and official example projects now declare numeric and boolean fields with `z.number()` and `z.boolean()` instead of `z.coerce.number()` or `z.coerce.boolean()`, reflecting ArkEnv's built-in pre-coercion for Standard Schema validators.

  ```ts
  import arkenv from "@arkenv/standard";
  import * as z from "zod";

  export const env = arkenv({
    PORT: z.number().default(3000),
    DATABASE_URL: z.url(),
    DEBUG: z.boolean().default(false),
  });
  ```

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

- #### Scaffold Valibot `PORT` as `v.number()` instead of a string transform _[`#1663`](https://github.com/yamcodes/arkenv/pull/1663) [`0cf0e74`](https://github.com/yamcodes/arkenv/commit/0cf0e74e4a2024e21465a55e71ff91711b40c155) [@yamcodes](https://github.com/yamcodes)_

  `arkenv init` with Valibot already imports `@arkenv/standard/valibot`, which binds `@valibot/to-json-schema` for coercion. Generate `PORT` as a numeric schema so the wrapper can coerce `"3000"` instead of requiring `v.transform(Number)`.

  ```ts
  import { arkenv } from "@arkenv/standard/valibot";
  import * as v from "valibot";

  export const env = arkenv({
    PORT: v.optional(
      v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65535)),
      3000
    ),
  });
  ```

## 1.0.0-alpha.14

### Minor Changes

- #### Add `@arkenv/standard/valibot` and `@arkenv/standard/zod-mini` subpaths _[`#1623`](https://github.com/yamcodes/arkenv/pull/1623) [`6d2e3c7`](https://github.com/yamcodes/arkenv/commit/6d2e3c740f4db54767987973d946ddcbd04fe22f) [@yamcodes](https://github.com/yamcodes)_

  Valibot and Zod Mini now have first-class imports that bind JSON Schema converters, so `v.number()` / Mini `z.boolean()` coerce without a manual `toJsonSchema` callback. Root `@arkenv/standard` stays dependency-free. `arkenv init` scaffolds `@arkenv/standard/valibot` for Valibot.

  ```ts
  import { arkenv } from "@arkenv/standard/valibot";
  import * as v from "valibot";

  export const env = arkenv({
    PORT: v.optional(v.number(), 3000),
    DEBUG: v.optional(v.boolean(), false),
  });
  ```

  ```ts
  import { arkenv } from "@arkenv/standard/zod-mini";
  import * as z from "zod/mini";

  export const env = arkenv({
    PORT: z.number(),
    DEBUG: z.boolean(),
  });
  ```

  Install `@valibot/to-json-schema` when using the Valibot subpath, and `zod` when using the Zod Mini subpath (both optional peers). TypeScript must use `moduleResolution: "bundler" | "node16" | "nodenext"`.

### Patch Changes

- #### Load `env.ts` without a populated environment _[`#1622`](https://github.com/yamcodes/arkenv/pull/1622) [`a735e9a`](https://github.com/yamcodes/arkenv/commit/a735e9a7531e3d9fbf6013f1dd814c33b2c9c47a) [@yamcodes](https://github.com/yamcodes)_

  The CLI can now import a project's flat `env.ts` and read declared keys even when the environment is empty.

## 1.0.0-alpha.13

### Major Changes

- #### Support CLI managed preset blocks with apply, remove, and --preset flag _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  Added support for managed hosting preset comment blocks in `arkenv`, allowing safe addition, refreshing, and removal of provider presets without overwriting user-defined fields.

  - The `arkenv preset apply <provider>` command safely injects or refreshes hosting presets within delimited `// @arkenv-preset-start <id>` / `// @arkenv-preset-end <id>` blocks (and role-suffixed blocks for strict layouts).
  - The `arkenv preset remove <provider>` command removes preset blocks and updates `.env.example` while preserving keys shared with other presets.
  - Added the `--preset, -P <provider>` option to `arkenv init` as the canonical flag.
  - Added an `"arkenv": { "schema": "<path>", "layout": "flat" | "strict" }` configuration pointer to `package.json` on `init` for automatic schema discovery.
  - Enforced fail-closed validation on key collisions against unmarked user fields or cross-preset blocks, as well as on malformed markers.
  - Added clean git working tree checks before mutations (`--force` to bypass).

  Usage:

  ```bash
  # Apply or refresh a preset
  npx arkenv@latest preset apply vercel

  # Remove a preset
  npx arkenv@latest preset remove vercel
  ```

  **BREAKING CHANGE**: The `arkenv add host` command has been removed in favor of `arkenv preset apply <provider>`.

  ```diff
  - npx arkenv add host vercel
  + npx arkenv preset apply vercel
  ```

### Minor Changes

- #### Collapse CLI scaffold to canonical env-object family _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  Scaffolding now consistently emits the canonical `export const env = arkenv({ ... })` surface across all supported frameworks (Next.js, Nuxt, Vite, Bun, and Node.js), eliminating ambient declaration `.d.ts` generation and runtime dependency boilerplate.

  Vite and Bun scaffolding now generate the standard `import { env } from "./env"` schema and configure zero-argument plugin registration.

- #### Auto-extend client env in Next.js strict layout _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  `@arkenv/nextjs/server` (and the Standard Schema server entry) now merges the client env automatically in strict layout when `extends` is omitted. `withArkEnv` registers a `#arkenv/client-env` alias (webpack + Turbopack) pointing at your `env/client.ts`.

  ```ts
  import arkenv from "@arkenv/nextjs/server";

  export const env = arkenv({
    DATABASE_URL: "string",
  });
  ```

  Pass an explicit `extends` list (including `extends: []`) to opt out. Flat/simple layout is unchanged. CLI strict scaffolds and docs match the simplified server template.

- #### Add `with-nextjs-zod`, `with-vite-react-zod`, and `mix-and-match` to example registry and scaffold defaults _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  Added starter templates for Next.js (`with-nextjs-zod`), React + Vite (`with-vite-react-zod`), and mixed schema validation (`mix-and-match`) to `arkenv init`:

  ```bash
  # Bootstrap Next.js with Standard Mode and Zod
  npx arkenv@latest init --example with-nextjs-zod my-next-app

  # Bootstrap React + Vite with Standard Mode and Zod
  npx arkenv@latest init --example with-vite-react-zod my-vite-app

  # Bootstrap Node.js with mixed ArkType, Zod, and Valibot
  npx arkenv@latest init --example mix-and-match my-mixed-app
  ```

  - Added `with-nextjs-zod`, `with-vite-react-zod`, and `mix-and-match` to the bundled fallback example registry.
  - Added scaffold `.env` defaults for `with-nextjs-zod`, `with-vite-react-zod`, and `mix-and-match`.

### Patch Changes

- #### Stop reading `.env` during `arkenv init` _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  `arkenv init` no longer opens `.env` files. Schema keys still come from
  `.env.example` or from `process.env` / `import.meta.env` usage in source.
  If `.env.example` is missing, init writes one from detected keys and
  framework defaults instead of stripping values from `.env`.

## 1.0.0-alpha.12

### Patch Changes

- #### Harden runtime import guard for native ESM and CommonJS _[`#1591`](https://github.com/yamcodes/arkenv/pull/1591) [`fec8d08`](https://github.com/yamcodes/arkenv/commit/fec8d088574d0d8c8c58d7c4ddfbe0348f22ea83) [@yamcodes](https://github.com/yamcodes)_

  Separated the CLI binary executable (`src/bin.ts`) from the package root export (`src/index.ts`) so that importing or requiring `arkenv` as a library unconditionally throws a descriptive migration error guiding users to `@arkenv/core` (or `@arkenv/standard`) in both ESM and CommonJS module systems.

  ```ts
  // Importing arkenv in ESM or requiring it in CJS throws immediately:
  import "arkenv"; // 🚨 [ArkEnv] You imported the 'arkenv' package as a library. Starting with v1.0.0, the 'arkenv' package is exclusively the interactive CLI. If you want to validate environment variables in your code, please install and import '@arkenv/core' (or '@arkenv/standard') instead, or run `npx arkenv@latest init` to guide you through setup.
  ```

## 1.0.0-alpha.11

### Patch Changes

- #### Split `--help` options into Global and `init` sections _[`#1487`](https://github.com/yamcodes/arkenv/pull/1487) [`f86887c`](https://github.com/yamcodes/arkenv/commit/f86887c55c13c979451ff85d6d4ec5d3d69113dd) [@yamcodes](https://github.com/yamcodes)_

  List shared flags under **Global options** and scaffolding flags under **init options**, matching the multi-command `/docs/cli` taxonomy.

  ```bash
  npx arkenv@alpha --help
  ```

  ```text
  Usage:
    arkenv init [project-name]    ...
    arkenv add host [provider]    ...

  Global options:
    --yes, -y      Skip prompts and use defaults ...
    --quiet, -q    Quiet mode ...
    --json, -j     Output structured JSON ...
    --agent        Enable non-interactive, machine-readable mode ...
    --help, -h     Show this help message

  init options:
    --example                     Specify an example name ...
    --force, -f                   Bypass checks and force scaffolding
    --no-codegen                  Disable automatic env.gen.ts code generation ...
    --host-preset, -H <preset>    Specify a hosting provider preset ...
  ```

## 1.0.0-alpha.10

### Minor Changes

- #### Add hosting presets for Cloudflare, Railway, Render, and Fly.io _[`#1469`](https://github.com/yamcodes/arkenv/pull/1469) [`a64bd57`](https://github.com/yamcodes/arkenv/commit/a64bd5752a29dcce66fcc0b507320a700a0a5b6e) [@yamcodes](https://github.com/yamcodes)_

  Add hosting presets for Cloudflare, Railway, Render, and Fly.io to the interactive prompt selections in both `arkenv init` and `arkenv add host`.

  Usage:

  ```bash
  npx arkenv@latest add host cloudflare
  ```

  or

  ```bash
  npx arkenv@latest init --host-preset cloudflare
  ```

- #### Support `arkenv add host` for strict multi-file layouts _[`#1434`](https://github.com/yamcodes/arkenv/pull/1434) [`a3d93be`](https://github.com/yamcodes/arkenv/commit/a3d93bedf30fcc46bdaad5966486345dd8f9d75b) [@yamcodes](https://github.com/yamcodes)_

  Support `arkenv add host [provider]` in projects with strict multi-file layouts (`client.ts` and `server.ts`). Automatically partition preset variables into client-prefixed keys for `client.ts` and server-only keys for `server.ts`. Align help text and docs so `add host` is not described as flat-`env.ts`-only.

  Usage:

  ```bash
  npx arkenv@latest add host [provider]
  ```

- #### Auto-extend shared schema in Nuxt strict-layout client entry _[`#1422`](https://github.com/yamcodes/arkenv/pull/1422) [`b1d8bad`](https://github.com/yamcodes/arkenv/commit/b1d8badc33523ea80a5d54683d503ad214337e80) [@yamcodes](https://github.com/yamcodes)_

  **`@arkenv/nuxt`:** When the module runs in strict layout, omitting `extends` in `env/client.ts` auto-merges `SharedSchema` from `env/internal/shared.ts` via `#arkenv/shared-schema`. Applies to both `@arkenv/nuxt/client` and `@arkenv/nuxt/standard/client`. The server entry continues to auto-merge the composed client env.

  **`arkenv` (CLI):** The Nuxt strict scaffold now emits that simplified client template (no manual `SharedSchema` import or `extends` block). Next.js scaffolds remain unchanged.

  Usage:

  ```ts
  import arkenv from "@arkenv/nuxt/client";

  export const env = arkenv({
    NUXT_PUBLIC_API_URL: "string",
  });
  ```

  Auto-merge only runs when the `extends` key is omitted. Any explicit `extends` - including `extends: []` or a custom list - is used as-is and opts out of auto-merge. Strict layout still requires `env/internal/shared.ts` with a `SharedSchema` export — that schema may be empty (`type({})`) when you have no shared variables. A missing file or unusable export fails with a clear diagnostic (rather than silently treating shared as empty).

## 1.0.0-alpha.9

### Minor Changes

- #### Add `add host` command to CLI for adding hosting presets to existing schemas _[`#1419`](https://github.com/yamcodes/arkenv/pull/1419) [`0a559ce`](https://github.com/yamcodes/arkenv/commit/0a559ceaf2f2fcb09bd7026cd07a87a785985766) [@yamcodes](https://github.com/yamcodes)_

  Support adding a hosting provider preset (Vercel or Netlify) to an existing `env.ts` configuration file:

  ```bash
  npx arkenv@alpha add host [provider]
  ```

  - Prompts interactively to select Vercel or Netlify if the provider is omitted.
  - Auto-detects the framework (Next.js, Nuxt, Vite, Bun) and the validator engine (Zod, Valibot, or ArkType) to inject the preset fields with the correct syntax.
  - Fallback to logging the generated variable schemas to stdout with manual configuration instructions if `env.ts` is missing or unparseable.

## 1.0.0-alpha.8

### Minor Changes

- #### Auto-extend client env in Nuxt strict layout _[`#1401`](https://github.com/yamcodes/arkenv/pull/1401) [`e306798`](https://github.com/yamcodes/arkenv/commit/e3067980e80adce174e5591febe43164c7960a97) [@yamcodes](https://github.com/yamcodes)_

  **`@arkenv/nuxt`:** When the module runs in strict layout, omitting `extends` in `env/server.ts` auto-merges the client env via `#arkenv/client-env`. Applies to both `@arkenv/nuxt/server` and `@arkenv/nuxt/standard/server`.

  **`arkenv` (CLI):** The Nuxt strict scaffold now emits that simplified server template (no manual `import ./client` or `extends: [clientEnv]`).

  Usage:

  ```ts
  import arkenv from "@arkenv/nuxt/server";

  export const env = arkenv({
    DATABASE_URL: "string",
  });
  ```

  Auto-merge only runs when the `extends` key is omitted. Any explicit `extends` - including `extends: []` or a list that does not include `clientEnv` - is used as-is and opts out of auto-merge. Existing manual `extends: [clientEnv]` wiring continues to work unchanged.

## 1.0.0-alpha.7

### Major Changes

- #### Drop the `-e` short alias for `init --example` _[`#1378`](https://github.com/yamcodes/arkenv/pull/1378) [`96411dc`](https://github.com/yamcodes/arkenv/commit/96411dc132b86992e4f800bdf60767581429ab25) [@yamcodes](https://github.com/yamcodes)_

  **BREAKING CHANGE**: The `-e` short alias is no longer recognized. Its long form, `--example`, continues to work exactly as before.

  Across the broader CLI ecosystem, `-e` almost universally means `--env` / `--environment`. For a typesafe environment variable library, mapping `-e` to `--example` is a sharp trap: AI agents instinctively reach for `arkenv init -e NODE_ENV=production`, which silently bound to `--example` and consumed the next token as the example name. `-e` is now permanently reserved so it stays free for a future `--env` / `--environment` option. Passing `-e` — standalone or inside a bundle like `-ye` — now fails fast with the standard `Unknown argument: -e` error.

  Migration: replace the short alias with its long form.

  ```bash
  # Before
  arkenv init -e with-vite-react

  # After
  arkenv init --example with-vite-react
  ```

### Minor Changes

- #### Add `with-valibot` to the bundled example registry and scaffold defaults _[`#1389`](https://github.com/yamcodes/arkenv/pull/1389) [`45c7050`](https://github.com/yamcodes/arkenv/commit/45c70509013f639e462da26002419ea435949bef) [@yamcodes](https://github.com/yamcodes)_

  Register the new standalone `with-valibot` example so it is offered alongside `with-zod` when scaffolding, including in the offline fallback registry used when the remote registry fetch fails.

  - Add a `with-valibot` entry to the bundled fallback example registry.
  - Add `with-valibot` env defaults (`HOST`, `PORT`, `NODE_ENV`) to the scaffold defaults map.

### Patch Changes

- #### Improve npm keywords across published packages for discoverability _[`#1387`](https://github.com/yamcodes/arkenv/pull/1387) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [@yamcodes](https://github.com/yamcodes)_

  Clean up and extend the `keywords` field of every published package so npm search, aggregators, and LLM-powered package discovery surface ArkEnv for the terms users actually search for.

  - Remove the misleading `pnpm` keyword from `@arkenv/core` and `@arkenv/standard`, and give every env-related package a shared baseline (`env`, `environment-variables`, `dotenv`, `config`, `validation`, `typesafe`, `standard-schema`) alongside their integration-specific terms.
  - Keep validator-specific terms where they belong: `arktype` on `@arkenv/core`, and `zod` + `valibot` on `@arkenv/standard`.
  - Deduplicate the repeated `arkenv` keyword in `@arkenv/vite-plugin`.
  - Extend the `arkenv` CLI keywords with `create`, `generator`, `env`, `environment-variables`, and `config`.
  - Add a keyword set to `@arkenv/fumadocs-ui`, which previously had none.

## 1.0.0-alpha.6

### Major Changes

- #### Remove the `-C` (`--no-codegen`) and `-a` (`--agent`) short-flag aliases _[`#1355`](https://github.com/yamcodes/arkenv/pull/1355) [`e5f5914`](https://github.com/yamcodes/arkenv/commit/e5f59146a571dcfc595834ce632e7f15604a1932) [@yamcodes](https://github.com/yamcodes)_

  **BREAKING CHANGE**: The `-C` and `-a` short aliases are no longer recognized. Their long forms, `--no-codegen` and `--agent`, continue to work exactly as before (`--agent` still implies `--yes --quiet --json`).

  Short flags for an inverted boolean (`-C`) invite misreading as "enable codegen", and `--agent` targets machines and scripts that gain nothing from a keystroke shortcut. Passing `-C` or `-a` — standalone or inside a bundle like `-ya` — now fails with the standard `Unknown argument` error.

  Migration: replace the short aliases with their long forms.

  ```bash
  # Before
  npx arkenv@alpha init -C
  npx arkenv@alpha init -a

  # After
  npx arkenv@alpha init --no-codegen
  npx arkenv@alpha init --agent
  ```

  All other aliases (`-y`, `-f`, `-q`, `-j`, `-e`, `-h`) are unchanged.

### Minor Changes

- #### Add `-H` alias for the `init --host-preset` flag _[`#1362`](https://github.com/yamcodes/arkenv/pull/1362) [`a2de7b9`](https://github.com/yamcodes/arkenv/commit/a2de7b9ff3be6cb73fefc434d1cd9581262f81e0) [@yamcodes](https://github.com/yamcodes)_

  `--host-preset` now accepts a short `-H` alias, matching the other CLI flags.

  ```bash
  # These are equivalent
  npx arkenv@alpha init --host-preset vercel
  npx arkenv@alpha init -H vercel
  ```

## 1.0.0-alpha.5

### Minor Changes

- #### Add hosting presets to `arkenv init` _[`#1323`](https://github.com/yamcodes/arkenv/pull/1323) [`6aa4262`](https://github.com/yamcodes/arkenv/commit/6aa4262eac97368ed87bb1fae6818e6e781e17be) [@yamcodes](https://github.com/yamcodes)_

  Support optional Vercel and Netlify presets when initializing a project. Preset fields render through validator dialects and client keys use each framework strategy's `clientPrefix`.

  Usage:

  ```bash
  npx arkenv@alpha init --host-preset vercel
  ```

  Or select **Vercel** / **Netlify** in the interactive hosting-preset step. Generated schemas include typed keys such as `VERCEL_ENV` (and `NEXT_PUBLIC_VERCEL_ENV` on Next.js).

- #### Add machine-actionable error codes to `init` JSON output _[`#1336`](https://github.com/yamcodes/arkenv/pull/1336) [`cf74ee1`](https://github.com/yamcodes/arkenv/commit/cf74ee1db30f5865a0ae8a26a3e65a5dadc17345) [@yamcodes](https://github.com/yamcodes)_

  In `--json` / `--agent` mode, every deliberate safety-check refusal now emits a stable, documented error `code` alongside a `retryWith` hint, so agents no longer have to pattern-match on prose to decide how to escalate. Human-readable (non-JSON) output is unchanged.

  - **`REQUIREMENTS_NOT_MET`** - a technical requirement failed. Includes per-requirement `details` with `current`/`expected`. `retryWith: ["--force"]`.
  - **`GIT_TREE_DIRTY`** - the git working tree is not clean. `retryWith: ["--force"]`.
  - **`NON_EMPTY_DIR`** - the target directory is not empty. `retryWith: ["--force"]`.
  - **`INTERNAL`** - an unexpected failure (the CLI broke rather than refused). `retryWith: []`.

  An empty `retryWith` means the refusal cannot be bypassed; a non-empty `retryWith` names the flag(s) to re-run with. Escalation pattern: run without `--force`, inspect `code`/`retryWith`, then retry deliberately.

  Example refusal payload written to `stdout`:

  ```json
  {
    "status": "error",
    "code": "GIT_TREE_DIRTY",
    "message": "Git working tree is not clean.",
    "retryWith": ["--force"]
  }
  ```

## 1.0.0-alpha.4

### Minor Changes

- #### Align Nuxt flat layout across CLI, examples, and build resolution _[`#1299`](https://github.com/yamcodes/arkenv/pull/1299) [`90ac1e1`](https://github.com/yamcodes/arkenv/commit/90ac1e180c6c9e43651313f705b354eb9818d0ce) [@yamcodes](https://github.com/yamcodes)_

  Forward-port flat layout support for Nuxt on v1 by aligning CLI scaffolding, build-time validation, runtime proxy behavior, and `@arkenv/build` layout resolution.

  Usage:

  ```ts
  // nuxt.config.ts
  export default defineNuxtConfig({
    modules: ["@arkenv/nuxt/module"],
    arkenv: { layout: "flat" },
  });
  ```

  ```ts
  // env.ts
  import arkenv from "@arkenv/nuxt";

  export const env = arkenv({
    DATABASE_URL: "string",
    NUXT_PUBLIC_API_URL: "string",
    NODE_ENV: "'development' | 'production' | 'test' = 'development'",
  });
  ```

  - `arkenv` init wizard presents "Flat (Recommended)" for Nuxt and scaffolds a flat `env.ts`
  - `@arkenv/build` `resolveLayout()` accepts `"flat"` as an alias for the single-file layout mode
  - Nuxt examples and playgrounds use flat layout conventions

### Patch Changes

- #### Generate `.env` and `.env.example` files and configure pnpm approved builds whitelisting during initialization _[`#1292`](https://github.com/yamcodes/arkenv/pull/1292) [`3cdbac9`](https://github.com/yamcodes/arkenv/commit/3cdbac94e150f98c88ae05af1d8351f29531471f) [@yamcodes](https://github.com/yamcodes)_

  - Generate default `.env` and `.env.example` files during initialization if they do not exist to prevent Node/tsx `--env-file` boot crashes.
  - Parse existing `.env` file and securely strip all values to generate `.env.example` when `.env.example` is missing to avoid leaking user credentials to source control.
  - Automatically check and update `.gitignore` in existing projects to ignore `.env` and `.env.local` files.
  - Skip overwriting pre-existing files when their scaffolding action is set to `"create"`.
  - Configure pnpm build whitelisting for `esbuild` during project scaffolding if `pnpm` is the detected package manager. This writes the `onlyBuiltDependencies` field to `package.json` and creates or updates a `pnpm-workspace.yaml` file with the `allowBuilds` configuration before running the installation phase.
  - Add a runtime guardrail to throw a friendly error when the CLI is imported as a library to guide upgrading library users to `@arkenv/core`.

## 1.0.0-alpha.3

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

## 0.2.11

### Patch Changes

- #### Introduce Nuxt support _[`#1191`](https://github.com/yamcodes/arkenv/pull/1191) [`a3e32db`](https://github.com/yamcodes/arkenv/commit/a3e32db63b0b694e11487950507c06fa7b1466b0) [@yamcodes](https://github.com/yamcodes)_

  Introduce `@arkenv/nuxt` integration package providing a Nuxt module for automatic environment variable validation and runtimeConfig mapping, and add Nuxt support to the CLI scaffold wizard. The Nuxt adapter elegantly embraces Nuxt's native configuration exposure by automatically reading from `window.__NUXT__.config.public`, eliminating the need for developers to manually pass a `runtimeEnv` or `useRuntimeConfig()` map.

## 0.2.10

### Patch Changes

- #### Check git working tree is clean before `arkenv init` _[`#1151`](https://github.com/yamcodes/arkenv/pull/1151) [`4e6300c`](https://github.com/yamcodes/arkenv/commit/4e6300cb769efd626a69edbf7a38f520e796f386) [@yamcodes](https://github.com/yamcodes)_

  The CLI now verifies the git working tree is clean before modifying files in the existing-project flow. If the working tree is dirty and `--force` is not provided, the command aborts with a clear error message. Use `--force` to bypass this check.

  Non-git repositories and clean working trees proceed normally without any extra prompts.

- #### Automatically wrap Next.js config with `withArkEnv` during `arkenv init` _[`#1150`](https://github.com/yamcodes/arkenv/pull/1150) [`4a267e5`](https://github.com/yamcodes/arkenv/commit/4a267e5c1ca18fc2ac7ba720decb6681834f9ebf) [@yamcodes](https://github.com/yamcodes)_

  Running `arkenv init` in a Next.js project now auto-detects `next.config.ts` (or `.js`/`.mts`/`.mjs`) and wraps the default export with `withArkEnv`:

  ```ts
  // next.config.ts - before
  export default {
    experimental: {},
  };

  // next.config.ts - after
  import { withArkEnv } from "@arkenv/nextjs/config";
  export default withArkEnv({
    experimental: {},
  });
  ```

  - Add `transformNextjsConfig` AST transformer to wrap default exports with `withArkEnv` using magicast
  - Add `findNextjsConfig` and `bootstrapNextjsConfig` utilities for Next.js config discovery and mutation
  - Integrate Next.js config bootstrapping into the CLI executor during `arkenv init`
  - Fix next-steps suppression: show manual `withArkEnv` instructions even when the AI skill is detected if auto-bootstrapping failed

## 0.2.9

### Patch Changes

- #### Update Next.js scaffold templates to use default import `arkenv` _[`#1140`](https://github.com/yamcodes/arkenv/pull/1140) [`befcefa`](https://github.com/yamcodes/arkenv/commit/befcefa83f6823f4c3f5e54a83ee5ae1112e1e55) [@yamcodes](https://github.com/yamcodes)_

  Change the generated `env.ts` templates to import the default `arkenv` factory from the generated config helper instead of the named `createEnv` import, ensuring compatibility with the ArkType IDE extension.

- #### Improve readability of recommended framework option in init wizard _[`2bd5cd4`](https://github.com/yamcodes/arkenv/commit/2bd5cd4f71fc091348df2fde2c3ccddd6d89d9d9) [@yamcodes](https://github.com/yamcodes)_

  Move the "(Recommended)" text from the framework selection hint to the option label to make the recommendation more prominent during initialization.

- #### Restrict Next.js shared scaffold templates to NODE*ENV *[`#1135`](https://github.com/yamcodes/arkenv/pull/1135) [`2ab778e`](https://github.com/yamcodes/arkenv/commit/2ab778eda2c3920009ad577e091ee0cfd68d71b7) [@yamcodes](https://github.com/yamcodes)\_

  Treat `PORT` as a server-only variable instead of a shared variable in scaffold templates and strict layout generators. This ensures that custom variables or variables like `PORT` are not placed in `shared` sections, avoiding potential client-side hydration mismatches in Next.js applications.

## 0.2.8

### Patch Changes

- #### Default Next.js layout selection to Simple (1-file) layout _[`#1120`](https://github.com/yamcodes/arkenv/pull/1120) [`9563b47`](https://github.com/yamcodes/arkenv/commit/9563b47a69f376f5d91c84116c4ff36c50133837) [@yamcodes](https://github.com/yamcodes)_

  Change the CLI prompt layout selection ordering to present "Simple" as the recommended first choice and "Strict" as the second choice. Update the non-interactive wizard flow to default to the simple (Unified) layout.

- #### Fix env.gen import path in strict layout and export default alias _[`#1121`](https://github.com/yamcodes/arkenv/pull/1121) [`e75194e`](https://github.com/yamcodes/arkenv/commit/e75194e8883abea2ca2dd1b598b880977052d14f) [@yamcodes](https://github.com/yamcodes)_

  Correct the hardcoded import path to generated factory in Next.js 3-file strict mode client template. Also export `createEnv` as default export (aliased as `arkenv`) in the generated `env.gen.ts` file.

## 0.2.7

### Patch Changes

- #### Format empty schema objects cleanly in scaffolding _[`#1116`](https://github.com/yamcodes/arkenv/pull/1116) [`b62ebbd`](https://github.com/yamcodes/arkenv/commit/b62ebbd316db239295884a32348d1a496e8cd49b) [@yamcodes](https://github.com/yamcodes)_

  Format empty schema objects cleanly as `{}` on a single line (instead of multi-line empty blocks with trailing whitespace) during project scaffolding.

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

## 0.2.6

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

- #### Update Next.js scaffolding template to use codegen workflow _[`#1092`](https://github.com/yamcodes/arkenv/pull/1092) [`c6c30ab`](https://github.com/yamcodes/arkenv/commit/c6c30abbc1df4bb74b2ab5c6f689fcae557ffb05) [@yamcodes](https://github.com/yamcodes)_

  Update the CLI `nextjs` scaffolding template to adopt the new `@arkenv/nextjs/config` codegen workflow. The generated `env.ts` file now imports the auto-generated `createEnv` factory from `env.gen.ts` instead of directly importing from `@arkenv/nextjs`, which eliminates the need to manually destructure `runtimeEnv` variables.

  Additionally, update the CLI usage instructions to guide developers on wrapping their Next.js configuration using the `withArkEnv` helper inside `next.config.ts`.

  #### Add `--no-codegen` CLI option and dedicated prompt for Next.js scaffolding

  Introduce a `--no-codegen` (or `-C`) option and an interactive prompt to allow developers to opt out of the Next.js automatic environment variable code generation workflow. When opted out, the CLI scaffolds the project to use standard runtimeEnv destructuring and skips post-scaffold code generation bootstrapping.

## 0.2.5

### Patch Changes

- #### Automatically detect installed ArkEnv agent skill _[`#1090`](https://github.com/yamcodes/arkenv/pull/1090) [`00f504f`](https://github.com/yamcodes/arkenv/commit/00f504f133e38b039cb2802a12162cee5efa1f23) [@yamcodes](https://github.com/yamcodes)_

  During initialization, check if the `arkenv` agent skill is already present in the workspace. If detected, the installation prompt and setup are bypassed, defaulting to `false`, and an informational message confirming the detection is logged.

- #### Scaffold scanned environment variables as optional types during bootstrap _[`#1083`](https://github.com/yamcodes/arkenv/pull/1083) [`182d1af`](https://github.com/yamcodes/arkenv/commit/182d1af57df5761adb217b0b823b0ddb6d2b5181) [@yamcodes](https://github.com/yamcodes)_

  The CLI now generates optional schemas without default fallback values for custom/scanned environment keys during bootstrap:

  - **ArkType**: Scaffolds fields with `"string?"` instead of `"string = ''"`
  - **Zod**: Scaffolds fields with `z.string().optional()` instead of `z.string().default("")`
  - **Valibot**: Scaffolds fields with `v.optional(v.string())` instead of `v.optional(v.string(), "")`

## 0.2.4

### Patch changes

- #### Fix empty sections in Next.js scaffolded schema _[`7756fcf`](https://github.com/yamcodes/arkenv/commit/7756fcf2bb5012c65d61783d6dda96976fbffe11) [@yamcodes](https://github.com/yamcodes)_

  The CLI no longer emits empty `server: {}`, `client: {}`, or `shared: {}` blocks when no variables belong to that section. Previously, scaffolding a project with no `NEXT_PUBLIC_*` variables produced `client: {}`, which caused a TypeScript error:

  ```
  Type '{}' is missing the following properties from type '{ PORT: never; NODE_ENV: never; }': PORT, NODE_ENV
  ```

  `server`, `client`, and `shared` sections are now conditionally omitted when empty. `runtimeEnv` is always emitted as it is required by `@arkenv/nextjs`. This applies across all three validator templates (ArkType, Zod, Valibot).

## 0.2.3

### Patch changes

- #### Add Next.js support to ArkEnv CLI _[`97f4c17`](https://github.com/yamcodes/arkenv/commit/97f4c17088cfe8e5554ebc232d3faedb71492049) [@yamcodes](https://github.com/yamcodes)_

  ArkEnv CLI now fully supports initializing ArkEnv in Next.js projects.

  - Automatically detect Next.js projects via `package.json` dependencies or config files (`next.config.ts`, `next.config.js`, etc.).
  - Configure framework settings, skip redundant type definition scaffolding, and install `@arkenv/nextjs` along with `arktype` (which is required by the integration, even when selecting a different validator like Zod or Valibot).
  - Dynamically split detected variables into `server`, `client`, and `shared` fields based on the selected validator (ArkType, Zod, or Valibot), mapping browser/shared variables in the `runtimeEnv` block to prevent server secrets from leaking.

## 0.2.2

### Patch changes

- #### Allow scaffolding into non-empty directory when `--force` is used _[`#1061`](https://github.com/yamcodes/arkenv/pull/1061) [`3a08754`](https://github.com/yamcodes/arkenv/commit/3a08754d39dd36a5e1715bd7ffcc6135e91371ef) [@yamcodes](https://github.com/yamcodes)_

  Ensure `--force` permits new-project scaffolding into a non-empty directory (e.g. `.`) while preventing silent overwrites of user files via a preflight collision check.

- #### Refactor prompt wizard and steps to be pure and typesafe _[`#1060`](https://github.com/yamcodes/arkenv/pull/1060) [`85380d6`](https://github.com/yamcodes/arkenv/commit/85380d624c09d473e04cc14382074bbfc06dbf11) [@yamcodes](https://github.com/yamcodes)_

  Refactored the interactive prompt wizard and individual steps to be pure, modular, and typesafe. Steps now accept explicit configuration options and return normalized results instead of reading the filesystem directly or relying on global mock state.

- #### Strip example `packageManager` fields during scaffolding _[`#1055`](https://github.com/yamcodes/arkenv/pull/1055) [`a30c9ae`](https://github.com/yamcodes/arkenv/commit/a30c9ae949c11f7a1d859c26f2049cda1a7b33f0) [@pullfrog](https://github.com/apps/pullfrog)_

  Remove copied example `packageManager` fields during new project scaffolding so installs use the package manager selected by the CLI.

## 0.2.1

### Patch changes

- #### Fix --help table alignment _[`#1052`](https://github.com/yamcodes/arkenv/pull/1052) [`cf7bd02`](https://github.com/yamcodes/arkenv/commit/cf7bd022ab5477cf5bfbb2132b4d09fac703b9cf) [@yamcodes](https://github.com/yamcodes)_

- #### Support POSIX-style short-flag bundling in CLI parser _[`#1047`](https://github.com/yamcodes/arkenv/pull/1047) [`b2e4865`](https://github.com/yamcodes/arkenv/commit/b2e4865dfa5cd84370781899d7f0862dbff544d5) [@yamcodes](https://github.com/yamcodes)_

  Enables combining multiple short flags (e.g. `-yq` instead of `-y -q` or `-yfq` instead of `-y -f -q`) in CLI commands. Flag values starting with `-` (e.g. `init -e -abc`) are preserved without expansion.

- #### Validate valued CLI flags and reject missing values _[`#1051`](https://github.com/yamcodes/arkenv/pull/1051) [`dec2581`](https://github.com/yamcodes/arkenv/commit/dec2581e87d10fd45835f9bad1666a62068975b2) [@yamcodes](https://github.com/yamcodes)_

  Add parser-level validation to reject flags that require a value (e.g. `--example` or `-e`) when they are passed without one. A validation error message is set, and the CLI exits with status code 1.

## 0.2.0

### Minor changes

- #### Replace `--name`/`-n` flag with `[project-name]` positional argument on `init` command _[`#1041`](https://github.com/yamcodes/arkenv/pull/1041) [`3c1c462`](https://github.com/yamcodes/arkenv/commit/3c1c462b3ac763dbe405a507fee71ef01a5a1e1c) [@yamcodes](https://github.com/yamcodes)_

  The `init` command now accepts an optional `[project-name]` positional argument (e.g., `arkenv init my-new-project` or `arkenv init .`).

  The `--name` and `-n` flags have been removed.

  **BREAKING CHANGE**: The `--name` / `-n` flags are no longer supported and will result in a parsing error. Use the positional `[project-name]` argument instead.

### Patch changes

- #### Fix working directory resolution when executing via monorepo scripts _[`169d9bf`](https://github.com/yamcodes/arkenv/commit/169d9bf3028a4ec50a8938742f635bae63286a3e) [@yamcodes](https://github.com/yamcodes)_

  Ensure that the CLI processes paths and directory status checks relative to the directory where the command was initiated (`INIT_CWD`), rather than the monorepo root.

  This fixes issues where running the CLI locally via workspace runners like `pnpm arkenv` from outside the workspace root failed with empty-directory checks.

- #### Fix scaffolding templates for Zod and Valibot validators _[`#1034`](https://github.com/yamcodes/arkenv/pull/1034) [`1c0dbb9`](https://github.com/yamcodes/arkenv/commit/1c0dbb9d9fa8ca1e8b289b895ca8b3d0838a4ecd) [@yamcodes](https://github.com/yamcodes)_

  Vite and Bun fullstack templates now wrap schemas in `type({...})`:

  ```ts
  import { type } from "arkenv";
  import * as z from "zod";

  export const Env = type({
    PORT: z.coerce.number(),
  });
  ```

  Vanilla templates now call `arkenv({...})` directly without wrapping:

  ```ts
  import arkenv from "arkenv/standard";
  import * as z from "zod";

  export const env = arkenv({
    PORT: z.coerce.number(),
  });
  ```

- #### `--example` now forces the new-project wizard regardless of the current directory _[`#1042`](https://github.com/yamcodes/arkenv/pull/1042) [`9116f33`](https://github.com/yamcodes/arkenv/commit/9116f3329ddf0203df046980afa13b2a218ccd1a) [@yamcodes](https://github.com/yamcodes)_

  Previously, passing `--example` in a non-empty directory (or one that already has a
  `package.json`) would silently fall through to the existing-project flow, ignoring the
  flag entirely. The flag now always triggers the new-project wizard:

  ```sh
  # Works even in a non-empty directory or one with package.json
  arkenv init --example basic
  ```

  **Special case – `arkenv init . --example basic`**: If you explicitly pass `.` as the
  project name (or type it at the prompt) and the current directory is **not empty**, the
  CLI aborts with a clear error instead of scaffolding into the dirty directory. When the
  directory **is** empty, `.` is used for the current directory while the package name is
  normalized to the current directory's basename as before.

## 0.1.0

### Minor changes

- #### Enforce technical requirements during `arkenv init` _[`#1028`](https://github.com/yamcodes/arkenv/pull/1028) [`77e7235`](https://github.com/yamcodes/arkenv/commit/77e7235f082d3a8006694eb7a4c2ad4535427655) [@yamcodes](https://github.com/yamcodes)_

  **BREAKING CHANGE**: The CLI now performs early checks for technical requirements and will exit with an error if they are not met.

  The following requirements are now enforced:

  - Node.js version >= 22
  - TypeScript version >= 5.1
  - `strict: true` in `tsconfig.json`
  - `moduleResolution` set to `bundler`, `node16`, or `nodenext` in `tsconfig.json`
  - Existence of `package.json`

  **Migration**: Ensure your environment and configuration meet these requirements before running `arkenv init`. If you need to bypass these checks, or force scaffolding in a non-empty directory, use the `--force` (or `-f`) flag.

### Patch changes

- #### Fix pluralization and 0-case in environment variable detection messages _[`1c4f566`](https://github.com/yamcodes/arkenv/commit/1c4f566d4812c4eaaef03f6cb3ec2598bb39d372) [@yamcodes](https://github.com/yamcodes)_

  The CLI now correctly handles singular and plural cases for detected environment variables (e.g., "1 key" vs "2 keys"). It also correctly suppresses the prompt when no variables are detected.

- #### Add "New Project Flow" into `arkenv init` _[`#1030`](https://github.com/yamcodes/arkenv/pull/1030) [`216d232`](https://github.com/yamcodes/arkenv/commit/216d232d92eb0e777605766572a7898bcf283c2e) [@yamcodes](https://github.com/yamcodes)_

  The `arkenv init` command now supports scaffolding complete projects from verified examples when run in an empty directory.

  - **Smart Detection**: Automatically enters "New Project Flow" in empty directories or when `--force` is used.
  - **Example Selection**: Interactive prompt to choose from curated examples (Vite, Bun, Zod, etc.).
  - **New Flags**:
    - `--example`, `-e`: Skip the prompt and specify an example name (e.g., `with-vite-react`).
    - `--name`, `-n`: Specify the project name for the scaffolded project.
  - **Auto-Install**: Automatically detects and runs the package manager's installation command.

  Usage:

  ```bash
  # Interactive flow in an empty directory
  arkenv init

  # Non-interactive scaffolding
  arkenv init --example with-vite-react --name my-new-app
  ```

## 0.0.10

### Patch changes

- #### Add "(Recommended)" label to various prompts for consistency _[`da77efb`](https://github.com/yamcodes/arkenv/commit/da77efb0ff22a998848f94f357cb5e3ced325b98) [@yamcodes](https://github.com/yamcodes)_
- #### Fix init wizard for Ctrl+C _[`#1024`](https://github.com/yamcodes/arkenv/pull/1024) [`f829e54`](https://github.com/yamcodes/arkenv/commit/f829e543c7e9811b116211c0208a2bd99ab0c840) [@yamcodes](https://github.com/yamcodes)_

  Fix the init wizard to abort immediately when prompts are canceled or overwrite is declined.

## 0.0.9

### Patch changes

- #### Refined setup experience in `arkenv init` _[`#1016`](https://github.com/yamcodes/arkenv/pull/1016) [`d536ed7`](https://github.com/yamcodes/arkenv/commit/d536ed7f481f5b81df75329e2eee46c3f9ce1b91) [@yamcodes](https://github.com/yamcodes)_

  - **Clearer Framework Options**: Updated terminology to better distinguish between server-side runtime validation and client-side bundling integrations.
  - **Architecture Detection**: Improved detection logic recommends the most efficient configuration based on your project's features.
  - **Better In-File Guidance**: Generated templates now include comments clarifying validation behavior for your specific environment.

- #### Add keyboard navigation hints _[`ac3adcc`](https://github.com/yamcodes/arkenv/commit/ac3adcc26a121975981655fb5c339e95084328bf) [@yamcodes](https://github.com/yamcodes)_

- #### Improve Ctrl+C handling and implement graceful shutdown _[`#1019`](https://github.com/yamcodes/arkenv/pull/1019) [`102ce4a`](https://github.com/yamcodes/arkenv/commit/102ce4a60b82b88734d3d7c81d4ae430738bc277) [@yamcodes](https://github.com/yamcodes)_

  - Implemented graceful shutdown for `SIGINT` (Ctrl+C) to flush logs and JSON data, with a 2-second safety timeout and support for immediate exit on a second Ctrl+C.
  - Corrected exit code (130) for `SIGINT` terminations.
  - Fixed a bug where the `init` wizard would continue after a prompt was cancelled.

- #### Respect `tsconfig.json` for path resolution and scaffolding _[`#1013`](https://github.com/yamcodes/arkenv/pull/1013) [`0a18edd`](https://github.com/yamcodes/arkenv/commit/0a18edd97564b5b178bd20235a1bb0c20ed375ab) [@yamcodes](https://github.com/yamcodes)_

  The ArkEnv CLI now dynamically resolves configuration paths and scans project files by respecting `tsconfig.json` settings (`rootDir`, `paths`, `baseUrl`).

  Key improvements include:

  - **Robust `tsconfig` Parser**: Added support for parsing `tsconfig.json` files with comments (`jsonc-parser`), handling `extends`, `rootDir`, `baseUrl`, and `paths` alias resolution.
  - **Dynamic Scaffolding Defaults**: Updated `init` scaffolding logic to suggest project-appropriate default paths based on `compilerOptions.rootDir` rather than hardcoding `./src/env.ts`.
  - **Advanced Environment Scanning**: Enhanced `getEnvExampleKeys` to scan project source files for `process.env` and `import.meta.env` usages, correctly resolving aliased imports (e.g. `@/env`).
  - **Framework & Package Manager Detection**: Leveraged parsed `tsconfig.json` context to accurately identify project frameworks and package managers.

## 0.0.8

### Patch changes

- #### Fix JSON output routing and improve CLI reliability _[`#1000`](https://github.com/yamcodes/arkenv/pull/1000) [`ce1a849`](https://github.com/yamcodes/arkenv/commit/ce1a8496be36960078cdae87b9ae980e1d7dfd79) [@yamcodes](https://github.com/yamcodes)_

  Fixed several inconsistencies in how the CLI reports its progress and errors:

  - **Correct JSON Stream Routing**: When using `--json`, interactive logs and progress updates are now correctly routed to `stderr`. This ensures that `stdout` contains only valid, pipeable JSON data.
  - **Improved Silent Mode**: Fixed a bug where some ANSI escape codes could leak into the output when running in `--quiet` mode.
  - **Accurate Exit Codes**: The CLI now consistently exits with a non-zero status code when a process is cancelled or fails, improving compatibility with CI/CD pipelines.
  - **Safer Error Logging**: Error stacks and crash details are now routed exclusively to `stderr`, preventing them from corrupting structured output.

- #### Improve CLI output formatting and visual consistency _[`#1008`](https://github.com/yamcodes/arkenv/pull/1008) [`7228020`](https://github.com/yamcodes/arkenv/commit/722802003cc0425db73add2937403ba57d8b2efa) [@yamcodes](https://github.com/yamcodes)_

  - Standardized formatting of paths, filenames, and commands using a light blue color.
  - Updated all interactive prompts and instruction messages to use consistent code styling.

- #### Improve reliability and transparency of initialization process _[`#1000`](https://github.com/yamcodes/arkenv/pull/1000) [`ce1a849`](https://github.com/yamcodes/arkenv/commit/ce1a8496be36960078cdae87b9ae980e1d7dfd79) [@yamcodes](https://github.com/yamcodes)_

  Improved the `init` command to be more robust and informative:

  - **Resilient Scaffolding**: The initialization process is now more atomic, validating the plan before applying changes to minimize partial configurations on failure.
  - **Enhanced Debugging in Quiet Mode**: When running with `--quiet` (common in CI), output from dependency installation is now buffered and only displayed if the installation fails, providing critical context without cluttering successful runs.
  - **Improved Framework Detection**: Auto-detection of Bun environments is now more reliable, correctly identifying the runtime even when dependencies are not yet installed.
  - **Clearer Error Reporting**: Provides more specific error messages and instructions when individual scaffolding steps fail.

- #### Robust project configuration and comment preservation _[`#1000`](https://github.com/yamcodes/arkenv/pull/1000) [`ce1a849`](https://github.com/yamcodes/arkenv/commit/ce1a8496be36960078cdae87b9ae980e1d7dfd79) [@yamcodes](https://github.com/yamcodes)_

  Improved how the CLI modifies project files to be more respectful of user configuration:

  - **Preserve Comments and Formatting**: Updating `tsconfig.json` now uses a non-destructive parser that preserves your comments, indentation, and existing formatting.
  - **Reliable Plugin Injection**: Injection of ArkEnv plugins into `vite.config.ts` and `bun.config.ts` now uses AST-based manipulation, making it much more robust against varied coding styles and existing configurations.
  - **Improved Atomic Writes**: File system operations now use a more centralized and tested abstraction, reducing the risk of file corruption during scaffolding.

## 0.0.7

### Patch changes

- #### Prevent duplicate ArkEnv type injections in `env.d.ts` _[`#987`](https://github.com/yamcodes/arkenv/pull/987) [`6403a08`](https://github.com/yamcodes/arkenv/commit/6403a080178f1ccd58519e65ed4e6f69b9af0aff) [@yamcodes](https://github.com/yamcodes)_

  Fixed an issue where the CLI would append ArkEnv type definitions multiple times if the `// @arkenv-types` marker was missing but the types were already present. The CLI now detects existing `ImportMetaEnvAugmented` (Vite) and `ProcessEnvAugmented` (Bun) definitions to avoid duplication.

- #### Improve CLI feedback for Vite config and type definitions _[`#992`](https://github.com/yamcodes/arkenv/pull/992) [`b89a7e8`](https://github.com/yamcodes/arkenv/commit/b89a7e88effa6705c6de41a6238342140ac30692) [@yamcodes](https://github.com/yamcodes)_

  - Only log "Updated vite.config.ts" if the file was actually modified.
  - Clarify the type definition append step and provide feedback if the update was skipped.

## 0.0.6

### Patch changes

- #### Generate `env.d.ts` file for plugins _[`#969`](https://github.com/yamcodes/arkenv/pull/969) [`93389bd`](https://github.com/yamcodes/arkenv/commit/93389bd185e47c1bc62383f666e14afd244128a8) [@yamcodes](https://github.com/yamcodes)_

  When installing the Vite plugin or the Bun plugin, a matching `env.d.ts` will be generated if one is not present.

  If one _is_ present, the CLI will offer to append the necessary types to it.

  This allows for typesafety when calling via `process.env` or `import.meta.env`, see: [https://arkenv.js.org/docs/vite-plugin/typing-import-meta-env](https://arkenv.js.org/docs/vite-plugin/typing-import-meta-env)

- #### Add default values to the initial env keys _[`07eed0f`](https://github.com/yamcodes/arkenv/commit/07eed0f8a7288f8e31f5e2e22a6d37648e82b84e) [@yamcodes](https://github.com/yamcodes)_

  The initial env keys (`NODE_ENV`, `PORT`) now recieve default values so the code runs even if the user didn't set them up in their `.env` file.

## 0.0.5

### Patch changes

- #### Add agent skill support _[`#945`](https://github.com/yamcodes/arkenv/pull/945) [`63d6237`](https://github.com/yamcodes/arkenv/commit/63d6237d5d928e965aca64e473e7940eedc019cf) [@yamcodes](https://github.com/yamcodes)_

  The CLI now has a new `--agent` flag that lets the ArkEnv agent skill interact with it in a token-sensitive way. The skill has been updated to support this new mode.

  Also, the CLI will now suggest to install the agent skill for you when in non-`--agent` mode.

  Read more in the [ArkEnv CLI docs](https://arkenv.js.org/docs/cli).

- #### Improve "done" message text _[`#954`](https://github.com/yamcodes/arkenv/pull/954) [`fe10ef4`](https://github.com/yamcodes/arkenv/commit/fe10ef416d4605a3f0486d2dd32a68c7a6521d95) [@yamcodes](https://github.com/yamcodes)_

  The output now clearly distinguishes between the local scaffolding and the AI-powered refinement:

  ```
      1 │
      2 ◇  Next steps ─────────────────────────────────────────────────────────────────╮
      3 │                                                                              │
      4 │  1. Check ./src/env.ts and refine your environment schema.                   │
      5 │  2. Import and use: import { env } from "./src/env"                          │
      6 │  3. (Recommended) Install the AI skill: pnpm dlx skills add yamcodes/arkenv  │
      7 │     Then run /arkenv inside your AI assistant to finish.                     │
      8 │                                                                              │
      9 ├──────────────────────────────────────────────────────────────────────────────╯
     10 │
     11 └  ⛯ ArkEnv scaffolding complete. Happy coding!
  ```

- #### Install framework plugins _[`#948`](https://github.com/yamcodes/arkenv/pull/948) [`1dca74c`](https://github.com/yamcodes/arkenv/commit/1dca74c26a00681794943526ada6923a5aee6330) [@yamcodes](https://github.com/yamcodes)_

  The ArkEnv CLI now installs framework plugins as part of the scaffolding process if a relevant runtime/framework is selected.

- #### Passthrough `--yes` and `--quiet` to underlying process _[`#952`](https://github.com/yamcodes/arkenv/pull/952) [`10cbb7d`](https://github.com/yamcodes/arkenv/commit/10cbb7d4061ad868f313660709db39e35260c94e) [@yamcodes](https://github.com/yamcodes)_

  The ArkEnv CLI will now pass the flags `--yes` and `--quiet` to underlying processes.

  This means that if you run:

  ```sh
  pnx @arkenv/cli init --yes
  ```

  It would now use the recommended settings and avoid prompts even in sub-processes like the Vercel Skills process to add the ArkEnv skill.

  Similarly, if you run:

  ```sh
  pnx @arkenv/cli init --quiet
  ```

  You will not be exposed to the underlying Vercel Skills output, except for errors which are buffered in memory. (Resolves on exit code 0, discarding buffered output on success)

## 0.0.4

### Patch changes

- #### Add ArkEnv Agent Skill as recommended next step _[`#944`](https://github.com/yamcodes/arkenv/pull/944) [`718fb4b`](https://github.com/yamcodes/arkenv/commit/718fb4bdfbefca9cbf4da32abf252642f5f19377) [@yamcodes](https://github.com/yamcodes)_
- #### Adapt CLI templates for framework plugins (Vite/Bun) _[`#943`](https://github.com/yamcodes/arkenv/pull/943) [`eba2f83`](https://github.com/yamcodes/arkenv/commit/eba2f83090bec585961da834473af2647837d5e1) [@yamcodes](https://github.com/yamcodes)_

## 0.0.3

### Patch changes

- #### Improve CLI UI and fix installation output _[`#904`](https://github.com/yamcodes/arkenv/pull/904) [`ef17a38`](https://github.com/yamcodes/arkenv/commit/ef17a38983aac4a167883f6855e22fecfc797ee2) [@yamcodes](https://github.com/yamcodes)_

  - Display CLI version on the help page and at startup
  - Fix "doubling up" of terminal output during dependency installation by piping process output
  - Resolve Node.js DEP0190 deprecation warning in scaffolding logic

- #### Auto-detect `.env.example` keys during init and suggest schema _[`#904`](https://github.com/yamcodes/arkenv/pull/904) [`ef17a38`](https://github.com/yamcodes/arkenv/commit/ef17a38983aac4a167883f6855e22fecfc797ee2) [@yamcodes](https://github.com/yamcodes)_

  - Robust parsing of `.env.example` to extract variable keys
  - Integration with the `init` wizard to suggest keys for scaffolding
  - Minimal scaffolding templates without introductory comments or platform notes
  - Simplified CLI output with live dependency installation progress
  - Updated CLI documentation and added post-scaffold guidance to refine types

## 0.0.2

### Patch changes

- #### Ctrl+C now quits the CLI _[`0781031`](https://github.com/yamcodes/arkenv/commit/07810318a75f74d9c57b90f665ef1e5b2117b5fc) [@yamcodes](https://github.com/yamcodes)_
- #### Detect existing setups _[`0781031`](https://github.com/yamcodes/arkenv/commit/07810318a75f74d9c57b90f665ef1e5b2117b5fc) [@yamcodes](https://github.com/yamcodes)_

  The CLI now checks for an existing ArkEnv setup and offers to abort or override accordingly.

## 0.0.1

### Patch changes

- #### ArkEnv CLI _[`#897`](https://github.com/yamcodes/arkenv/pull/897) [`bd77362`](https://github.com/yamcodes/arkenv/commit/bd773620ed4b3391deb311e9efd2a5284cb30b4a) [@yamcodes](https://github.com/yamcodes)_

  Introducing the `@arkenv/cli` tool to easily scaffold ArkEnv inside your project.

  The CLI provides an interactive wizard to onboard your project to ArkEnv with optimal configuration for your specific framework and schema validator.

  **Features:**

  - **Framework Detection**: Automatically detects if you are using Vite, Bun, or Node.js to provide the correct installation instructions.
  - **Validator Selection**: Supports scaffolding environment templates using ArkType (recommended), Zod, or Valibot.
  - **Strict Mode Enforcement**: Checks and prompts to enforce `strict: true` in your `tsconfig.json` for proper type safety.

  **Usage:**

  Run the CLI in your project root using your preferred package manager:

  ```bash
  pnx @arkenv/cli init
  # or
  npx @arkenv/cli init
  # or
  bunx @arkenv/cli init
  ```
