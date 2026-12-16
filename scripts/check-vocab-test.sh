#!/usr/bin/env bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
#
# Self-test for scripts/check-vocab.sh.
#
# The vocabulary check's whole policy is the Block pattern column of the tables
# in docs/vocabulary.md. These cases plant a retired synonym and require the
# check to catch it, plant clean and exempt content and require the check to
# pass it, and damage a table and require the check to fail. The check's
# preflight is what makes the last group possible: without it a broken policy
# would read as clean prose.
#
# Every case runs in a scratch git repository carrying a copy of the real
# vocabulary, so the catch and pass cases run against the shipped patterns. Run
# with no arguments; exits 0 when every case passes and 1 when any case fails.
#
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
CHECK="$here/check-vocab.sh"
VOCAB="$here/../docs/vocabulary.md"

[ -x "$CHECK" ] || { echo "no executable check at $CHECK" >&2; exit 2; }
[ -r "$VOCAB" ] || { echo "no readable vocabulary at $VOCAB" >&2; exit 2; }

passed=0
failed=0

scratch_root=$(mktemp -d "${TMPDIR:-/tmp}/check-vocab-test.XXXXXX") || exit 2
trap 'rm -rf "$scratch_root"' EXIT

# scratch_repo VARIABLE
# The path goes into the named variable rather than to standard output, so the
# helper runs in the main shell and its exit ends the run.
scratch_repo() {
  local scratch
  scratch=$(mktemp -d "$scratch_root/XXXXXX") || exit 2

  git init -q "$scratch"
  git -C "$scratch" config user.email check-test@example.invalid
  git -C "$scratch" config user.name 'check test'
  git -C "$scratch" config commit.gpgsign false

  mkdir -p "$scratch/scripts" "$scratch/docs/research"
  cp "$CHECK" "$scratch/scripts/check-vocab.sh"
  cp "$VOCAB" "$scratch/docs/vocabulary.md"
  printf '# scratch\n' > "$scratch/README.md"
  git -C "$scratch" add README.md scripts/check-vocab.sh docs/vocabulary.md
  git -C "$scratch" commit -qm seed

  printf -v "$1" '%s' "$scratch"
}

record() {
  if [ "$1" = pass ]; then
    printf '  ok        %s\n' "$2"; passed=$((passed + 1))
  else
    printf '  FAILED    %s\n' "$2" >&2; failed=$((failed + 1))
  fi
}

# expect_block <case name> <relative path> <content>
expect_block() {
  local name="$1" file="$2" content="$3" dir
  scratch_repo dir
  mkdir -p "$dir/$(dirname "$file")"
  printf '%s\n' "$content" > "$dir/$file"
  git -C "$dir" add "$file"
  if (cd "$dir" && scripts/check-vocab.sh --staged >/dev/null 2>&1); then
    record fail "$name (check passed a planted violation)"
  else
    record pass "$name"
  fi
}

# expect_refusal <case name> <replacement table rows> <message>
# Replaces the vocabulary with one term table built from the given
# rows, stages clean prose, and requires the check to fail with exit 2. A
# damaged policy that exits 0 is the failure these cases exist to catch: the
# check would exit 0 on every commit without matching any pattern.
#
# The message argument is what keeps the cases independent. Every preflight
# branch fails with the same exit code, so a case that checked only the code
# would pass when its own branch was deleted and a later branch caught the
# damage instead. Matching the branch's own words pins each case to one branch.
#
# Rows travel through printf '%s', which leaves backslashes alone. A fixture
# written with \b through anything that expands escapes would arrive as a
# backspace and quietly stop matching.
expect_refusal() {
  local name="$1" rows="$2" message="$3" header="${4:-| Term | Meaning | Not | Example | Block pattern |}" dir status output
  scratch_repo dir
  write_vocab "$dir" "$rows" "$header"
  printf 'Clean prose about the table pillbox.\n' > "$dir/docs/design.md"
  git -C "$dir" add docs/design.md
  output=$( (cd "$dir" && bash scripts/check-vocab.sh --staged 2>&1 >/dev/null) )
  status=$?
  if [ "$status" -ne 2 ]; then
    record fail "$name (check exited $status instead of 2)"
  elif ! printf '%s' "$output" | grep -qF "$message"; then
    record fail "$name (exited 2 with another message: $output)"
  else
    record pass "$name"
  fi
}

