---
"arkenv": patch
---

#### Fix the CLI hanging when its output is cut short

Commands such as `arkenv --help 2>&1 | head -1` no longer hang and use up memory, and `arkenv --help | head -1` no longer prints a stack trace. The command now runs to the end without output and keeps its exit code.

```sh
npx arkenv check 2>&1 | head -1
```
