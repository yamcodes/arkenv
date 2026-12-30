# Issue tracker: GitHub

Issues for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --comments`, filtering comments by `jq` and also fetching labels.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v` - `gh` does this automatically when run inside a clone.

## Issue or discussion?

- **Issue**: bugs, routine follow-ups (a missing test, a cleanup), and work a maintainer has decided to do. It stays an issue when it is postponed, `blocked`, or still needs a design decision (`ready for human`).
- **Discussion**, in the "Ideas" category: a feature or design change that no maintainer has decided to do yet, including RFCs. Start the title with `RFC:` when it proposes a specific design. Example: [#1999](https://github.com/yamcodes/arkenv/discussions/1999).

Search both places before creating either one.

**Discussion to issue**: once a maintainer decides to do it, create an issue that links to the discussion, and comment on the discussion with a link to the issue.

**Issue to discussion**: when an open issue turns out to be an undecided idea, recommend converting it. After a maintainer agrees, use "Convert to discussion" in the issue page's sidebar, which keeps the comments. `gh` has no command for it. If you can't use the page, ask the maintainer to do it instead of copying the text into a new discussion.

## When a skill says "publish to the issue tracker"

Create a GitHub issue, or a discussion when "Issue or discussion?" above calls for one.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.
