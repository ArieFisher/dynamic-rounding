#!/bin/bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
# One headless session of an agent on a GitHub runner, for the sprint session
# and benchmark workflows: the commit author, the agent's install, the
# session itself, and the record of its turns, duration, models, effort,
# tokens, and cost.
#
# Usage, with AGENT (claude or opencode), LLM, PROVIDER, EFFORT, and
# MAX_TURNS set, and RUNNER_TEMP holding the session's files:
#   agent-session.sh author OWNER
#     Sets the repository owner, with GitHub's no-reply address, as the
#     commit author in the runner's git configuration. Needs GH_TOKEN.
#   agent-session.sh install
#     Installs the agent and, for opencode, writes the runner's configuration.
#   agent-session.sh run
#     Marks the session's start, then runs the session on the prompt in
#     prompt.md, into session.jsonl. With SUBAGENT_EFFORT set, Claude Code's
#     subagents run at that effort.
#   agent-session.sh record STATS
#     Writes the session's figures to STATS, in one shape for both agents,
#     its main thread's reasoning, text, and tool calls to
#     session-output.txt, and the full prompt of each subagent and follow-up
#     message it sent to subagent-prompts.txt.
#   agent-session.sh check DIR
#     Fails, and empties DIR, when DIR holds anything but plain files and
#     folders, or a file in DIR holds the value of KEY.
#   agent-session.sh reply PROMPT REPLY
#     Runs one reply with no tools on the instructions in PROMPT, and writes
#     the reply's text to REPLY, the agent's raw output to reply-output.txt,
#     and the reply's figures to reply-telemetry.txt. Fails when the agent
#     fails or the reply holds no text.
set -eo pipefail

# AGENTS.md sets the person as the author of every commit. The person is the
# repository owner, with GitHub's no-reply address, so no email address sits
# in the repository.
author() {
  local owner_id
  owner_id=$(gh api "users/$1" --jq .id)
  git config user.name "$1"
  git config user.email "$owner_id+$1@users.noreply.github.com"
}

install_claude() {
  curl -fsSL https://claude.ai/install.sh | bash
  echo "$HOME/.local/bin" >> "$GITHUB_PATH"
}

# docs/research/opencode-sprint-sessions.md holds the facts the opencode
# setup rests on. The checkout holds what every opencode session needs, under
# "The repository is self-sufficient" in
# docs/conventions/development-environment.md: the provider definitions
# in opencode.json and the guard plugin under .opencode/. This command writes
# only a session's own choices into the runner's user folder, which opencode
# merges with the checkout's configuration: the step limit, which is the turn
# cap, the effort, the agent that writes a diagnosis, the web search
# provider, and the automation tools. With every permission denied, a
# request offers the LLM no tool, as opencode's tool registry source at
# version 2.5.1 holds, so the diagnose agent needs no step limit.
#
# Never give the diagnose agent a step limit of 1. On an agent's last step
# opencode ends the request with a message in the LLM's own name: "This is
# your last step: tools won't run. Reply with what you did, what's left, and
# what to do next." The comparison prompt of benchmark run 51162514527,
# sent to DeepSeek 10 times each way on 2026-12-22 and cut at 400 tokens,
# gave no reasoning in any reply with that message, and 4 of the 10 stopped
# after 1 or 2 tokens. All 10 replies without it began with reasoning.
#
# With no web search provider set, opencode's web search tool shows a form,
# not a permission request, the first time a session or one of its subagents
# searches. With `--auto`, `opencode run` approves permission requests alone,
# so it cancels the form and ends the run with an error. "random" is the
# value the web search tool stores when a person answers "Allow" on that
# form: the tool reuses one randomly chosen provider per session and moves to
# another when that provider is rate limited. Read in opencode 2.5.1's
# bundled source on 2026-12-15.
#
# The command installs the newest opencode, and opencode drops a value its
# schema rejects while it loads the rest of the file, so the command fails
# unless the configuration opencode lists holds every value it wrote. Checked
# in local runs of opencode 2.5.1 on 2026-12-15.
#
# opencode's automation tools schedule a prompt for later, the counterpart of
# Claude Code's ScheduleWakeup, and the comment on run_claude holds why a
# session runs without them. They are on by default, as the setting's and
# the tools' descriptions in opencode 2.5.1 hold. With automations set to
# false, the Code Mode catalog in the model's request no longer lists them:
# checked in local runs of opencode 2.5.1 against a stand-in server on
# 2026-12-15.
#
# A plugin file that fails to load leaves the session without the command
# guard, so the command fails unless opencode lists the plugin under its id:
# a file that fails to load shows with no id. The first list call starts
# opencode's background service, which lists the plugin once it has loaded
# it, under 3 seconds in a local run; the command reads the list up to 30
# times, 1 second apart, and fails at the cap. Checked in local runs of
# opencode 2.5.1 on 2026-12-11.
install_opencode() {
  npm install --global @opencode/cli@latest
  mkdir -p "$HOME/.config/opencode"
  jq -n --arg provider "$PROVIDER" --arg model "$LLM" --arg effort "$EFFORT" --argjson steps "$MAX_TURNS" '{
    providers: { ($provider): { models: { ($model): { body: { reasoning_effort: $effort } } } } },
    agents: { build: { steps: $steps }, diagnose: { permissions: [{ action: "*", resource: "*", effect: "deny" }] } },
    websearch: { provider: "random" },
    automations: false
  }' > "$HOME/.config/opencode/opencode.json"
  listed() {
    opencode plugin list > "$RUNNER_TEMP/opencode-plugins.txt"
    grep -q '^command-guard ' "$RUNNER_TEMP/opencode-plugins.txt"
  }
  listed_within_cap() {
    for attempt in $(seq 30); do
      if listed; then return 0; fi
      sleep 1
    done
    return 1
  }
  listed_within_cap
  if ! opencode debug config | jq -e --slurpfile written "$HOME/.config/opencode/opencode.json" 'any(.[]; .type == "document" and (.info | contains($written[0])))' > /dev/null; then
    echo "::error::opencode did not load every value of its runner configuration"
    exit 1
  fi
}

