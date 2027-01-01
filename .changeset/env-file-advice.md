---
"arkenv": patch
---

#### Suggest the right file in `arkenv check --json` with `--env-file`

The advice in `nextActions` always named `.env` (`.env.local` in Next.js projects). With `--env-file`, it now names the file that the invalid value came from. For a missing variable or a value from the shell, it names the last file passed.

```bash
arkenv check --env-file .env --env-file .env.local --json
```
