# Internal documentation & community health

This directory contains internal contributor-facing documentation and architectural decision records to help manage and develop the repository.

> [!IMPORTANT]
> This directory is for **internal contributor documentation** and **community health only**.
> The official documentation for ArkEnv is located at [arkenv.js.org/docs](https://arkenv.js.org/docs).
> Edit those pages in [`apps/www/content/docs/`](../apps/www/content/docs/).

## Directory structure

- [**`CONTEXT.md`**](./CONTEXT.md): Domain glossary and definitions of core domain concepts and vocabulary.
- [**`adr/`**](./adr/): Contains sequentially-numbered Architecture Decision Records (ADRs) documenting critical design choices and trade-offs. Start with [adr/README.md](./adr/README.md).
- [**`design/`**](./design/): Exploratory design notes that are not yet ADRs. Start with [design/boundary-error-identity.md](./design/boundary-error-identity.md) for validation vs boundary-access error identity. Command naming for schema → `.env.example` is [design/cli-env-example-command-name.md](./design/cli-env-example-command-name.md). Docs prose (register, then humanizer) is [design/docs-prose-register.md](./design/docs-prose-register.md).
- [**`CONTRIBUTING.md`**](./CONTRIBUTING.md): Guide on how to set up the local development environment, code conventions, and submit contributions.
- [**`TESTING.md`**](./TESTING.md): Instructions for running and writing unit, integration, and E2E tests.
- [**`www-vitest-styled-jsx.md`**](./www-vitest-styled-jsx.md): Pointer to ADR 0032 (`www-vitest-no-styled-jsx-babel`).
- [**`RC_CHECKLIST.md`**](./RC_CHECKLIST.md): Maintainer checklist for the `1.0.0-rc.n` cut (channel flip, npm `latest`, GitHub Releases Latest, publish smoke tests, Discussions scan). Does not replace GA.
- [**`LAUNCH_RUNBOOK.md`**](./LAUNCH_RUNBOOK.md): GA `v1.0.0` launch-day ops (pre-GA prep, npm `latest`, GitHub Releases Latest, Option B branch cutover, announcements).
- [**`ACKNOWLEDGEMENTS.md`**](./ACKNOWLEDGEMENTS.md): Credits and thanks to the projects and people who inspired and contributed to ArkEnv.
