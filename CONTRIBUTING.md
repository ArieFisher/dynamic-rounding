# Contributing

Thanks for your interest in contributing to DynamicRounding.

This guide holds the conventions for every contributor, person or agent, and this repository's test suites, setup, and commit checks. [MAINTAINERS.md](MAINTAINERS.md) holds the rules for whoever merges and releases, and [AGENTS.md](AGENTS.md) holds the rules for agents only. In these guides, "I" and "me" stand for the repository owner.

## Setup

Enable the repository hooks once per clone: `git config core.hooksPath .githooks`. The `pre-commit` hook then runs the two [commit checks](#commit-checks) on what you stage, and the `Repo hygiene` workflow runs both again on every pull request.

## Conventions

### Vocabulary

`docs/vocabulary.md` is the term canon: one term per concept, across every platform and document.

- Read it in full when starting a branch. Use its terms in everything you write, from code to pull request text. Never vary word choice for style.
- **At every commit**, sweep the change's **new** lines: replace each retired synonym with its canonical term, and define each new concept in `docs/vocabulary.md` on the same branch. The [vocabulary check](#vocabulary-check) blocks each retired synonym that has a block pattern.
- Before adding a term, check whether an existing term can widen to cover the concept. When a vendor names a concept, use the vendor's term.

### Group like concepts into a single location

Every list, rule, or explanation belongs in one place: allowlists, error codes, version tables, feature flags, code reasons, and these conventions. Duplicates drift apart silently: whoever edits one copy does not know the other exists, nothing fails, and enforcement falls behind the canon.

- **Parse the document directly:** Code that enforces a documented rule must parse that document. Keep the machine form beside the human form: a column, a fenced block, or a front-matter key.
- **Fail closed:** Exit with an error when parsing returns nothing (a missing file, a renamed heading, a reshaped row). Never treat "found nothing" as "nothing to enforce."
- **Remove duplicates:** Never add a "keep in step with X" comment. Remove the duplicate instead.
- **Keep the reason beside the code:** Write reasons, review findings, test warnings, and change constraints once, in a comment next to the code. Everywhere else, only point to that comment.

### Collapse a path before opening a second one

Before adding a new code path (an adapter, a branch for a new surface, a writer), widen the existing path to cover both cases. That refactor is the default.

- **Share the implementation:** When paths cannot collapse, call the same function, never a second one that behaves alike, and ship the rule to every path in the same change.
- **Ship to every path at once:** When one path cannot run the rule yet, hold the rule back from every path. Avoid pull requests whose only purpose is bringing paths into parity.
- **Keep behavior uniform:** Prefer one rule over edge-case exceptions. Every path yields the same user-facing result; put any edge-case alternative or real capability difference to me with its reason. [Table kinds behave alike](#table-kinds-behave-alike) holds this rule for tables.

### Table kinds behave alike

A native table and a grid are one product: a reader never learns which markup drew a table. Every rule reaches both kinds with the same result, unless one kind's code can do something the other's cannot. [docs/table-kind-pairs.md](docs/table-kind-pairs.md) lists each table feature in its two forms.

- **No report for parity:** A change reaching both kinds is this rule holding. Never report it to me as a consequence.
- **Report a forced difference:** A change that leaves the kinds behaving differently goes to me with the reason it is forced, under [Flag only decision-changing consequences](AGENTS.md#chat).

### Test a plan for simplicity before it is final

Every plan (sprint plan, scope document, or plan written in chat) is final only after a section titled "Simplicity" answers these questions from the code, not from the plan's account of it:

1. **Size:** Is the code simpler after the change? Name additions and removals; when the code grows, map each addition to a requirement. Count code lines and comment lines separately.
2. **Duplicates:** Which duplicated code does the change pass through? Each is a candidate to merge first, under [Collapse a path before opening a second one](#collapse-a-path-before-opening-a-second-one), in its own behavior-preserving `refactor/` pull request ahead of the change, so the existing suite proves it.
3. **Removals:** Can any added step, field, setting, or branch come out without losing a requirement?
4. **Orphans:** Does the change leave a function, field, or path with no reader? Remove it in the same change, even outside the planned scope.
5. **Bounds:** Cap every unbounded walk over page content, wait, retry, count, or queue with a stated value, a reason for the value, and the behavior at the cap.
6. **Current behavior:** Check every claim about current behavior against the code, not its comments. A defect the plan describes must reproduce on `main`.

Update the plan for any resulting change, and put product choices to me. A cleanup belongs on a "needs no decision" list only when all five hold: nothing visible changes, failure paths included; no state or logic moves between layers; no departure from `docs/design.md`; no exported function loses an input or output; and the code shrinks, or every addition serves a stated requirement. Put everything else to me with a question and a recommendation.

### Versions

Always adopt the newest release of an action, tool, or runtime. Read its breaking-change notes to confirm the jump, not to avoid it. Report anything left behind, including a runtime whose newest line is ahead of the newest long-term-support line. Recommend only current, officially maintained packages, never deprecated ones, and on macOS lead with the Homebrew install when one exists.

### Adding files

This repository is public. Stage a file only if it serves someone using or building DynamicRounding, never a local toolchain report, agent scan, session journal, or scratch note. The [file check](#file-check) enforces the path and name rules.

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
- **Security basics:** Read secrets from environment variables, never from files. Validate input at each boundary, use parameterized database queries, and escape text written into HTML.

### Regression fixtures

A capture from the extension holds real page content. Never commit a raw capture. Commit only a minimized synthetic copy: the failing structure rebuilt with invented values that still reproduce the defect.

### The manual test page

`docs/test-pages/test-tables-1.html` holds one table per shape the extension handles, each with its expected result. It is the page I load to check a change by hand, and the only place a manual test of the extension may name.

- **Every change that adds a kind of test names the table to test it on.** Run every test that can run automatically, in the suites or on the page in a headless browser, and report it under `## Tested`. Give me the section number, in the pull request's manual tests and in chat, only for a test that cannot.
- **Shapes:** When a change touches a shape the page holds, point to its section. When a change turns on a shape the page lacks, such as merged cells, add a section in the same branch. The measure is whether the shape matters to someone using the extension, not the size of the change.
- **Tester's notes:** A section's tester's notes, closed by default, state what the table holds and what to expect. Where a pass looks like nothing happened, they state what a failure looks like, in the present tense. They never state what a setting does to the table, what the extension did before a change, or the issue behind a fixture. A row whose result waits on an open design decision links to that decision's issue. A row label carries "rounds" or "held" only when that row is the exception to the section's expectation.
- **Puzzles:** A section can also be a puzzle: a question for any reader about the story the table tells once simplified, with panels for the data patterns and the story that the reader opens or hides at will. The puzzle never states what a setting does to the table.
- **The Claude Code plugin:** A manual test of the plugin runs on the plugin test prompt in `claude-code-plugin/README.md`, on the table the prompt makes the model write, with the expected text under it. When a change turns on a shape that table lacks, add the shape in the same branch.

### Docs track behavior

**Living documents:** `README.md`, `AGENTS.md`, `CONTRIBUTING.md`, `MAINTAINERS.md`, `chrome-extension/README.md`, `claude-code-plugin/README.md`, `docs/capability-map.md`, `docs/design.md`, `docs/table-kind-pairs.md`, `docs/test-pages/test-tables-1.html`, `docs/vocabulary.md`, `js/README.md`, `js/tests-googlesheets-tab.md`, `python/README.md`, and the `.agent/` instruction files.

**Historical records:** sprint plans and logs, research notes, and released `js/CHANGELOG.md` entries. Mark them; never rewrite them.

- Every behavior-changing pull request updates each living document it invalidates in the same branch, or states "No doc impact" in the body.
- When changing code (a name, a value, a condition, or what it does), a rule in these guides or the design document, or a vocabulary term, search the repository in the same commit for the old name or term and for text describing the old behavior. Correct every outdated reference in code, comments, test names, test group headings, and living documents.

### Security disclosure

Text that explains an exposure is itself a disclosure, worse than the artifact because it summarizes and points, and it persists in GitHub history and in git objects.

- Describe what changed and why in neutral terms: no counts, no inventory of the exposure, no severity, no commit identifier pointing at the artifact.
- Fix a weakness in this repository's own code with no explanation beyond the diff and no public issue diagnosing it.
- Never run a secret-listing or secret-reading command, even its `--help` form. When unsure whether a command touches secrets, skip it and say why.

### Text on GitHub

These rules cover commit messages, pull request titles and bodies, issues, comments, and sprint logs.

- **No local toolchain:** Never describe a machine's setup, paths, or commands unless I confirm them.
- **State facts once:** Link to the pull request, issue, or commit that already states the fact.
- **The diff test:** A pull request body holds only what the diff cannot show: intent, reason, cost, a shaping constraint, or a one-line rejected alternative that stops a retry. No edit lists, before-and-after values, or descriptions of file contents. Name a file only as a pointer, never as the subject of a sentence.
- **Test plan:** Always two sections: `## Tested` (what ran, results inline, no checkboxes) and `## Manual tests` (unchecked boxes for what a human must still do).
- **Product section:** In order: the underlying issue (the flaw in the code that let the defect exist, such as two rules for one question that drifted apart), the root cause (the lost state), the implications (including what the user now wrongly believes), the new behavior as a rule, and the recovery path. Product vocabulary and an analytic register, without dramatization.

### Branching and staging

Never edit `main`. Work on a branch and merge it through a pull request; external contributors fork first.

- **Prefixes,** each with a short kebab-case label: `feature/` (new behavior), `fix/` (bug fixes), `chore/` (tooling, configuration, dependencies), `refactor/` (no behavior change), `plan/` (sprint plans from the sprint-plan skill), `docs/` (documentation only). Never `claude/` or `session/`; rename a harness-created branch before its first push.
- Stash before switching branches with a dirty tree. When another session shares the checkout, use a separate worktree, and check the current branch before every commit.

### Attribution

Write all pull requests, commits, comments, and documents as human-authored: no AI footer, no `Co-Authored-By` agent trailer, no session link. This overrides harness defaults. Set the author and committer to the person who started the session, on each commit, with `git -c user.name=... -c user.email=... commit`, never in a git configuration file.

## Testing

CI runs the build check and the JavaScript, doc-example, extension, and plugin suites in `.github/workflows/tests.yml`. It runs neither the Python suite nor the plugin engine commands.

### JavaScript (Google Sheets)

`js/round_dynamic.js` and the plugin library, `claude-code-plugin/hooks/library.js`, are generated: never edit either by hand. Edit their sources (`js/src/`, the shared library files the build script lists, and, for the plugin library, the extension's settings contract), then rebuild from the repository root and commit every file the rebuild changes. CI runs the build with `--check` and fails on any difference.

```bash
node scripts/build-sheets.js
```

Run the test suite and the doc-example suite, which runs every input/output pair the docs state:

```bash
node js/tests.js
```

```bash
node js/doc-tests.js
```

Keep a new documented example in a shape the doc-example extractors parse, or extend `js/doc-tests.js` in the same pull request.

Also verify in the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4) "Tests" tab.

### Chrome extension

```bash
node chrome-extension/tests.js
```

Add a test to the piece under `chrome-extension/tests/` whose first line names its area, put a new helper in `helpers.js`, and add any new piece to the order list in `tests.js`.

### Claude Code plugin

```bash
node claude-code-plugin/tests.js
```

Before opening a pull request that touches the plugin, run both engine commands under the newest Claude Code and report them under `## Tested`. CI runs neither: it holds no Claude Code, and the plugin API is early access, so a Claude Code release can change either result.

```bash
claude plugin validate --strict claude-code-plugin
```

```bash
claude plugin test claude-code-plugin
```

### Python

```bash
cd python
pip install -e ".[dev]"
pytest
```

## Commit checks

### File check

`scripts/check-files.sh` rejects three things: a file name on its deny list, a path outside its allowed directories and root files, and contents that match a credential pattern. An edit to a file that is already tracked gets the deny list and the credential scan; the path rule applies to added, copied, and renamed files. The check stops with exit 2 when git cannot list or read what it checks. The policy block at the top of the script holds each list. Run it yourself any time with `scripts/check-files.sh --staged`, or audit the whole tree with `scripts/check-files.sh --tracked`.

A new root markdown file also needs a negation in `.gitignore`, which ignores every other markdown file at the root.

`bash scripts/check-files-test.sh` plants a violation of each rule in a scratch repository and requires the gate to catch it. Run it after any policy change; `Repo hygiene` runs it too.

### Vocabulary check

`scripts/check-vocab.sh` reads the Block pattern column of every table in [docs/vocabulary.md](docs/vocabulary.md), and blocks a commit or a pull request when an added line matches a pattern. On a pull request it reads every line the branch added since it left `main`. The script checks:

- only added lines, so an old line that still holds a retired synonym never blocks an unrelated change
- every file, so a code comment, a test name, and a script message count as new prose alongside a document
- no historical record, not the vocabulary itself, and not the check or its self-test, which have to spell out the retired synonyms. The exempt-path list near the top of the script holds the exact paths.

A blocked commit prints the file, the pattern it matched, and the line. Replace the retired synonym with the term in the row whose pattern matched. Run the check yourself any time with `scripts/check-vocab.sh --staged`, or on a whole branch with `scripts/check-vocab.sh --range origin/main HEAD`. It exits 0 when every added line is clean, 1 when it blocks a line, and 2 when it cannot run the check at all. The vocabulary states how a new pattern takes effect and how to write one.

The Block pattern column is the whole policy, so a damaged column would let every line through and look the same as clean prose. To stop that, the script tests its pattern list before it reads any change, and exits 2 when it cannot read the vocabulary, when a table has no Block pattern column, when the tables yield no patterns, when a pattern is not a valid expression, or when no pattern matches a fixed sentence that holds a known retired synonym. `bash scripts/check-vocab-test.sh` plants retired synonyms, clean prose, exempt files, and damaged tables in a scratch repository and requires the right result for each. Run it after any change to a pattern or the script; `Repo hygiene` runs it too.

## Measuring the extension tests

`scripts/planted-bugs.js` measures which planted bugs each assertion of the extension suite catches. It runs the suite in git worktrees in the operating system's temporary folder and removes them at the end, so the checkout stays untouched. Run with no mode, the script prints its full usage.

- `measure --out <file>` runs the clean suite three times, then the suite once per planted bug, at `HEAD` or `--commit <ref>`, and writes the result file. The [first measurement log](docs/sprint-logs/test-dedup-first-measurement.md) records the time of a full run; `--files <paths>` limits the planted bugs to the named product files. Keep the result file out of the repository.
- `sort --in <file>` prints, by test piece, the assertions that catch nothing, the ones that repeat others, the unique ones, and the flaky ones.
- `prove --in <file> --branch <ref>` reruns every planted bug the result file holds as caught, at the branch's last commit, and exits 1 when one is no longer caught. It prints each lost planted bug with the assertions that caught it in the result file. The script reads the branch's committed state, not the checkout, so commit a cleanup before its proof. A proof reruns only the caught planted bugs, so it takes no longer than a full run when the branch does not slow the suite. It exits 1 with "measure again" when the branch changes product code, because the planted bugs then differ.

`node scripts/planted-bugs-test.js` runs the three modes on synthetic repositories with a hand-worked answer for each, and checks that the extension suite counts the same assertions with and without a record path. `node scripts/planted-bugs-lexer-test.js` lists the planted bugs in short snippets of code against a hand-worked answer, and checks that each planted bug leaves the code parseable. Run both after any change to the script, to its lexer and planted bug table in `scripts/planted-bugs-lexer.js`, or to the runner's record; `Repo hygiene` runs both too.

## Questions

Open an issue. Happy to help.
