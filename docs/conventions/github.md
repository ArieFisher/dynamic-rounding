# GitHub

## Text on GitHub

These rules cover commit messages, pull request titles and bodies, issues, comments, and sprint logs.

- **No local toolchain:** Never describe a machine's setup, paths, or commands unless I confirm them.
- **State facts once:** Link to the pull request, issue, or commit that already states the fact.

A pull request body also follows these rules:

- **The diff test:** Describe only what the diff cannot show: intent, reason, cost, a shaping constraint, or a one-line rejected alternative that stops a retry. No edit lists, before-and-after values, or descriptions of file contents. Name a file only as a pointer, never as the subject of a sentence.
- **No review history:** Never describe the review: no findings fixed or left alone, no FYI notes, no cleanup passes. The commits show what changed after review. Hold the line `Review: approved`, and a `Follow-ups:` line of issue links when the review opened an issue.
- **Test plan:** Always two sections: `## Tested` (what ran, results inline, no checkboxes) and `## Manual tests` (unchecked boxes for what a human must still do).
- **Product section:** In order: the underlying issue, its root cause, the implications (including what the user now wrongly believes), the new behavior as a rule, and the recovery path.

## GitHub access model

github.com is the source of truth. Use `gh` first; when a `gh` command or a GraphQL call fails, use REST through `gh api`.

- **Cloud session:** Follow the runner's own instructions for reaching GitHub. `origin` can be a mirror that lags, so confirm a push, and read pull request state, with `gh api`.
- **Local checkout:** `origin` is GitHub. Both `git` and `gh` use the stored login.
  - When the login expires (`gh` returns 401, or `git push` reports "could not read Username"), pass `GH_TOKEN=<token>` on each command. Push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin <branch>`.
  - When `gh pr create` returns a GraphQL 403, use REST: `gh api repos/<owner>/<repo>/pulls -X POST -f base=main -f head=<branch> -f "title=..." -F body=@<file>`.
- **Tokens:** Ask me for a personal access token only after `gh` fails. Where the runner offers a secure credential form, ask through the form, never in chat. Check a token before first use with `GH_TOKEN=<token> gh api user --jq .login`.
- **Blocked calls:** When a 403 returns an HTML "Access Denied" page, a network security layer sent that page; stop and ask me. Diagnose which layer blocked a call before retrying.
- **Token hygiene:** A token lives in session memory only: never in `.git/config`, `~/.git-credentials`, a commit message, a git URL, or a tracked file. If a token reaches `.git/config`, unset it at once.
