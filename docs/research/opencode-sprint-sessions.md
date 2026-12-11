# opencode as a sprint session agent: findings

Status: historical record, 2026-12-11. It holds what was checked before a change that lets a sprint session run on opencode with DeepSeek V4.1 Flash 1017 served by DeepInfra. Facts about third-party services hold for that date and opencode v2.5.1.

## Verdict

opencode can run a sprint session in place of Claude Code with no change to the sprint session instructions. The workflow installs opencode, writes an opencode configuration on the runner, and runs one command. Five differences from Claude Code hold for the change:

- The step limit is a configuration value, not a command-line flag.
- The JSON output holds no summary line, so the turn count and the duration come from the step lines.
- No line marks a stop at the step limit, so the line the publish job posts on a session's pull request holds "stopped at the turn cap" only when the workflow derives the stop from the step count. Item 7 holds the derivation.
- The usage-limit detection matches Claude Code's limit text alone, so an opencode session that fails at the provider opens no usage-limit halt. Item 9 holds what was checked.
- The Claude Code hooks, the secret-command guard among them, do not run.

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

   A model reference ends its provider at the first `/`, so the model ID keeps its own `/`. Without `limit`, opencode assumes a context of 200,000 tokens. The models.dev catalog also holds a `deepinfra` provider, with the package `@ai-sdk/deepinfra`, which opencode's documented package list does not include; the custom provider does not depend on it. How found: opencode's provider and model documentation, and a local run of this setup against a stand-in server in the OpenAI format.
7. **Is there a turn cap?** Not on the command line. The agent setting `steps` caps model steps: `"agents": { "build": { "steps": 80 } }`. At the cap the run stops and exits 0, with no line that marks the cap. The documentation states that the final step offers no tools and asks for a summary; in the local run, the final step's request still offered every tool. A run stopped at the cap therefore holds as many `step_finish` lines as the cap, and that count is the one mark of the stop; a session that ends by itself on its last allowed step holds the same count. How found: opencode's agent documentation, and a local run with `steps` at 3 against a stand-in server that answers every request with a tool call.
8. **What does `--format json` print?** One JSON object per line, each with a `type` and a `timestamp` in milliseconds: `step_start`, `text`, `tool_use`, and `step_finish` (with a `reason`, a cost, and token counts) for each step; `retry` and `error` on a failed request. No line holds totals. The turn count is the count of `step_finish` lines, and the duration is the last timestamp less the first. How found: local runs against a stand-in server.
9. **What happens when the provider fails?** opencode retries the request 10 times over about 90 seconds, then prints an `error` line and exits 1. How found: a local run against a stand-in server that answers HTTP 500. Not tested: what opencode prints when DeepInfra answers that the account's balance is empty or that a rate limit applies. An empty balance stops each later session the same way until a person adds funds (inference, not tested), and the usage-limit detection matches Claude Code's limit text alone, so no usage-limit halt opens for it.
10. **Does a run make model calls beyond the steps?** Yes: one request names the session, under `--archived` too. How found: the stand-in server's request log.
11. **Which hosts does a run reach besides the provider?** `models.opencode.ai`, for the model catalog, at start. How found: the network log of a local run.

## Instructions

12. **Does opencode read `AGENTS.md`?** Yes, from the working folder up to the project root. It reads `CLAUDE.md` only in a folder with no `AGENTS.md`. How found: opencode's instructions documentation; the local run's request held the test `AGENTS.md` text.
13. **Does it follow an `@` import inside `AGENTS.md`?** No. The `@` line reaches the model as text, and the imported file's text does not. The plain-text instruction in `AGENTS.md` to read the vocabulary is what brings an opencode session to read it. How found: a local run with a marker text in an imported file.
14. **Do the Claude Code hooks run?** No. opencode's Claude Code support covers `CLAUDE.md` and the `.claude` skills, not hooks, so the secret-command guard does not run in an opencode session. How found: opencode's instructions documentation; not tested.

## GitHub Actions

15. **Can a step read a variable set on the `sprint-session` environment?** Yes. The `vars` context holds environment-level variables once the job declares its environment, and returns an empty string for a variable that is not set. How found: GitHub's contexts and variables documentation.