# write_vocab <scratch dir> <table rows> [header row]
# A minimal vocabulary holding one term table. The Block pattern header cell is the
# contract between the table and the check, so a case can break it.
write_vocab() {
  local dir="$1" rows="$2" header="${3:-| Term | Meaning | Not | Example | Block pattern |}"
  {
    printf '# Vocabulary\n\n## Terms\n\n'
    printf '%s\n' "$header"
    printf '| --- | --- | --- | --- | --- |\n'
    printf '%s\n' "$rows"
  } > "$dir/docs/vocabulary.md"
}

# expect_pass <case name> <relative path> <content>
expect_pass() {
  local name="$1" file="$2" content="$3" dir
  scratch_repo dir
  mkdir -p "$dir/$(dirname "$file")"
  printf '%s\n' "$content" > "$dir/$file"
  git -C "$dir" add "$file"
  if (cd "$dir" && scripts/check-vocab.sh --staged >/dev/null 2>&1); then
    record pass "$name"
  else
    record fail "$name (check blocked clean content)"
  fi
}

# expect_line <case name> <relative path> <content> <expected line>
# A pass exits 0 and prints the expected line on standard output.
expect_line() {
  local name="$1" file="$2" content="$3" expected="$4" dir out status
  scratch_repo dir
  mkdir -p "$dir/$(dirname "$file")"
  printf '%s\n' "$content" > "$dir/$file"
  git -C "$dir" add "$file"
  out=$(cd "$dir" && scripts/check-vocab.sh --staged 2>/dev/null)
  status=$?
  if [ "$status" -eq 0 ] && [ "$out" = "$expected" ]; then
    record pass "$name"
  else
    record fail "$name (exit $status, standard output: $out)"
  fi
}

echo "check-vocab self-test"

expect_block "retired synonym in a living document" docs/design.md   'The table toggle turns rounding on.'
expect_block "'the entire range' is blocked"        README.md        'This rounds the entire range at once.'
expect_block "'the pill' is blocked"                docs/notes.md    'Click the pill to toggle.'
expect_line  "clean added line prints the pass line" docs/design.md 'The table pillbox turns rounding on.' 'check-vocab: passed.'
expect_line  "only an exempt file prints the no-lines line" docs/research/old-log.md 'Anything.' 'check-vocab: no lines to check.'
expect_pass  "canonical prose passes"               docs/design.md   'The table pillbox turns rounding on for the dataset.'
expect_pass  "allowed sense passes"                 docs/design.md   'A blank range expression covers the whole table; offsets outside the range throw.'
expect_pass  "record path exempt"                   docs/research/old-log.md 'The table toggle was renamed later.'
expect_block "code comment caught"                  chrome-extension/sidebar.js '// The main switch turns the table off.'
expect_block "test name caught"                     chrome-extension/tests/pillbox-tests.js "eq('the pill toggles the table', a, b);"
expect_block "non-markdown text file caught"        scripts/notes.txt 'the table toggle lives here'
expect_pass  "self-test exempt"                     scripts/check-vocab-test.sh 'expect_block "x" docs/design.md "The table toggle."'

# Each of these four words is banned only in the phrases that can carry the
# retired sense, so every case comes in a pair: the phrase is caught, the
# word's legitimate sense passes.
expect_block "'the nearest base' is blocked"        docs/design.md   'Each value snaps to the nearest base.'
expect_pass  "base in its own sense passes"         docs/design.md   'Rebase the topic onto the base branch before review.'
expect_pass  "a longer word is not a match"         docs/design.md   'Measure the table pillbox against the nearest baseline.'
expect_pass  "a word ending in the token passes"    docs/design.md   'A stable toggle order keeps the tests green.'
expect_block "an inflected synonym is caught"       docs/design.md   'The table toggles were renamed.'
expect_block "a prefixed synonym is caught"         docs/design.md   'The unselected table keeps its own values.'
expect_block "'the panel store' is blocked"         docs/design.md   'The panel store holds every table.'
expect_pass  "store in its own sense passes"        docs/design.md   'Store the originals before rounding.'
expect_block "'the linked table' is blocked"        docs/design.md   'The sidebar shows the linked table.'
expect_pass  "linked in its own sense passes"       docs/design.md   'The handles sit in a linked list.'
expect_block "'tied together' is blocked"           docs/design.md   'The switch is tied together with the table pillbox.'
expect_pass  "tied in its own sense passes"         docs/design.md   'The release cadence is tied to the academic calendar.'

