# Testing strategy

This project uses a comprehensive testing approach that combines unit tests, integration tests, and end-to-end tests to ensure reliability across all layers.

## Testing philosophy

**"Examples as Test Fixtures"** - Examples serve dual purposes:

1. **Documentation** - Show real-world usage patterns
2. **Test Fixtures** - Provide real projects to test against

**"Test the User Journey"** - End-to-end tests validate complete user workflows in real applications.

This ensures the library works in real scenarios while keeping examples clean and validating user experiences.

**"Serve most users, not completeness"** - Add a test when it protects something most users rely on, or when it stops a bug we had from coming back. Don't add one only to cover every combination.

**"Run every command our docs show"** - Each command the docs tell people to run gets tested for real once, not in every combination. So `yarn dlx arkenv init` is tested in one app, not with every framework and Yarn version.

## Tests for bug fixes

Every bug that reaches us got past our tests, so a fix improves the tests too. This applies to reported bugs and to bugs you find by hand while building a feature.

1. **Reproduce it.** Write a test that fails because of the bug, before you fix it. The `tdd` and `diagnosing-bugs` skills cover how to write a good one.
2. **Fix it.** Keep the fix and the test in the same pull request.
3. **Ask why the tests missed it.** One missing case needs only the new test. If a whole kind of check is missing, such as a framework whose new apps we never test, add it when it's small. Otherwise, file an issue for it.

If you find a bug but don't fix it now, file an issue that says how to reproduce it and which test is missing.

### Pick the level

Use the first level in this table that shows the real bug. A unit test that mocks away the cause doesn't count.

| The bug shows up in                              | Test to write                                          |
| ------------------------------------------------ | ------------------------------------------------------ |
| Inferred or exported types                       | Type test (`*.test-d.ts`)                              |
| One function or component                        | Unit test                                              |
| Several units working together, or a CLI command | Integration test                                       |
| The built or installed package                   | Distribution, artifact, or package-level E2E test      |
| A page in a real browser                         | Playwright test                                        |
| A new app made with a framework's own starter    | Test that creates the app and runs `arkenv init` in it |

### Leave it manual

A bug fix gets a regression test by default. Leave a check manual only when automating it costs more than the bug would, for example when it depends on an outside service, or when it's about how something looks. Say so in the pull request, with the reason and how you checked the fix.

## Component testing philosophy

**Test behavior, not aesthetics.** Focus on what users can do and what the component guarantees through its API.

### What we test

- **Public API** - props, events, and component contract
- **User behavior** - clicks, typing, focus, keyboard, ARIA
- **State transitions** - loading, success, error, disabled states
- **Accessibility** - focus order, keyboard activation, aria attributes
- **Side effects** - UI changes that affect user experience

### What we don't test

- Pure styling or CSS classes
- Library internals (Radix/shadcn/MUI)
- Implementation details (hooks, setState, private variables)
- Visual variants (use Storybook instead)

### Testing rules

- Use Testing Library + user-event for real user simulation
- Query by role, name, label, and text (accessibility first)
- Mock at component boundaries (network, time, context)
- Keep tests fast, deterministic, and parallelizable
- Co-locate tests: `Component.tsx` next to `Component.test.tsx`

## Test structure

### Unit tests (`*.test.ts` or `*.test.tsx`)

**What:** Test individual functions, components, and hooks in isolation with mocked dependencies.

**Focus:**

- Individual function logic and edge cases
- Component rendering and props
- Error handling and validation
- Type checking

**Examples:**

- `arkenv.test.ts` - Tests `arkenv` function with mocked environment variables
- `copy-button.test.tsx` - Tests `CopyButton` component with mocked clipboard and toast
- `use-toast.test.ts` - Tests `useToast` hook in isolation

**Key Characteristics:**

- Fast execution (\< 100ms per test)
- Mocked external dependencies (clipboard, network, etc.)
- Focused on single unit behavior

### Integration tests (`*.integration.test.ts` or `*.integration.test.tsx`)

**What:** Test how multiple units (components, hooks, functions) work together without mocking their interactions.