# The runner holds no GitHub write credential, so the session runs without
# permission prompts. Claude Code prints its output as stream-json, one line
# per event, so the output holds the result of every session leg; the json
# format holds the last result alone. In print mode, stream-json needs
# --verbose, as the command's error message states. The job log holds the
# result lines alone: the other lines hold every tool result, and a
# retrospective session reads the last 400 lines of the log of a run that
# published nothing.
#
# ScheduleWakeup pauses the session until its timer fires, even after the
# work it waits on has ended. No person answers a headless session, and a
# subagent's reply resumes the session without a timer, so the session runs
# without the tool. Found in the tool logs of benchmark run 49635144537 on
# the persist/benchmark-skill-results branch: session 5 waited 20 minutes on a timer after
# a review its cost report times at under a minute, and session 2 resumed on
# the reply.
#
# Claude Code keeps a summary of the LLM's reasoning only with the
# showThinkingSummaries setting on, and a subagent's only with
# --forward-subagent-text as well: in local runs of Claude Code 2.1.356 on
# 2026-12-22, the reasoning's text was empty without them.
CLAUDE_REASONING='{"showThinkingSummaries":true}'
run_claude() {
  local status=0
  if [ -n "$SUBAGENT_EFFORT" ]; then export CLAUDE_CODE_SUBAGENT_EFFORT="$SUBAGENT_EFFORT"; fi
  exec 4> >(tee "$RUNNER_TEMP/session.err" >&2)
  claude -p "$(cat "$RUNNER_TEMP/prompt.md")" --model "$LLM" --effort "$EFFORT" --max-turns "$MAX_TURNS" --permission-mode bypassPermissions --disallowedTools ScheduleWakeup --settings "$CLAUDE_REASONING" --forward-subagent-text --output-format stream-json --verbose \
    > "$RUNNER_TEMP/session.jsonl" 2>&4 || status=$?
  exec 4>&-
  wait $! || true
  jq -cR 'fromjson? | objects | select(.type == "result")' "$RUNNER_TEMP/session.jsonl" || true
  return "$status"
}

# --standalone runs a private server, which reads the key from the
# environment. Without --thinking, opencode leaves the LLM's reasoning out of
# its output: checked in local runs of opencode 2.6.7 on 2026-12-22.
run_opencode() {
  local status=0
  opencode run --standalone --auto --archived --agent build --model "$PROVIDER/$LLM" --format json --thinking "$(cat "$RUNNER_TEMP/prompt.md")" \
    > "$RUNNER_TEMP/session.jsonl" || status=$?
  cat "$RUNNER_TEMP/session.jsonl"
  return "$status"
}

