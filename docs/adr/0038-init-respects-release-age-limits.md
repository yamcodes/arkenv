# ADR 0038: `arkenv init` respects the package manager's age limit

## Status

Accepted

## Context

`npx arkenv init` runs the newest CLI, but the project's package manager
may install older ArkEnv libraries. pnpm (since version 11) and Nub skip
versions that are less than 24 hours old by default, and people can set a
longer limit in most package managers. The limit protects them from
freshly published malicious packages.

So on the day of a release, a new CLI has to work with older libraries.
Our other tests can't show a problem there, because they install the CLI
and the libraries from the same build.

[The design note](../design/init-library-versions.md) compares all the
options, for [#2299](https://github.com/yamcodes/arkenv/issues/2299).

## Decision

`init` works with the versions the user's limit allows, and never gets
around the limit.

1. **Ask for the major version only.** `init` installs `@arkenv/core@1`,
   and the same for the other ArkEnv libraries. An older 1.x version
   satisfies that, and a new major version is never installed by accident.
2. **Test the new CLI with older libraries before each release.** The
   `-released` apps in the [new-app check](../design/new-app-check.md) use
   the libraries that pnpm installs from npm that day.
3. **Release library features first.** When `init` needs something new
   from a library, it starts using it in a CLI release at least a day
   after the library's.

We test no limit and the 24-hour default, but not longer limits.
[The testing guide](../TESTING.md#package-manager-age-limits) explains why.

### Alternatives

- **Install the CLI's own version**, like create-next-app and Prisma:
  always matches, but pnpm bypasses its limit for it and Nub refuses to
  install it.
- **Turn the limit off for ArkEnv**: removes a protection the user has.
- **Warn about an older version**: asks people to fix something that
  isn't broken.
- **Hold back the CLI's `latest` tag for a day**: urgent CLI fixes would
  wait too.
- **Ask for a minimum version of a library**: a good addition once `init`
  needs a newer version of it. Nothing needs one yet.

## Consequences

- An urgent CLI fix can ship right away, unless `init` needs a library
  change from the same release.
- Someone with a longer limit could get a 1.x library that lacks a feature
  `init` uses. That can't happen today. The first time `init` needs a newer
  library, ask for a minimum version of it, so they get a clear error.
- For 2.0.0, publish the libraries before the CLI, and change
  `ARKENV_MAJOR` in the CLI release.
