#!/usr/bin/env bash
# Blocks a shell command that reads or lists a secret, under "Security
# disclosure" in AGENTS.md. The Claude Code and Antigravity hooks each pipe
# their tool call's JSON input here, and name their tool as the argument:
#
#   claude-code  reads tool_input.command; blocks with exit 2 and the reason
#                on standard error, as Claude Code's hooks reference states.
#   antigravity  reads toolCall.args.CommandLine; prints a JSON decision,
#                "deny" with a reason or "allow", as Antigravity's hooks
#                documentation states.
#
# Every failure blocks: an unknown argument, a missing jq, input it cannot
# read, an empty command, an empty pattern list, or an invalid pattern.
set -uo pipefail

MODE=${1:-}

json_text() {
  local text=${1//\\/\\\\}
  printf '"%s"' "${text//\"/\\\"}"
}

block() {
  local reason="secret-command-guard: $1"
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
  *) block "the argument names no tool: use claude-code or antigravity." ;;
esac

# One extended regular expression per line. A pattern names the command, not
# its options, so its --help form blocks as well.
PATTERNS=$(cat <<'LIST'
gh auth token
--show-token
gh secret
gh api [^|;&]*secrets
git credential
security (find|dump)-[a-z-]*password
gcloud auth [a-z-]*print-[a-z-]*token
aws configure get
(^|[^[:alnum:]_-])printenv
(^|[;&|(][[:space:]]*)env[[:space:]]*($|[;&|)>])
export -p
declare -x
\.git-credentials
\.netrc
\.npmrc
\.pypirc
\.ssh/id_
\.aws/credentials
gh/hosts\.yml
\.docker/config\.json
config\.local\.json
(^|[/[:space:]"'])\.env([.[:space:]"']|$)
(echo|printf)[^|;&]*\$\{?[A-Za-z_]*(TOKEN|SECRET|PASSWORD|KEY)
LIST
)
[ -n "$PATTERNS" ] || block "the pattern list is empty."

command -v jq > /dev/null || block "jq is not installed, so the guard cannot read the command."
COMMAND=$(jq -r "$FIELD // empty") || block "the hook input is not the JSON the guard reads."
[ -n "${COMMAND//[[:space:]]/}" ] || block "no command text reached the guard."

while IFS= read -r pattern; do
  printf '%s\n' "$COMMAND" | grep -Eq -- "$pattern"
  case $? in
    0) block "blocked, the command matches '$pattern', which reads or lists a secret. AGENTS.md, \"Security disclosure\", holds the rule." ;;
    1) ;;
    *) block "the pattern '$pattern' is not a valid expression." ;;
  esac
done <<< "$PATTERNS"
allow