# The duration runs from the start mark to this command, for both agents.
# The turns count every session leg, and the session stopped at the turn cap
# when one leg did. The effort is the one the run command passed. The models
# list every model the session ran on, subagents included, and the model is
# the session's main model alone. The tokens and cost cover the whole
# session, its helper sessions included, and a figure the agent did not
# report is null. The filter skips a line that is not JSON, and output with
# no result or step line leaves no stats, as a session that stops before its
# first one has no count to show.
# Claude Code prints one result per session leg: its num_turns counts the
# leg's turns, its subtype marks a stop at the cap, and its modelUsage names
# the models it ran, with their tokens and cost. How found: the result schema
# text in Claude Code 2.1.346, which numbers each result of a run and states
# that num_turns counts the model round trips within one turn; and the json
# result of a run on 2026-12-11, the eighth of its run, which held 3 turns
# and 25 seconds for a 14-minute session step. Not checked in a stream-json
# run. The modelUsage holds the same total on every result of a run, helper
# sessions included, as Claude Code's cost tracking documentation states and
# a local stream-json run on 2026-12-15 showed, so the command reads the last
# result that holds one. The main model is the model of the first init line,
# which held the full model ID, "claude-opus-5-5", for a run passed "opus" in
# a local stream-json run of Claude Code 2.1.347 on 2026-12-15.
# opencode prints one line per event and no totals: each step ends with a
# step_finish line, and a background_wait line ends a session leg. A leg that
# reaches the step limit ends with no line that marks it: its last step ends
# on a tool call, where a session that ends by itself on its last allowed
# step ends on the reason stop. opencode counts the step limit again in each
# leg: in two runs on 2026-12-11, at a limit of 120, the main session took
# 155 and 146 steps, and no leg passed 120. opencode's documentation was not
# read for this. The main model is the provider and LLM the run command
# passed. The tokens and cost come from opencode's usage statistics for the
# day, which on a runner set up for one session hold that session alone, read
# in opencode 2.5.1's command help on 2026-12-15. opencode counts reasoning
# apart from output and Claude Code counts it in output, so the command adds
# the two. A run on 2026-12-15 held
# the tokens in a nested object and the cost at the top level; a shape the
# command does not match leaves its figures null. The command reads them
# before a diagnosis reply runs, so they leave the reply out. They come from
# a local database, so the command waits at most 30 seconds for them
# (estimate), and at the cap the figures are null.
# The command also writes the reasoning, text, and tool calls of the session's
# main thread, the tool's input cut at 300 characters, to
# session-output.txt, which the diagnosis prompt step reads, so each agent's
# output format is read here alone.
# Documents point to this comment.
record() {
  local stats="$1" start="$RUNNER_TEMP/session-start-ms" end usage=""
  [ -f "$start" ] || return 0
  end=$(date +%s%3N)
  if [ "$AGENT" = opencode ]; then usage=$(timeout 30 opencode stats --standalone --days 0 --cost --json) || usage=""; fi
  # The subshell keeps a failed expansion in the figures from ending the
  # command before it writes session-output.txt.
  ( jq -nRc --arg agent "$AGENT" --argjson max "$MAX_TURNS" --argjson ms "$(( end - $(cat "$start") ))" \
    --arg model "$PROVIDER/$LLM" --arg effort "$EFFORT" --arg usage "$usage" '
    [inputs | fromjson? | objects] as $lines
    | if $agent == "claude" then
        ($lines | map(select(.type == "result"))) as $results
        | select($results != [])
        | ($results | map(select(.modelUsage)) | last | [.modelUsage[]? | objects]) as $perModel
        | def sum(key): $perModel | map((.[key] | numbers) // 0) | add;
        { turns: ($results | map(.num_turns // 0) | add),
          capped: any($results[]; .subtype == "error_max_turns"),
          models: ($results | map(.modelUsage | objects | keys[]) | unique),
          model: (first($lines[] | select(.type == "system" and .subtype == "init") | .model) // null),
          input: sum("inputTokens"), output: sum("outputTokens"),
          cache_read: sum("cacheReadInputTokens"), cache_write: sum("cacheCreationInputTokens"),
          cost: ([$perModel[].costUSD | numbers] | add) }
      else
        (reduce ($lines[] | select(.type == "step_finish" or .type == "background_wait")) as $line ([[]];
          if $line.type == "background_wait" then . + [[]] else .[-1] += [$line] end)) as $legs
        | ($legs | map(length) | add) as $steps
        | select($steps > 0)
        | ($usage | fromjson? // null) as $reply
        | (first($reply | .. | objects | select((.input | type) == "number" and (.output | type) == "number")) // null) as $found
        | { turns: $steps,
            capped: any($legs[]; length >= $max and .[-1].part.reason == "tool-calls"),
            models: [$model],
            model: $model,
            input: $found.input, output: (if $found then $found.output + ($found.reasoning // 0) else null end),
            cache_read: ($found.cache.read? // null), cache_write: ($found.cache.write? // null),
            cost: (($reply | .cost? | numbers) // null) }
      end
    | { subtype: (if .capped then "error_max_turns" else "success" end), num_turns: .turns,
        duration_ms: $ms, models, model, effort: $effort, input, output, cache_read, cache_write, cost }' \
    "$RUNNER_TEMP/session.jsonl" 2>/dev/null > "$stats" ) || rm -f "$stats"
  [ -s "$stats" ] || rm -f "$stats"
  local items
  if [ "$AGENT" = claude ]; then
    items='select(.type == "assistant" and .parent_tool_use_id == null) | .message.content[]?
      | if .type == "thinking" and .thinking != "" then {text: "[reasoning] \(.thinking)"} elif .type == "text" then {text} elif .type == "tool_use" then {tool: .name, input} else empty end'
  else
    items='if .type == "reasoning" and .part.text != "" then {text: "[reasoning] \(.part.text)"} elif .type == "text" then {text: .part.text} elif .type == "tool_use" then {tool: .part.tool, input: .part.state.input} else empty end'
  fi
  jq -rR "fromjson? | objects | $items | if has(\"tool\") then \"[\(.tool)] \(.input | tostring | .[0:300])\" else .text end" \
    "$RUNNER_TEMP/session.jsonl" 2>/dev/null > "$RUNNER_TEMP/session-output.txt" || true
  # The full prompts go to a file of their own, so the diagnosis prompt's
  # clip of session-output.txt keeps the session's own lines. Claude Code
  # starts a subagent with Agent and sends a follow-up message with
  # SendMessage, as the benchmark session logs of 2026-12-20 show; opencode's
  # tool documentation, read on 2026-12-20, holds one subagent tool for both.
  jq -rR "fromjson? | objects | $items | select(.tool == \"Agent\" or .tool == \"SendMessage\" or .tool == \"subagent\")
    | \"[\(.tool)] \(.input.description // .input.to // .input.sessionID // \"\")\n\(.input.prompt // .input.message // \"\")\n\"" \
    "$RUNNER_TEMP/session.jsonl" 2>/dev/null > "$RUNNER_TEMP/subagent-prompts.txt" || true
}

# Claude Code's command reference, read on 2026-12-14, holds that --tools ""
# turns off every built-in tool, and its headless documentation that print
# mode reads standard input beside the prompt. The json format holds the
# result alone, so the reply runs in stream-json, which holds the reasoning
# too.
reply_claude() {
  local status=0
  claude -p "Follow the instructions in the input." --model "$LLM" --effort "$EFFORT" --tools "" --settings "$CLAUDE_REASONING" --output-format stream-json --verbose \
    < "$1" > "$RUNNER_TEMP/reply-output.txt" || status=$?
  jq -rR 'fromjson? | objects | select(.type == "result") | .result // empty' "$RUNNER_TEMP/reply-output.txt" > "$2" || true
  return "$status"
}

# With no message argument, opencode's run command reads the message from
# standard input in full, as its source at version 2.5.1 holds; its diagnose
# agent, which the install command configures, denies every tool.
reply_opencode() {
  local status=0
  opencode run --standalone --archived --agent diagnose --model "$PROVIDER/$LLM" --format json --thinking \
    < "$1" > "$RUNNER_TEMP/reply-output.txt" || status=$?
  jq -rR 'fromjson? | objects | select(.type == "text") | .part.text' "$RUNNER_TEMP/reply-output.txt" > "$2" || true
  return "$status"
}

# One line for each step of the reply: its tokens and why it stopped. An LLM
# that ends its reply at once shows as a step with 1 output token, which the
# exit status and the reply's size do not tell from a cut connection. Each
# agent's fields are the ones the record command reads.
reply_steps() {
  jq -rR 'fromjson? | objects
    | if .type == "step_finish" then .part | [.tokens.input, .tokens.cache.read, .tokens.output, .tokens.reasoning, .reason]
      elif .type == "result" then [.usage.input_tokens, .usage.cache_read_input_tokens, .usage.output_tokens, null, (.stop_reason // .subtype)]
      else empty end
    | map(. // "unread")
    | "step: \(.[0]) input tokens, \(.[1]) from cache, \(.[2]) output, \(.[3]) reasoning, stopped on: \(.[4])"' "$1" 2> /dev/null || true
}

# The length of the reasoning in the agent's output, on either agent. The step
# lines' reasoning count is no substitute: opencode shows 0 when the provider
# sends reasoning with no count, as a local run on 2026-12-22 showed.
reply_reasoning() {
  jq -nR '[inputs | fromjson? | objects
    | if .type == "reasoning" then .part.text
      elif .type == "assistant" then .message.content[]? | select(.type == "thinking") | .thinking
      else empty end | strings | length] | add // 0' "$1" 2> /dev/null || echo unread
}

# An agent can end a reply with no text and still exit 0: opencode 2.6.6 did,
# in benchmark run 50707525098, with its error in an event the text filter
# drops. So a failed or empty reply fails the command, the job log holds the
# agent's last output lines, its error among them, and reply-telemetry.txt
# holds the figures a person needs to tell why: the agent's version, the
# prompt's size, the exit status, the duration, the size of the reply and of
# its reasoning, and each step's tokens and stop reason.
reply() {
  local status=0 start
  start=$(date +%s)
  rm -f "$RUNNER_TEMP/reply-output.txt" "$2"
  "reply_$AGENT" "$1" "$2" || status=$?
  {
    echo "agent: $AGENT"
    echo "agent version: $("$AGENT" --version 2> /dev/null | head -n 1)"
    echo "model: $PROVIDER/$LLM"
    echo "effort: $EFFORT"
    echo "prompt bytes: $(wc -c < "$1")"
    echo "exit status: $status"
    echo "seconds: $(( $(date +%s) - start ))"
    echo "reply bytes: $(wc -c < "$2" 2> /dev/null || echo 0)"
    echo "reasoning characters: $(reply_reasoning "$RUNNER_TEMP/reply-output.txt")"
    echo "output lines: $(wc -l < "$RUNNER_TEMP/reply-output.txt" 2> /dev/null || echo 0)"
    reply_steps "$RUNNER_TEMP/reply-output.txt"
  } > "$RUNNER_TEMP/reply-telemetry.txt"
  cat "$RUNNER_TEMP/reply-telemetry.txt"
  if [ "$status" -ne 0 ] || [ ! -s "$2" ]; then
    echo "::error::The $AGENT reply failed (exit status $status) or holds no text. The agent's last output lines follow."
    tail -n 20 "$RUNNER_TEMP/reply-output.txt" 2> /dev/null | cut -c1-2000
    [ "$status" -ne 0 ] || status=1
    exit "$status"
  fi
}

check() {
  [ -n "$KEY" ] || { echo "agent-session.sh: check needs KEY" >&2; exit 2; }
  if [ -n "$(find "$1" ! -type f ! -type d)" ] || grep -RqF -- "$KEY" "$1"; then
    find "$1" ! -type d -delete
    echo "::error::A path to publish was not a plain file, or held the session's key, so the job publishes none of them."
    exit 1
  fi
}

case "$AGENT" in
  claude | opencode) ;;
  *) echo "agent-session.sh: unknown agent: $AGENT" >&2; exit 2 ;;
esac
case "$1" in
  author) author "$2" ;;
  install) "install_$AGENT" ;;
  # The record command reads the session's duration from this mark.
  run) date +%s%3N > "$RUNNER_TEMP/session-start-ms"; "run_$AGENT" ;;
  record) record "$2" ;;
  reply) reply "$2" "$3" ;;
  check) check "$2" ;;
  *) echo "agent-session.sh: unknown command: $1" >&2; exit 2 ;;
esac
