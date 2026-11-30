#!/usr/bin/env bash
#
# Fail a pull request that carries attribution text, or a commit whose author
# or committer is not a person.
#
# The patterns are the attribution-patterns block in AGENTS.md, beside the rule
# they enforce. This script keeps no copy of them.
#
# Usage:
#   PR_TITLE=... PR_BODY=... check-attribution.sh --range BASE HEAD
#
# It checks the title and the body, then each commit in BASE..HEAD: its
# message, its author, and its committer. Exits 0 when nothing matches, 1 when
# a pattern matches, and 2 when it cannot run the check.
#
set -uo pipefail

refuse() {
  echo "check-attribution: $1 — refusing to pass without inspecting" >&2
  exit 2
}

repo_root=$(git rev-parse --show-toplevel) || refuse "not inside a git repository"
RULES="$repo_root/AGENTS.md"
[[ -r "$RULES" ]] || refuse "cannot read $RULES"

TEXT_PATTERNS=()
IDENTITY_PATTERNS=()
EXEMPT_PATTERNS=()

# grep answers 0 found, 1 not found, 2 broken pattern. A broken pattern read as
# "not found" would disable itself without a word, so the status reaches the
# caller intact. A here-string, not a pipe, so an early grep exit never turns
# into a pipe failure.
matches() {
  grep -iqE -- "$1" <<< "$2"
}

# Each entry is a kind and a pattern on one line, then an indented match line
# holding text the pattern must match. Matching each pattern against its own
# line proves the list works before any verdict is read from it.
add_pattern() {
  local kind="$1" pattern="$2" example="$3" line_number="$4" status
  matches "$pattern" "$example"
  status=$?
  if (( status > 1 )); then
    refuse "/$pattern/ at line $line_number of AGENTS.md is not a valid expression"
  elif (( status == 1 )); then
    refuse "/$pattern/ at line $line_number of AGENTS.md does not match its own match line"
  fi
  case "$kind" in
    text) TEXT_PATTERNS+=("$pattern") ;;
    identity) IDENTITY_PATTERNS+=("$pattern") ;;
    exempt) EXEMPT_PATTERNS+=("$pattern") ;;
  esac
}

load_patterns() {
  local line line_number=0 in_block=0 closed=0
  local kind="" pattern="" pattern_line=0
  local entry_form='^(text|identity|exempt)[[:space:]]+(.*[^[:space:]])[[:space:]]*$'
  local match_form='^[[:space:]]+match[[:space:]]+(.*[^[:space:]])[[:space:]]*$'

  while IFS= read -r line || [[ -n "$line" ]]; do
    line_number=$((line_number + 1))
    line="${line%$'\r'}"
    if (( ! in_block )); then
      [[ "$line" == '```attribution-patterns' ]] && in_block=1
      continue
    fi
    if [[ "$line" == '```' ]]; then
      closed=1
      break
    fi
    if [[ "$line" =~ $entry_form ]]; then
      [[ -z "$kind" ]] || refuse "the pattern at line $pattern_line of AGENTS.md has no match line"
      kind="${BASH_REMATCH[1]}" pattern="${BASH_REMATCH[2]}" pattern_line=$line_number
    elif [[ "$line" =~ $match_form ]]; then
      [[ -n "$kind" ]] || refuse "the match line at line $line_number of AGENTS.md follows no pattern"
      add_pattern "$kind" "$pattern" "${BASH_REMATCH[1]}" "$pattern_line"
      kind=""
    elif [[ -n "${line//[[:space:]]/}" ]]; then
      refuse "line $line_number of AGENTS.md is neither a pattern nor a match line"
    fi
  done < "$RULES"

  (( in_block )) || refuse "AGENTS.md holds no attribution-patterns block"
  (( closed )) || refuse "the attribution-patterns block in AGENTS.md is not closed"
  [[ -z "$kind" ]] || refuse "the pattern at line $pattern_line of AGENTS.md has no match line"
  (( ${#TEXT_PATTERNS[@]} > 0 )) || refuse "the attribution-patterns block holds no text pattern"
  (( ${#IDENTITY_PATTERNS[@]} > 0 )) || refuse "the attribution-patterns block holds no identity pattern"
}

findings=0

check_text() {
  local label="$1" text="$2" pattern hits
  for pattern in "${TEXT_PATTERNS[@]}"; do
    hits=$(grep -iE -- "$pattern" <<< "$text")
    if [[ -n "$hits" ]]; then
      printf '  BLOCKED  %s matches /%s/:\n' "$label" "$pattern" >&2
      printf '%s\n' "$hits" | sed 's/^/           /' >&2
      findings=$((findings + 1))
    fi
  done
}

check_identity() {
  local label="$1" identity="$2" pattern
  for pattern in ${EXEMPT_PATTERNS[@]+"${EXEMPT_PATTERNS[@]}"}; do
    matches "$pattern" "$identity" && return 0
  done
  for pattern in "${IDENTITY_PATTERNS[@]}"; do
    if matches "$pattern" "$identity"; then
      printf '  BLOCKED  %s %s matches /%s/\n' "$label" "$identity" "$pattern" >&2
      findings=$((findings + 1))
      return 0
    fi
  done
}

if [[ "${1:-}" != --range ]] || (( $# != 3 )); then
  echo "usage: PR_TITLE=... PR_BODY=... check-attribution.sh --range BASE HEAD" >&2
  exit 2
fi
base="$2" head="$3"

# The workflow passes both values. An unset value means the wiring broke, and a
# check that read nothing would pass.
[[ -n "${PR_TITLE+set}" ]] || refuse "PR_TITLE is not set"
[[ -n "${PR_BODY+set}" ]] || refuse "PR_BODY is not set"

load_patterns

check_text "the pull request title" "$PR_TITLE"
check_text "the pull request body" "$PR_BODY"

# One git call lists every commit, its two identities, and its message. Fields
# end in the unit separator and records in a NUL, neither of which a commit
# message holds. A shell variable cannot hold a NUL, so the list goes through a
# file, which also keeps git's exit status visible.
log_file=$(mktemp) || refuse "cannot create a temporary file"
trap 'rm -f "$log_file"' EXIT
git -C "$repo_root" log -z --format='%H%x1f%an <%ae>%x1f%cn <%ce>%x1f%B' "$base..$head" > "$log_file" \
  || refuse "git log failed for $base..$head"

while IFS=$'\x1f' read -r -d '' sha author committer message; do
  check_text "commit ${sha:0:12} message" "$message"
  check_identity "commit ${sha:0:12} author" "$author"
  check_identity "commit ${sha:0:12} committer" "$committer"
done < "$log_file"

if (( findings > 0 )); then
  echo "check-attribution: $findings finding(s). Remove the attribution text, or recommit under a person's name; AGENTS.md holds the rule and the patterns." >&2
  exit 1
fi
exit 0
