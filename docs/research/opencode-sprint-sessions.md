# opencode as a sprint session agent: findings

Status: historical record, 2026-12-11. It holds what was checked before a change that lets a sprint session run on opencode with DeepSeek V4.1 Flash 1017 served by DeepInfra. Facts about third-party services hold for that date and opencode v2.5.1. Items 7 and 8 treat the steps of a run as one count and time a run from its output; the comment on the recording step of the sprint session workflow holds how the workflow counts steps and times a session now.

## Verdict

opencode can run a sprint session in place of Claude Code with no change to the sprint session instructions. The workflow installs opencode, writes an opencode configuration on the runner, and runs one command. Five differences from Claude Code hold for the change:

- The step limit is a configuration value, not a command-line flag.
- The JSON output holds no summary line, so the turn count and the duration come from the step lines.
- No line marks a stop at the step limit, so the line the publish job posts on a session's pull request holds "stopped at the turn cap" only when the workflow derives the stop from the step lines. Item 7 holds the derivation.
- The usage-limit detection matches Claude Code's limit text alone, so an opencode session that fails at the provider opens no usage-limit halt. Item 9 holds what was checked.
- The Claude Code hooks, the secret-command guard among them, do not run. An opencode plugin can run the same guard script; item 15 holds how.

## The model

1. **Does DeepInfra serve the model?** Yes, as `deepseek-ai/DeepSeek-V4.1-Flash-1017`: a context of 1,048,576 tokens, $0.098 per million input tokens and $0.294 per million output tokens, with no data kept. How found: DeepInfra's model page.
2. **What is DeepInfra's API address?** `https://api.deepinfra.com/v1/openai`, in the OpenAI request format. How found: DeepInfra's OpenAI API documentation.
3. **Does OpenRouter serve the same model?** Yes, as `deepseek/deepseek-v4.1-flash-1017`, from about 60 providers. DeepInfra is one of them, at the same price per token as DeepInfra directly. OpenRouter's `provider.order` and `allow_fallbacks` fields try DeepInfra first and fall back to other providers. How found: OpenRouter's public model and endpoint lists, and its provider routing documentation. The change uses DeepInfra alone, for one key and one provider setup.

## Running opencode

4. **How does it install and run in CI?** `npm install --global @opencode/cli`, then `opencode run --standalone` with the provider key in the step's environment. `--archived` keeps the session out of session lists. How found: opencode's command documentation and `opencode run --help`.
5. **How does it skip permission prompts?** `--auto` approves every permission that no rule denies. The default policy asks before reading `.env` files, and `--auto` approves that too. How found: opencode's permissions documentation and `opencode run --help`.
6. **How is DeepInfra set up?** As a custom provider with the OpenAI-format package, the API address, the key's variable name, and the model's limits:

   ```json
   {
     "model": "deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017",
     "providers": {
       "deepinfra": {
         "env": ["DEEPINFRA_API_KEY"],
         "package": "@opencode/ai/providers/openai-compatible",
         "settings": { "baseURL": "https://api.deepinfra.com/v1/openai" },
         "models": {
           "deepseek-ai/DeepSeek-V4.1-Flash-1017": {
             "capabilities": { "tools": true, "input": ["text"], "output": ["text"] },
             "limit": { "context": 1048576, "output": 384000 }
           }
         }
       }
     }
   }
   ```

   A model reference ends its provider at the first `/`, so the model ID keeps its own `/`. Without `limit`, opencode assumes a context of 200,000 tokens. Without `limit.output`, each step's request holds `max_completion_tokens` of 256,000. A model's `body` object is merged into each request: with `"body": { "reasoning_effort": "high" }`, every request held `reasoning_effort` of `high`, the session-naming request included. The models.dev catalog also holds a `deepinfra` provider, with the package `@ai-sdk/deepinfra`, which opencode's documented package list does not include; the custom provider does not depend on it. How found: opencode's provider and model documentation, and local runs of this setup against a stand-in server in the OpenAI format, whose log held each request's fields.
