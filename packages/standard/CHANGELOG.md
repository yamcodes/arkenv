# @arkenv/standard

## 1.0.6

### Patch Changes

- #### Accept schemas that JSON Schema can't describe _[`#2456`](https://github.com/yamcodes/arkenv/pull/2456) [`748a722`](https://github.com/yamcodes/arkenv/commit/748a7223b6263cb5192b5f6c4b1f5e50aab12144) [@yamcodes](https://github.com/yamcodes)_

	
	Schemas such as `z.coerce.date()` failed the whole parse while coercion was on, because JSON Schema has no type for them. ArkEnv now passes them the original string, and still coerces everything else.
	
	```ts
	import arkenv from "@arkenv/standard";
	import { z } from "zod";
	
	const env = arkenv({
	  PORT: z.number(),
	  LAUNCH: z.coerce.date(), // used to fail
	});
	```
	
	This also fixes `z.coerce.bigint()` and `z.custom()` in Zod 4 and Zod Mini, and pipes with `v.check()` or `v.brand()` in `@arkenv/standard/valibot`.
	
	With any other validator, a JSON Schema converter that fails only turns off coercion for that variable. If the value then fails validation, the message says why it wasn't coerced.

## 1.0.5

### Patch Changes

- #### Coerce records, loose objects, nullable values and ArkType tuples _[`#2442`](https://github.com/yamcodes/arkenv/pull/2442) [`f0be58a`](https://github.com/yamcodes/arkenv/commit/f0be58a1860018ca340aa95db0c4dca77abffbb9) [@yamcodes](https://github.com/yamcodes)_

	
	These schemas used to receive the raw string and fail. ArkEnv now parses the JSON of records and of objects with no known keys, converts the numbers and booleans inside, and converts Zod's nullable numbers and booleans and the items of ArkType tuples.
	
	```ts
	import arkenv from "@arkenv/standard";
	import * as z from "zod";
	
	const env = arkenv(
	  {
	    LIMITS: z.record(z.string(), z.number()),
	    TIMEOUT: z.number().nullable(),
	  },
	  { env: { LIMITS: '{"eu":10,"us":"20"}', TIMEOUT: "30" } },
	);
	// { LIMITS: { eu: 10, us: 20 }, TIMEOUT: 30 }
	```
	
	Values that can also be strings stay as they are, so `z.union([z.string(), z.number()])` still returns `"30"`.
- #### Stop coercing date-formatted strings into `Date` objects _[`#2425`](https://github.com/yamcodes/arkenv/pull/2425) [`8e0d6b0`](https://github.com/yamcodes/arkenv/commit/8e0d6b0f50f191d2fd88864da73272400bf57527) [@loaff123](https://github.com/loaff123)_

	
	Pre-coercion no longer turns JSON Schema `format: "date"` and `format: "date-time"` strings into `Date` objects before validation. String-date validators such as ArkType's `string.date` and `string.date.iso`, Zod's `z.iso.date()` and `z.iso.datetime()`, and Valibot's `v.isoDate()` and `v.isoTimestamp()` now receive the original string, while ArkType's `string.date.parse` and `string.date.iso.parse` still return a `Date` instance.
	
	```ts
	import arkenv from "@arkenv/core";
	
	const env = arkenv(
	  {
	    LAUNCH: "string.date",
	    LAUNCH_DATE: "string.date.parse",
	  },
	  {
	    env: {
	      LAUNCH: "2026-01-01",
	      LAUNCH_DATE: "2026-01-01",
	    },
	  },
	);
	// env.LAUNCH === "2026-01-01"
	// env.LAUNCH_DATE instanceof Date
	```

## 1.0.4

### Patch Changes

