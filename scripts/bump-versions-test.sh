#!/usr/bin/env bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
#
# Self-test for scripts/bump-versions.py.
#
# Every case runs in a scratch directory carrying copies of the real version
# files, feeds the script a list of changed paths, and checks which files it
# wrote and the versions they hold. Run with no arguments; exits 0 when the
# script behaves and 1 when any case fails.
#
set -uo pipefail

here=$(cd "$(dirname "$0")" && pwd)
BUMP="$here/bump-versions.py"
ROOT="$here/.."

[ -x "$BUMP" ] || { echo "no executable script at $BUMP" >&2; exit 2; }

passed=0
failed=0

scratch_root=$(mktemp -d "${TMPDIR:-/tmp}/bump-versions-test.XXXXXX") || exit 2
trap 'rm -rf "$scratch_root"' EXIT

# Creates a scratch tree with the real version files and the Sheets build's
# script, sources, and built files, then sets the given versions on the
# python and chrome files: scratch_tree VARIABLE PYTHON_VERSION CHROME_VERSION.
# The path goes into the named variable rather than to standard output, so the
# helper runs in the main shell and its exit ends the run.
scratch_tree() {
  local scratch
  scratch=$(mktemp -d "$scratch_root/XXXXXX") || exit 2
  mkdir -p "$scratch/python" "$scratch/chrome-extension" "$scratch/js" "$scratch/scripts" \
    "$scratch/claude-code-plugin/.claude-plugin" "$scratch/claude-code-plugin/hooks"
  cp "$ROOT/js/round_dynamic.js" "$ROOT/js/CHANGELOG.md" "$scratch/js/"
  cp -R "$ROOT/js/src" "$scratch/js/"
  cp -R "$ROOT/chrome-extension/core" "$scratch/chrome-extension/"
  cp "$ROOT/chrome-extension/constants.js" "$scratch/chrome-extension/"
  cp "$ROOT/claude-code-plugin/.claude-plugin/plugin.json" "$scratch/claude-code-plugin/.claude-plugin/"
  cp "$ROOT/claude-code-plugin/hooks/library.js" "$scratch/claude-code-plugin/hooks/"
  cp "$ROOT/scripts/build-sheets.js" "$scratch/scripts/"
  sed -E "s/^version = \"[0-9.]+\"/version = \"$2\"/" \
    "$ROOT/python/pyproject.toml" > "$scratch/python/pyproject.toml"
  sed -E "s/^  \"version\": \"[0-9.]+\"/  \"version\": \"$3\"/" \
    "$ROOT/chrome-extension/manifest.json" > "$scratch/chrome-extension/manifest.json"
  printf -v "$1" '%s' "$scratch"
}

# Edits a file in place with sed, the same way under GNU and BSD sed:
# edit_in_place FILE SED_ARGS...
edit_in_place() {
  local file=$1
  shift
  sed "$@" "$file" > "$file.edit" && mv "$file.edit" "$file"
}

record_pass() { passed=$((passed + 1)); printf '  pass  %s\n' "$1"; }
record_fail() { failed=$((failed + 1)); printf '  FAIL  %s\n        %s\n' "$1" "$2"; }

python_version() { sed -nE 's/^version = "([0-9.]+)"/\1/p' "$1/python/pyproject.toml"; }
chrome_version() { sed -nE 's/^  "version": "([0-9.]+)",?/\1/p' "$1/chrome-extension/manifest.json"; }
plugin_version() { sed -nE 's/^  "version": "([0-9.]+)",?/\1/p' "$1/claude-code-plugin/.claude-plugin/plugin.json"; }

# expect NAME DIR MINOR CHANGED WANT_OUTPUT WANT_PYTHON WANT_CHROME
expect() {
  local name=$1 dir=$2 minor=$3 changed=$4 want_out=$5 want_py=$6 want_cr=$7 out
  out=$(cd "$dir" && printf '%s' "$changed" | "$BUMP" "$minor" 2>/dev/null) || {
    record_fail "$name" "script exited non-zero"; return; }
  out=$(printf '%s' "$out" | tr '\n' ' ')
  if [ "$out" != "$want_out" ]; then
    record_fail "$name" "wrote [$out], want [$want_out]"
  elif [ "$(python_version "$dir")" != "$want_py" ]; then
    record_fail "$name" "python version $(python_version "$dir"), want $want_py"
  elif [ "$(chrome_version "$dir")" != "$want_cr" ]; then
    record_fail "$name" "chrome version $(chrome_version "$dir"), want $want_cr"
  else
    record_pass "$name"
  fi
}

echo "bump-versions self-test"

scratch_tree dir 0.2.5 2.2.13
expect "a python change raises the python patch" "$dir" false \
  $'python/README.md\n' "python/pyproject.toml" 0.2.6 2.2.13

scratch_tree dir 0.2.5 2.2.13
expect "the minor label raises the minor and resets the patch" "$dir" true \
  $'chrome-extension/content.js\n' "chrome-extension/manifest.json" 0.2.5 2.3.0

scratch_tree dir 0.2.5 2.2.13
expect "a change to both packages raises both" "$dir" false \
  $'python/x.py\nchrome-extension/x.js\n' \
  "python/pyproject.toml chrome-extension/manifest.json" 0.2.6 2.2.14

scratch_tree dir 0.2.5 2.2.13
expect "a change outside every package writes nothing" "$dir" false \
  $'docs/design.md\npython-notes.md\n' "" 0.2.5 2.2.13