# A run from a subfolder still sees the staged retired synonym.
scratch_repo dir
printf 'The table toggle turns rounding on.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
(cd "$dir/docs" && bash ../scripts/check-vocab.sh --staged >/dev/null 2>&1)
status=$?
if [ "$status" -eq 1 ]; then
  record pass "a retired synonym is caught from a subfolder"
else
  record fail "a retired synonym is caught from a subfolder (check exited $status)"
fi

# Preflight. The Block pattern column is the one input nothing else checks,
# so each way of breaking it must produce a failure, not a clean bill.
#
# The malformed fixture keeps a valid pattern that matches the canary. Without
# it the case passes for the wrong reason: a lone bad pattern matches nothing,
# the canary check fires, and the script fails whether or not it can distinguish
# a broken expression from an absent one. The valid pattern satisfies the canary
# so only the malformed check is left to produce the failure.
canary_row='| table pillbox | The on/off control. | table toggle | Only data tables get a table pillbox. | `\btable toggle` |'

expect_refusal "table with no pattern cell exits 2" \
               '| table settings | The settings of one table. | settings record | The switch writes to the table settings. | — |' \
               'the retired-synonym list is empty'
expect_refusal "malformed pattern exits 2" \
               "$canary_row"$'\n''| lens preview | Sample values. | preview band | The lens preview shows samples. | `toggle(` |' \
               'is not a valid expression'
expect_refusal "list that misses the canary exits 2" \
               '| dead handle | A handle with no table. | orphaned handle | A dead handle stands for a table no longer in the page. | `a-phrase-no-doc-contains` |' \
               'no pattern matches the canary'
expect_refusal "renamed Block pattern header exits 2" \
               "$canary_row" \
               'has no Block pattern column' \
               '| Term | Meaning | Not | Example | Regex |'

# A second table whose header lost its Block pattern cell must stop the check,
# even while the first table still yields patterns and the canary.
scratch_repo dir
write_vocab "$dir" "$canary_row"
{
  printf '\n## More terms\n\n'
  printf '| Term | Meaning | Not | Example | Regex |\n'
  printf '| --- | --- | --- | --- | --- |\n'
  printf '%s\n' '| side panel | The panel beside the page. | drawer | The side panel opens. | `\bdrawer` |'
} >> "$dir/docs/vocabulary.md"
printf 'The drawer opens.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
output=$( (cd "$dir" && bash scripts/check-vocab.sh --staged 2>&1 >/dev/null) )
status=$?
if [ "$status" -ne 2 ]; then
  record fail "second table with a renamed header exits 2 (check exited $status)"
elif ! printf '%s' "$output" | grep -qF 'has no Block pattern column'; then
  record fail "second table with a renamed header exits 2 (exited 2 with another message: $output)"
else
  record pass "second table with a renamed header exits 2"
fi

# A missing vocabulary is the loudest way to lose the policy, and the check must
# not read it as nothing to enforce.
scratch_repo dir
rm -f "$dir/docs/vocabulary.md"
printf 'Clean prose about the table pillbox.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
output=$( (cd "$dir" && bash scripts/check-vocab.sh --staged 2>&1 >/dev/null) )
status=$?
if [ "$status" -ne 2 ]; then
  record fail "missing vocabulary exits 2 (check exited $status)"
elif ! printf '%s' "$output" | grep -qF 'cannot read'; then
  record fail "missing vocabulary exits 2 (exited 2 with another message: $output)"
else
  record pass "missing vocabulary exits 2"
fi

# A rename-plus-edit must not slip past the filter: git reports it as R, and a
# renamed living document is the edit most likely to reintroduce old vocabulary.
scratch_repo dir
printf 'Clean prose about the table pillbox.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
git -C "$dir" commit -qm seed-doc
git -C "$dir" mv docs/design.md docs/renamed.md
printf 'Clean prose about the table pillbox.\nThe table toggle turns rounding on.\n' > "$dir/docs/renamed.md"
git -C "$dir" add docs/renamed.md
if (cd "$dir" && scripts/check-vocab.sh --staged >/dev/null 2>&1); then
  record fail "rename-plus-edit is caught (check passed it)"