**Focus:**

- Component + Hook interactions
- Function composition and data flow
- Real dependencies between units
- State synchronization across boundaries

**Examples:**

- `custom-types.integration.test.ts` - Tests `arkenv` + `scope` + custom types working together
- `error.integration.test.ts` - Tests error propagation through `arkenv` + `formatErrors` + `ArkEnvError`
- `copy-button.integration.test.tsx` - Tests `CopyButton` + `useToast` + `Toaster` as a complete flow
- `heading.integration.test.tsx` - Tests `Heading` + `useIsMobile` responding to viewport changes
- `toaster.integration.test.tsx` - Tests `useToast` hook + `Toaster` component state synchronization

**Key Characteristics:**

- Slower than unit tests (100ms - 2000ms per test)
- Real interactions between units (not mocked)
- External APIs still mocked (clipboard, network)
- Verifies integration contracts

**Naming Convention:** Use `*.integration.test.ts` suffix to distinguish from unit tests.

### Vite plugin tests (`packages/vite-plugin/src/*.test.ts`)

**What:** Fixture-based tests using real example projects.

**Focus:**

- Plugin integration with Vite
- Environment variable loading and injection
- Build-time validation

**Key Characteristics:**

- Uses real example projects as test fixtures
- Validates complete build process
- Ensures plugin works in real-world scenarios

### End-to-end tests (`apps/playwright-www/`)

**What:** Test complete user workflows in the www application using real browsers.

**Focus:**

- **Interactive Behaviors**: Testing actual user interactions (clicks, navigation, form submission)
- **Security Invariants**: Verifying external links have correct `target` and `rel` attributes
- **System Behaviors**: No hydration errors, no console errors, no horizontal overflow on mobile
- **API Contracts**: Search endpoints respond correctly, 404 pages render
- **Accessibility**: ARIA attributes, keyboard navigation, semantic HTML structure

**What We Don't Test:**

- Specific documentation content (changes frequently, covered by review)
- CSS class names or styling details (implementation details)
- Exact wording of headings or descriptions (brittle, low value)

**Key Characteristics:**

- Slowest tests (multiple seconds per test)
- No mocking - tests real application
- Cross-browser compatibility testing
- Focused on user journeys and behavioral invariants

### Distribution tests (`packages/arkenv/test/dist.test.ts`)

**What:** Run a subset of assertions directly against the compiled library output (`dist/`).

**Focus:**

- Verifying that all three package tiers (`arkenv`, `arkenv/standard`, and `arkenv/core`) load and execute correctly.
- Catching broken relative paths or incorrect exports in the build config.

**Key Characteristics:**

- Imports directly from `dist/` rather than `src/` to validate bundled code.
- Automatically builds the package if `dist/` is not present during local testing.

### Package-level E2E tests (`scripts/test-e2e-package.js`)

**What:** Verify clean-room package installation behavior of the built tarball in example fixtures.

**Focus:**

- Recreating real-world user installations by packaging the monorepo output and installing the `.tgz` tarball.
- Verifying standard-schema validator integrations function correctly without having optional peer dependencies (`arktype`) installed, and that the published types pass with `skipLibCheck` off.

**Key Characteristics:**

- Creates isolated temporary test directories outside the workspace (`os.tmpdir()`).
- Simulates complete offline dependency installations and execution of start scripts.

### New-app check (`scripts/test-new-apps.js`)

**What:** Set up ArkEnv in brand-new Next.js, vinext, Nuxt, Vite, Rsbuild, Bun, NestJS and Hono apps, the way a user would.

**Focus:**

- `arkenv init` and `arkenv check` in apps from each framework's current template.
- Missing dependencies and bundling errors, which workspace links hide.
- npm, pnpm, Nub and Bun, an older Next.js, and a hosting preset.
- The CLI on Node.js 22 and 24. Other CI jobs only use the version in `.node-version`.
- Production builds that don't grow, and that stop on an invalid variable without printing its value.

**Key Characteristics:**