scratch_tree dir 0.2.5 2.2.13.4
expect "a fourth version part drops" "$dir" false \
  $'chrome-extension/x.js\n' "chrome-extension/manifest.json" 0.2.5 2.2.14

scratch_tree dir 0.2.5 2.2.13
before=$(cat "$dir/chrome-extension/manifest.json")
(cd "$dir" && printf 'chrome-extension/x.js\n' | "$BUMP" false >/dev/null 2>&1)
if [ "$(cat "$dir/chrome-extension/manifest.json")" = "${before/\"2.2.13\"/\"2.2.14\"}" ]; then
  record_pass "the bump changes the version and nothing else"
else
  record_fail "the bump changes the version and nothing else" "other bytes changed"
fi

scratch_tree dir 0.2.5 2.2.13
edit_in_place "$dir/python/pyproject.toml" '/^version = /d'
if (cd "$dir" && printf 'python/x.py\n' | "$BUMP" false >/dev/null 2>&1); then
  record_fail "a version file with no version line fails" "script exited 0"
else
  record_pass "a version file with no version line fails"
fi

scratch_tree dir 0.2.5 2.2.13
rm "$dir/chrome-extension/manifest.json"
if (cd "$dir" && printf 'chrome-extension/x.js\n' | "$BUMP" false >/dev/null 2>&1); then
  record_fail "a missing version file fails" "script exited 0"
else
  record_pass "a missing version file fails"
fi

# The plugin's version file is its manifest. The comment on the plugin row
# in PACKAGES, in scripts/bump-versions.py, holds why no build follows the bump.
scratch_tree dir 0.2.5 2.2.13
edit_in_place "$dir/claude-code-plugin/.claude-plugin/plugin.json" \
  -E 's/^  "version": "[0-9.]+"/  "version": "0.4.1"/'
before=$(cat "$dir/claude-code-plugin/.claude-plugin/plugin.json")
out=$(cd "$dir" && printf 'claude-code-plugin/hooks/register.js\n' | "$BUMP" false 2>/dev/null | tr '\n' ' ')
name="a plugin change raises the plugin patch and nothing else"
if [ "$out" != "claude-code-plugin/.claude-plugin/plugin.json " ]; then
  record_fail "$name" "wrote [$out]"
elif [ "$(cat "$dir/claude-code-plugin/.claude-plugin/plugin.json")" != "${before/\"0.4.1\"/\"0.4.2\"}" ]; then
  record_fail "$name" "plugin version $(plugin_version "$dir"), want 0.4.2, or other bytes changed"
elif [ "$(python_version "$dir")" != 0.2.5 ] || [ "$(chrome_version "$dir")" != 2.2.13 ]; then
  record_fail "$name" "another package's version changed"
else
  record_pass "$name"
fi

# The [VERSION] line lives in the Sheets entry source; the bump rebuilds the
# Sheets library from it, so the Sheets library carries the new version and the
# build's check passes. The build writes the plugin library as well.
scratch_tree dir 0.2.5 2.2.13
edit_in_place "$dir/js/src/entry.js" -E 's/^ \* \[VERSION\] [0-9.]+$/ * [VERSION] 0.3.0/'
(cd "$dir" && node scripts/build-sheets.js >/dev/null)
before=$(cat "$dir/js/CHANGELOG.md")
out=$(cd "$dir" && printf 'js/README.md\n' | "$BUMP" true 2>/dev/null | tr '\n' ' ')
today=$(date -u +%Y-%m-%d)
name="a js change raises the [VERSION] line in the Sheets entry source and the Sheets library, and releases the changelog"
if [ "$out" != "js/src/entry.js js/round_dynamic.js claude-code-plugin/hooks/library.js js/CHANGELOG.md " ]; then
  record_fail "$name" "wrote [$out]"
elif ! grep -qx ' \* \[VERSION\] 0.4.0' "$dir/js/src/entry.js"; then
  record_fail "$name" "Sheets entry source [VERSION] line not 0.4.0"
elif ! grep -qx ' \* \[VERSION\] 0.4.0' "$dir/js/round_dynamic.js"; then
  record_fail "$name" "Sheets library [VERSION] line not 0.4.0"
elif ! (cd "$dir" && node scripts/build-sheets.js --check 2>/dev/null); then
  record_fail "$name" "the build check fails after the bump"
elif [ "$(cat "$dir/js/CHANGELOG.md")" != "${before/\#\# \[Unreleased\]/## [Unreleased]

## [0.4.0] - $today}" ]; then
  record_fail "$name" "changelog not released as 0.4.0"
else
  record_pass "$name"
fi

scratch_tree dir 0.2.5 2.2.13
rm "$dir/scripts/build-sheets.js"
if (cd "$dir" && printf 'js/x.js\n' | "$BUMP" false >/dev/null 2>&1); then
  record_fail "a failed Sheets build after a js bump fails" "script exited 0"
else
  record_pass "a failed Sheets build after a js bump fails"
fi

scratch_tree dir 0.2.5 2.2.13
edit_in_place "$dir/js/CHANGELOG.md" 's/^## \[Unreleased\]$/## Unreleased/'
if (cd "$dir" && printf 'js/x.js\n' | "$BUMP" false >/dev/null 2>&1); then
  record_fail "a changelog with no Unreleased heading fails" "script exited 0"
else
  record_pass "a changelog with no Unreleased heading fails"
fi

printf '%d passed, %d failed\n' "$passed" "$failed"
[ "$failed" -eq 0 ]