else
  record pass "rename-plus-edit is caught"
fi

# A rename with no edit adds no line, so an old line that still holds a retired
# synonym must not block it, in either mode.
scratch_repo dir
printf 'The table toggle turns rounding on.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
git -C "$dir" commit -qm base-owns-synonym
base=$(git -C "$dir" rev-parse HEAD)
git -C "$dir" mv docs/design.md docs/renamed.md
if (cd "$dir" && scripts/check-vocab.sh --staged >/dev/null 2>&1); then
  record pass "a plain rename passes --staged"
else
  record fail "a plain rename passes --staged (check blocked a line the rename did not add)"
fi
git -C "$dir" commit -qm rename
head=$(git -C "$dir" rev-parse HEAD)
if (cd "$dir" && scripts/check-vocab.sh --range "$base" "$head" >/dev/null 2>&1); then
  record pass "a plain rename passes --range"
else
  record fail "a plain rename passes --range (check blocked a line the rename did not add)"
fi

# A file moved out of an exempt path into a living one reads as all-new prose,
# so a retired synonym the record held blocks the move, in either mode.
scratch_repo dir
printf 'The table toggle turns rounding on.\n' > "$dir/docs/research/old.md"
git -C "$dir" add docs/research/old.md
git -C "$dir" commit -qm record
base=$(git -C "$dir" rev-parse HEAD)
git -C "$dir" mv docs/research/old.md docs/promoted.md
if (cd "$dir" && scripts/check-vocab.sh --staged >/dev/null 2>&1); then
  record fail "a rename out of an exempt path is caught by --staged (check passed it)"
else
  record pass "a rename out of an exempt path is caught by --staged"
fi
git -C "$dir" commit -qm promote
head=$(git -C "$dir" rev-parse HEAD)
if (cd "$dir" && scripts/check-vocab.sh --range "$base" "$head" >/dev/null 2>&1); then
  record fail "a rename out of an exempt path is caught by --range (check passed it)"
else
  record pass "a rename out of an exempt path is caught by --range"
fi

# --range mode: a committed violation between two revisions is caught.
scratch_repo dir
base=$(git -C "$dir" rev-parse HEAD)
printf 'The undo state is kept.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
git -C "$dir" commit -qm violation
head=$(git -C "$dir" rev-parse HEAD)
if (cd "$dir" && scripts/check-vocab.sh --range "$base" "$head" >/dev/null 2>&1); then
  record fail "--range catches a committed violation (check passed it)"
else
  record pass "--range catches a committed violation"
fi

# --range with only the base branch containing a synonym: lines this branch
# never wrote must not block it (three-dot semantics).
scratch_repo dir
printf 'The table toggle turns rounding on.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
git -C "$dir" commit -qm base-owns-synonym
git -C "$dir" checkout -qb topic
printf 'A clean line about the table pillbox.\n' > "$dir/docs/other.md"
git -C "$dir" add docs/other.md
git -C "$dir" commit -qm clean-topic
git -C "$dir" checkout -q -
printf 'The table pillbox turns rounding on.\n' > "$dir/docs/design.md"
git -C "$dir" add docs/design.md
git -C "$dir" commit -qm base-cleans-itself
mainhead=$(git -C "$dir" rev-parse HEAD)
if (cd "$dir" && scripts/check-vocab.sh --range "$mainhead" topic >/dev/null 2>&1); then
  record pass "--range ignores base-branch lines the topic never wrote"
else
  record fail "--range ignores base-branch lines the topic never wrote (check blocked them)"
fi

# A revision git cannot resolve must fail the check, not pass it.
scratch_repo dir
if (cd "$dir" && scripts/check-vocab.sh --range deadbeef HEAD >/dev/null 2>&1); then
  record fail "unresolvable revision fails closed (check passed without inspecting)"
else
  record pass "unresolvable revision fails closed"
fi

echo "check-vocab self-test: $passed passed, $failed failed"
[ "$failed" -eq 0 ] || exit 1
exit 0
