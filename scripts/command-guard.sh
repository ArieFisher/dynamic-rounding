#!/usr/bin/env bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
# Blocks a shell command that reads or lists a secret, under "Security
# disclosure" in AGENTS.md, and one that combines cd with output redirection,
# under "Shell commands". The Claude Code and Antigravity hooks and the
# opencode plugin each pipe their tool call's JSON input here, and name their
# tool as the argument:
#
#   claude-code  reads tool_input.command; blocks with exit 2 and the reason
#                on standard error, as Claude Code's hooks reference states.
#   antigravity  reads toolCall.args.CommandLine; prints a JSON decision,
#                "deny" with a reason or "allow", as Antigravity's hooks
#                documentation states.
#   opencode     reads command; blocks with exit 2 and the reason on standard
#                error, which .opencode/plugins/command-guard.ts throws.
#
# Every failure blocks, because a guard that lets a command through when it
# cannot run gives no protection.
set -uo pipefail

MODE=${1:-}

# Builds the JSON string without jq, so the missing-jq failure can still
# answer Antigravity.
json_text() {
  local text=${1//[[:cntrl:]]/ }
  text=${text//\\/\\\\}
  printf '"%s"' "${text//\"/\\\"}"
}

block() {
  local reason="command-guard: $1"
  if [ "$MODE" = antigravity ]; then
    printf '{"decision":"deny","reason":%s}\n' "$(json_text "$reason")"
    exit 0
  fi
  echo "$reason" >&2
  exit 2
}

allow() {
  if [ "$MODE" = antigravity ]; then
    printf '{"decision":"allow"}\n'
  fi
  exit 0
}

case $MODE in
  claude-code) FIELD='.tool_input.command' ;;
  antigravity) FIELD='.toolCall.args.CommandLine' ;;
  opencode) FIELD='.command' ;;
  *) block "the argument names no tool: use claude-code, antigravity, or opencode." ;;
esac

# One extended regular expression per line. A pattern names a command or a
# file, not the options of a read, so a --help form blocks as well. The list
# is read with a builtin, so the missing-jq check runs on a machine whose PATH
# holds no other tool.
IFS= read -r -d '' PATTERNS <<'LIST'
gh[[:space:]]+auth[[:space:]]+token
--show-token
gh[[:space:]]+auth[[:space:]]+status[^|;&]*[[:space:]]-[[:alpha:]]*t([[:space:]]|$)
gh[[:space:]]+secret
gh[[:space:]]+api[^|;&]*secrets
api\.github\.com[^|;&[:space:]]*/secrets
git[[:space:]]+credential
security[[:space:]]+(find-[a-z-]*password|dump-keychain)
gcloud[[:space:]]+auth[[:space:]]+[a-z-]*print-[a-z-]*token
aws[[:space:]]+configure[[:space:]]+get
(^|[^[:alnum:]_-])printenv
(^|[;&|(`][[:space:]]*)([^[:space:];&|`]*/)?env([[:space:]]+-[-[:alnum:]]*)*[[:space:]]*($|[;&|)>`])
(^|[;&|(`][[:space:]]*)(export|set)[[:space:]]*($|[;&|)>`])
export[[:space:]]+-p
(declare|typeset)[[:space:]]+-[[:alpha:]]*[px]
/proc/[^/[:space:]]+/environ
\.git-credentials
\.netrc
\.npmrc
\.pypirc
\.ssh/id_
\.aws/credentials
gh/hosts\.yml
\.docker/config\.json
config\.local\.json
(^|[/[:space:]"'])\.env(rc)?([.[:space:]"']|$)
(echo|printf|<<<)[^|;&]*\$\{?[A-Za-z_]*(TOKEN|SECRET|PASSWORD|KEY|PAT)([^A-Za-z0-9_]|$)
LIST
[ -n "${PATTERNS//[[:space:]]/}" ] || block "the pattern list is empty."

command -v jq > /dev/null || block "jq is not installed, so the guard cannot read the command."
COMMAND=$(jq -r "$FIELD // empty") || block "the hook input is not the JSON the guard reads."
[ -n "${COMMAND//[[:space:]]/}" ] || block "no command text reached the guard."

# A here-string, not a pipe: under pipefail an early match can end the
# writer with SIGPIPE, and the status would then read as an invalid pattern.
while IFS= read -r pattern; do
  [ -n "$pattern" ] || continue
  grep -Eq -- "$pattern" <<< "$COMMAND"
  case $? in
    0) block "blocked, the command matches '$pattern', which reads or lists a secret. AGENTS.md, \"Security disclosure\", holds the rule." ;;
    1) ;;
    *) block "the pattern '$pattern' is not a valid expression." ;;
  esac
done <<< "$PATTERNS"

# After cd, a relative redirection target can resolve to an unexpected path.
# Any > counts as a redirection, quoted or not, so the check never misses one.
if grep -Eq '(^|[;&|(])[[:space:]]*cd([[:space:]]|$)' <<< "$COMMAND" && grep -q '>' <<< "$COMMAND"; then
  block "blocked, the command combines cd with output redirection. Use absolute paths in place of cd, or split the command. AGENTS.md, \"Shell commands\", holds the rule."
fi
allow
