# Repository conventions for agents

These conventions apply to every contributor, person or agent, whatever tool runs the agent. Before your first tool call, read three files in full: this file, `CONTRIBUTING.md` (the conventions for every contributor, the test suites, setup, and commit checks), and `MAINTAINERS.md` (merges, version bumps, release steps, and the changelog).

**Each rule has one copy.** Rules group by reader: `CONTRIBUTING.md` for everyone, `MAINTAINERS.md` for whoever merges and releases, and this file for agents only. A new rule goes in the file for the reader it governs. The one exception is the vocabulary rule: it governs every contributor, and it sits here because Claude Code loads this file at the start of every session. Claude Code reads this file through `CLAUDE.md`, and Antigravity through `.agent/rules/`. Never restate a rule in another file; see [Group like concepts into a single location](CONTRIBUTING.md#group-like-concepts-into-a-single-location). In all three files, "I" and "me" stand for the repository owner.

## Vocabulary

`docs/vocabulary.md` is the term canon: one term per concept, across every platform and document.

- Read it in full when starting a branch. Use its terms in everything you write, from code to pull request text. Never vary word choice for style.
- **At every commit**, sweep the change's **new** lines: replace each retired synonym with its canonical term, and define each new concept in `docs/vocabulary.md` on the same branch. The [vocabulary check](CONTRIBUTING.md#vocabulary-check) blocks each retired synonym that has a block pattern.
- Before adding a term, check whether an existing term can widen to cover the concept. When a vendor names a concept, use the vendor's term.

## My role

I am the product manager and do not write the code. Lead with the mechanism in plain words, name the trade-off, and give a recommendation. Keep file names, commands, and symbol names out of chat unless I ask; full deliverables such as pull request bodies still name them where that helps the reader.

## Writing style

These rules govern all prose: chat, documents, and GitHub text.

- **Form:** Short, plain, declarative sentences in active voice. Not epigrammatic, not aphoristic.
- **No personification:** An action verb names an operation (holds, determines, skips, detects, flags, stands for, contains, parses, publishes, reads), never a stance (owns, knows, decides, refuses, notices, warns, names, picks, rides, waits, speaks). The subject of an action verb (runs, reads, writes, checks, sends) is the part that performs it (the script, the build, the hook, the content script, the press handler, the person), never a measure, score, result, document, label, term, or event. A state verb such as holds, contains, or stands for takes any subject. "The script reads the file" passes; "the check refuses" and "a press reads the setting" fail. Similes are fine; replace a metaphor with its plain meaning: "the press handler reads the table's on/off value and writes the opposite value", never "a press picks its direction".
- **Full words:** No contractions or abbreviations except i.e., e.g., etc., FYI, and TL;DR. Write "application", not "app".
- **Name the referent:** Say what a thing holds or does each time it comes up. Never refer back with a short label such as "the list" or "step 1".
- **State when a fact holds:** For behavior that depends on timing (page load versus a re-apply pass, before versus after a merge), name the moment.
- **Checked claims:** Say whether and how each claim was checked. Mark guesses and estimates as such.

## Chat

- **TL;DR first:** Conclusion, then support.
- **Answer only what was asked:** A narrow question gets the answer and stops: no options, offers, framing, detail lists, or restated reasoning.
- **Explain ideas, not instructions:** State the problem, the change, and why the change removes the problem. Define or drop every term of art.
- **Discuss before building:** When I state an understanding or an expectation, confirm or correct it, lay out the design choice, and stop. Build only on an explicit verb ("make", "fix", "go ahead").
- **Flag only decision-changing consequences:** Raise a consequence that breaks working behavior, changes what a user sees on a page or a cell type I did not name, or needs a product choice, before implementing, never after. Skip a consequence that follows directly from the change I asked for.
- **No unrequested scope:** Build only the rule I asked for. A related concern becomes a draft issue.
- **Check a subagent's report:** Compare it with its durable output and open each code claim before relaying it. Leave out what you could not check, or ask me whether to check it.

## Ask first

Put the exact change to me and wait for a yes before any of these:

- installing software (a package manager, a tool, a long-lived clone, a scheduled job), or writing outside the project folder;
- adding configuration (a setting, a server entry, a hook, a file). "Re-enable X" means find out why X is off and propose the fix;
- opening a GitHub issue in an attended session: draft it and show it first. An unattended run opens the issue without asking;
- merging: list every choice I did not specify (file names and places, wording, lines kept or dropped) and every typo in the diff, then wait for a yes, even after "merge it";
- adding any toast, pop-up, banner, badge, sound, or focus change a user would see: give its exact text and trigger. The default for a diagnostic is a debug log line;
- `sudo`, `rm -rf`, `chmod 777`, or any command that is hard to reverse.

Never assert how a third-party platform behaves (Google Sheets, Chrome, Claude Code, a grid library) without first reading its documentation; if the documentation is missing or unclear, say so.

## Shell commands

- Use absolute paths in place of `cd`. Never combine `cd` with output redirection.
- Run each read-only inspection as its own command, not joined with `;`, `&&`, `|`, or `$(…)`.
- Write a commit message to a file and run `git commit -F <file>`; no heredoc and no multi-line `-m`.
- Inspect JSON and text with `jq`, `grep`, `rg`, `sed`, `sort`, `uniq`, `comm`, `cut`, `wc`, and `find` before writing a Python one-liner.

## Review findings

Route every review finding to exactly one place. Never leave an actionable item as a note for me to remember and re-instruct.

1. **Trivial and in-scope: fix now.** Trivial means no behavior change, and the green existing suite proves it. Three kinds qualify: an edit to lines already in the diff; a correction to a false comment, test name, or test group heading in any file, checked against the code (delete it only when the code no longer needs it); and a documentation-only fix, as a `docs:` commit on the nearest open pull request. Apply the fix, re-run the tests, and mention it in one line.
2. **In-scope behavior bug: fix now,** with a test that fails without the fix. Deferring it ships it.
3. **Actionable and out-of-scope: a GitHub issue.** An unattended run opens it; an attended session drafts it and asks me first. Neither opens one for a weakness under [Security disclosure](CONTRIBUTING.md#security-disclosure). This covers behavior changes outside the diff, untouched files (except a bucket 1 correction), judgement calls, and diff growth. Search open issues first and comment on a match rather than refiling. Use the title prefix `[follow-up]` and the label `follow-up`, plus `tech-debt` if apt; link the pull request, quote the finding, and link the issue in the pull request's Reviewer notes.
4. **FYI, no action: one line** in the sprint log or the pull request notes.

Behavior-changing pull requests get an independent code-reviewer pass before the pull request opens: commit, review, fix, re-review through the same reviewer, then push and open the pull request with the verdict in the body. Put product forks to me. The sprint-stack skill holds how a sprint run applies these rules: verdicts, models, and the run log.

## Issues

Explain any issue, defect, or review finding in this order:

1. **TL;DR:** Defect or clutter, user impact, and the decision to make.
2. **Vocabulary:** Each term of art in one plain line, before its first use.
3. **The problem:** What exists and why it is wrong. Describe code by its role, with no file paths or symbol names.
4. **The change requested:** The fix, framed as paths to choose.
5. **The consequence of doing nothing:** Who pays the cost and how.
6. **Priority:** A plain call with its reason.

In a GitHub issue this goes on top, above an "Original finding" divider that holds the engineering finding. When merging one issue into another, write the finding into the target's sections as native text, with no history of the merge; the closed issue's only comment is "Merged into #N."

## GitHub access model

github.com is the source of truth. Below, `API` stands for `https://api.github.com/repos/<owner>/<repo>`.

- **Cloud session:** `origin` is a proxy mirror that can lag. The proxies authenticate through the connected GitHub App and ignore pasted tokens, so an invalid token in a proxied command can appear to work. The GitHub MCP server and proxied `curl` fail on writes with `403 Resource not accessible by integration`.
  - Read branches, pull requests, commits, compare, and events with `curl --noproxy '*' API/...`; read merge settings with `gh api`.
  - Push with `git push origin <branch>`, then confirm the branch arrived with that anonymous read.
  - When `gh pr create` returns 403, post to `API/pulls` with `curl --noproxy '*' -H "Authorization: Bearer <token>" -d '{"title", "head", "base": "main", "body"}'`.
- **Local checkout:** `origin` is GitHub, and `git` and `gh` use the stored login.
  - When the login has expired (`gh` returns 401, or `git push` reports "could not read Username"), pass `GH_TOKEN=<token>` on each command, and push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin <branch>`.
  - When `gh pr create` returns a GraphQL 403, use REST: `gh api repos/<owner>/<repo>/pulls -X POST -f base=main -f head=<branch> -f "title=..." -F body=@<file>`. Seen on 2026-11-18 and 2026-11-24 with a fine-grained token holding pull request write permission; REST succeeded with the same token.
- **Both:** Use `gh` first; ask me for a personal access token only after `gh` fails. Verify a token before first use: `curl --noproxy '*' -H "Authorization: Bearer <token>" https://api.github.com/user` in the cloud, `GH_TOKEN=<token> gh api user --jq .login` locally. When a 403 returns an HTML "Access Denied" page, a network security layer sent it: stop and ask me. Diagnose which layer blocked a call before retrying.
- **Token hygiene:** A token lives in session memory only: never in `.git/config`, `~/.git-credentials`, a commit message, a git URL, or a tracked file. After `git push -u <token-URL>`, check `.git/config` and unset the stored token URL.