7. **Is there a turn cap?** Not on the command line. The agent setting `steps` caps model steps: `"agents": { "build": { "steps": 80 } }`. At the cap the run stops and exits 0, with no line that marks the cap. The documentation states that the final step offers no tools and asks for a summary; in the local run, the final step's request still offered every tool. A run stopped at the cap holds as many `step_finish` lines as the cap, and its last one holds the reason `tool-calls` in `part.reason`; a session that ends by itself on its last allowed step holds the same count, and its last one holds the reason `stop`. How found: local runs at the cap and ending on the last allowed step; and opencode's agent documentation, and a local run with `steps` at 3 against a stand-in server that answers every request with a tool call.
8. **What does `--format json` print?** One JSON object per line, each with a `type` and a `timestamp` in milliseconds: `step_start`, `text`, `tool_use`, and `step_finish` (with a `reason`, a cost, and token counts) for each step; `retry` and `error` on a failed request. No line holds totals. The turn count is the count of `step_finish` lines, and the duration is the last timestamp less the first. How found: local runs against a stand-in server.
9. **What happens when the provider fails?** opencode retries the request 10 times over about 90 seconds, then prints an `error` line and exits 1. How found: a local run against a stand-in server that answers HTTP 500. On HTTP 402, opencode does not retry: it prints one `error` line whose `error.type` is `provider.quota`, with no `step_finish` line, and exits 1 within seconds. On HTTP 429 it retries as on HTTP 500, each `retry` line holding the type `provider.rate-limit`. How found: local runs against a stand-in server that answers each status. Not checked: which status and body DeepInfra returns for an empty balance. An empty balance stops each later session the same way until a person adds funds (inference), and the usage-limit detection matches Claude Code's limit text alone, so no usage-limit halt opens for it.
10. **Does a run make model calls beyond the steps?** Yes: one request names the session, under `--archived` too. How found: the stand-in server's request log.
11. **Which hosts does a run reach besides the provider?** `models.opencode.ai`, for the model catalog, at start. How found: the network log of a local run.

## Instructions

12. **Does opencode read `AGENTS.md`?** Yes, from the working folder up to the project root. It reads `CLAUDE.md` only in a folder with no `AGENTS.md`. How found: opencode's instructions documentation; the local run's request held the test `AGENTS.md` text.
13. **Does it follow an `@` import inside `AGENTS.md`?** No. The `@` line reaches the model as text, and the imported file's text does not. The plain-text instruction in `AGENTS.md` to read the vocabulary is what brings an opencode session to read it. How found: a local run with a marker text in an imported file.
14. **Do the Claude Code hooks run?** No. opencode's Claude Code support covers `CLAUDE.md` and the `.claude` skills, not hooks, so the secret-command guard does not run in an opencode session. How found: opencode's instructions documentation; not tested.
15. **Can an opencode session run the secret-command guard?** Yes, through a plugin. A file in the `plugins` folder beside the user configuration loads with no configuration key. The plugin API's `tool.hook("execute.before", …)` callback receives each tool call's name and input before the tool runs, and an error thrown there ends that tool call with the error's text as its result, while the session goes on. The shell tool is named `shell` and takes a `command`; a call to a tool named `bash` runs as `shell`. A plugin file that does not parse fails open: the session runs with no guard and prints no error. `opencode plugin list` shows a loaded plugin under its id and a file that failed to load with no id; its first call starts a background service, which lists the plugin a few seconds later. How found: the plugin package's API documents and source in opencode's repository at v2.5.1; local runs with a plugin that pipes each command to `scripts/secret-command-guard.sh`, with a blocked command, an allowed one, a missing script, and a file that does not parse.

## GitHub Actions

16. **Can a step read a variable set on the `sprint-session` environment?** Yes. The `vars` context holds environment-level variables once the job declares its environment, and returns an empty string for a variable that is not set. How found: GitHub's contexts and variables documentation.
