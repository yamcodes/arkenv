---
"arkenv": patch
---

#### Fix `arkenv init --example` on the day of a release

`arkenv init --example` no longer requires the newest ArkEnv version. When that version was less than a day old, Nub couldn't install the example, and pnpm bypassed its own release age limit.
