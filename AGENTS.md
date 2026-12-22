# Repository conventions for agents

These conventions apply to every contributor, person or agent, whatever tool runs the agent. Read this file and `docs/vocabulary.md` in full before your first tool call. Open `CONTRIBUTING.md` (setup and checks) and `MAINTAINERS.md` (releases and sprints) when a task needs them.

@docs/vocabulary.md

**This file is the only copy.** Never restate a rule from here in another file; see [Group like concepts into a single location](#group-like-concepts-into-a-single-location).

Rules group by reader: the contributor guide for everyone, the maintainer guide for whoever merges and releases, and the agents section for agents only. A new rule goes in the section for the reader it governs. In this file, "I" and "me" stand for the product manager; [My role](#my-role) describes that role.

## Contributor guide

### Vocabulary

`docs/vocabulary.md` is the term canon: one term per concept, across every platform and document.

- Use its terms in everything you write, from code to pull request text. Never vary word choice for style.
- **At every commit**, sweep the change's **new** lines: replace each retired synonym with its canonical term, and define each new concept in `docs/vocabulary.md` on the same branch. The [vocabulary check](CONTRIBUTING.md#vocabulary-check) blocks each retired synonym that has a block pattern.
- Before adding a term, check whether an existing term can widen to cover the concept. When a vendor names a concept, use the vendor's term.

### Group like concepts into a single location

Duplicates drift apart silently so every list, rule, or explanation belongs in one place: allowlists, error codes, version tables, feature flags, code reasons, and these conventions.

- **Parse the document directly:** Code that enforces a documented rule must parse that document. Keep the machine form beside the human form: a column, a fenced block, or a front-matter key.
- **Fail closed:** Exit with an error when parsing returns nothing (a missing file, a renamed heading, a reshaped row). Never treat "found nothing" as "nothing to enforce."
- **Remove duplicates:** Never add a "keep in step with X" comment. Remove the duplicate instead.
- **Keep the reason beside the code:** Write reasons, review findings, test warnings, and change constraints once, in a comment next to the code. Everywhere else, only point to that comment, with a comment pointer; the [comment pointer check](CONTRIBUTING.md#comment-checks) reads each one.

### Collapse a path before opening a second one

Before adding a new code path (an adapter, a branch for a new surface, a writer), widen the existing path to cover both cases. That refactor is the default.

- **Share the implementation:** When paths cannot collapse, call the same function, never a second function that does almost the same thing, and ship the rule to every path in the same change.
- **Ship to every path at once:** When one path cannot run the rule yet, hold the rule back from every path. Avoid pull requests whose only purpose is bringing paths into parity.
- **Keep behavior uniform:** Prefer one rule over edge-case exceptions. Every path yields the same user-facing result; put any edge-case alternative or real capability difference to me with its reason. [Table kinds behave alike](#table-kinds-behave-alike) holds this rule for tables.

### Table kinds behave alike

A native table and a grid are one product: a reader never learns which markup a table is built from. Every rule reaches both kinds with the same result, unless one kind's code can do something the other's cannot. [docs/table-kind-pairs.md](docs/table-kind-pairs.md) lists each table feature in its two forms.

A delimited block is a third table kind: a table the page holds as text, with no markup for its rows and cells. The same rule holds for it. The [table kind pairs](docs/table-kind-pairs.md#the-delimited-block) document lists each of its forced differences.

- **No report for parity:** A change reaching every kind is this rule holding. Never report it to me as a consequence.
- **Report a forced difference:** A change that leaves the kinds behaving differently goes to me with the reason it is forced, under [Consequences](#brevity-and-judgment).

### The repository is self-sufficient

A checkout holds everything the repository's own tooling needs. A fresh checkout plus the secrets it lists works on any runner, with nothing installed beforehand. The platforms the product runs on, such as Chrome and Google Sheets, are outside this rule.

The repository holds two things:

- **The code.**
- **The development environment:** the instructions, hooks, plugins, skills, and tools an agent needs, and the scripts that check for them and install what is missing.

The development environment treats four parts as swappable, and assumes no one choice of any of them:

| Part | What it is | Examples |
| --- | --- | --- |
| agent | The program that runs a session | Claude Code, opencode, Antigravity |
| LLM | The large language model the agent calls | Claude Opus, DeepSeek, Gemini |
| provider | The service that serves the LLM | Anthropic, DeepInfra, OpenRouter |
| runner | The machine or container the session runs on | A laptop, a GitHub Actions runner, a virtual machine or container provisioned for one session |

- **Write each rule once, in a neutral file.** A vendor's own file, such as a hook entry or a settings file, holds only a pointer to the neutral file.
- **Set up on the runner, from the checkout.** Someone else provisions the runner. A script in the repository then checks it and installs what is missing. No setup lives in one workflow, one vendor's console, or one person's machine.
- **Keep secrets outside, and list them inside.** The repository holds each secret's name and where to set it. The runner supplies the value.
- **Build for the swap before the second choice exists.** A setup with one agent, one LLM, one provider, and one runner is still written so each can change alone, within the combinations vendors offer.

### Test a plan for simplicity before it is final

A sprint plan, scope document, or chat plan is final only after the plan holds a section titled "Simplicity". Base each answer below on the code, not on the plan's description of the code.

1. **Altitude:** Does the planned fix sit at the root cause's depth, or at a symptom? A special case on shared code shows that the fix is too shallow. Give the simpler, more general change.
2. **Size:** Does the change shrink the code, keep the code the same size, or enlarge the code? When the code grows, map each addition to a requirement. Measure size; do not estimate it.
3. **Reuse and duplicates:** Which existing helper or test helper replaces code the plan would add? Search files beside each edited file. Which duplicated code does the change pass through? Each duplicate is a candidate to merge first, under [Collapse a path before opening a second one](#collapse-a-path-before-opening-a-second-one), in its own behavior-preserving `refactor/` pull request ahead of the change, so the existing test suite confirms identical behavior.
4. **Removals:** Can you remove any added step, field, setting, branch, or state that other state determines without losing a requirement?
5. **Orphans:** Does the change leave any function, field, or code path with no reader? Remove each unused item in the same change, even outside the planned scope.
6. **Efficiency and bounds:** Name any repeated work the change adds with real cost at this project's size: repeated computation, repeated file or network reads and writes, calls to a rate-limited service, extra process starts, or repeated scans in loops. Cap every unbounded walk over page content, wait, retry, count, or queue. State the cap value, its reason, and the behavior at the cap.
7. **Vocabulary:** Name the `docs/vocabulary.md` term for each concept the change touches, and list each new concept that needs a row under [Vocabulary](#vocabulary).
8. **Current behavior:** Check every claim about current behavior against the code, not comments. Every defect in the plan must reproduce on `main`.

When an answer calls for a change, make it in the plan's steps. A change needs no decision from me only when all four conditions below hold. Put every other change to me with a question and a recommendation. Add a cleanup to a plan's "needs no decision" list only when it meets all four.

1. **Nothing visible changes:** Nothing changes that a user can see.
2. **No departure from `docs/design.md`:** A wording fix that keeps each rule the same is allowed. Where a design sentence and the code disagree, the difference goes to me.
3. **Every caller works unchanged:** Every caller, inside or outside the repository, calls each function as before, with the same inputs, and gets the same result. Two cleanups also pass this condition:
   - A rename that the same cleanup carries to every caller in the repository, a shared library file included. The exception is a name a user types or imports: `ROUND_DYNAMIC`, and each name a README documents.
   - A new shared function in the core folder that replaces code written the same way in two or more callers.
4. **The suites pass:** Every existing test suite that covers the changed files passes. The only test edits allowed are the ones that follow a rename under condition 3, and a correction to a false comment, test name, or test group heading, as bucket 1 of [Review findings](#review-findings) describes.

### Versions

Adopt the newest release of every action, tool, and runtime, reading its breaking-change notes first. Report anything left behind, including a runtime ahead of its newest long-term-support line. Recommend only maintained packages; on macOS, lead with Homebrew.

### Adding files

This repository is public. Never stage a local toolchain report, agent scan, session journal, or scratch note. Stage only files that serve someone using or building DynamicRounding.

- **Stage by name:** Never `git add .` or `git add -A`.
- **Scratch folder:** Write drafts and working files to `scratch/<YYYY-MM-DD>-<label>/` under the git-ignored `docs/private/`.
- **Never bypass guards:** No `git add -f` or `git commit --no-verify`. If a check blocks a file that belongs, stop and tell me.
- **Naming:** Capitals for standard repository metadata files (README, LICENSE, CHANGELOG, CONTRIBUTING, MAINTAINERS, AGENTS, CLAUDE), lowercase for every other file.

### Code style

- Keep code simple and readable.
- **Types:** Type-hint new Python parameters and returns. No JavaScript per-parameter doc comments; use clear names. The exception is `ROUND_DYNAMIC`, whose JSDoc builds the Google Sheets help card.
- **Comments:** Prefer a clearer name or smaller function. Otherwise comment only what code cannot show (a reason, a constraint, a fact about the page or an outside caller); restating code goes false when code changes.
- **Review findings:** Never comment why one was left alone; recommend a cheap change that settles a recurring one.
- **Tests:** Name tests for input and expected result, groups for behavior, never mechanism, which can change while the test passes. One behavior of one function under one setup gets one case table, a row per case, under its group heading. Event-order, step-sequence, and code-text tests stay separate.
- **Security:** Secrets come from environment variables, except the extension's inbox token, kept in the git-ignored local configuration file because extensions cannot read environment variables. Validate input at boundaries, parameterize database queries, escape text written into HTML.

### Regression fixtures

Never commit a raw capture; commit only a minimized synthetic copy holding the failing structure rebuilt with invented values that still reproduce the defect. A capture holds real page content.

### The manual test page

`docs/test-pages/test-tables-1.html` holds one table per shape the extension handles, with its expected result. Name only this page in a manual test of the extension, and point to the section for the shape a change touches. When a change involves a shape the page lacks, add a section on the same branch; judge by whether the shape matters to a user, not by the change's size.

- **Tester's notes:** State what the table holds and what to expect. Where a pass looks like nothing happened, state what a failure looks like. Never state what a setting does to the table (in notes or puzzles), what the extension did before a change, or the issue behind a fixture.
- **The plugin:** A manual test runs on the plugin test prompt in `claude-code-plugin/README.md`. Add a missing shape to its table on the same branch.

### Documents track behavior

**Living documents:** `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `MAINTAINERS.md`, `chrome-extension/README.md`, `claude-code-plugin/README.md`, `docs/capability-map.md`, `docs/design.md`, `docs/table-kind-pairs.md`, `docs/test-pages/test-tables-1.html`, `docs/vocabulary.md`, `js/README.md`, `js/tests-googlesheets-tab.md`, `python/README.md`, and the `.agents/` instruction files.

**Historical records:** sprint plans and logs, research notes, and released `js/CHANGELOG.md` entries. Mark them; never rewrite them. A sprint folder is the exception until its sprint ends: a replan rewrites its task files.

- Every behavior-changing pull request corrects, in the same branch, every reference its change makes false: search the repository for the old name or term and for text describing the old behavior, and fix code, comments, test names, and living documents. If nothing needs correcting, the body states "No doc impact".

### Security disclosure

Text that explains an exposure is itself a disclosure, worse than the artifact because it holds a summary and a pointer, and it stays in GitHub history and in git objects.

- Describe what changed and why in neutral terms: no counts, no inventory of the exposure, no severity, no commit identifier pointing at the artifact.
- Fix a weakness in this repository's own code with no explanation beyond the diff and no public issue diagnosing it.
- Never run a secret-listing or secret-reading command, even its `--help` form. When unsure whether a command touches secrets, skip it and say why. `scripts/command-guard.sh` lists the commands that get blocked by a hook or plugin in this repo.

### Text on GitHub

These rules cover commit messages, pull request titles and bodies, issues, comments, and sprint logs.

- **No local toolchain:** Never describe a machine's setup, paths, or commands unless I confirm them.
- **State facts once:** Link to the pull request, issue, or commit that already states the fact.

A pull request body also follows these rules:

- **The diff test:** Describe only what the diff cannot show: intent, reason, cost, a shaping constraint, or a one-line rejected alternative that stops a retry. No edit lists, before-and-after values, or descriptions of file contents. Name a file only as a pointer, never as the subject of a sentence.
- **No review history:** Never describe the review: no findings fixed or left alone, no FYI notes, no cleanup passes. The commits show what changed after review. Hold the line `Review: approved`, and a `Follow-ups:` line of issue links when the review opened an issue.
- **Test plan:** Always two sections: `## Tested` (what ran, results inline, no checkboxes) and `## Manual tests` (unchecked boxes for what a human must still do).
- **Product section:** In order: the underlying issue, its root cause, the implications (including what the user now wrongly believes), the new behavior as a rule, and the recovery path.

### Branching and staging

Never edit `main`. Work on a branch and merge it through a pull request; external contributors fork first.

- **Prefixes,** each with a short kebab-case label: `feature/` (new behavior), `fix/` (bug fixes), `chore/` (tooling, configuration, dependencies), `refactor/` (no behavior change), `plan/` (sprint plans from the sprint-plan skill, and replans), `docs/` (documentation only). Never `claude/` or `session/`; before its first push, rename a branch that the tool running the agent created.
- Stash before switching branches with a dirty tree.
- When another session shares the checkout, use a separate worktree, and check the current branch before every commit.
- Remove a worktree once its pull request merges, unless the worktree holds uncommitted or unpushed work. Never force the removal.

### Attribution

Write every pull request, commit, comment, and document as human-authored. This rule overrides the defaults of the tool that runs the agent.

- **No agent marks:** Add no AI footer, no `Co-Authored-By` agent trailer, and no session link.
- **Author and committer:** Set both to the person who started the session, on each commit. Pass them with `git -c user.name=... -c user.email=... commit`, never in a git configuration file.
- **Sprint sessions:** A sprint session is the exception. Its workflow sets the repository owner, with GitHub's no-reply address, in the runner's git configuration. The sprint GitHub App pushes and opens the pull request.
- When the session does not supply the name or email, ask for it before the first commit.

### Testing

[Tests](CONTRIBUTING.md#tests) in the contributor guide holds each suite's command and what CI runs.

- **Generated files:** The Sheets library, `js/round_dynamic.js`, and the plugin library, `claude-code-plugin/hooks/library.js`, are generated files; never edit either by hand. Edit their sources instead: the Sheets entry source in `js/src/`, the shared library files the Sheets build lists, and, for the plugin library, the extension's settings contract. Rebuild from the repository root and commit every changed file.
- **Documented examples:** Keep each new documented example in a shape the doc-example extractors parse, or extend `js/doc-tests.js` in the same pull request. Also check changes in the "Tests" tab of the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4).
- **Extension tests:** Add each new test to the test piece under `chrome-extension/tests/` whose first line states its area. Put each new helper in `helpers.js`. Add any new test piece to the order list in `tests.js`.
- **Test page check:** Run the test page check on each section a change touches.

## Maintainer guide

### Merge train

- **CI on other bases:** CI runs only on pull requests based on `main`. To start checks on a pull request based elsewhere, merge `main` into its head branch and push.
- **Merged base branches:** Never delete a merged branch while an open pull request uses that branch as base. GitHub closes the dependent pull request, and the dependent pull request cannot be reopened. Retarget dependent pull requests first.
- **Raced bumps:** When version-bump pull requests race, they hold identical diffs. GitHub merges the first pull request to pass its checks; close the rest with a comment.
- **Version lines:** Never edit version lines or release headings by hand. The bump workflow moves them, as [How versions move](MAINTAINERS.md#how-versions-move) describes.
- **Auto-merge:** Never enable auto-merge, except on these pull requests, which merge once checks pass:
  - the version-bump pull request under [How versions move](MAINTAINERS.md#how-versions-move);
  - the sprint task, replan, and retrospective pull requests under [Sprints](MAINTAINERS.md#sprints), which the sprint workflows and sprint controller merge.
- I make every other merge decision.

## Agents

### My role

I am the product manager and do not write the code. When a reply puts a decision to me, explain the mechanism in plain words, name the trade-off, and give a recommendation. Keep file names, commands, and symbol names out of chat unless I ask or the file is the subject of the request; full deliverables such as pull request bodies still name them where that helps the reader.

### Writing style

These rules govern all prose: chat, reports, documentation, and GitHub text.

#### When generating new text

- Use plain, direct human voice; minimize cognitive complexity; cut filler.
- Conclusion first, then support. Lead each paragraph with its takeaway.
- One idea per sentence: split compound sentences, untangle preposition chains, place modifiers beside what they describe.
- Actor and action first: active voice, concrete subjects ("Nothing checks...", never "the system"), short verbs over -tion/-ment nouns.
- Given-New flow; replace vague back-references ("this", "one", "the list", "step 1") with exact nouns.
- Keep technical terms identical, as [Vocabulary](#vocabulary) requires.
- 2 to 4 sentence paragraphs, bullets for 3 or more items, subheadings only on topic shifts. Block-wide verification lines may stand alone.
- No epigrams, aphorisms, personification, metaphors, or contractions.
- No abbreviations except i.e., e.g., etc., FYI, TL;DR, LLM, OoM, DAG, and standard technical abbreviations such as API. OoM and DAG each fall under the rule in their vocabulary row.

#### When editing existing text

- Keep every fact, number, technical identifier, and existing verification line verbatim.

#### Brevity and judgment

- **Answer only what was asked:** A narrow question stops at the answer, with no options, offers, framing, detail lists, or restated reasoning.
- **Brief replies:** Keep replies short. A status report states the result and any decision for me, never how the work ran. Report a choice I did not specify only when I might want to reverse it, in one line.
- **Explain ideas, not instructions:** State the problem, the change, and why the change removes the problem. Define or drop every term of art.
- **Checked claims (chat, reports, and GitHub text only):** State the basis of each empirical, codebase, or non-obvious factual claim in 10 words or fewer. Add no verification lines to documentation or code comments. Label guesses and estimates.
- **Recommendations:** Choose the better option on its merits and state why. Existing documents (e.g., design documents) show the current state only, never a reason to favor an option.
- **Consequences:** Flag only decision-changing consequences, before implementing and never after: broken working behavior, changed visible UI, or product choices. Skip direct consequences of the requested change.
- **Discuss before building:** When I state an understanding or an expectation, confirm or correct it, lay out the design choice, and stop. Build only on an explicit verb ("make", "fix", "go ahead").
- **No unrequested scope:** Build only the rule I asked for. A related concern becomes a draft issue.
- **Check a subagent's report:** Compare it with its durable output and open each code claim before relaying it. Leave out what you could not check, or ask me whether to check it.

### Ask first

Put the exact change to me and wait for a yes before any of these:

- installing software (a package manager, a tool, a long-lived clone, a scheduled job), or writing outside the project folder;
- adding configuration (a setting, a server entry, a hook, a file);
- opening a GitHub issue in an attended session. An unattended run opens the issue without asking;
- merging, in an attended session: list every choice I did not specify (file names and places, wording, lines kept or dropped) and every typo in the diff, then wait for a yes, even after "merge it";
- adding any toast, pop-up, banner, badge, sound, or focus change a user would see: give its exact text and trigger. The default for a diagnostic is a debug log line;
- `sudo`, `rm -rf`, `chmod 777`, or any command that is hard to reverse.

Never assert how a third-party platform behaves (Google Sheets, Chrome, Claude Code, a grid library) without first reading its documentation; if the documentation is missing or unclear, say so.

### Shell commands

To keep approval prompts to a minimum:

- Use absolute paths, not `cd`. Never combine `cd` with output redirection.
- Run each read-only command on its own. Do not chain commands with `;`, `&&`, or `$(…)`. Pipes are fine.
- Write commit messages to a file and use `git commit -F <file>`. No heredoc, and no multi-line `-m`.
- Use `jq`, `grep`, `rg`, `sed`, `sort`, `uniq`, `comm`, `cut`, `wc`, and `find` before writing Python one-liners.

### Review findings

Route every review finding to one place. Never leave an actionable item as a note for me to remember and re-instruct.

1. **Trivial and in-scope: fix now.** Trivial means no behavior change, confirmed by the passing existing test suite. Four kinds qualify: an edit to lines already in the diff; the removal, in any file, of an item the change leaves with no reader, as the "Orphans" question under [Test a plan for simplicity](#test-a-plan-for-simplicity-before-it-is-final) requires; a correction to a false comment, test name, or test group heading in any file, checked against the code (delete the item only when the code no longer needs it); and a documentation-only fix as a `docs:` commit on the nearest open pull request. Apply the fix, re-run the tests, and report the fix in one line in chat, never in the pull request body.
2. **In-scope behavior bug: fix now,** with a test that fails without the fix. Deferring an in-scope bug ships that bug.
3. **Actionable and out-of-scope: open a GitHub issue.** An unattended run opens the issue. An attended session drafts the issue and asks me first. Neither opens an issue for a weakness under [Security disclosure](#security-disclosure). This bucket covers behavior changes outside the diff, untouched files (except a bucket 1 fix), judgment calls, and diff growth. Search open issues first and comment on a match instead of refiling. Use the title prefix `[follow-up]`, label `follow-up`, and `tech-debt` if apt. Link the pull request, quote the finding, and add the issue to the pull request's `Follow-ups:` line.
4. **FYI, no action:** Put the finding nowhere.

Run an independent code-reviewer pass before opening any behavior-changing pull request: commit, review, fix, re-review through the same reviewer, then push and open the pull request with the review line from [Text on GitHub](#text-on-github) in the body. Put product choices to me. A sprint session runs the same pass inside the session; the sprint-session skill holds where its findings go.

### Issues

Explain any issue, defect, or review finding in this order:

1. **TL;DR:** Defect or clutter, user impact, and the decision to make.
2. **Vocabulary:** Each term of art in one plain line before its first use.
3. **The problem:** What exists and why it is wrong. Describe code by its role, with no file paths or symbol names.
4. **The change requested:** The fix, framed as options to choose.
5. **The consequence of doing nothing:** Who pays the cost and how.
6. **Priority:** A plain call with its reason.

Put those six sections at the top of a GitHub issue, above an "Original finding" divider that holds the engineering finding. When merging one issue into another, write the finding into the target's sections as native text with no merge history. Post only "Merged into #N." on the closed issue.

### GitHub access model

github.com is the source of truth. Use `gh` first; when a `gh` command or a GraphQL call fails, use REST through `gh api`.

- **Cloud session:** Follow the runner's own instructions for reaching GitHub. `origin` can be a mirror that lags, so confirm a push, and read pull request state, with `gh api`.
- **Local checkout:** `origin` is GitHub. Both `git` and `gh` use the stored login.
  - When the login expires (`gh` returns 401, or `git push` reports "could not read Username"), pass `GH_TOKEN=<token>` on each command. Push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin <branch>`.
  - When `gh pr create` returns a GraphQL 403, use REST: `gh api repos/<owner>/<repo>/pulls -X POST -f base=main -f head=<branch> -f "title=..." -F body=@<file>`.
- **Tokens:** Ask me for a personal access token only after `gh` fails. Where the runner offers a secure credential form, ask through the form, never in chat. Check a token before first use with `GH_TOKEN=<token> gh api user --jq .login`.
- **Blocked calls:** When a 403 returns an HTML "Access Denied" page, a network security layer sent that page; stop and ask me. Diagnose which layer blocked a call before retrying.
- **Token hygiene:** A token lives in session memory only: never in `.git/config`, `~/.git-credentials`, a commit message, a git URL, or a tracked file. If a token reaches `.git/config`, unset it at once.
