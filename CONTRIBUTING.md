# Contributing

Thanks for your interest in contributing to DynamicRounding. [AGENTS.md](AGENTS.md) holds the conventions for every contributor, person or agent.

## Setup

Enable the repository hooks once per clone: `git config core.hooksPath .githooks`. The `pre-commit` hook then runs the two [commit checks](#commit-checks) on what you stage, and the `Repo hygiene` workflow runs both again on every pull request.

Claude Code and Antigravity run a hook before each shell command an agent runs in this repository, and the hook needs [jq](https://jqlang.github.io/jq/). On macOS, install it with `brew install jq`; elsewhere, use the system's package manager. Without jq the hook blocks every shell command.

## Commit checks

### CI forbidden-file script

`scripts/check-forbidden-files.sh` blocks three things: a file that a forbidden-file pattern in `.gitignore` matches, force-added files included; a path outside its allowed directories and allowed files; and contents that match a credential pattern. An edit to a file that is already tracked gets the forbidden-file patterns and the credential scan; the path rule applies to added, copied, and renamed files. On a pass it prints `check-forbidden-files: <count> file(s) passed.`, or `check-forbidden-files: no files to check.` when nothing is listed. The script stops with exit 2 when git cannot list or read what it checks, or when `.gitignore` holds no pattern. `.gitignore` holds the forbidden-file patterns, and the policy block at the top of the script holds the other lists. Run it yourself any time with `scripts/check-forbidden-files.sh --staged`, or audit the whole tree with `scripts/check-forbidden-files.sh --tracked`.

On a pull request, the script fails when the branch removes a pattern line from `.gitignore` or adds an exception line, one starting with `!`. If the change is intended, add the `gitignore-loosen` label to the pull request; `Repo hygiene` runs again when a label changes. When a commit stages `.gitignore`, the script compares it with the local `main` and prints the same text as a warning, prefixed `Warning:`, without blocking the commit.

A new root markdown file also needs a negation in `.gitignore`, which ignores every other markdown file at the root.

`bash scripts/check-forbidden-files-test.sh` plants a violation of each rule in a scratch repository and requires the CI forbidden-file script to catch it. Run it after any policy change; `Repo hygiene` runs it too.

### Vocabulary check

`scripts/check-vocab.sh` reads the Block pattern column of every table in [docs/vocabulary.md](docs/vocabulary.md), and blocks a commit or a pull request when an added line matches a pattern. On a pull request it reads every line the branch added since it left `main`. The script checks:

- only added lines, so an old line that still holds a retired synonym never blocks an unrelated change
- every file, so a code comment, a test name, and a script message count as new prose alongside a document
- no historical record, not the vocabulary itself, and not the check or its self-test, which have to spell out the retired synonyms. The exempt-path list near the top of the script holds the exact paths.

A blocked commit prints the file, the pattern it matched, and the line. Replace the retired synonym with the term in the row whose pattern matched. Run the check yourself any time with `scripts/check-vocab.sh --staged`, or on a whole branch with `scripts/check-vocab.sh --range origin/main HEAD`. It exits 0 when every added line is clean and prints `check-vocab: passed.`, or `check-vocab: no lines to check.` when the change adds no line it reads; it exits 1 when it blocks a line, and 2 when it cannot run the check at all. The vocabulary's [Writing a pattern](docs/vocabulary.md#writing-a-pattern) section states how to write one.

Before it reads any change, the script tests its pattern list and exits 2 when the list is empty or damaged; the Preflight comments in the script hold the conditions and the reason. `bash scripts/check-vocab-test.sh` plants retired synonyms, clean prose, exempt files, and damaged tables in a scratch repository and requires the right result for each. Run it after any change to a pattern or the script; `Repo hygiene` runs it too.

## Sprint checks

`Repo hygiene` runs three sprint checks on every pull request. Each exits 0 when it passes, 1 when it fails, and 2 when it cannot run.

- The sprint plan check, `node scripts/sprint-plan.js --range origin/main HEAD`, validates every sprint folder the pull request changes. The script's header comment holds the format and the rules.
- The plan version check, `node scripts/sprint-plan.js --branch <branch> origin/main`, fails a task branch built from a plan version the task file on `main` no longer carries.
- The one-active-sprint check, `node scripts/sprint-controller.js --new-sprint origin/main HEAD`, fails a pull request that adds a sprint folder while another sprint is active. It reads GitHub, so it needs `GH_TOKEN` and `GITHUB_REPOSITORY` set.

`node scripts/sprint-plan-test.js` runs the sprint plan script on invented sprint folders and a scratch repository, and `node scripts/sprint-controller-test.js` checks the sprint controller's actions on invented sprint states. `Repo hygiene` runs both.

## Measuring the extension tests

`scripts/planted-bugs.js` measures which planted bugs each assertion of the extension suite catches, sorts the assertions by what they catch, and proves that a branch leaves every caught planted bug caught. Run with no mode, it prints its usage. It runs the suite in git worktrees in the operating system's temporary folder and removes them at the end, so the checkout stays untouched.

- Keep the result file out of the repository.
- A proof reads the branch's last commit, not the checkout, so commit a cleanup before its proof.

`node scripts/planted-bugs-test.js` runs the three modes on synthetic repositories with a hand-worked answer for each, and checks that the extension suite counts the same assertions with and without a record path. `node scripts/planted-bugs-lexer-test.js` lists the planted bugs in short snippets of code against a hand-worked answer, and checks that each planted bug leaves the code parseable. Run both after any change to the script, to its lexer and planted bug table in `scripts/planted-bugs-lexer.js`, or to the runner's record; `Repo hygiene` runs both too.

## Questions

Open an issue. Happy to help.
