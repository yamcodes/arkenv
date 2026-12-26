---
name: publish-docs
description: Publish a docs or site fix on arkenv.js.org without a package release. Use when a fix should go live before the next release, when a merged fix isn't on the live site, or when a live docs change must be undone.
metadata:
  author: Yam Borodetsky
  internal: true
---

# Publish docs

First read "Use Case 3: Fixing the Live Docs Without a Release" in [`docs/CONTRIBUTING.md`](../../docs/CONTRIBUTING.md#use-case-3-fixing-the-live-docs-without-a-release). It has the rules and the escape hatches. These are the steps for an agent.

## Steps

1. **Check that the fix can go live alone.** Every changed file is in `apps/www`, and everything the new text describes is in a stable release on npm: compare it with the package's `CHANGELOG.md` and the pending `.changeset/*.md` files. Changes that are only in a prerelease, such as `-rc.1`, count as unreleased. Split a mixed pull request in two. If the text describes something unreleased, stop and say that it goes live with the next release.
2. **Add the label** before the merge: `gh pr edit <number> --add-label "publish docs"`. The maintainer merges, unless they asked you to.
3. **Check that the copy ran.** In the merge commit's run of `copy-docs-fix.yml`, the `copy` job must have succeeded. A green run with `copy` skipped means the label was missing at merge time.
4. **Check the live page.** Wait for the `deploy-www.yml` run on `release` to pass, then open the changed page on arkenv.js.org. The task is done when the fix is visible there.

## When a step fails

Pick the matching case under "Escape hatches" in the guide. For a skipped or canceled copy, or a fix that a release dropped:

```bash
gh workflow run copy-docs-fix.yml -f sha=<merge commit on main>
```

Then go back to step 3. `deploy-www-manual.yml` replaces the live site directly, so get the maintainer's approval for the exact commit before you run it with `target=arkenv.js.org`.
