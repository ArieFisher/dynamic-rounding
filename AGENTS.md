# Repository conventions for agents

These conventions apply to every contributor, person or agent, whatever tool runs the agent. Read this file in full before your first tool call. It holds the rules every task needs.

The [guides](#guides) hold the rules one kind of work needs. Read a guide when its row applies, not before.

**Each rule has one copy.** Never restate a rule in a second file; see [Group like concepts into a single location](#group-like-concepts-into-a-single-location). A new rule goes in the guide for the work it governs, or here when every task needs it.

Rules in this file group by reader: the contributor guide for everyone, and the agents section for agents only. In this file and in the `docs/conventions/` files, "I" and "me" stand for the product manager; [My role](#my-role) describes that role.

## Guides

Each row is a rule: read the guide's named part before the work, once per session.

| Before you | Read |
| --- | --- |
| write or review a plan, or determine whether a cleanup needs a decision from me | [Plans](docs/conventions/plans.md) |
| write a plan, review a change, or report or fix a defect in the product | [What we design for](docs/design.md#what-we-design-for) in the design document |
| plan a sprint, write or answer a retrospective, or propose a change to a skill or to how sprints run | [Skills design document](.agents/skills/design.md) |
| write a commit message, a pull request, an issue, or a comment, or reach GitHub with `gh` or `git push` | [GitHub](docs/conventions/github.md) |
| open a pull request, act on a review finding, or explain an issue or a defect | [Reviews and issues](docs/conventions/reviews-and-issues.md) |
| change a hook, a plugin, a skill, a workflow, a setup script, or an agent's settings | [Development environment](docs/conventions/development-environment.md) |
| change code, a test, a fixture, a generated file, or a documented example, work from a capture, or write a manual test | [Tests](CONTRIBUTING.md#tests) in the contributor guide |
| set up a checkout, or fix a failed check | the check's section in [CONTRIBUTING.md](CONTRIBUTING.md) |
| merge a pull request, enable auto-merge, delete a merged branch, or edit a version line or a release heading | [Merge train](MAINTAINERS.md#merge-train) in the maintainer guide |
| release a version, or run a sprint or a benchmark | its section in [MAINTAINERS.md](MAINTAINERS.md) |

## Contributor guide

### Vocabulary

`docs/vocabulary.md` is the term canon: one term per concept, across every platform and document. It is long, so read it in parts:

1. **Before your first edit, plan, or GitHub text,** print every term beside the synonyms it retires:

   ```bash
   sed 's/\\|//g' docs/vocabulary.md | awk -F'|' 'NF > 6 {print $2 "|" $5}'
   ```

2. **Before you use, define, or change a term,** read its row. Each row is one line that starts with the term:

   ```bash
   grep -i '^| lens control |' docs/vocabulary.md
   ```

3. **Before you work on one part of the product,** read that part's section in full. `grep '^## ' docs/vocabulary.md` lists the sections.

- Use the vocabulary's terms in everything you write, from code to pull request text. Never vary word choice for style.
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

### Documents track behavior

**Living documents:** `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `MAINTAINERS.md`, `chrome-extension/README.md`, `claude-code-plugin/README.md`, `docs/capability-map.md`, the `docs/conventions/` files, `docs/design.md`, `docs/table-kind-pairs.md`, `docs/test-pages/test-tables-1.html`, `docs/vocabulary.md`, `js/README.md`, `js/tests-googlesheets-tab.md`, `python/README.md`, and the `.agents/` instruction files.

**Historical records:** sprint plans and logs, research notes, and released `js/CHANGELOG.md` entries. Mark them; never rewrite them. A sprint folder is the exception until its sprint ends: a replan rewrites its task files.

- Every behavior-changing pull request corrects, in the same branch, every reference its change makes false: search the repository for the old name or term and for text describing the old behavior, and fix code, comments, test names, and living documents. If nothing needs correcting, the body states "No doc impact".

### Security disclosure

Text that explains an exposure is itself a disclosure, worse than the artifact because it holds a summary and a pointer, and it stays in GitHub history and in git objects.

- Describe what changed and why in neutral terms: no counts, no inventory of the exposure, no severity, no commit identifier pointing at the artifact.
- Fix a weakness in this repository's own code with no explanation beyond the diff and no public issue diagnosing it.
- Never run a secret-listing or secret-reading command, even its `--help` form. When unsure whether a command touches secrets, skip it and say why. `scripts/command-guard.sh` lists the commands that get blocked by a hook or plugin in this repo.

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
