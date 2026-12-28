---
"arkenv": patch
---

#### Fix `yarn dlx arkenv` with Yarn 2 and later

`yarn dlx arkenv init` reported success but set up ArkEnv in Yarn's temporary folder, so nothing changed in the project. `yarn dlx arkenv check` couldn't find the schema for the same reason. Both now use the folder you run them in.