- Publishes the packages to a local registry, so all apps except the `-released` ones install exactly this build.
- The `-released` apps use this build's CLI with the libraries pnpm installs from npm that day, because `init` has to work with older ones too. If the CLI on npm fails with them as well, they only print a warning. See [Package manager age limits](#package-manager-age-limits).
- `example-pnpm` runs `arkenv init --example basic` and starts the project. `init` downloads the example from `main` on GitHub, so changes to `examples/` count after they're merged.
- `vite-yarn` runs the CLI with `yarn dlx` from Yarn 4, which starts it in a temporary project instead of the app.
- `tanstack-addon` creates an app with our TanStack CLI add-on and Valibot, without running `init`. The files come from `apps/www/public/tanstack`, not from the live site.
- `next-docker` builds and runs a Docker image with the code from the [Next.js and Docker guide](../apps/www/content/docs/guides/nextjs-docker.mdx), and checks that the local `.env` stays out of it. It needs Docker.
- Takes one to two minutes per app, so it doesn't run on ordinary pull requests. `new-apps.yml` runs it on the "Version Packages" pull request and every Monday.
- To try a branch before merging, start the `new-apps` workflow on it from the Actions tab, or run `nub run test:new-apps vite` locally.
- When a bug only shows up in a new app, add the case or the assertion here, next to the unit test. See [the design note](./design/new-app-check.md).

#### Package manager age limits

Some package managers skip versions that were published too recently, so on the day of a release people get different ArkEnv libraries with the same new CLI. `init` respects that limit ([ADR 0038](./adr/0038-init-respects-release-age-limits.md)). We test the two defaults:

| Limit                       | Who has it                             | Tested by                                                     |
| --------------------------- | -------------------------------------- | ------------------------------------------------------------- |
| None                        | npm and Bun by default                 | All apps except the `-released` ones                          |
| 24 hours                    | pnpm 11 and later, and Nub, by default | `next-released`, `nuxt-released` and `vite-released`, on pnpm |
| Longer, such as 3 to 7 days | People who set it themselves           | Not tested                                                    |

- **Longer limits:** every stable 1.x library has everything `init` uses today, so an app with the oldest one would have nothing to catch. Reconsider it the first time `init` needs a newer library.
- **Nub with its limit on:** it follows the same 24-hour rule as pnpm, so it gets the same libraries. `next-nub` covers the rest of Nub, with the limit off.

### Docs code samples (`twoslash` fences in `apps/www/content`)

**What:** Type check the code in the docs against the packages' source.

**Key Characteristics:**

- Runs as part of the `www` build, so an option or import from ArkEnv that doesn't exist fails CI.
- Only samples marked `twoslash` are checked. Mark every sample that is complete enough to compile.
- To check one page, run `nub run twoslash content/docs/reference/core.mdx` in `apps/www` and look for errors in the output.

### Static artifact verification (`scripts/verify-artifacts.js`)

**What:** Programmatically verify distribution output constraints.

**Focus:**

- Inspecting built ESM and CJS files to ensure no forbidden dependency imports.
- Ensuring that `@arkenv/standard` and the `/standard` entries of the integrations, including their type files, never refer to `arktype` or `@arkenv/core`.
- Executing bundle size budget verifications using `size-limit`.

## Running tests

```bash
# Run all tests (unit + integration)
pnpm test -- --run

# Run only unit tests (arkenv package)
pnpm test --project arkenv -- --run

# Run only integration tests (across all packages)
pnpm test -- --run "integration"

# Run integration tests for specific package
pnpm test --project arkenv -- --run "integration"
pnpm test --project arkenv.js.org -- --run "integration"

# Run only Vite plugin tests
pnpm test --project vite-plugin -- --run

# Run only CLI tests
pnpm test --project cli -- --run

# Run end-to-end tests
pnpm run test:e2e

# Run e2e tests with UI
pnpm run test:e2e:ui

# Run e2e tests in headed mode
pnpm run test:e2e:headed

# Run only distribution tests
pnpm --filter arkenv test:dist

# Verify build artifacts and run static analysis checks
pnpm run verify-artifacts

# Run package-level E2E installation tests
pnpm run test:e2e:package

# Set up ArkEnv in new framework apps (all of them, or the ones you name)
nub run test:new-apps
nub run test:new-apps nuxt next-pnpm
```

