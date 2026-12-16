#!/usr/bin/env bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
#
# The CI forbidden-file script: a check on files entering the repository.
#
# Two rules: the file matches no forbidden-file pattern, and its contents match
# no credential pattern. Nothing here checks file size: size is a question of
# repository weight, not of whether a file belongs to this project.
#
# The forbidden-file patterns are the lines of .gitignore, read at the revision
# under check. Git skips an ignored file on a plain add, but a forced add stages
# it anyway; this script blocks it. A change to .gitignore can forbid a file
# the change does not touch, so when --staged or --range lists .gitignore, the
# script checks every file at the revision under check.
#
# A third rule guards .gitignore itself: a change that removes a pattern line
# or adds an exception line (one starting with "!") loosens the list. On a pull
# request it fails unless GITIGNORE_LOOSEN_ALLOWED is "true", which the workflow
# sets from the gitignore-loosen label. At commit time no label exists, so a
# commit that stages .gitignore gets a warning instead.
#
# Modes:
#   --staged            check what is staged for the next commit (pre-commit hook)
#   --range BASE HEAD   check files changed between two revisions (CI)
#   --tracked           audit every file committed in HEAD (CI on main, manual sweep)
#
# Documents point to this comment.
set -uo pipefail

# --------------------------------------------------------------------------
# Policy
# --------------------------------------------------------------------------

CREDENTIAL_REGEX='sk-ant-|ghp_|gho_|ghu_|ghs_|github_pat_|AKIA[0-9A-Z]{16}|xox[baprs]-|-----BEGIN [A-Z ]*PRIVATE KEY|AIza[0-9A-Za-z_-]{35}'

# Files exempt from the credential scan because describing a credential pattern
# is their job. Keep this list to files whose whole purpose is the pattern.
CREDENTIAL_SCAN_EXEMPT=(
  'scripts/check-forbidden-files.sh'
)

# --------------------------------------------------------------------------
# Checks
# --------------------------------------------------------------------------

failures=0

fail() {
  printf '  BLOCKED  %s\n           %s\n' "$1" "$2" >&2
  failures=$((failures + 1))
}

# A check that cannot read what it checks must stop, not pass: exit 0 on a git
# failure would look the same as a clean change.
cannot_inspect() {
  echo "check-forbidden-files: $1 — refusing to pass without inspecting" >&2
  exit 2
}

# The pattern lines of .gitignore at a revision ("" for the index): no blank
# line, no comment, no trailing whitespace.
gitignore_patterns() {
  git -C "$repo_root" cat-file blob "$1:.gitignore" 2>/dev/null \
    | sed -e 's/[[:space:]]*$//' -e '/^$/d' -e '/^#/d'
}

# Lists the paths on standard input that a forbidden-file pattern matches, and
# returns non-zero when git cannot run the match. Git's own matcher runs in an
# empty scratch repository that holds only the copy of .gitignore, so a
# person's global ignore file and the checkout's own exclude file add no
# pattern. --no-index matches tracked and force-added paths too. Git exports
# GIT_DIR and GIT_INDEX_FILE to a hook, and both outrank -C, so the subshell
# unsets them for the scratch repository.
forbidden_paths() {
  local scratch status
  scratch=$(mktemp -d "${TMPDIR:-/tmp}/check-forbidden-files.XXXXXX") || return 2
  printf '%s\n' "$forbidden_patterns" > "$scratch/.gitignore"
  (
    unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
    git init -q "$scratch" \
      && git -c core.excludesFile=/dev/null -C "$scratch" check-ignore --no-index --stdin
  )
  status=$?
  rm -rf "$scratch"
  # check-ignore exits 1 when no path matches, and 128 on a fatal error.
  [ "$status" -le 1 ]
}

# Prints each pattern line of BASE's .gitignore that the forbidden-file patterns
# under check drop, and each exception line they add, one to a line. A line
# that only moves is neither.
loosened_lines() {
  local base_lines head_lines
  base_lines=$(gitignore_patterns "$1" | LC_ALL=C sort -u)
  head_lines=$(printf '%s\n' "$forbidden_patterns" | LC_ALL=C sort -u)
  LC_ALL=C comm -23 <(printf '%s\n' "$base_lines") <(printf '%s\n' "$head_lines") | sed '/^$/d'
  LC_ALL=C comm -13 <(printf '%s\n' "$base_lines") <(printf '%s\n' "$head_lines") | grep '^!' || true
}

loosen_message() {
  local lines
  lines=$(printf '%s\n' "$1" | sed 's/.*/`&`/' | paste -sd, - | sed 's/,/, /g')
  printf '`.gitignore` forbidden-file patterns were removed or loosened: %s. If this is intended, add the label `gitignore-loosen` to this pull request. The check runs again when the label is added.\n' "$lines"
}

