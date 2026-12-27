---
"arkenv": minor
---

#### Add `--dotenv` to `arkenv check`

`arkenv check --dotenv <file>` loads a `.env` file before validating. It replaces `--env-file` in the docs and help, because Node.js 22, 24 and 26 read `--env-file` themselves and exit with code `9` before the CLI starts when the file is missing. With `--dotenv`, a missing file always gives the CLI's own error, including with `--json`, and exit code `2`.

```sh
npx arkenv check --dotenv .env --dotenv .env.local
```

`--env-file` still works as an alias.