- #### Redact more secrets in URLs _[`#2296`](https://github.com/yamcodes/arkenv/pull/2296) [`74fd537`](https://github.com/yamcodes/arkenv/commit/74fd537939d8e9c5177f4c7dd0e6ec0ff252d725) [@yamcodes](https://github.com/yamcodes)_

	
	Validation errors, logged issues and `arkenv check` hid the login in a URL, but still showed secrets in its query string and in some malformed URLs.
	
	Query parameters now follow the same rules as variable names, so `password`, `token` and `api-key` are redacted and `sslmode` is still shown. A password in a URL with no `@` is redacted too:
	
	```txt
	RPC_URL must be a URL string (was "rpc.dev/?api-key=[REDACTED]")
	REDIS_URL must be a URL string (was "redis://user:[REDACTED]")
	```
	
	A URL with a port and an `@` in its path, such as `http://localhost:3000/@user`, no longer loses its host.

## 1.0.3

No changes in this release.

## 1.0.2

### Patch Changes

- #### Redact more secrets in validation errors _[`#2258`](https://github.com/yamcodes/arkenv/pull/2258) [`41e543e`](https://github.com/yamcodes/arkenv/commit/41e543e24d7c2b79b043bf6e8b5d917d06b8573a) [@yamcodes](https://github.com/yamcodes)_

	
	Values of variables such as `DB_PWD`, `PGPASSWORD`, `dbPassword` and `apiKey` are now redacted. `PWD` on its own is still shown.
	
	For variables that aren't recognized as sensitive, the login in a URL is now redacted and the host is still shown:
	
	```diff
	- REDIS_URL must be a number (was "redis://:my-password@localhost")
	+ REDIS_URL must be a number (was "redis://[REDACTED]@localhost")
	```
	
	This also covers logged `error.issues` and `arkenv check --json`.
- #### Remove the `arktype` import from the published types _[`#2259`](https://github.com/yamcodes/arkenv/pull/2259) [`7eebad0`](https://github.com/yamcodes/arkenv/commit/7eebad0e8d747a88a89b7cda37255fea31936f9a) [@yamcodes](https://github.com/yamcodes)_

	
	The type files of `@arkenv/standard` no longer import `arktype`, which the package doesn't depend on. Projects without ArkType now pass type checking on TypeScript 6 and later with `skipLibCheck` turned off:
	
	```json
	{
	  "compilerOptions": {
	    "skipLibCheck": false
	  }
	}
	```

## 1.0.1

### Patch Changes

- #### Keep sensitive values out of logged errors _[`#2227`](https://github.com/yamcodes/arkenv/pull/2227) [`a934952`](https://github.com/yamcodes/arkenv/commit/a934952a40b5232a7cf6bfc2d1cefe07501e471d) [@yamcodes](https://github.com/yamcodes)_

	
	When validation failed, the error message showed `[REDACTED]` for a sensitive variable, but the raw value was still attached to the error's `issues`, so it could end up in logs.
	
	For sensitive variables, `received` is now left out when an error or its issues are logged, copied, or turned into JSON. Reading `issue.received` in code still returns the raw value, and `debugSecrets` still shows it everywhere.
	
	A sensitive value that a custom ArkType check writes into its `expected` description is now redacted too. So are values nested inside a sensitive variable, such as `API_KEY.url` or `API_KEY[0]`, including in `arkenv check`.
	
	If a startup check failed on an earlier version, look for the value in your logs and rotate it if it's there.

## 1.0.0

