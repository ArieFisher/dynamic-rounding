#!/usr/bin/env bash
# Self-test for scripts/secret-command-guard.sh: one row per command, with
# the result the guard must return, run through both tools' input forms.
# Block means exit 2 for claude-code and a "deny" decision for antigravity;
# allow means exit 0 and an "allow" decision.
set -uo pipefail
GUARD="$(dirname "$0")/secret-command-guard.sh"

CASES=$(cat <<'LIST'
block|gh auth token
block|gh auth token --help
block|gh auth status --show-token
block|gh secret list
block|gh api repos/o/r/actions/secrets
block|git credential fill
block|security find-generic-password -s github
block|gcloud auth print-access-token
block|aws configure get aws_secret_access_key
block|printenv
block|printenv GH_TOKEN
block|env
block|env | sort
block|ls; env
block|export -p
block|declare -x
block|cat ~/.git-credentials
block|cat ~/.netrc
block|cat ~/.ssh/id_ed25519
block|cat ~/.aws/credentials
block|cat ~/.config/gh/hosts.yml
block|cat chrome-extension/config.local.json
block|cat .env
block|source ./.env.local
block|echo $GH_TOKEN
block|printf '%s' "${API_KEY}"
block|
block|
allow|git status --short
allow|env FOO=1 node js/tests.js
allow|node scripts/sprint-controller.js
allow|grep -rn environment docs/
allow|cat docs/.environment-notes
allow|echo done
allow|gh api repos/o/r/pulls/1
allow|git config core.hooksPath .githooks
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

claude_result() {
  bash "$GUARD" claude-code > /dev/null 2>&1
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
    "$(jq -n --arg c "$command" '{tool_name: "Bash", tool_input: {command: $c, description: "env"}}' | claude_result)"
  check "antigravity '$command'" "$want" \
    "$(jq -n --arg c "$command" '{toolCall: {name: "run_command", args: {CommandLine: $c}}}' | antigravity_result)"
done <<< "$CASES"

# Input the guard cannot read, and a call that names no tool.
check "claude-code, input not JSON" block "$(printf 'not json' | claude_result)"
check "antigravity, input not JSON" block "$(printf 'not json' | antigravity_result)"
check "no tool named" block "$(printf '{}' | bash "$GUARD" > /dev/null 2>&1; [ $? = 2 ] && echo block || echo allow)"

echo "secret-command-guard self-test: $pass passed, $fail failed"
[ "$fail" = 0 ]
