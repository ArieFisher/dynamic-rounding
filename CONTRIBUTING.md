# Contributing

Thanks for your interest in contributing to DynamicRounding.

[AGENTS.md](AGENTS.md) holds the conventions for every contributor, person or agent: vocabulary, branches, pull requests, file hygiene, writing style, code style, the test suites, and review. This guide holds this repository's setup, its commit checks, and how to measure the extension tests.

## Setup

Enable the repository hooks once per clone: `git config core.hooksPath .githooks`. The `pre-commit` hook then runs the two [commit checks](#commit-checks) on what you stage, and the `Repo hygiene` workflow runs both again on every pull request.

Claude Code and Antigravity run a hook before each shell command an agent runs in this repository, and the hook needs [jq](https://jqlang.github.io/jq/). On macOS, install it with `brew install jq`; elsewhere, use the system's package manager. Without jq the hook blocks every shell command.

## Commit checks

### File check

`scripts/check-files.sh` rejects three things: a file name on its deny list, a path outside its allowed directories and allowed files, and contents that match a credential pattern. An edit to a file that is already tracked gets the deny list and the credential scan; the path rule applies to added, copied, and renamed files. The check stops with exit 2 when git cannot list or read what it checks. The policy block at the top of the script holds each list. Run it yourself any time with `scripts/check-files.sh --staged`, or audit the whole tree with `scripts/check-files.sh --tracked`.

A new root markdown file also needs a negation in `.gitignore`, which ignores every other markdown file at the root.

`bash scripts/check-files-test.sh` plants a violation of each rule in a scratch repository and requires the gate to catch it. Run it after any policy change; `Repo hygiene` runs it too.

### Vocabulary check

`scripts/check-vocab.sh` reads the Block pattern column of every table in [docs/vocabulary.md](docs/vocabulary.md), and blocks a commit or a pull request when an added line matches a pattern. On a pull request it reads every line the branch added since it left `main`. The script checks:

- only added lines, so an old line that still holds a retired synonym never blocks an unrelated change
- every file, so a code comment, a test name, and a script message count as new prose alongside a document
- no historical record, not the vocabulary itself, and not the check or its self-test, which have to spell out the retired synonyms. The exempt-path list near the top of the script holds the exact paths.

A blocked commit prints the file, the pattern it matched, and the line. Replace the retired synonym with the term in the row whose pattern matched. Run the check yourself any time with `scripts/check-vocab.sh --staged`, or on a whole branch with `scripts/check-vocab.sh --range origin/main HEAD`. It exits 0 when every added line is clean, 1 when it blocks a line, and 2 when it cannot run the check at all. The vocabulary states how a new pattern takes effect and how to write one.

The Block pattern column is the whole policy, so a damaged column would let every line through and look the same as clean prose. To stop that, the script tests its pattern list before it reads any change, and exits 2 when it cannot read the vocabulary, when a table has no Block pattern column, when the tables yield no patterns, when a pattern is not a valid expression, or when no pattern matches a fixed sentence that holds a known retired synonym. `bash scripts/check-vocab-test.sh` plants retired synonyms, clean prose, exempt files, and damaged tables in a scratch repository and requires the right result for each. Run it after any change to a pattern or the script; `Repo hygiene` runs it too.

### Sprint plan check

`scripts/sprint-plan.js` validates every sprint folder a pull request changes; its header comment holds the format and the rules. `Repo hygiene` runs it on every pull request. Run it yourself with `node scripts/sprint-plan.js --range origin/main HEAD`. It exits 0 when every changed sprint folder is valid, 1 when one is not, and 2 when it cannot run the check. `node scripts/sprint-plan-test.js` runs it on invented sprint folders and a scratch repository; `Repo hygiene` runs that too.

`Repo hygiene` runs two more sprint checks on every pull request. The plan version check, `node scripts/sprint-plan.js --branch <branch> origin/main`, fails a task branch built from a plan version the task file on `main` no longer carries. The one-active-sprint check, `node scripts/sprint-controller.js --new-sprint origin/main HEAD`, fails a pull request that adds a sprint folder while another sprint is active; it reads GitHub, so it needs `GH_TOKEN` and `GITHUB_REPOSITORY` set. `node scripts/sprint-controller-test.js` checks the sprint controller's decisions on invented sprint states.

## Measuring the extension tests

`scripts/planted-bugs.js` measures which planted bugs each assertion of the extension suite catches. It runs the suite in git worktrees in the operating system's temporary folder and removes them at the end, so the checkout stays untouched. Run with no mode, the script prints its full usage.

- `measure --out <file>` runs the clean suite three times, then the suite once per planted bug, at `HEAD` or `--commit <ref>`, and writes the result file. The [first measurement log](docs/sprint-logs/test-dedup-first-measurement.md) records the time of a full run; `--files <paths>` limits the planted bugs to the named product files. Keep the result file out of the repository.
- `sort --in <file>` prints, by test piece, the assertions that catch nothing, the ones that repeat others, the unique ones, and the flaky ones.
- `prove --in <file> --branch <ref>` reruns every planted bug the result file holds as caught, at the branch's last commit, and exits 1 when one is no longer caught. It prints each lost planted bug with the assertions that caught it in the result file. The script reads the branch's committed state, not the checkout, so commit a cleanup before its proof. A proof reruns only the caught planted bugs, so it takes no longer than a full run when the branch does not slow the suite. It exits 1 with "measure again" when the branch changes product code, because the planted bugs then differ.

`node scripts/planted-bugs-test.js` runs the three modes on synthetic repositories with a hand-worked answer for each, and checks that the extension suite counts the same assertions with and without a record path. `node scripts/planted-bugs-lexer-test.js` lists the planted bugs in short snippets of code against a hand-worked answer, and checks that each planted bug leaves the code parseable. Run both after any change to the script, to its lexer and planted bug table in `scripts/planted-bugs-lexer.js`, or to the runner's record; `Repo hygiene` runs both too.

## Questions

Open an issue. Happy to help.
