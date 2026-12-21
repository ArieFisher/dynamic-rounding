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

Every list, rule, or explanation belongs in one place: allowlists, error codes, version tables, feature flags, code reasons, and these conventions. Duplicates drift apart silently: whoever edits one copy does not know the other exists, nothing fails, and enforcement falls behind the canon.

- **Parse the document directly:** Code that enforces a documented rule must parse that document. Keep the machine form beside the human form: a column, a fenced block, or a front-matter key.
- **Fail closed:** Exit with an error when parsing returns nothing (a missing file, a renamed heading, a reshaped row). Never treat "found nothing" as "nothing to enforce."
- **Remove duplicates:** Never add a "keep in step with X" comment. Remove the duplicate instead.
- **Keep the reason beside the code:** Write reasons, review findings, test warnings, and change constraints once, in a comment next to the code. Everywhere else, only point to that comment, with a comment pointer; the [comment pointer check](CONTRIBUTING.md#comment-checks) reads each one.

### Collapse a path before opening a second one

Before adding a new code path (an adapter, a branch for a new surface, a writer), widen the existing path to cover both cases. That refactor is the default.

- **Share the implementation:** When paths cannot collapse, call the same function, never a second one that behaves alike, and ship the rule to every path in the same change.
- **Ship to every path at once:** When one path cannot run the rule yet, hold the rule back from every path. Avoid pull requests whose only purpose is bringing paths into parity.
- **Keep behavior uniform:** Prefer one rule over edge-case exceptions. Every path yields the same user-facing result; put any edge-case alternative or real capability difference to me with its reason. [Table kinds behave alike](#table-kinds-behave-alike) holds this rule for tables.

### Table kinds behave alike

A native table and a grid are one product: a reader never learns which markup a table is built from. Every rule reaches both kinds with the same result, unless one kind's code can do something the other's cannot. [docs/table-kind-pairs.md](docs/table-kind-pairs.md) lists each table feature in its two forms.

- **No report for parity:** A change reaching both kinds is this rule holding. Never report it to me as a consequence.
- **Report a forced difference:** A change that leaves the kinds behaving differently goes to me with the reason it is forced, under [Flag only decision-changing consequences](#chat).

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
- **Build for the swap before the second choice exists.** A setup with one agent, one LLM, one provider, and one runner is still written so each can change alone.
- **Report a combination a vendor does not offer.** Some combinations cannot exist, such as a Claude Code web session on an LLM that is not Claude. That is a forced difference: state it with its reason, and do not build around it.

### Test a plan for simplicity before it is final

A sprint plan, scope document, or chat plan is final only after the plan holds a section titled "Simplicity". Base each answer below on the code, not on the plan's description of the code.

1. **Altitude:** Does the planned fix sit at the root cause's depth, or at a symptom? A special case on shared code shows that the fix is too shallow. Give the simpler, more general change.
2. **Size:** Does the change shrink the code, keep the code the same size, or enlarge the code? When the code grows, map each addition to a requirement.
3. **Reuse and duplicates:** Which existing helper or test helper replaces code the plan would add? Search files beside each edited file. Which duplicated code does the change pass through? Each duplicate is a candidate to merge first, under [Collapse a path before opening a second one](#collapse-a-path-before-opening-a-second-one), in its own behavior-preserving `refactor/` pull request ahead of the change, so the existing test suite confirms identical behavior.
4. **Removals:** Can you remove any added step, field, setting, branch, or state that other state determines without losing a requirement?
5. **Orphans:** Does the change leave any function, field, or code path with no reader? Remove each unused item in the same change, even outside the planned scope.
6. **Efficiency and bounds:** Name any repeated work the change adds with real cost at this project's size: repeated computation, repeated file or network reads and writes, calls to a rate-limited service, extra process starts, or repeated scans in loops. Cap every unbounded walk over page content, wait, retry, count, or queue. State the cap value, its reason, and the behavior at the cap.
7. **Vocabulary:** Name the `docs/vocabulary.md` term for each concept the change touches, and list each new concept that needs a row under [Vocabulary](#vocabulary).
8. **Current behavior:** Check every claim about current behavior against the code, not comments. Every defect in the plan must reproduce on `main`.

Update the plan for every resulting change, and put product choices to me. Add a cleanup to a "needs no decision" list only when all four conditions hold:

1. **Nothing visible changes:** Captures, debug rows, and failure paths stay identical.
2. **No state or logic moves between layers:** Neither state nor logic moves among the view, controller, and model. No part changes which part receives its writes.
3. **No departure from `docs/design.md`:** Fixing a sentence to match the code is allowed.
4. **Every caller works unchanged:** No exported function loses an input or output. Outside code, such as a Sheets formula or a Python script, calls each function as before.

Put every other change to me with a question and a recommendation.

### Versions

Always adopt the newest release of an action, tool, or runtime. Read its breaking-change notes to confirm the jump, not to avoid it. Report anything left behind, including a runtime whose newest line is ahead of the newest long-term-support line. Recommend only current, officially maintained packages, never deprecated ones, and on macOS lead with the Homebrew install when one exists.

### Adding files

This repository is public. Stage a file only if it serves someone using or building DynamicRounding, never a local toolchain report, agent scan, session journal, or scratch note. The [CI forbidden-file script](CONTRIBUTING.md#ci-forbidden-file-script) enforces some of these rules.

- **Stage by name:** Never run `git add .` or `git add -A`.
- **Use the scratch folder:** Write drafts and working files to `docs/private/scratch/<YYYY-MM-DD>-<label>/` in the main checkout, even from a worktree, so removing the worktree does not delete them. `docs/private/` is git-ignored. Ask before deleting an old scratch folder.
- **Never bypass guards:** Never pass `-f` to `git add` or `--no-verify` to `git commit`. If a check blocks a file that belongs, change the check's policy in the same change and say why in the pull request.
- **Naming:** Name standard repository metadata files in capitals (README, LICENSE, CHANGELOG, CONTRIBUTING, MAINTAINERS, AGENTS, CLAUDE) and every other file in lowercase.

### Code style

- Keep code simple and readable.
- **Types and doc comments:** Type-hint every new Python parameter and return value. Write no JavaScript per-parameter doc comments; use clear names instead. The one exception is `ROUND_DYNAMIC`, whose JSDoc Google Sheets reads to build the help card.
- **Comments:** Comment only what the code cannot show (a reason, a constraint, or a fact about the page or an outside caller), never what the code does; the restatement goes false when the code changes. First judge whether a clearer name or a smaller function removes the need.
- **No declined-finding comments:** Never comment why a review finding was left alone. When a cheap change settles a finding that keeps returning, recommend the change.
- **Tests:** Name a test for its input and expected result, never its mechanism; name a test group for the behavior it checks. A mechanism in a name goes false when the mechanism changes, and the test still passes. Tests that check one behavior of one function under one setup share one case table, one row per case, under that behavior's test group heading. Tests of event order, a sequence of steps, or code text stay separate.
- **Security basics:** Read secrets from environment variables, never from files. The one exception is the extension's inbox token, which lives in the git-ignored local configuration file because an extension cannot read environment variables. Validate input at each boundary, use parameterized database queries, and escape text written into HTML.

### Regression fixtures

A capture from the extension holds real page content. Never commit a raw capture. Commit only a minimized synthetic copy: the failing structure rebuilt with invented values that still reproduce the defect.

### The manual test page

`docs/test-pages/test-tables-1.html` holds one table per shape the extension handles, each with its expected result. I load this page for manual checks. Name only this page in a manual test of the extension.

- **Tests:** For every change that adds a kind of test, name the table to test it on. Run every automated test (the suites, or the test page check in headless Chromium) and report results under `## Tested`. Give the section number in pull request manual tests and chat only for tests that cannot run automatically.
- **Shapes:** When a change touches a shape the page holds, point to its section. When a change involves a shape this page lacks (such as merged cells), add a section on the same branch. Judge by whether the shape matters to someone using the extension, not by the change's size.
- **Tester's notes:** State what the table holds and what to expect. Where a pass looks like nothing happened, state what a failure looks like in the present tense. Never state what a setting does to the table, what the extension did before a change, or the issue behind a fixture. Link any row whose result depends on an open design decision to that decision's issue. Add "rounds" or "held" to a row label only when that row is the exception to the section's expectation.
- **Puzzles:** A section can also be a puzzle. Never state what a setting does to the table in a puzzle.
- **The Claude Code plugin:** A manual test of the plugin runs on the plugin test prompt in `claude-code-plugin/README.md`, on the table the prompt makes the model write, with the expected text under it. When a change involves a shape that table lacks, add the shape on the same branch.

### Documents track behavior

**Living documents:** `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `MAINTAINERS.md`, `chrome-extension/README.md`, `claude-code-plugin/README.md`, `docs/capability-map.md`, `docs/design.md`, `docs/table-kind-pairs.md`, `docs/test-pages/test-tables-1.html`, `docs/vocabulary.md`, `js/README.md`, `js/tests-googlesheets-tab.md`, `python/README.md`, and the `.agents/` instruction files.

**Historical records:** sprint plans and logs, research notes, and released `js/CHANGELOG.md` entries. Mark them; never rewrite them. A sprint folder is the exception until its sprint ends: a replan rewrites its task files. When a sprint ends, its sprint log goes into its `sprint.md`.

- Every behavior-changing pull request updates each living document it invalidates in the same branch, or states "No doc impact" in the body.
- When changing code (a name, a value, a condition, or what it does), a rule in these guides or the design document, or a vocabulary term, search the repository in the same commit for the old name or term and for text describing the old behavior. Correct every outdated reference in code, comments, test names, test group headings, and living documents.

### Security disclosure

Text that explains an exposure is itself a disclosure, worse than the artifact because it holds a summary and a pointer, and it stays in GitHub history and in git objects.

- Describe what changed and why in neutral terms: no counts, no inventory of the exposure, no severity, no commit identifier pointing at the artifact.
- Fix a weakness in this repository's own code with no explanation beyond the diff and no public issue diagnosing it.
- Never run a secret-listing or secret-reading command, even its `--help` form. When unsure whether a command touches secrets, skip it and say why. A hook in Claude Code and in Antigravity, and a plugin in opencode, block the commands `scripts/command-guard.sh` lists.

### Text on GitHub

These rules cover commit messages, pull request titles and bodies, issues, comments, and sprint logs.

- **No local toolchain:** Never describe a machine's setup, paths, or commands unless I confirm them.
- **State facts once:** Link to the pull request, issue, or commit that already states the fact.
- **The diff test:** A pull request body holds only what the diff cannot show: intent, reason, cost, a shaping constraint, or a one-line rejected alternative that stops a retry. No edit lists, before-and-after values, or descriptions of file contents. Name a file only as a pointer, never as the subject of a sentence.
- **No review history:** A pull request body never describes the review: no findings fixed or left alone, no FYI notes, no cleanup passes. The commits show what changed after review. The body holds the line `Review: approved`, and a `Follow-ups:` line of issue links when the review opened an issue.
- **Test plan:** Always two sections: `## Tested` (what ran, results inline, no checkboxes) and `## Manual tests` (unchecked boxes for what a human must still do).
- **Product section:** In order: the underlying issue (the flaw in the code that let the defect exist, such as two rules for one question that drifted apart), the root cause (the lost state), the implications (including what the user now wrongly believes), the new behavior as a rule, and the recovery path. Product vocabulary and an analytic register, without dramatization.

### Branching and staging

Never edit `main`. Work on a branch and merge it through a pull request; external contributors fork first.

- **Prefixes,** each with a short kebab-case label: `feature/` (new behavior), `fix/` (bug fixes), `chore/` (tooling, configuration, dependencies), `refactor/` (no behavior change), `plan/` (sprint plans from the sprint-plan skill, and replans), `docs/` (documentation only). Never `claude/` or `session/`; before its first push, rename a branch that the tool running the agent created.
- Stash before switching branches with a dirty tree. When another session shares the checkout, use a separate worktree, and check the current branch before every commit.

### Attribution

Write all pull requests, commits, comments, and documents as human-authored: no AI footer, no `Co-Authored-By` agent trailer, no session link. This overrides the defaults of the tool that runs the agent. Set the author and committer to the person who started the session, on each commit, with `git -c user.name=... -c user.email=... commit`, never in a git configuration file. A sprint session is the exception: its workflow sets the repository owner, with GitHub's no-reply address, in the runner's git configuration, and the sprint GitHub App pushes and opens the pull request.

### Testing

CI runs the build check, the JavaScript, doc-example, extension, and plugin suites, and the plugin engine commands in `.github/workflows/tests.yml`. CI does not run the Python suite.

#### JavaScript (Google Sheets)

`js/round_dynamic.js` and the plugin library, `claude-code-plugin/hooks/library.js`, are generated files; never edit either by hand. Edit their sources (`js/src/`, the shared library files listed in the Sheets build, and the extension's settings contract for the plugin library). Rebuild from the repository root and commit every changed file. CI runs the build with `--check` and fails on any difference.

```bash
node scripts/build-sheets.js
```

Run the test suite and the doc-example suite, which runs every input/output pair stated in the documents:

```bash
node js/tests.js
```

```bash
node js/doc-tests.js
```

Keep each new documented example in a shape the doc-example extractors parse, or extend `js/doc-tests.js` in the same pull request. Also check changes in the "Tests" tab of the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4).

#### Chrome extension

```bash
node chrome-extension/tests.js
```

Add each new test to the test piece under `chrome-extension/tests/` whose first line states its area. Put each new helper in `helpers.js`. Add any new test piece to the order list in `tests.js`.

Run the test page check on each section a change touches. `scripts/check-test-page.js` loads the extension in headless Chromium. For every table in the section, the script checks the table pillbox at load and the result of a press against the section's `<input> -> <output>` comment. The header comment of `scripts/check-test-page.js` holds what the script needs and its limits.

```bash
node scripts/check-test-page.js <section number>
```

#### Claude Code plugin

```bash
node claude-code-plugin/tests.js
```

CI validates the plugin on every pull request and runs the plugin test after each merge to `main`. Run either check yourself with these commands:

```bash
claude plugin validate --strict claude-code-plugin
```

```bash
claude plugin test claude-code-plugin
```

#### Python

```bash
cd python
pip install -e ".[dev]"
pytest
```

## Maintainer guide

### Merge train

- CI runs only on pull requests based on `main`. To start checks on a pull request based elsewhere, merge `main` into its head branch and push.
- Never delete a merged branch while an open pull request uses that branch as base: GitHub closes the dependent pull request, and the dependent pull request cannot be reopened. Retarget dependent pull requests first.
- Raced version-bump pull requests hold identical diffs. GitHub merges the first pull request to pass its checks; close the rest with a comment.
- Never enable auto-merge. The exceptions are the version-bump pull request under [How versions move](#how-versions-move) and the sprint task, replan, and retrospective pull requests under [Sprints](MAINTAINERS.md#sprints), which the sprint workflows and sprint controller merge once checks pass. I make every other merge decision.

### How versions move

After each merged pull request outside a sprint, the bump workflow `Bump package versions on merge` (`.github/workflows/bump-version.yml`) runs `scripts/bump-versions.py`. That script reads its package table and bumps each package modified by the pull request, documentation included. Never edit version lines or release headings by hand.

- **Patch or minor:** The bump workflow bumps the patch version by default. When the merged pull request has the `minor` label, the bump workflow bumps the minor version and resets the patch to 0. Add the `minor` label before merging to release a minor version.
- **JavaScript:** The bump workflow also runs the Sheets build and turns the `## [Unreleased]` heading in `js/CHANGELOG.md` into the new version's heading.
- **Claude Code plugin:** The plugin's version file is its manifest, `claude-code-plugin/.claude-plugin/plugin.json`. No build follows its bump; the comment on `claude-code-plugin/.claude-plugin/plugin.json` in `scripts/bump-versions.py` holds the reason.
- **Shared library files:** After a change to a shared library file, the Sheets build rewrites the Sheets library and plugin library. The bump workflow then bumps the extension, the Sheets library, and the plugin.
- **During a sprint:** While a sprint is active, the bump workflow skips the bump. When the sprint ends, the sprint controller starts one bump covering every file changed on `main` since the sprint started. That bump is a minor bump when any pull request merged in that time has the `minor` label.
- **The bump pull request:** The bump workflow opens a pull request titled `chore(version): bump after #NNN`, or `chore(version): bump after sprint <slug>`, using the [bump workflow token](MAINTAINERS.md#bump-workflow-token). The bump workflow enables auto-merge so GitHub merges the pull request once required checks pass. Any bump pull request that cannot merge stays open for me.

## Agents

### My role

I am the product manager and do not write the code. Lead with the mechanism in plain words, name the trade-off, and give a recommendation. Keep file names, commands, and symbol names out of chat unless I ask; full deliverables such as pull request bodies still name them where that helps the reader.

### Writing style

These rules govern all prose: chat, documents, and GitHub text.

- **Form:** Short, plain, declarative sentences in active voice. Not epigrammatic, not aphoristic.
- **No personification:** An action verb names an operation (holds, determines, skips, detects, flags, stands for, contains, parses, publishes, reads), never a stance (owns, knows, decides, refuses, notices, warns, names, picks, rides, waits, speaks). The subject of an action verb (runs, reads, writes, checks, sends) is the part that performs it (the script, the build, the hook, the content script, the press handler, the person), never a measure, score, result, document, label, term, or event. A state verb such as holds, contains, or stands for takes any subject. "The script reads the file" passes; "the check refuses" and "a press reads the setting" fail. Similes are fine; replace a metaphor with its plain meaning: "the press handler reads the table's on/off value and writes the opposite value", never "a press picks its direction".
- **Full words:** No contractions or abbreviations except i.e., e.g., etc., FYI, TL;DR, LLM, OoM, and DAG; OoM and DAG each fall under the rule in their vocabulary row. Write "application", not "app".
- **Name the referent:** Say what a thing holds or does each time it comes up. Never refer back with a short label such as "the list" or "step 1".
- **State when a fact holds:** For behavior that depends on timing (page load versus a re-apply pass, before versus after a merge), name the moment.
- **Checked claims:** Say how each claim was arrived at, in 10 words or fewer. Mark guesses and estimates as such.

### Chat

- **TL;DR first:** Conclusion, then support.
- **Answer only what was asked:** A narrow question gets the answer and stops: no options, offers, framing, detail lists, or restated reasoning.
- **Brief replies:** Keep replies short. A status report states the result and any decision for me, never how the work ran. Report a choice I did not specify only when I might want to reverse it, in one line.
- **Explain ideas, not instructions:** State the problem, the change, and why the change removes the problem. Define or drop every term of art.
- **Recommend on merits:** Recommend the better option on its merits, and state that reason. An existing document, such as the design document, describes the current state, and it is never a reason to favor an option.
- **Discuss before building:** When I state an understanding or an expectation, confirm or correct it, lay out the design choice, and stop. Build only on an explicit verb ("make", "fix", "go ahead").
- **Flag only decision-changing consequences:** Raise a consequence that breaks working behavior, changes what a user sees on a page or a cell type I did not name, or needs a product choice, before implementing, never after. Skip a consequence that follows directly from the change I asked for.
- **No unrequested scope:** Build only the rule I asked for. A related concern becomes a draft issue.
- **Check a subagent's report:** Compare it with its durable output and open each code claim before relaying it. Leave out what you could not check, or ask me whether to check it.

### Ask first

Put the exact change to me and wait for a yes before any of these:

- installing software (a package manager, a tool, a long-lived clone, a scheduled job), or writing outside the project folder;
- adding configuration (a setting, a server entry, a hook, a file). "Re-enable X" means find out why X is off and propose the fix;
- opening a GitHub issue in an attended session: draft it and show it first. An unattended run opens the issue without asking;
- merging, in an attended session: list every choice I did not specify (file names and places, wording, lines kept or dropped) and every typo in the diff, then wait for a yes, even after "merge it";
- adding any toast, pop-up, banner, badge, sound, or focus change a user would see: give its exact text and trigger. The default for a diagnostic is a debug log line;
- `sudo`, `rm -rf`, `chmod 777`, or any command that is hard to reverse.

Never assert how a third-party platform behaves (Google Sheets, Chrome, Claude Code, a grid library) without first reading its documentation; if the documentation is missing or unclear, say so.

### Shell commands

- Use absolute paths in place of `cd`. Never combine `cd` with output redirection; the hooks and the plugin that run `scripts/command-guard.sh` block such a command.
- Run each read-only inspection as its own command, not joined with `;`, `&&`, or `$(…)`. A pipe is allowed when one command processes another's output.
- Write a commit message to a file and run `git commit -F <file>`; no heredoc and no multi-line `-m`.
- Inspect JSON and text with `jq`, `grep`, `rg`, `sed`, `sort`, `uniq`, `comm`, `cut`, `wc`, and `find` before writing a Python one-liner.

### Review findings

Route every review finding to one place. Never leave an actionable item as a note for me to remember and re-instruct.

1. **Trivial and in-scope: fix now.** Trivial means no behavior change, confirmed by the passing existing test suite. Three kinds qualify: an edit to lines already in the diff; a correction to a false comment, test name, or test group heading in any file, checked against the code (delete the item only when the code no longer needs it); and a documentation-only fix as a `docs:` commit on the nearest open pull request. Apply the fix, re-run the tests, and report the fix in one line in chat, never in the pull request body.
2. **In-scope behavior bug: fix now,** with a test that fails without the fix. Deferring an in-scope bug ships that bug.
3. **Actionable and out-of-scope: open a GitHub issue.** An unattended run opens the issue. An attended session drafts the issue and asks me first. Neither opens an issue for a weakness under [Security disclosure](#security-disclosure). This bucket covers behavior changes outside the diff, untouched files (except a bucket 1 correction), judgment calls, and diff growth. Search open issues first and comment on a match instead of refiling. Use the title prefix `[follow-up]`, label `follow-up`, and `tech-debt` if apt. Link the pull request, quote the finding, and add the issue to the pull request's `Follow-ups:` line.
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

github.com is the source of truth. Below, `API` stands for `https://api.github.com/repos/<owner>/<repo>`.

- **Cloud session:** `origin` is a proxy mirror that can lag. The proxies authenticate only through the connected GitHub App, not through a pasted token, so an invalid token in a proxied command can appear to work. The GitHub MCP server and proxied `curl` fail on writes with `403 Resource not accessible by integration`.
  - Read branches, pull requests, commits, compare, and events with `curl --noproxy '*' API/...`. Read merge settings with `gh api`.
  - Push with `git push origin <branch>`, then confirm the branch exists on GitHub with that anonymous read.
  - When `gh pr create` returns 403, post to `API/pulls` with `curl --noproxy '*' -H "Authorization: Bearer <token>" -d '{"title", "head", "base": "main", "body"}'`.
- **Local checkout:** `origin` is GitHub. Both `git` and `gh` use the stored login.
  - When the login expires (`gh` returns 401, or `git push` reports "could not read Username"), pass `GH_TOKEN=<token>` on each command. Push with `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin <branch>`.
  - When `gh pr create` returns a GraphQL 403, use REST: `gh api repos/<owner>/<repo>/pulls -X POST -f base=main -f head=<branch> -f "title=..." -F body=@<file>`.
- **Both environments:** Use `gh` first. Ask me for a personal access token only after `gh` fails. Check a token before first use: run `curl --noproxy '*' -H "Authorization: Bearer <token>" https://api.github.com/user` in the cloud, or `GH_TOKEN=<token> gh api user --jq .login` locally. When a 403 returns an HTML "Access Denied" page, a network security layer sent that page; stop and ask me. Diagnose which layer blocked a call before retrying.
- **Token hygiene:** A token lives in session memory only: never in `.git/config`, `~/.git-credentials`, a commit message, a git URL, or a tracked file. After `git push -u <token-URL>`, check `.git/config` and unset the stored token URL.