check_file() {
  local file=$1 rev=$2

  # The newlines around both sides make the match whole-line and literal.
  case $'\n'"$forbidden"$'\n' in
    *$'\n'"$file"$'\n'*)
      fail "$file" "matches a forbidden-file pattern in .gitignore: this kind of file, or a file at this path, does not belong in the repository"
      return
      ;;
  esac

  local exempt
  for exempt in "${CREDENTIAL_SCAN_EXEMPT[@]}"; do
    [ "$file" = "$exempt" ] && return
  done

  local blob="$rev:$file"
  git -C "$repo_root" cat-file -e "$blob" 2>/dev/null || cannot_inspect "cannot read $blob"
  # Process substitution, not a pipe: under pipefail, grep -q closing the pipe
  # early would turn a match into a failed pipeline and hide the credential.
  if grep -IqE "$CREDENTIAL_REGEX" < <(git -C "$repo_root" cat-file blob "$blob"); then
    fail "$file" "contents match a credential pattern"
  fi
}

# Every file at a revision, one to a line ("" for the index).
all_files() {
  if [ -z "$1" ]; then
    git -C "$repo_root" ls-files
  else
    git -C "$repo_root" ls-tree -r --name-only "$1"
  fi
}

# --------------------------------------------------------------------------
# Entry
# --------------------------------------------------------------------------

repo_root=$(git rev-parse --show-toplevel) || cannot_inspect "not inside a git repository"

# Each line of $entries is one path; a rename or copy lists its new path. Every
# git call runs from the repository root, so the paths do not depend on the
# current directory.
case ${1:-} in
  --staged)
    rev=""
    loosen_base=main
    entries=$(git -C "$repo_root" diff --cached --name-only --diff-filter=ACMR) \
      || cannot_inspect "git diff --cached failed"
    label="staged for commit"
    ;;
  --range)
    [ $# -eq 3 ] || { echo "usage: $0 --range BASE HEAD" >&2; exit 2; }
    for revision in "$2" "$3"; do
      git -C "$repo_root" rev-parse --verify --quiet "$revision^{commit}" > /dev/null \
        || cannot_inspect "revision '$revision' does not resolve to a commit"
    done
    rev=$3
    loosen_base=$2
    entries=$(git -C "$repo_root" diff --name-only --diff-filter=ACMR "$2" "$3") \
      || cannot_inspect "git diff $2 $3 failed"
    label="changed between $2 and $3"
    ;;
  --tracked)
    # List HEAD, not the index, because each file's contents are read from HEAD.
    rev="HEAD"
    loosen_base=""
    entries=$(all_files HEAD) || cannot_inspect "git ls-tree HEAD failed"
    label="tracked in HEAD"
    ;;
  *)
    echo "usage: $0 --staged | --range BASE HEAD | --tracked" >&2
    exit 2
    ;;
esac

forbidden_patterns=$(gitignore_patterns "$rev")
[ -n "$forbidden_patterns" ] || cannot_inspect "no forbidden-file pattern in .gitignore at '${rev:-the index}'"

# .gitignore is compared only when the change lists it. The comparison starts
# at the merge base, not at the base tip: a line main added after the branch
# left it is no removal by the branch. A commit ($rev empty) gets a warning,
# because a label exists only on a pull request.
loosen_failed=0
gitignore_changed=""
case $'\n'"$entries"$'\n' in
  *$'\n.gitignore\n'*) [ "$1" = --tracked ] || gitignore_changed=1 ;;
  *) loosen_base="" ;;
esac
if [ -n "$loosen_base" ]; then
  if ! fork=$(git -C "$repo_root" merge-base "$loosen_base" "${rev:-HEAD}" 2>/dev/null); then
    [ -z "$rev" ] || cannot_inspect "no merge base of $loosen_base and $rev"
    echo "Warning: no merge base of the local $loosen_base and HEAD, so .gitignore was not compared with $loosen_base." >&2
  elif loosened=$(loosened_lines "$fork") && [ -n "$loosened" ]; then
    if [ -z "$rev" ]; then
      printf 'Warning: %s\n' "$(loosen_message "$loosened")" >&2
    elif [ "${GITIGNORE_LOOSEN_ALLOWED:-}" != true ]; then
      loosen_message "$loosened" >&2
      loosen_failed=1
    fi
  fi
fi

if [ -n "$gitignore_changed" ]; then
  entries=$(all_files "$rev") || cannot_inspect "cannot list the files at '${rev:-the index}'"
fi

if [ -z "$entries" ]; then
  [ "$loosen_failed" -eq 0 ] || exit 1
  echo "check-forbidden-files: no files to check."
  exit 0
fi

forbidden=$(printf '%s\n' "$entries" | forbidden_paths) \
  || cannot_inspect "git check-ignore failed"

checked=0
while IFS= read -r file; do
  [ -n "$file" ] || continue
  check_file "$file" "$rev"
  checked=$((checked + 1))
done <<< "$entries"

if [ "$failures" -gt 0 ]; then
  printf '\n%d file(s) %s did not pass the CI forbidden-file script.\n' "$failures" "$label" >&2
  printf 'Fix the paths above, or amend .gitignore or the credential policy in scripts/check-forbidden-files.sh if the rule is wrong.\n' >&2
  exit 1
fi

[ "$loosen_failed" -eq 0 ] || exit 1

echo "check-forbidden-files: $checked file(s) passed."
exit 0