## Test coverage

### Core package (`arkenv`)

**Unit Tests:**

- ✅ Environment variable parsing and validation
- ✅ Type checking and error handling
- ✅ Default value handling
- ✅ Custom type validation (host, port, etc.)
- ✅ Individual function behavior

**Integration Tests:**

- ✅ Custom types working with `arkenv` (`custom-types.integration.test.ts`)
- ✅ Error propagation through validation pipeline (`error.integration.test.ts`)
- ✅ Array defaults with type validation (`array-defaults.integration.test.ts`)

**Distribution Tests:**

- ✅ Module loading and runtime validation of `dist/` artifacts (`dist.test.ts`)

### Vite plugin (`@arkenv/vite-plugin`)

- ✅ Plugin integration with Vite
- ✅ Environment variable loading and injection
- ✅ Real project build testing using the example as a fixture
- ✅ Error handling for missing environment variables

### CLI package (`arkenv`)

- ✅ Environment template selection by validator (`arktype`, `zod`, `valibot`)
- ✅ Framework and package manager detection heuristics
- ✅ Scaffolding file generation and overwrite handling via temp fixtures
- ✅ tsconfig strict-mode status detection and automatic updates
- ✅ Dependency installation command composition and failure handling
- ✅ Process-level smoke tests for `--help` and invalid command behavior

### WWW application (`apps/www`)

Biome `lint/a11y` stays on for `apps/www`. It is off for playgrounds,
examples, and `apps/dash` — none are product UI. Playwright axe remains the www WCAG gate.

www Vitest uses Vite + Oxc `@vitejs/plugin-react`, not `next build`. Do not
register `styled-jsx/babel` or `@rolldown/plugin-babel`. Mock public `next/*`
and Fumadocs APIs so styled-jsx never loads (`vi.mock("styled-jsx")` is not
the strategy). Playwright (`apps/playwright-www`) owns real Next CSS and
layouts. See [ADR 0032](./adr/0032-www-vitest-no-styled-jsx-babel.md).

**Unit Tests:**

- ✅ Individual component rendering and behavior
- ✅ Hook functionality in isolation
- ✅ Utility functions and helpers

**Integration Tests:**

- ✅ CopyButton + useToast + Toaster workflow (`copy-button.integration.test.tsx`)
- ✅ Heading + useIsMobile responsive behavior (`heading.integration.test.tsx`)
- ✅ useToast + Toaster state synchronization (`toaster.integration.test.tsx`)

**End-to-End Tests:**

- ✅ All critical routes load successfully
- ✅ No console errors across top routes
- ✅ Accessibility compliance (a11y scans)
- ✅ Interactive components (homepage CTAs, video demo, search, docs switcher)
- ✅ Security attributes on external links
- ✅ Responsive design (no horizontal overflow on mobile)
- ✅ Theme switching (no hydration errors)
- ✅ 404 page navigation
- ✅ Cross-browser compatibility (Chromium, Firefox, WebKit)

## Examples

Examples are kept clean and focused on demonstrating usage:

- `examples/basic` - Basic Node.js usage
- `examples/with-bun` - Bun runtime usage

## Ci integration

The CI pipeline runs:

- Unit tests for core functionality and built outputs
- Static artifact verification to ensure standard/core remain dependency-free
- Clean-room E2E package installation tests across standard and core tiers
- Integration tests for the Vite plugin using real examples
- End-to-end tests for the www application across multiple browsers
- Ensures no regressions in real-world usage scenarios
- Validates complete user journeys in production-like environments

Changes that can't affect the tests skip them, on pull requests and on `main`. That covers contributor and agent docs, the contributors list, package READMEs, and workflows that the tests don't use. The `changes` job in `.github/workflows/test.yml` has the exact list. On `main`, it compares with the last commit that passed, so a docs change never hides an untested code change.
