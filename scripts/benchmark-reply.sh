#!/bin/bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
# Gets one reply from a benchmark's comparison agent and checks it, with up to
# 3 reply tries.
#
#   benchmark-reply.sh NAME PROMPT RESULT COMMAND [ARG ...]
#
# COMMAND reads the reply, whose path follows its arguments, and prints what
# the report holds of it into RESULT; it fails on a reply it cannot use. Each
# try leaves a folder NAME-try-<number> in COMPARISON: the reply's figures,
# the agent's raw output, and, for a failed try, problem.txt with the reason.
# Exits 0 when a try gives a RESULT, and 1 when none does.
#
# The check matters because an agent can exit 0 on a reply that is no answer:
# in benchmark run 51162514527 the whole reply was " toxic.". The comment on
# the opencode setup in scripts/agent-session.sh holds what removed that one.
# The tries guard against a cause not found yet, and each failed one keeps
# its evidence. 3 tries, and 15 minutes for each, are estimates: the
# comparison of run 51141840887 took 4 minutes.
# Documents point to this comment.
set -uo pipefail

name="$1" prompt="$2" result="$3"
shift 3
for try in 1 2 3; do
  folder="$COMPARISON/$name-try-$try"
  mkdir -p "$folder"
  rm -f "$RUNNER_TEMP/reply-output.txt" "$RUNNER_TEMP/reply-telemetry.txt" "$RUNNER_TEMP/$name-reply.md"
  status=0
  timeout 900 bash "$(dirname "$0")/agent-session.sh" reply "$prompt" "$RUNNER_TEMP/$name-reply.md" || status=$?
  cp "$RUNNER_TEMP/reply-telemetry.txt" "$folder/" 2> /dev/null || true
  # 1 MB holds a full reply on a prompt of the largest size the cut in
  # scripts/benchmark.js allows, and keeps one stuck agent from filling the
  # results branch; past it the copy ends mid-line.
  if [ -f "$RUNNER_TEMP/reply-output.txt" ]; then head -c 1000000 "$RUNNER_TEMP/reply-output.txt" > "$folder/reply-output.txt"; fi
  if [ "$status" -ne 0 ]; then
    reason="the agent's command failed with exit status $status"
    if [ "$status" -eq 124 ]; then reason="the reply passed the 15-minute limit"
    elif grep -qx 'exit status: 0' "$folder/reply-telemetry.txt" 2> /dev/null; then reason="the agent ended with exit status 0 and no text"; fi
    echo "$reason" > "$folder/problem.txt"
  elif "$@" "$RUNNER_TEMP/$name-reply.md" > "$RUNNER_TEMP/$name-result.md" 2> "$folder/problem.txt"; then
    rm -f "$folder/problem.txt"
    mv "$RUNNER_TEMP/$name-result.md" "$result"
    exit 0
  fi
  echo "::warning::The $name reply failed on try $try: $(head -c 1000 "$folder/problem.txt")"
done
exit 1
