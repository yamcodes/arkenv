---
"arkenv": patch
---

#### Fix `arkenv init --example` with pnpm

With pnpm 11 and later, `arkenv init --example basic` failed with `ERR_PNPM_IGNORED_BUILDS`. The examples now approve the build scripts they need in `pnpm-workspace.yaml`. With other package managers, `init` leaves that file out.
