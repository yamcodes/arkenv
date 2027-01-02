---
"arkenv": minor
---

#### Add `--version` and `-v` to the CLI

`arkenv --version` and `arkenv -v` now print the installed CLI version and exit successfully. Scripts can read the version directly without parsing the help text.

```sh
npx arkenv --version
```
