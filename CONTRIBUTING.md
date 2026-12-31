# Contributing

Thanks for your interest in contributing to DynamicRounding. [AGENTS.md](AGENTS.md) holds the conventions for every contributor, person or agent.

## Setup

Enable the repository hooks once per clone: `git config core.hooksPath .githooks`. The `pre-commit` hook then runs the two [commit checks](#commit-checks) on what you stage, and the `Repo hygiene` workflow runs both again on every pull request.

Claude Code and Antigravity run a hook before each shell command an agent runs in this repository, and the hook needs [jq](https://jqlang.github.io/jq/). On macOS, install it with `brew install jq`; elsewhere, use the system's package manager. Without jq the hook blocks every shell command.

## Tests

CI runs the build check, the JavaScript, doc-example, extension, plugin, and Python suites, and the plugin engine commands in `.github/workflows/tests.yml`. CI runs the Python suite on the Python version in the tool versions file alone.

### JavaScript (Google Sheets)

Rebuild the Sheets library and the plugin library from the repository root. CI runs the build with `--check` and fails on any difference.

```bash
node scripts/build-sheets.js
```

Run the test suite and the doc-example suite. The doc-example suite runs every input/output pair stated in the documents:

```bash
node js/tests.js
```

```bash
node js/doc-tests.js
```

### Chrome extension

```bash
node chrome-extension/tests.js
```

The test page check loads the extension in headless Chromium. For every table in a section, it checks the table pillbox at load (or after a right-click, when an HTML comment in the section has a line `right-click: <selector>` naming its tables) and the result of a press against the section's `<input> -> <output>` comment. The header comment of `scripts/check-test-page.js` holds what the check needs and its limits.

```bash
node scripts/check-test-page.js <section number>
```

### Claude Code plugin

```bash
node claude-code-plugin/tests.js
```

CI validates the plugin on every pull request and runs the engine test after each merge to `main`. Run either check yourself:

```bash
claude plugin validate --strict claude-code-plugin
```

```bash
claude plugin test claude-code-plugin
```

### Python

```bash
pip install -e "./python[dev]"
```

```bash
pytest python
```

### Test rules

- **Generated files:** The Sheets library, `js/round_dynamic.js`, and the plugin library, `claude-code-plugin/hooks/library.js`, are generated files; never edit either by hand. Edit their sources instead: the Sheets entry source in `js/src/`, the shared library files the Sheets build lists, and, for the plugin library, the extension's settings contract. Rebuild from the repository root and commit every changed file.
- **Documented examples:** Keep each new documented example in a shape the doc-example extractors parse, or extend `js/doc-tests.js` in the same pull request. Also check changes in the "Tests" tab of the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4).
- **Extension tests:** Add each new test to the test piece under `chrome-extension/tests/` whose first line states its area. Put each new helper in `helpers.js`. Add any new test piece to the order list in `tests.js`.
- **Test page check:** Run the test page check on each section a change touches.

### Regression fixtures

Never commit a raw capture; commit only a minimized synthetic copy holding the failing structure rebuilt with invented values that still reproduce the defect. A capture holds real page content.

### The manual test page

`docs/test-pages/test-tables-1.html` holds one table per shape the extension handles, with its expected result. Name only this page in a manual test of the extension, and point to the section for the shape a change touches. When a change involves a shape the page lacks, add a section on the same branch; judge by whether the shape matters to a user, not by the change's size.

List a manual test only for a check that cannot run automatically, in the suites or in headless Chromium. A script can press a section's own buttons there, so a button press alone calls for no manual test.

- **Tester's notes:** State what the table holds and what to expect. Where a pass looks like nothing happened, state what a failure looks like. Never state what a setting does to the table (in notes or puzzles), what the extension did before a change, or the issue behind a fixture.
- **The plugin:** A manual test runs on the plugin test prompt in `claude-code-plugin/README.md`. Add a missing shape to its table on the same branch.

## Commit checks

### CI forbidden-file script

`scripts/check-forbidden-files.sh` blocks two things: a file that a forbidden-file pattern in `.gitignore` matches, force-added files included, and contents that match a credential pattern. On a pass it prints `check-forbidden-files: <count> file(s) passed.`, or `check-forbidden-files: no files to check.` when nothing is listed. The script stops with exit 2 when git cannot list or read what it checks, or when `.gitignore` holds no pattern. `.gitignore` holds the forbidden-file patterns, and the policy block at the top of the script holds the credential patterns. When a commit or a pull request changes `.gitignore`, the script checks every file, not only the changed ones. Run it yourself any time with `scripts/check-forbidden-files.sh --staged`, or audit the whole tree with `scripts/check-forbidden-files.sh --tracked`.

On a pull request, the script fails when the branch removes a pattern line from `.gitignore` or adds an exception line, one starting with `!`. If the change is intended, add the `gitignore-loosen` label to the pull request; `Repo hygiene` runs again when a label changes. When a commit stages `.gitignore`, the script compares it with the local `main` and prints the same text as a warning, prefixed `Warning:`, without blocking the commit.

The root allowlist at the top of `.gitignore` holds where a file may sit; a pull request that adds to it needs the `gitignore-loosen` label.

`bash scripts/check-forbidden-files-test.sh` plants a violation of each rule in a scratch repository and requires the CI forbidden-file script to catch it. Run it after any policy change; `Repo hygiene` runs it too.

### Vocabulary check

`scripts/check-vocab.sh` reads the Block pattern column of every table in [docs/vocabulary.md](docs/vocabulary.md), and blocks a commit or a pull request when an added line matches a pattern. On a pull request it reads every line the branch added since it left `main`. The script checks:

- only added lines, so an old line that still holds a retired synonym never blocks an unrelated change
- every file, so a code comment, a test name, and a script message count as new prose alongside a document
- no historical record, not the vocabulary itself, and not the check or its self-test, which have to spell out the retired synonyms. The exempt-path list near the top of the script holds the exact paths.

A blocked commit prints the file, the pattern it matched, and the line. Replace the retired synonym with the term in the row whose pattern matched. Run the check yourself any time with `scripts/check-vocab.sh --staged`, or on a whole branch with `scripts/check-vocab.sh --range origin/main HEAD`. It exits 0 when every added line is clean and prints `check-vocab: passed.`, or `check-vocab: no lines to check.` when the change adds no line it reads; it exits 1 when it blocks a line, and 2 when it cannot run the check at all. The vocabulary's [Writing a pattern](docs/vocabulary.md#writing-a-pattern) section states how to write one.

Before it reads any change, the script tests its pattern list and exits 2 when the list is empty or damaged; the comment on `CANARY` in `scripts/check-vocab.sh` holds the conditions and the reason. `bash scripts/check-vocab-test.sh` plants retired synonyms, clean prose, exempt files, and damaged tables in a scratch repository and requires the right result for each. Run it after any change to a pattern or the script; `Repo hygiene` runs it too.

## Sprint checks

`Repo hygiene` runs three sprint checks on every pull request. Each exits 0 when it passes, 1 when it fails, and 2 when it cannot run.

- The sprint plan check, `node scripts/sprint-plan.js --range origin/main HEAD`, validates every sprint folder the pull request changes. The header comment of `scripts/sprint-plan.js` holds the format and the rules. `Repo hygiene` also passes the pull request's number, and the check then requires each new folder's name to start with it.
- The plan version check, `node scripts/sprint-plan.js --branch <branch> origin/main HEAD`, fails a task branch built from a plan version the task file on `main` no longer carries, and a replan's branch that does not raise the sprint's plan version.
- The one-active-sprint check, `node scripts/sprint-controller.js --new-sprint origin/main HEAD`, fails a pull request that adds a sprint folder while another sprint is active. It reads GitHub, so it needs `GH_TOKEN` and `GITHUB_REPOSITORY` set.

`node scripts/sprint-plan-test.js` runs the sprint plan script on invented sprint folders and a scratch repository, and `node scripts/sprint-controller-test.js` checks the sprint controller's actions on invented sprint states. `Repo hygiene` runs both.

## Comment checks

`Repo hygiene` runs two checks on the comments that something outside their file depends on, on every pull request and on `main`.

- The license line check, `node scripts/check-license-lines.js`, prints a warning for each tracked `.js`, `.py`, or `.sh` file that lacks its license line, and never fails a pull request for one. The header comment of `scripts/check-license-lines.js` holds where the line goes.
- The comment pointer check, `node scripts/comment-pointers.js --check`, reads every comment pointer in the living documents and fails when a pointed comment is missing, lacks its tag line, or has no pointer left, or when the code reasons document is out of date. The header comment of `scripts/comment-pointers.js` holds the two forms a comment pointer takes and each rule. After a change to a pointed comment, run `node scripts/comment-pointers.js` and commit `docs/code-reasons.md`.

The check proves that a pointed comment exists, not that it still holds what the document says. `node scripts/comment-pointers.js --pairs <file>` prints each document sentence beside the comment it points to, for a person or a model to judge; a refactor pass does so for each file it reads.

`node scripts/comment-pointers-test.js` runs the script on scratch repositories and requires the right result for each. Run it after any change to the script; `Repo hygiene` runs it too.

## Measuring the extension tests

`scripts/planted-bugs.js` measures which planted bugs each assertion of the extension suite catches, sorts the assertions by what they catch, and proves that a branch leaves every caught planted bug caught. Run with no mode, it prints its usage. It runs the suite in git worktrees in the operating system's temporary folder and removes them at the end, so the checkout stays untouched.

- Keep the result file out of the repository.
- A proof reads the branch's last commit, not the checkout, so commit a cleanup before its proof.

`node scripts/planted-bugs-test.js` runs the three modes on synthetic repositories with a hand-worked answer for each. `node scripts/planted-bugs-lexer-test.js` lists the planted bugs in short snippets of code against a hand-worked answer, and checks that each planted bug leaves the code parseable. Run both after any change to the script or to its lexer and planted bug table in `scripts/planted-bugs-lexer.js`; `Repo hygiene` runs both too. After a change to the runner's record, run `TEST_RECORD_PATH=<file> node chrome-extension/tests.js`, as the `Tests` workflow does.

## Questions

Open an issue. Happy to help.
