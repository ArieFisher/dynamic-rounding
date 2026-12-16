#!/usr/bin/env bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
# Self-test for scripts/command-guard.sh: one row per command, with
# the result the guard must return, run through each tool's input form.
# Block means exit 2 for claude-code and opencode and a "deny" decision for
# antigravity; allow means exit 0 and an "allow" decision.
set -uo pipefail
GUARD="$(dirname "$0")/command-guard.sh"

CASES=$(cat <<'LIST'
block|gh auth token
block|gh auth token --help
block|gh  auth token
block|gh auth status --show-token
block|gh auth status -t
block|gh secret list
block|gh api repos/o/r/actions/secrets
block|curl https://api.github.com/repos/o/r/actions/secrets
block|git credential fill
block|security find-generic-password -s github
block|security dump-keychain -d
block|gcloud auth print-access-token
block|aws configure get aws_secret_access_key
block|printenv
block|printenv GH_TOKEN
block|env
block|env | sort
block|ls; env
block|/usr/bin/env
block|env -0
block|export
block|set
block|export -p
block|declare -x
block|declare -p GH_TOKEN
block|cat /proc/self/environ
block|cat ~/.git-credentials
block|cat ~/.netrc
block|cat ~/.ssh/id_ed25519
block|cat ~/.aws/credentials
block|cat ~/.config/gh/hosts.yml
block|cat chrome-extension/config.local.json
block|cat .env
block|source ./.env.local
block|cat .envrc
block|echo $GH_TOKEN
block|echo $GH_PAT
block|printf '%s' "${API_KEY}"
block|cat <<< "$GH_TOKEN"
block|
block|   
allow|git status --short
allow|echo $PATH
allow|echo "$PYTHONPATH"
allow|gh auth status
allow|set -euo pipefail
allow|export FOO=1
allow|envsubst < template.txt
allow|env FOO=1 node js/tests.js
allow|node scripts/sprint-controller.js
allow|grep -rn environment docs/
allow|cat docs/.environment-notes
allow|echo done
allow|gh api repos/o/r/pulls/1
allow|git config core.hooksPath .githooks
block|cd js && node tests.js > out.txt
block|cd /tmp; ls >> list.txt
block|cd js && node tests.js 2> errors.txt
block|cd js && node tests.js &> all.txt
block|(cd js && cat a) > b
block|ls | cd x > y
allow|cd js && node tests.js
allow|node tests.js > out.txt
allow|echo cd > notes.txt
allow|abcd x > y
allow|cdk deploy > out.txt
LIST
)

pass=0
fail=0
check() {
  local label=$1 want=$2 got=$3
  if [ "$got" = "$want" ]; then
    pass=$((pass + 1))
  else
    fail=$((fail + 1))
    echo "  FAIL  $label: $got, expected $want"
  fi
}

exit_result() {
  bash "$GUARD" "$1" > /dev/null 2>&1
  local status=$?
  case $status in 2) echo block ;; 0) echo allow ;; *) echo "exit $status" ;; esac
}

antigravity_result() {
  local decision
  decision=$(bash "$GUARD" antigravity 2>/dev/null | jq -r .decision 2>/dev/null)
  case $decision in deny) echo block ;; allow) echo allow ;; *) echo "decision '$decision'" ;; esac
}

while IFS='|' read -r want command; do
  check "claude-code '$command'" "$want" \
    "$(jq -n --arg c "$command" '{tool_name: "Bash", tool_input: {command: $c, description: "env"}}' | exit_result claude-code)"
  check "opencode '$command'" "$want" \
    "$(jq -n --arg c "$command" '{command: $c}' | exit_result opencode)"
  check "antigravity '$command'" "$want" \
    "$(jq -n --arg c "$command" '{toolCall: {name: "run_command", args: {CommandLine: $c}}}' | antigravity_result)"
done <<< "$CASES"

# Input the guard cannot read, a machine without jq, and a call that names
# no tool.
check "claude-code, input not JSON" block "$(printf 'not json' | exit_result claude-code)"
check "opencode, input not JSON" block "$(printf 'not json' | exit_result opencode)"
check "antigravity, input not JSON" block "$(printf 'not json' | antigravity_result)"
BASH_PATH=$(command -v bash)
reason=$(printf '{}' | PATH=/nonexistent "$BASH_PATH" "$GUARD" claude-code 2>&1 > /dev/null)
check "claude-code, no jq" "jq reason" "$(grep -q 'jq is not installed' <<< "$reason" && echo 'jq reason')"
check "antigravity, no jq" "jq reason" "$(printf '{}' | PATH=/nonexistent "$BASH_PATH" "$GUARD" antigravity 2>/dev/null | grep -q '"deny".*jq is not installed' && echo 'jq reason')"
check "no tool named" block "$(printf '{}' | bash "$GUARD" > /dev/null 2>&1; [ $? = 2 ] && echo block || echo allow)"

echo "command-guard self-test: $pass passed, $fail failed"
[ "$fail" = 0 ]