Part of the [ArkEnv 1.0.0](https://github.com/yamcodes/arkenv/releases/tag/arkenv%401.0.0) release. See [Migrating to v1](https://arkenv.js.org/docs/guides/migrating-to-v1) if upgrading from v0.

### Highlights

- Initial stable `1.0.0` release of ArkEnv's [Standard Schema runtime](https://arkenv.js.org/docs/reference/standard) for [Zod](https://arkenv.js.org/docs/validators/zod), [Valibot](https://arkenv.js.org/docs/validators/valibot), and other Standard Schema validators with zero runtime dependencies.
- [Dedicated subpaths](https://arkenv.js.org/docs/reference/standard#exports): `@arkenv/standard`, `@arkenv/standard/safe`, `@arkenv/standard/issues`, `@arkenv/standard/valibot`, and `@arkenv/standard/zod-mini`.
- [Automatic env var coercion](https://arkenv.js.org/docs/core-concepts/coercion-and-parsing) via Standard JSON Schema (with an optional [`toJsonSchema` callback escape hatch](https://arkenv.js.org/docs/core-concepts/coercion-and-parsing#valibot-tojsonschema)) and [unified `ArkEnvError` formatting](https://arkenv.js.org/docs/core-concepts/error-reporting).
- [Pure ESM only](https://github.com/yamcodes/arkenv/pull/1754) (`type: "module"`).

### Breaking changes since 1.0.0-rc.5

If your code reads `code` from issues, check it against the [issue codes](https://arkenv.js.org/docs/core-concepts/error-reporting#issue-codes):

- A failed URL, email, UUID, IP address, or other built-in format is now `INVALID_FORMAT` instead of `INVALID_TYPE` ([#2183](https://github.com/yamcodes/arkenv/pull/2183)).
- A failed custom check, such as a Zod `refine` or a Valibot `check`, is now `CUSTOM` ([#2183](https://github.com/yamcodes/arkenv/pull/2183)).
- A failed regex is now always `PATTERN_MISMATCH`. It used to be `INVALID_FORMAT` with Zod 3, and could be `INVALID_TYPE` with Valibot or with a custom Zod 4 message ([#2183](https://github.com/yamcodes/arkenv/pull/2183)).
- Valibot minimum and maximum limits, such as `minLength` or `maxValue`, are now `VALUE_TOO_SMALL` or `VALUE_TOO_LARGE` instead of `INVALID_TYPE`, with the limit in `meta`. Exact sizes, such as `length(2)`, are now `INVALID_FORMAT`, with both `min` and `max` in `meta` ([#2183](https://github.com/yamcodes/arkenv/pull/2183)).

### Fixes since 1.0.0-rc.5

- `@arkenv/standard` and `@arkenv/standard/safe` now accept validators that are functions with a `~standard` property, such as ArkType 3 `type(...)` instances, instead of rejecting them with `INVALID_SCHEMA` ([#2174](https://github.com/yamcodes/arkenv/pull/2174)).
- With some ArkType 2 versions, a custom check that calls `ctx.reject({ message: "..." })` no longer crashes with a `TypeError`. It now reports your message in an `ArkEnvError` ([#2183](https://github.com/yamcodes/arkenv/pull/2183)).
- Fixed secrets still showing when a validator writes the received value into its own error message, as Valibot does. They are now redacted ([#2174](https://github.com/yamcodes/arkenv/pull/2174), [#2190](https://github.com/yamcodes/arkenv/pull/2190)).

## 1.0.0-rc.5

No changes in this release.

## 1.0.0-rc.4

### Major Changes

- #### Move standard issue helpers to `/issues` _[`#2014`](https://github.com/yamcodes/arkenv/pull/2014) [`3a7b92f`](https://github.com/yamcodes/arkenv/commit/3a7b92f1ff6f078f3a197d32bed277232d1db7c2) [@yamcodes](https://github.com/yamcodes)_

	
	`formatIssues`, `getSchemaKeys`, and the `EnvIssue` types now live on
	`@arkenv/standard/issues`, the same entry `@arkenv/core` already uses.
	`arkenv`, `ArkEnvError`, and `SafeArkEnvResult` stay on the package root.
	`/valibot` and `/zod-mini` no longer re-export the helpers.
	
	```ts
	import arkenv from "@arkenv/standard/safe";
	import { formatIssues } from "@arkenv/standard/issues";
	import * as z from "zod";
	
	const result = arkenv(
	  { PORT: z.coerce.number() },
	  { env: { PORT: "invalid" } },
	);
	
	if (!result.success) {
	  console.error(formatIssues(result.issues));
	}
	```
	
	**BREAKING CHANGE**: Issue helpers moved off `@arkenv/standard`,
	`@arkenv/standard/valibot`, and `@arkenv/standard/zod-mini`.
	
	```diff
	- import arkenv, { formatIssues } from "@arkenv/standard";
	+ import arkenv from "@arkenv/standard";
	+ import { formatIssues } from "@arkenv/standard/issues";
	```

## 1.0.0-rc.3

No changes in this release.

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
- #### Retry Standard JSON Schema `draft-2020-12` and surface converter failures _[`#1701`](https://github.com/yamcodes/arkenv/pull/1701) [`61c79f6`](https://github.com/yamcodes/arkenv/commit/61c79f6846a4accff8985733884a271b69466436) [@yamcodes](https://github.com/yamcodes)_

	
	On-value Standard JSON Schema converters are now probed with `draft-07`, then `draft-2020-12`. Validators that only implement `draft-2020-12` participate in ArkEnv pre-coercion — for example Joi, which can now use root `@arkenv/standard` with the same pre-coercion pipeline as Zod. When a converter is present but every target fails — throws or returns a non-schema — the key fails with `INVALID_SCHEMA` and the underlying message instead of looking like missing JSON Schema support or falling through to `toJsonSchema`.

## 1.0.0-alpha.7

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

## 1.0.0-alpha.6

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

- #### Record the schema without reading the environment when a tool is inspecting it _[`#1622`](https://github.com/yamcodes/arkenv/pull/1622) [`a735e9a`](https://github.com/yamcodes/arkenv/commit/a735e9a7531e3d9fbf6013f1dd814c33b2c9c47a) [@yamcodes](https://github.com/yamcodes)_

  `arkenv()` now records the definition object instead of validating `process.env` when the ArkEnv CLI (or another in-process tool) is inspecting the schema. App validation is unchanged.

## 1.0.0-alpha.5

### Minor Changes

- #### Add optional `toJsonSchema` coercion callback _[`#1527`](https://github.com/yamcodes/arkenv/pull/1527) [`5e69f5e`](https://github.com/yamcodes/arkenv/commit/5e69f5ebd69bbcdde6bcf535df2c790a23943ac2) [@yamcodes](https://github.com/yamcodes)_

  Add an optional `toJsonSchema` coercion callback to the config object. Use it when a Standard Schema validator has no Standard JSON Schema on the value.

  ```ts
  import arkenv from "@arkenv/standard";
  import * as v from "valibot";
  import { toJsonSchema } from "@valibot/to-json-schema";

  export const env = arkenv(
    { PORT: v.number(), DEBUG: v.boolean() },
    {
      toJsonSchema: (schema) =>
        toJsonSchema(schema as v.GenericSchema, {
          typeMode: "input",
          target: "draft-07",
        }),
    }
  );
  ```

  Examples include:

  - Validators that keep conversion in separate helpers to save space like Valibot (above) and Zod Mini — use `z.toJSONSchema(schema as z.ZodMiniType, { io: "input", target: "draft-07" })`
  - Validators that are Standard Schema, but not Standard JSON Schema like Zod v3 (3.24+) — use `zodToJsonSchema(schema as z.ZodTypeAny, { $refStrategy: "none" })` from `zod-to-json-schema`

  Note: ArkType and Zod v4.2+ do not need this — they already expose JSON Schema and never reach the callback.

## 1.0.0-alpha.4

### Patch Changes

- #### Improve npm keywords across published packages for discoverability _[`#1387`](https://github.com/yamcodes/arkenv/pull/1387) [`73e508b`](https://github.com/yamcodes/arkenv/commit/73e508ba6a7ac60d0761bcedcdbde1edfa125ad7) [@yamcodes](https://github.com/yamcodes)_

  Clean up and extend the `keywords` field of every published package so npm search, aggregators, and LLM-powered package discovery surface ArkEnv for the terms users actually search for.

  - Remove the misleading `pnpm` keyword from `@arkenv/core` and `@arkenv/standard`, and give every env-related package a shared baseline (`env`, `environment-variables`, `dotenv`, `config`, `validation`, `typesafe`, `standard-schema`) alongside their integration-specific terms.
  - Keep validator-specific terms where they belong: `arktype` on `@arkenv/core`, and `zod` + `valibot` on `@arkenv/standard`.
  - Deduplicate the repeated `arkenv` keyword in `@arkenv/vite-plugin`.
  - Extend the `arkenv` CLI keywords with `create`, `generator`, `env`, `environment-variables`, and `config`.
  - Add a keyword set to `@arkenv/fumadocs-ui`, which previously had none.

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
