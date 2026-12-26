---
name: point-latest-at-rc
description: >-
  Point npm `latest` at the current `@rc` versions using local interactive
  npm auth (no CI). Use when promoting RC to latest after publish, when CI
  promote_rc_to_latest fails (for example E403 if Allow npm dist-tag is
  disabled on a trusted publisher), or when the user asks to retag latest /
  run point-latest-at-rc locally.
metadata:
  author: Yam Borodetsky
  version: 1.0.0
  internal: true
---

# Point npm `latest` at `@rc` (local break-glass)

Maintainer **break-glass** alternative to the release workflow’s OIDC
`dist-tag` path. The root script `nub run point-latest-at-rc` runs
`scripts/point-latest-at-rc.js --from-rc --local` so `npm dist-tag` uses
your logged-in session. Write commands inherit stdin/stdout so npm can
prompt for OTP when 2FA is on auth-and-writes (run from a real TTY).
**Prefer a single OTP for the whole run** via `--otp <code>` or
`NPM_CONFIG_OTP` — otherwise npm prompts once per package (~12 times).
Trusted Publishing covers both **publish** and **dist-tag** in CI (with
**Allow npm dist-tag** enabled and npm `>=11.21.0` / `>=12.2.0`); this
skill is the local fallback.

Do **not** remove or disable the CI promote job. Prefer CI
`promote_rc_to_latest` via OIDC; use this only when CI cannot (or as an
emergency retag).

## Preconditions

1. Repo root on a branch with `.changeset/pre.json` →
   `"mode": "pre"`, `"tag": "rc"` (same gate as CI).
2. Packages already published under `@rc` (e.g. `1.0.0-rc.1`).
3. npm user who can write dist-tags on `@arkenv/*` and `arkenv`
   (`npm login` if needed).

## Steps

```bash
# 1. Confirm auth
npm whoami

# 2. Optional dry-run (lists dist-tag commands; still resolves @rc)
nub run point-latest-at-rc -- --dry-run

# 3. Retag locally — preferred: one OTP for all packages
nub run point-latest-at-rc -- --otp <code-from-authenticator>
# or: NPM_CONFIG_OTP=<code> nub run point-latest-at-rc
```

Without `--otp` / `NPM_CONFIG_OTP`, run from a real TTY and expect one
interactive OTP prompt per package.

## Verify

```bash
npm view arkenv dist-tags
npm view @arkenv/core dist-tags
npm view @arkenv/agent-plugin dist-tags
```

Expect `latest` and `rc` both at the same `1.0.0-rc.n`.

## Smoke (after retag)

- Bare `npx arkenv init`
- `@arkenv/core` + arktype in a fresh Node app
- One framework example if time allows

## Failures

| Symptom | Likely cause |
| --- | --- |
| Soft-skip without `--local` | Neither OIDC env nor fallback token — use `nub run point-latest-at-rc` locally |
| `Local mode requires npm auth` | Not logged in — `npm login` |
| `EOTP` / no OTP prompt | Not a TTY (piped/non-interactive) — pass `--otp` / `NPM_CONFIG_OTP`, or run from a real terminal |
| OTP prompt per package | Expected without `--otp` / `NPM_CONFIG_OTP` — pass one code for the whole run |
| `E403` on dist-tag | User lacks write on that package (or in CI, `Allow npm dist-tag` is disabled on its trusted publisher) |
| Gate skip (`pre.json` / not `rc`) | Not in RC pre mode — do not force |

## Related

- Docs: `docs/RC_CHECKLIST.md` §C (CI OIDC primary; local break-glass)
- CI: `.github/workflows/release.yml` → `promote_rc_to_latest` (uses OIDC
  `Allow npm dist-tag`; leave in place — primary path)
- Script help: `node scripts/point-latest-at-rc.js --help`
