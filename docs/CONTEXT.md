# Project context

## Purpose

ArkEnv is a typesafe environment variable parser powered by [ArkType](https://arktype.io/), TypeScript's 1:1 validator. The project provides:

- **Zero external dependencies** (except peer dependencies)
- **Typesafe environment variables** with build-time and runtime validation
- **Tiny bundle size** (core stays under 3 kB, minified and brotlied)
- **Cross-platform support** for Node.js, Bun, and browser environments
- **Vite plugin** for build-time validation
- **Single import, zero config** for most projects

The main goal is to provide a developer-friendly way to validate and type-check environment variables using familiar TypeScript-like syntax, ensuring applications fail fast with clear error messages when environment variables are missing or invalid.

## Language

**Env object**:
The imported validated environment object (`import { env } from "./env"`). This is the **canonical surface** across Next, Nuxt, Vite, and Bun — client and server.
*Avoid*: treating `import.meta.env` / `process.env` as the recommended ArkEnv API

**Transform** (also **transformation**):
Schema-agnostic reshape of a validated env value (trim, clamp, map, normalize) during validation. Prefer this word in ArkEnv docs, skills, and issue language whenever the behavior is not tied to one schema library. Docs show ArkType and Standard Schema (Zod, …) examples side by side as first-class paths.
*Avoid*: using **morph** as the default product term for this idea; treating `@arkenv/standard` / Zod as an afterthought section

**Morph**:
ArkType’s name for a **transform** (`.pipe` morphs; ArkType docs also say “transformation”). Use when talking about ArkType APIs or linking to [ArkType morphs](https://arktype.io/docs/intro/morphs-and-more). Zod’s parallel is `.transform`; Valibot uses pipe/transform helpers.
*Avoid*: treating Morph as ArkEnv’s cross-validator vocabulary

**Coercion**:
ArkEnv’s pre-validation step that turns raw env strings into numbers, booleans, arrays, and objects before the schema library runs. Distinct from a **transform**: coercion is ArkEnv-owned and schema-introspected; transforms are declared on the field schema. Applies to both `@arkenv/core` and `@arkenv/standard`.
*Avoid*: calling coercion a morph/transform, or calling a Zod `.transform` “coercion” unless the library’s own coerce helpers are meant

**toJsonSchema** (escape hatch):
Optional `@arkenv/standard` config callback that supplies JSON Schema for **coercion** when using custom converters or schema libraries not covered by first-class subpaths (`@arkenv/standard/valibot`, `@arkenv/standard/zod-mini`). Fallback after on-value probes. Parameter is `StandardSchemaV1`; assert at the host converter.
*Avoid*: per-key wrappers as the happy path; auto-detect by `vendor`; documenting `toJsonSchema` as the primary Valibot getting-started path (use `@arkenv/standard/valibot` instead)

**Engine** (`@arkenv/core` / `@arkenv/standard`):
The two first-class validation entry points. Same `arkenv()` runtime options, errors, and framework plugins; different schema authoring style and peers (`@arkenv/standard` offers dedicated `./valibot` and `./zod-mini` subpaths; classic Zod uses root `@arkenv/standard`). Prefer dual examples (Tabs) in docs over core-first prose with a Standard Schema appendix.
*Avoid*: framing Standard Schema as migration-only or second-class; `@arkenv/standard/zod` as a symmetry alias; teaching Valibot via the root import instead of `./valibot`

**Schema/define path**:
The legacy v0 pattern (`arkenv(schema)` plugin argument with native-accessor `define` rewriting and ambient `.d.ts` augmentations). Dropped in v1 (ADR 0021, #1333) in favor of the unified `import { env } from "./env"` object surface across all frameworks.
*Avoid*: recommending schema/define or ambient `.d.ts` augmentations in v1 docs, CLI, or skills; framing SPA mode as a supported v1 path

**Check**:
CLI command `arkenv check` that validates the resolved environment (`process.env` plus optional `--env-file` overlays) against the project schema. Findings are not a crash: `--json` emits a completed envelope with `ok: true` and exit code `4`. Schema discovery is `--schema` / `-s` then convention paths (`env.ts`, `src/env.ts`) only — not a `package.json` `"arkenv"` field ([ADR 0033](./adr/0033-cli-schema-location-no-package-json.md)).
*Avoid*: treating validation findings as `ok: false` or exit `1`; calling Check a dotenv loader (it does not load `.env` unless `--env-file` is passed); folding file lint rules, unquoted space detection, or AST syntax diagnostics onto Check (that belongs in dedicated ecosystem tools like `dotenv-linter`); teaching agents or docs to set `package.json` `"arkenv"` for CLI discovery

**Audit**:
CLI command `arkenv audit` that compares the environment variables a project's code reads with its schema. It needs no environment values. Errors exit `4`; warnings alone exit `0` ([ADR 0039](./adr/0039-audit-command.md)). The agent plugin's `audit` tool shares its scanner (`@repo/audit`), but has its own rules and doesn't load the schema.
*Avoid*: calling it lint; adding new findings as errors outside a major release

**Schema location** (CLI discovery):
How the CLI finds the schema module for `check` and `audit` (and any other command that loads the schema): explicit `--schema` / `-s`, then convention candidates. Leftover `package.json` `"arkenv"` keys from older init runs are ignored. Runtime behavior stays in TypeScript via `arkenv()` options — not in `package.json`.
*Avoid*: documenting or writing `package.json` `"arkenv"` / `"arkenv.schema"` as a supported CLI config surface; conflating discovery with `arkenv()` options

**Lint**:
Archived RFC ([Discussion #1710](https://github.com/yamcodes/arkenv/discussions/1710), superseding ADR 0017). File-level syntax, unquoted space detection, and whitespace formatting belong in dedicated ecosystem tools (e.g. `dotenv-linter`). ArkEnv focuses purely on runtime schema validation.
*Avoid*: adding custom AST parsers or file lint rules to `arkenv check`; implementing `arkenv lint` on v1

**Verify example** (CLI check flag):
CLI check flag `arkenv check --verify-example [file]` that strictly verifies all keys declared in the schema are present in `.env.example` (or a custom example file) without writing or mutating files on disk (same schema loader as Check). `NODE_ENV` is exempt, because runtimes and bundlers set it. Read-only drift prevention enforcer for CI and pre-commit hooks.
*Avoid*: mutating or rewriting `.env.example`; static-parsing `env.ts`; writing `.env` with real secrets; invoking a standalone `arkenv example` command (removed in #1727)

**Schema inspect** (CLI loader):
Jiti-import of a flat `env.ts` under unpublished schema capture ([ADR 0027](./adr/0027-cli-schema-inspection.md)). `arkenv()` records the definition and returns a hollow `{}` stub (not a Proxy). Handshake is `Symbol.for("arkenv.schemaCapture.v1")` on `globalThis` (CLI / `@arkenv/core` / `@arkenv/standard`). For Nuxt schemas, the CLI loads the project’s `@arkenv/core` or `@arkenv/standard` in place of `@arkenv/nuxt`, whose `arkenv()` does not validate by itself. Fail closed: `arkenv({})` → success `keys: []`; never treat “no call”, “runtime too old”, or “unreadable def” as an empty schema. Loader codes: `ERR_INSPECT_NO_CALL`, `ERR_INSPECT_UNSUPPORTED`, `ERR_INSPECT_UNEXTRACTABLE`, `ERR_INSPECT_EVAL_THROW` (protocol envelopes stay dotted `CLI.*`).
*Supported*: top-level `export const env = arkenv({ ... })` (ArkType strings, compiled `type({...})`, Standard Schema maps including unknown vendors); spreads from other modules; `arkenv({})`; comparisons like `env.NODE_ENV === "production"` (property access is `undefined`).
*Unsupported / incomplete*: using `env` values at module scope (`createClient(env.X)`, `if (!env.X) throw`, `env.PORT.toString()`); `{ safe: true }` then reading `env.success`; lazy `export const env = () => arkenv(...)`; `arkenv()` behind a runtime branch; old core/standard that ignores capture; import-time side effects; pointing the loader at only one strict-layout file.
*Avoid*: public `schemaMode` / `dryRun` on `ArkEnvConfig`; publishing `beginSchemaCapture` on the app barrel; `{ safe: true }` as the inspect loader; treating capture stub as a Proxy; sharing Nuxt’s own capture bag with the CLI bag

**Envelope** (also **settlement envelope**):
CLI `--json` / `--agent` stdout document. Discriminated by `ok`. Success and Check findings use `CompletedEnvelope` (`ok: true`, `diagnostics`, required `nextActions`). Preconditions and crashes use `ErroredEnvelope` (`ok: false`, `error`). Codes are dotted `NAMESPACE.SUBCODE`. `{bin}` in nextActions is resolved to the active runner before serialize.
*Avoid*: `{ status, message, retryWith }`; `ERR_*` codes on envelopes (loader `ERR_INSPECT_*` is a different layer); custom nextAction kinds such as `type: set_env`

**The 0-dep `getEnv` user**:
A developer who already has a working \~12-line zero-install presence-check helper that types keys as `string`. Convert them with an honest snippet showing where string-only presence checks fail (booleans, numbers, client/server boundaries) and graduation triggers, not by claiming "zero dependencies" (which does not distinguish a peer-free engine from having installed nothing) or pitching copy-in core.
*Avoid*: using "zero dependencies" as the sales pitch against an uninstalled helper; selling shadcn-style copy-in of `@arkenv/core` or standalone validator codegen as 0-dep; catastrophe/outage copy or fictional incident narratives

### Site chrome (www)

**Logo top-left**:
Axiom for www chrome — the brand mark sits at the start of **Site Nav** (top-left of the floating bar), on home, docs, and orphans. The chrome may change form or extras; the logo’s page-corner role does not.
*Avoid*: centered floating chrome that moves the logo away from the top-left; a third orphan-only placement

**Glass material**:
The shared translucent surface language for site chrome — hairline border, soft shadow, backdrop blur/saturation — inspired by iOS liquid glass.
*Avoid*: treating home and docs as separate visual systems; “frosted glass” as a distinct product term

**Site Nav**:
The primary site-wide navigation chrome for [www](http://www). One header everywhere: **Glass material**, **Floating bar**, **logo top-left**, centered **Nav core** links, theme + GitHub on the right, then a shared right **action pill**. Owned as www site chrome — not a generic docs-kit primitive.
*Avoid*: Header (when meaning the whole site chrome); separate home vs docs chrome families; centered content-sized pill; publishing Site Nav as `@arkenv/fumadocs-ui` API; search on home

**Nav core**:
The shared **Site Nav** contents on every surface and breakpoint: primary links **Docs**, **Blog**, and **Playground** (StackBlitz, external, with an up-right icon), centered in the bar; plus theme and GitHub on the right. On small screens the primary links live in a hamburger menu.
*Avoid*: Demo as an in-page `#demo` section; Why ArkEnv? / Presets as core links; Get started or Search as core links; “Documentation” as a separate label from **Docs**; Roadmap as a core link; Playground without an external-link affordance

**Action pill**:
The shared rightmost control slot in **Site Nav** — identical height, min-width, padding, and capsule radius. Home/orphan fills it with **Get started**; docs fills it with **Search**. Not both.
*Avoid*: differently sized Get started vs Search; search on home; Get started on docs

**Floating bar**:
The shared **Site Nav** geometry — inset from the top and sides, capsule pill radius, **logo top-left**, bounded by the page column (`--fd-layout-width`) so it does not stretch edge-to-edge on ultrawide. On docs, the logo sits above the left sidebar. Uses **Glass densify** on scroll on every surface. Positioned with sticky + absolute (not `position: fixed`) so glass blur can sample page content.
*Avoid*: viewport-wide chrome on ultrawide; edge-to-edge top strip; solid-at-rest / glass-after-scroll swap; Fumadocs default nav as the lasting design intent

**Menu panel**:
The solid full-viewport sheet opened by the **Site Nav** hamburger on small screens. Temporary takeover for choosing a destination; not glass.
*Avoid*: glass mobile drawer; merging with the docs sidebar drawer

**Glass densify**:
A scroll-driven increase in **Glass material** opacity/blur so content sliding under the **Floating bar** stays readable, without ever dropping to a solid non-glass rest state.
*Avoid*: opaque header; binary solid↔glass swap

## Relationships

- **Site Nav** is the same header on home, docs, and orphans
- **Logo top-left**; **Nav core** links centered; theme + GitHub then the **action pill** on the right
- Home/orphan **action pill** = **Get started**; docs **action pill** = **Search** (same footprint)
- Docs still mounts a mobile sidebar trigger (tree access) without changing the shared chrome layout
- **Roadmap** is not in **Nav core**; the `/roadmap` page stays reachable by URL
- **Glass densify** applies on every surface
- The hamburger **menu panel** is a solid full-viewport sheet
- **Site Nav** is www-owned; package `Header` is removed when it ships
- **Coercion** runs before schema validation; a **transform** (ArkType **morph**, Zod `.transform`, …) runs as part of the schema
- Prefer **transform** in product language; reserve **morph** for ArkType-specific discussion
- **toJsonSchema** is `@arkenv/standard` only; `@arkenv/core` introspects ArkType JSON Schema without that callback

## Flagged ambiguities

- **"SPA mode"** (#1105 / canonical env-object ADR) — **resolved** (#1333 / ADR 0021 amendment): Option 3 (Remove / don't offer) adopted for v1. Schema/define path and ambient `.d.ts` augmentations are dropped; `import { env } from "./env"` is the sole canonical surface across all frameworks. SPA mode is not a supported v1 path. (On `v1`, ADR **0021** is the canonical env object record; ADR **0015** is Next.js conditional exports. On `dev` the canonical env object remains `0015-env-object-canonical-surface`.)
- **"Header"** / home vs docs chrome — resolved: one **Site Nav**; home/docs differ only by **action pill** contents (Get started vs Search).
- **Package `Header` vs www chrome** — resolved: **Site Nav** lives in www; package `Header` removed (alpha; www was the only consumer).
- **Centered home pill vs logo top-left** — resolved: shared **Floating bar**, logo top-left, links centered.

## Example dialogue

> **Dev:** "Should home and docs keep slightly different headers?"
> **Domain expert:** "No — one **Site Nav**. Logo left, links centered, GitHub right. The last control is an **action pill**: Get started on home, Search on docs — same size."
>
> **Dev:** "Where does Roadmap go?"
> **Domain expert:** "Not in the **Site Nav**. The v1 milestone is closed, so the page only stays up for existing links."

## Tech stack

### Core technologies

- **TypeScript 7** - Primary language with strict type checking
- **ArkType 2** - Type validation library (peer dependency)
- **Nub** - Package manager and script runner for the monorepo (`nub.lock`)
- **Turborepo 2** - Monorepo build system and task orchestration

### Build & development tools

- **tsdown 0.16** - TypeScript bundler for packages
- **Biome 2** - Linting and formatting (replaces ESLint/Prettier)
- **Vitest 4** - Unit and integration testing framework
- **Playwright 1.56** - End-to-end testing for www application

### Applications

- **Next.js 16** - Documentation site (www app)
- **React 19** - UI framework for documentation
- **Vite 8** - Build tool for vite-plugin package and playgrounds
- **Bun** - Alternative runtime (supported via examples and playgrounds)

### Infrastructure & services

- **Changesets** - Version management and changelog generation
- **Sentry** - Error tracking for www application
- **Vercel Analytics** - Analytics for documentation site

## Project conventions

### Code style

**Formatting & Linting:**

- Uses **Biome** for all formatting and linting (no ESLint/Prettier)
- **Indentation**: Tabs (not spaces)
- **Quotes**: Double quotes for strings
- **Imports**: Auto-organized by Biome

**TypeScript Conventions:**

- Prefer `type` over `interface` for type definitions
- Use TypeScript 5.1+ features (const type parameters, etc.)
- Avoid explicit types when TypeScript can infer them (`noInferrableTypes` error)
- Use `as const` for immutable values (`useAsConstAssertion` error)
- Use JSDoc comments for public APIs

**Naming Conventions:**

- **Files**: kebab-case (`arkenv.ts`)
- **Functions**: camelCase
- **Types**: PascalCase (`ArkEnvError`)
- **Constants**: UPPER_SNAKE_CASE for environment variables

**Code Quality Rules:**

- Don't reassign function parameters (`noParameterAssign` error)
- Place default parameters last (`useDefaultParameterLast` error)
- Always initialize enum values (`useEnumInitializers` error)
- Use self-closing JSX elements (`useSelfClosingElements` error)
- Declare one variable per statement (`useSingleVarDeclarator` error)
- Prefer `Number.parseInt` over global `parseInt` (`useNumberNamespace` error)
- Console usage is a warning (allowed in `scripts/` and examples/playgrounds)

### Architecture patterns

**Monorepo Structure:**

- **Packages** (`packages/`) - Published npm packages
  - `@arkenv/core` - Core library package with native ArkType support
  - `@arkenv/standard` - ArkType-free Standard Schema entrypoint (with `./valibot` and `./zod-mini` subpaths)
  - `@arkenv/vite-plugin` - Vite plugin package
  - `@arkenv/bun-plugin` - Bun plugin package
  - `@arkenv/nextjs` - Next.js integration package
  - `@arkenv/nuxt` - Nuxt integration package
  - `arkenv` - Interactive CLI for scaffolding and project mutation
  - `@arkenv/agent-plugin` - Coding-agent plugin and MCP server (`init`, `audit`)
- **Apps** (`apps/`) - Applications and testing suites (not published)
  - `www` - Next.js documentation site
  - `playgrounds/*` - Test playgrounds for different runtimes
  - `playwright-www` - Playwright E2E tests for the www application
  - `dash` - Optional maintainer Dashfy dashboard (GitHub + npm). Not in CI.
- **Examples** (`examples/`) - Standalone example projects

**Package Architecture:**

- **Core Packages**:
  - **`@arkenv/core`**:
    - Main export: `arkenv` function (also exported as default export)
    - Uses ArkType's `scope` system for type validation
    - Custom types: `string.host`, `number.port`, `boolean`
    - Error handling via `ArkEnvError` class
    - Zero external dependencies (except `arktype` as peer dependency)
  - **`@arkenv/standard`**:
    - Main export: `arkenv` function (also exported as default export)
    - Zero external dependencies; validates environment variables using Standard Schema (Zod, Valibot, etc.)

**Build System:**

- Turborepo for task orchestration and caching
- `tsdown` for building packages (generates ESM + CJS + types)
- Size limits enforced via `size-limit`, set in each package's `package.json`
- Workspace protocol (`workspace:*`) for internal dependencies

**Module Resolution:**

- Requires modern TypeScript module resolution:
  - `moduleResolution: "bundler"` (recommended for modern bundlers)
  - `moduleResolution: "node16"` or `"nodenext"` (for Node.js projects)

### Testing strategy

**Testing Philosophy:**

- **"Examples as Test Fixtures"** - Examples serve as both documentation and test fixtures
- **"Test the User Journey"** - E2E tests validate complete workflows
- **"Test behavior, not aesthetics"** - Focus on public API and user behavior

**Test Types:**

1. **Unit Tests** (`*.test.ts`) - Fast, isolated tests with mocked dependencies
2. **Integration Tests** (`*.integration.test.ts`) - Test multiple units working together
3. **Fixture-Based Tests** - Use real example projects as test fixtures (vite-plugin)
4. **End-to-End Tests** - Playwright tests for www application across browsers

**Test Organization:**

- Co-locate tests: `Component.tsx` next to `Component.test.tsx`
- Use Testing Library + user-event for component tests
- Query by role, name, label, and text (accessibility first)
- Mock at component boundaries (network, time, context)

**Running Tests:**

```bash
nub run test -- --run                    # All tests
nub run test --project arkenv -- --run  # Specific package
nub run test -- --run "integration"     # Integration tests only
nub run test:e2e                         # E2E tests
```

### Git workflow

**Branching ([ADR 0037](./adr/0037-main-and-release-branches.md)):**

- `main` is the default branch. Branch from it, compare against
  `origin/main`, and open pull requests against it
- `release` is what `arkenv.js.org` deploys from. Never commit to it or
  target it: `release.yml` moves it to each stable published commit
- Docs merged to `main` go live with the next release. To publish a typo
  fix sooner, add the `publish docs` label to its pull request
- `v0` is the v0 docs archive (`https://arkenv-v0.vercel.app`)
- Use descriptive branch names

**Versioning:**

- Uses **Changesets** for version management
- Create changeset with `nub run changeset` before committing
- Changesets are in `.changeset/` directory
- Only published packages (`packages/*`) require changesets
- Examples and private applications don't need changesets

**Commits:**

- Commit changeset file along with code changes
- Changesets automatically generate changelogs and version bumps

**Publishing:**

- Run `nub run release` after merging PRs to publish packages
- Only packages in `packages/` are published to npm

## Design Decisions

**Split Parsing Engines (ArkType vs Standard Schema):**

- ArkEnv maintains two distinct parsing engines: `src/arktype/index.ts` and `src/parse-standard.ts`.
- Despite visual similarities, they are strictly isolated to guarantee the `arkenv/standard` module boundary remains "ArkType-free".
- Unifying them would force bundlers to trace static imports and drag ArkType into the dependency tree of Standard Schema users, violating the zero-dependency goal.
- We prioritize optimal tree-shaking, bundle size isolation, and decoupling over dogmatic DRYness.

**Docs framing for Standard Mode:**

- Framework intros must not say the integration "requires ArkType". Users install either `@arkenv/core` (+ `arktype`) or `@arkenv/standard` (+ their validator).
- "Zod, Valibot, and other Standard Schema validators" pages lead with Standard Mode (`@arkenv/*/standard`); mixing validators into the ArkType path is secondary.
- FAQ coverage: sharpen the core FAQ (“Do I have to use ArkType?”) and add matching Next/Nuxt FAQ entries that point at `/standard` install + the validators pages.
- Nuxt docs treat **flat layout** as the canonical DX layout (not “simple”). Validators examples and the Nuxt intro card should point at flat. The leftover `layouts/simple.mdx` page was removed; `/docs/nuxt/layouts/simple` permanently redirects to `/docs/frameworks/nuxt`.
- Next.js Standard Mode docs lead with the **codegen** happy path (`import arkenv from "@/.arkenv"`); direct `@arkenv/nextjs/standard` + manual `runtimeEnv` is documented as the no-codegen alternative.
- Same “does not require ArkType” framing applies lightly to Vite and Bun intros (remove the requires-ArkType callout; keep Standard install path). Fumadocs titled callouts use `:::important[Title]` / `:::tip[Title]`, not a bare `:::important` with the title as body text.
- Package READMEs (`@arkenv/nextjs`, `@arkenv/nuxt`): light touch only — mention Standard Mode + `/standard`; no full README rewrite in this pass.
- On validators pages, the secondary “Mixing with ArkType” section is short: one flat-layout mixed schema example; no full Zod/Valibot × layout tab matrix.
- Core FAQ: keep “Do I have to use ArkType?” for validator choice; add a dedicated “Do I need to install `arktype`?” for the `@arkenv/standard` / `/standard` packaging story.
- Validators page descriptions (and intro cards): “Use Zod or Valibot — with or without ArkType.” Title can stay engine-oriented (“Zod, Valibot, and other Standard Schema validators”) in docs; top-line marketing (hero, footer, meta, README) names only the big three. Core `integrations/standard-schema` remains the mix-with-`@arkenv/core` guide.
- Nuxt FAQ gets peer-engine parity with Next (“Why install `@arkenv/core` or `@arkenv/standard` alongside `@arkenv/nuxt`?”) plus the dedicated arktype-install FAQ on both framework FAQs.

## Domain context

### Language (env surfaces & Nuxt transport)

**Canonical env object**:
The imported `env` object (`import { env } from "./env"`) is the one supported way to read validated env across Next, Nuxt, Vite, and Bun.
*Avoid*: treating `import.meta.env` / ambient `.d.ts` as a supported ArkEnv surface

**SPA mode** (legacy, dropped in v1):
Former Vite/Bun-only path that kept plugin + native accessors + ambient `.d.ts` (`ImportMetaEnvAugmented` / `ProcessEnvAugmented`). Removed by ADR 0021; not a supported v1 path.
*Avoid*: framing SPA mode or `import.meta.env` as available in v1

**Vite transform mode**:
Client-graph rewrite of `env.ts` that inlines build-validated coerced literals and strips the validator (Solid Start / `#1328` shape). Values are fixed at **build time**.
*Avoid*: calling this “boot-time validation”

**Nitro boot override**:
A `NUXT_PUBLIC_*` / `NUXT_*` value applied by Nitro as a string when the server starts, after the Vite build, which can differ from build-time env.
*Avoid*: “runtimeConfig default”, “build-time public env” (those are earlier stages)

**Deploy-time override honesty** (resolved):
For `@arkenv/nuxt`, coerced values after **Nitro boot overrides** are the source of truth on both server and client. A pure **Vite transform mode** cannot be Nuxt’s sole public-value transport, because it would freeze build-time literals and lie when overrides differ.

**Nuxt honesty transport** (resolved — direction A):
Nitro boot-time coercion writes coerced schema values into `runtimeConfig` (including `public`) after **Nitro boot overrides**; the client **Canonical env object** is a thin reader of that payload with no validator. No Solid-Start-style client-graph literal inlining for Nuxt.
*Avoid*: hybrid Vite-literal + Nitro dual sources of truth; “make Nuxt like #1328”

**Thin client path** (resolved):
Same userland import (`./env` / `@arkenv/nuxt`). On the client, `arkenv` does not run `createEnv` / ship the validator; it reads the already-coerced public payload and keeps server-key guards. No separate virtual client module for users to import.
*Avoid*: “client imports `arkenv/gen/...`”; second client specifier as the default DX

**Nuxt boot gate** (resolved):
A Nitro plugin registered by `@arkenv/nuxt/module` is the single validation/coercion gate after **Nitro boot overrides**. It writes coerced values into `runtimeConfig` (including `public`). Server and client **Canonical env object** accessors then read that coerced config; they must not re-validate from raw `process.env` / string overrides in a way that can disagree with the gate.
*Avoid*: dual `createEnv` (import-time + Nitro); “validate in `env.ts` then hope it runs after overrides”

**Symmetric thin accessors** (resolved):
On Nuxt, both server and client `arkenv()` paths are thin readers of the coerced `runtimeConfig` / payload after the **Nuxt boot gate**. `createEnv` runs in the gate, not in userland `env` imports on either side.
*Avoid*: “server still validates on import, client is thin”; asymmetric honesty

**Boot gate schema load** (resolved):
The module loads the configured `schemaPath` and the **Nuxt boot gate** (and build-time validate) call **core** validation against that schema. Public thin `arkenv()` is never used as the validator entry. Dedicated strict-layout multi-file load was removed ([ADR 0020](./adr/0020-strict-layout-complexity-budget.md) / [#1690](https://github.com/yamcodes/arkenv/issues/1690)).
*Avoid*: requiring a user-exported `schema`; validating by side-effect of executing fat `arkenv()` in `env.ts`

**Boot gate scheduling** (resolved):
Eager Nitro plugin at server startup for fail-fast, plus idempotent `ensureBootGate()` that thin *server* `arkenv()` may call if it runs first. Single `createEnv` (once). Client never runs the gate — it only reads the post-gate payload.
*Avoid*: lazy-only gate; dual independent `createEnv` calls

**Client validator isolation** (resolved):
`@arkenv/nuxt` must not import `@arkenv/core` / `arktype` on the client path. Default ArkType string schemas are plain data. No Vite transform for stripping or inlining. Userland imports of `type` / Zod / other validators into a client-imported env module are the user’s bundle cost.
*Avoid*: “rewrite env.ts to guarantee a validator-free graph”; blaming the integration for user-imported validators

**Build-time schema check** (resolved):
Module setup / `nuxt build` may still run core validation against the build environment when `validate: true` (opt out with `validate: false`). This is an early CI/dev check only. Deploy-time honesty — including **Nitro boot overrides** — remains the **Nuxt boot gate**. Implementation must call core directly, not thin `arkenv()` side effects.
*Avoid*: treating build-time validate as proof of production env; removing the check because the boot gate exists

**Flagged ambiguities**

- “Completely Vite-plugin-based like Solid Start” for Nuxt — **resolved: no** as the sole public-value transport. Nuxt keeps a Nuxt module + **Nuxt boot gate** + **symmetric thin accessors**. Vite is not Solid-Start-style value inlining. The compile-time import boundary ([ADR 0016](./adr/0016-nuxt-vite-compile-time-boundary.md)) is **superseded** by [ADR 0020](./adr/0020-strict-layout-complexity-budget.md). See [#1424 design call](https://github.com/yamcodes/arkenv/issues/1424#issuecomment-5038256349).

**Relationships**:

- A **Nitro boot override** happens after Vite build and before the `__NUXT__` / `runtimeConfig` payload is served to the client
- **Vite transform mode** is appropriate for hosts whose public env is build-time (e.g. Solid Start); it is not sufficient alone for Nuxt
- **Canonical env object** is shared; the *transport* that materializes client values is host-specific
- On Nuxt, the **Nuxt honesty transport** owns public client values. The Vite compile-time import blocker was removed with the layout engine ([ADR 0016](./adr/0016-nuxt-vite-compile-time-boundary.md) superseded by [ADR 0020](./adr/0020-strict-layout-complexity-budget.md) / [#1690](https://github.com/yamcodes/arkenv/issues/1690)); it was never value transport
- The **Nuxt boot gate** runs after **Nitro boot overrides** and before honest **Canonical env object** reads on either side
- **Boot gate scheduling** ensures the gate precedes thin server reads; the serialized public payload then precedes thin client reads
- **Client validator isolation** is a package-entry concern, not a transform-mode concern, on Nuxt
- The **Build-time schema check** is optional early feedback; it does not replace the **Nuxt boot gate**

**Example dialogue**:

> **Dev:** “Can we make Nuxt completely Vite-plugin-based like Solid Start?”
> **Domain expert:** “Not as the only transport. Solid Start’s public keys are build-time; Nuxt’s can change via a **Nitro boot override**. Honesty requires the **Nuxt honesty transport** — the **Nuxt boot gate** (module-loaded schema, **boot gate scheduling**) coerces into `runtimeConfig` after that override, then **symmetric thin accessors**. The Vite import blocker was removed with the layout engine ([ADR 0020](./adr/0020-strict-layout-complexity-budget.md) / [#1690](https://github.com/yamcodes/arkenv/issues/1690)); **client validator isolation** is a thin package entry, not a #1328-style rewrite. Keep the **Build-time schema check** for CI, but don’t confuse it with deploy honesty.”

### Docs site navigation

Language for the documentation website (`apps/www`) nav chrome. See **ADR 0022** (desktop) and **ADR 0026** (mobile).

**Drill-in Sidebar**:
The **desktop** docs sidebar: opening a **Section** replaces the current list with that section’s children, instead of expanding them inline.
*Avoid*: Accordion / **Sidebar Tree** for the desktop root↔section transition; paged sidebar (informal)

**Sidebar Tree**:
The **mobile** docs drawer: every **Section** stays on one list and expands in place (title → **Overview**, chevron toggles children). No **Sidebar Page**, no Back.
*Avoid*: Drill-in (in the mobile drawer); calling this a dropdown

**Sidebar Page**:
One full list view inside a **Drill-in Sidebar** (root index, or the contents of one **Section**). Desktop only.
*Avoid*: Panel, screen, view (when referring to sidebar navigation state)

**Section**:
A root-level folder in the docs page tree. On desktop it drills into its own **Sidebar Page** (trailing chevron). On mobile it expands in the **Sidebar Tree**. Drill-in is one level only.
*Avoid*: Category, group, accordion, folder (in UX copy)

**Nested Folder**:
A real folder under a **Section** (true URL depth n=2, e.g. `/docs/frameworks/nextjs`). Does not drill: title navigates to the folder’s overview page; a separate chevron toggles **indented** child **Leaves** (starts expanded). Max one Nested Folder level inside a Section (no n=3). Same on desktop **Sidebar Page** and mobile **Sidebar Tree**.
*Avoid*: Nested Group (retired — conflated with Separator), Section (root only), sub-section (vague)

**Leaf**:
A sidebar item that navigates to a docs URL without changing **Sidebar Page** (desktop) or expanding a folder (mobile).
*Avoid*: Link item, page link (when contrasting with Section)

**Overview**:
The index page of a **Section**. On desktop it is listed first on that section’s **Sidebar Page**. On mobile the **Section** title itself navigates here (no extra Overview row). Opening a **Section** on desktop navigates here so a **Leaf** is always selected.
*Avoid*: Section landing (informal), index (when speaking in UX terms)

**External Leaf**:
A **Leaf** that leaves the docs site (external URL), shown with an external-link affordance.
*Avoid*: Outlink (unless needed in code)

**Separator**:
A non-interactive muted label that only **groups** sibling **Leaves** under a **Section** (from meta `---Label---` entries). URLs stay flat under the **Section** (n=1), e.g. `/docs/reference/system-environment-variables` with a “Configuration” label above — not a Nested Folder. Page-header taglines treat these as Section-only (`X`), never `X > Y`.
*Avoid*: Nested Folder, divider, heading (when referring to nav chrome)

**Relationships**:

- **Desktop** uses a **Drill-in Sidebar** (exactly one **Sidebar Page** at a time). **Mobile** uses a **Sidebar Tree** (all **Sections** on one list; expand in place)
- Only **Sections** (root folders) open a child **Sidebar Page** on desktop; Back returns to the root **Sidebar Page**. Mobile has no Back
- Inside a **Section**, authors choose **Nested Folder** (true n=2 URL + collapsible indented children) or **Separator** (visual group only, flat URLs) — same on both surfaces
- **Nested Folders** are at most one level inside a **Section** (n=2 max); they collapse/expand and do not drill
- **Sidebar Page** selection is **URL-driven** on load and when the docs URL changes
- Every **Section** has an **Overview** index. Desktop: clicking a **Section** opens that Overview (drill + navigate) so a **Leaf** is always selected. Mobile: the **Section** title is that Overview link
- **Leaf** clicks change the URL. Desktop Back returns to the root **Sidebar Page** without changing the URL
- **Changelog** is an **External Leaf** to GitHub Releases; no Glossary **External Leaf** until a glossary exists

**Example dialogue**:

> **Dev:** "If Guides has a Continuous Integration folder under it, do we drill in again?"
> **Domain expert:** "No. Guides is the **Section**. Continuous Integration is a **Nested Folder** — collapsible header, indented children, URL like `/docs/guides/ci-vendors/vercel`. API reference’s “Configuration” label is a **Separator** over flat pages — not the same thing."

> **Dev:** "Should the mobile drawer drill into Guides the way desktop does?"
> **Domain expert:** "No. Mobile is a **Sidebar Tree** — Guides expands in place. Drill-in is the desktop rail only (ADR 0026)."

**Flagged ambiguities**:

- "paged sidebar" → **Drill-in Sidebar** / **Sidebar Page** (desktop)
- "accordion" / "dropdown" on mobile → **Sidebar Tree**
- "n=2" / "Nested Group" → **Nested Folder** (URL depth) vs **Separator** (visual only)
- Visual direction is **hybrid**: Turbo structure/motion/active-pill; ArkEnv color tokens
- Sidebar Install banner removed; use **Separators** for flat reference groupings and **Nested Folders** only when the URL is truly nested

### Environment Variable Validation

- ArkEnv uses ArkType's type system to validate environment variables
- Schema is defined using TypeScript-like syntax (e.g., `"string.host"`, `"number.port"`)
- Validation happens at both build-time (via Vite plugin) and runtime
- Missing or invalid variables throw `ArkEnvError` with clear error messages

**ArkType Integration:**

- Uses ArkType's `scope` system to extend base types
- Custom types defined in `scope.ts`:
  - `string.host` - Validates IP addresses or "localhost"
  - `number.port` - Validates port numbers (0-65535)
  - `boolean` - Validates boolean values
- The `$` variable naming convention is used for the root scope (ArkType convention)

**Framework & Runtime Integrations:**

- **Vanilla**: The default runtime-only core module for Node.js, Bun, and Deno. Uses `import { env } from "./env"`. Validated environment variables are accessed directly from the returned `env` object for typesafety. Primarily used for **server-side** or runtime-only validation. No plugins are required.
- **Vite**: Integrated via `@arkenv/vite-plugin`. Validates during Vite dev/build and rewrites the client copy of `env.ts` so public `VITE_*` keys inline as literals and server secrets become throwing stubs. Application code uses `import { env } from "./env"` — not `import.meta.env`.
- **Next.js**: Integrated via `@arkenv/nextjs`. **Flat layout** is the only first-class pattern: a single `env.ts`. Client-side keys must be statically destructured in a `runtimeEnv` block for Next inlining; `withArkEnv` generates a tailored factory in `.arkenv/env.gen.ts` (imported as `@/.arkenv`) that pre-fills `runtimeEnv`, enforces `NEXT_PUBLIC_` prefixing, and keeps server **values** off client components (conditional exports + proxy). Public client values are **build-time only** — there is no `<ArkEnvScript />` / `globalThis.__arkenv_env__` runtime override ([ADR 0034](./adr/0034-no-nextjs-runtime-env-global.md); Docker guide under guides). Name/type isolation is a documented two-module recipe ([ADR 0020](./adr/0020-strict-layout-complexity-budget.md) / [#1690](https://github.com/yamcodes/arkenv/issues/1690)), not a layout engine — client module via codegen, server module via `@arkenv/core` plus optional `import "server-only"`. Dedicated `--strict` / `/client` `/server` were removed.
  - **Standard Mode**: Import from `@arkenv/nextjs/standard` (peer: `@arkenv/standard`). That entry publishes the same `react-server` / `default` conditions as `.`. ArkType is not required. Flat is the happy path; the split recipe applies the same as ArkType mode.
- **Nuxt**: Integrated via `@arkenv/nuxt`. Exposes a Nuxt module (`@arkenv/nuxt/module`) that:
  - Automates environment variable validation during development (with file watching) and build for the configured `schemaPath` (flat `env.ts`).
  - Dynamically populates Nuxt's `runtimeConfig` with environment variable keys defined in the schema (public keys only in `runtimeConfig.public`).
  - Enforces client-side environment variable prefixing (`NUXT_PUBLIC_`).
  - Does **not** keep a Vite compile-time import blocker or `/server` `/client` subpaths ([ADR 0020](./adr/0020-strict-layout-complexity-budget.md) / [#1690](https://github.com/yamcodes/arkenv/issues/1690)). Split-recipe users must not import the server module from client/Vue code.
  - **Standard Mode**: Register `@arkenv/nuxt/standard/module` and import from `@arkenv/nuxt/standard` (peer: `@arkenv/standard`). ArkType is not required.
- **Bun fullstack dev server**:
  - **Bun.serve**: An HTTP server runtime that integrates with Bun's built-in bundler to scan HTML files, trigger on-demand bundling, and serve resulting assets. It does not perform bundling itself; rather, it coordinates with Bun's bundler (configured via `@arkenv/bun-plugin` in `bunfig.toml`) to inline environment variables (e.g., using a `PUBLIC_` prefix) via static replacement. Primarily used for **client-side** bundling integration.
  - **Bun.build**: Bun's programmatic bundling API. Integrated via `@arkenv/bun-plugin` in the `Bun.build` plugins array. Used for custom build scripts targeting the browser in a fullstack context.

**Preferred Bun Vocabulary:**

- **Bun fullstack dev server**: also known as "Bun development server", the unified terminology for Bun applications that involve frontend bundling or integrated dev servers.
  - **Bun.serve**: The unified Bun process that handles both API routes and integrated frontend bundling.
  - **Bun.build**: The programmatic API for creating custom frontend build pipelines.
- **Frontend / Client-side**: Code intended to run in the browser, where environment variables must be **inlined** during bundling.
- **Backend / Server-side**: Code running in the Bun runtime, where environment variables are accessed directly from the environment.
- **Static Inlining**: The process where a bundler replaces `process.env.VAR` with a literal value. In Bun, this is configured via the `env` option in `bunfig.toml` or `Bun.build`.

**Type System:**

- Uses `const` type parameters for better type inference
- Leverages ArkType's `type.infer` and `type.validate` utilities
- Typesafe environment object returned from `arkenv`

**Error Handling & Vocabulary:**

- **Issue vs. Error Distinction**: ArkEnv strictly differentiates between an "Issue" and an "Error".
  - **Issue (`EnvIssue`)**: A single, isolated validation failure on a specific environment variable.
  - **Error (`ArkEnvError`)**: The overarching runtime exception that is thrown when validation fails. It contains an array of `EnvIssue`s.
- Functions dealing with individual failures should use "Issue" (e.g., `formatIssues`), while functions dealing with the final halting exception should use "Error" (e.g., `ArkEnvError`).
- `ArkEnvError` extends `Error` and formats ArkType validation errors
- Errors include variable names and expected types
- Fail-fast approach: app won't start if validation fails
- **Boundary access error**: A native `Error` thrown when client code reads a server-only env key (Next.js, Nuxt, Vite, Bun). It is **not** an `ArkEnvError` instance — client-generated modules must stay import-free of the class, and there are no `EnvIssue`s. Leave `error.name` as `"Error"`. Message uses Next.js taint voice: `Do not access server-only key '${key}' on the client since it will leak sensitive data (prevented by ArkEnv)` (no trailing period). Do not catch this throw; fix the access. Do not add a public `isArkEnvError` helper or fake `instanceof` via `Symbol.hasInstance`. See [ADR 0024](./adr/0024-sibling-error-names.md).

## Important constraints

**Bundle Size:**

- Core package must stay under 3 kB, minified and brotlied (enforced via `size-limit`)
- Framework plugins keep a limit about 15% above their real size, so a jump in size fails CI. Their limits leave out `@arkenv/build`, which has its own limit.
- Zero external dependencies (except peer dependencies). Internal workspace packages are permitted.

**TypeScript Requirements:**

- TypeScript >= 5.1 required
- Modern module resolution required (`bundler`, `node16`, or `nodenext`)
- Strict type checking enabled

**Runtime Support:**

- Tested on Node.js 26 (the Active LTS pin in `.node-version`)
- Tested on Bun 1.2+
- Browser support via Vite plugin

**Vite Plugin Compatibility:**

- Supports Vite 4.x through 8.x
- Validates environment variables at build-time
- Injects validated variables into build

**Monorepo Constraints:**

- All packages must use `workspace:*` protocol for internal dependencies
- Internal workspace dependencies (e.g., `@repo/*`) are permitted in both `dependencies` and `devDependencies` if bundled
- Only packages in `packages/` are published
- Examples and private apps are not published
- Changesets required for published packages only

## External dependencies

**Peer Dependencies:**

- **arktype** (^2.1.22) - Required peer of `@arkenv/core` (ArkType engine). Not required when using `@arkenv/standard`.
- **@arkenv/core** or **@arkenv/standard** - Optional peers of framework plugins (`@arkenv/nextjs`, `@arkenv/nuxt`, `@arkenv/vite-plugin`, `@arkenv/bun-plugin`); install exactly one engine.
- **vite** (^4.0.0 || ^5.0.0 || ^6.0.0 || ^7.0.0 || ^8.0.0) - Required by `@arkenv/vite-plugin`

**External Services (www app only):**

- **Sentry** - Error tracking and monitoring
- **Vercel Analytics** - Analytics for documentation site
- **PostHog** - Product analytics

**Build Dependencies:**

- **@sentry/cli** - Sentry CLI for source maps (onlyBuiltDependencies)
- **@swc/core** - Fast TypeScript/JavaScript compiler (onlyBuiltDependencies)
- **esbuild** - Fast bundler (onlyBuiltDependencies)
- **sharp** - Image processing (onlyBuiltDependencies)

**Note:** The core `arkenv` package has zero external dependencies (except `arktype` as a peer dependency), keeping the bundle size minimal.
