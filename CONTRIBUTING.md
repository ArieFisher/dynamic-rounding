# Contributing

Thanks for your interest in contributing to DynamicRounding.

[AGENTS.md](AGENTS.md) holds the conventions for every contributor, person or agent: branches, pull requests, file hygiene, writing style, vocabulary, code style, and review. This guide holds what is specific to this repository: its setup and its commit checks.

## Setup

Enable the repository hooks once per clone: `git config core.hooksPath .githooks`. The `pre-commit` hook then runs the two commit checks below on what you stage, and the `Repo hygiene` workflow runs both again on every pull request.

`docs/private/` is git-ignored, for scratch work that has to sit inside the repository.

## Commit checks

### Adding files

`scripts/check-files.sh` rejects three things: a file name on its deny list, a path outside its allowed folders and root files, and contents that match a credential pattern. An edit to a file that is already tracked gets the deny list and the credential scan; the path rule applies to added and renamed files. The check stops with exit 2 when git cannot list or read what it checks. The policy block at the top of the script holds each list. Run it yourself any time with `scripts/check-files.sh --staged`, or audit the whole tree with `scripts/check-files.sh --tracked`.

A new root markdown file also needs a negation in `.gitignore`, which ignores every other markdown file at the root.

The policy block is the whole gate, so a bad edit there makes it pass everything. `bash scripts/check-files-test.sh` plants a violation of each rule in a scratch repository and requires the gate to catch it. Run it after any policy change; `Repo hygiene` runs it too.

### Vocabulary check

`scripts/check-vocab.sh` reads the Block pattern column of every table in [docs/vocabulary.md](docs/vocabulary.md), and blocks a commit or a pull request when an added line matches a pattern. On a pull request it reads every line the branch added since it left `main`. The script checks:

- only added lines, so an old line that still holds a retired synonym never blocks an unrelated change
- every file, so a code comment, a test name, and a script message count as new prose alongside a document
- no historical record, not the vocabulary itself, and not the check or its self-test, which have to spell out the retired synonyms. The exempt-path list near the top of the script holds the exact paths.

A blocked commit prints the file, the pattern it matched, and the line. Replace the retired synonym with the term in the row whose pattern matched. Run the check yourself any time with `scripts/check-vocab.sh --staged`, or on a whole branch with `scripts/check-vocab.sh --range origin/main HEAD`. It exits 0 when every added line is clean, 1 when it blocks a line, and 2 when it cannot run the check at all. The vocabulary states how a new pattern takes effect and how to write one.

The Block pattern column is the whole policy, so a damaged column would let every line through and look the same as clean prose. To stop that, the script tests its pattern list before it reads any change, and exits 2 when it cannot read the vocabulary, when a table has no Block pattern column, when the tables yield no patterns, when a pattern is not a valid expression, or when no pattern matches a fixed sentence that holds a known retired synonym. `bash scripts/check-vocab-test.sh` plants retired synonyms, clean prose, exempt files, and damaged tables in a scratch repository and requires the right result for each. Run it after any change to a pattern or the script; `Repo hygiene` runs it too.

## Pull request checks

### Attribution check

`scripts/check-attribution.sh` blocks a pull request whose title, body, or commit messages hold attribution text, or whose branch holds a commit with an agent's author or committer. The `Attribution` workflow runs it when a pull request opens, on each push, and on each edit of the title or body. [AGENTS.md](AGENTS.md#attribution) holds the rule and the pattern block the script reads. A blocked run prints where the match sits and the pattern it matched: edit the title or body, or rewrite the commit under a person's name and push again.

Run it before opening a pull request with `PR_TITLE='<title>' PR_BODY="$(cat <body file>)" scripts/check-attribution.sh --range origin/main HEAD`. It exits 0 when nothing matches, 1 when a pattern matches, and 2 when it cannot run the check: an unset title or body, a git failure, or a damaged pattern block. `bash scripts/check-attribution-test.sh` plants attribution text, agent identities, and damaged blocks in a scratch repository and requires the right result for each. Run it after any change to a pattern or the script; `Repo hygiene` runs it too.

## Measuring the extension tests

`scripts/planted-bugs.js` measures which planted bugs each assertion of the extension suite catches. It runs the suite in git worktrees in the operating system's temporary folder and removes them at the end, so the checkout stays untouched. Run with no mode, the script prints its full usage.

- `measure --out <file>` runs the clean suite three times, then the suite once per planted bug, at `HEAD` or `--commit <ref>`, and writes the result file. A full run takes about an hour (an estimate from a one-file run); `--files <paths>` limits the planted bugs to the named product files. Keep the result file out of the repository.
- `sort --in <file>` prints, by test piece, the assertions that catch nothing, the ones that repeat others, the unique ones, and the flaky ones.
- `prove --in <file> --branch <ref>` reruns every planted bug the result file holds as caught, at the branch's last commit, and exits 1 when one is no longer caught. It prints each lost planted bug with the assertions that caught it in the result file. The script reads the branch's committed state, not the checkout, so commit a cleanup before its proof. A proof takes 30 to 40 minutes (an estimate). It exits 1 with "measure again" when the branch changes product code, because the planted bugs then differ.

`node scripts/planted-bugs-test.js` runs the three modes on synthetic repositories with a hand-worked answer for each, and checks that the extension suite counts the same assertions with and without a record path. `node scripts/planted-bugs-lexer-test.js` lists the planted bugs in short snippets of code against a hand-worked answer, and checks that each planted bug leaves the code parseable. Run both after any change to the script, to its lexer and planted bug table in `scripts/planted-bugs-lexer.js`, or to the runner's record; `Repo hygiene` runs both too.

## Questions

Open an issue. Happy to help.
