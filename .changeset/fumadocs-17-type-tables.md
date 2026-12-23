---
"@arkenv/fumadocs-ui": major
---

#### Require Fumadocs 17 peers

`@arkenv/fumadocs-ui` now peers `fumadocs-core` and `fumadocs-ui` at `^17.0.0`. Docs type tables run on TypeScript 7.1.2 through Fumadocs 17, and the package keeps the Radix UI build.

**BREAKING CHANGE**: Apps still on Fumadocs 16 need to upgrade `fumadocs-core` and `fumadocs-ui` to 17. Keep the Radix UI package with `"fumadocs-ui": "npm:@fumadocs/radix-ui@17"`.
