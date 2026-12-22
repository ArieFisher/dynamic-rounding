# Development environment

## The repository is self-sufficient

A checkout holds everything the repository's own tooling needs. A fresh checkout plus the secrets it lists works on any runner, with nothing installed beforehand. The platforms the product runs on, such as Chrome and Google Sheets, are outside this rule.

The repository holds two things:

- **The code.**
- **The development environment:** the instructions, hooks, plugins, skills, and tools an agent needs, and the scripts that check for them and install what is missing.

The development environment treats four parts as swappable, and assumes no one choice of any of them:

| Part | What it is | Examples |
| --- | --- | --- |
| agent | The program that runs a session | Claude Code, opencode, Antigravity |
| LLM | The large language model the agent calls | Claude Opus, DeepSeek, Gemini |
| provider | The service that serves the LLM | Anthropic, DeepInfra, OpenRouter |
| runner | The machine or container the session runs on | A laptop, a GitHub Actions runner, a virtual machine or container provisioned for one session |

- **Write each rule once, in a neutral file.** A vendor's own file, such as a hook entry or a settings file, holds only a pointer to the neutral file.
- **Set up on the runner, from the checkout.** Someone else provisions the runner. A script in the repository then checks it and installs what is missing. No setup lives in one workflow, one vendor's console, or one person's machine.
- **Keep secrets outside, and list them inside.** The repository holds each secret's name and where to set it. The runner supplies the value.
- **Build for the swap before the second choice exists.** A setup with one agent, one LLM, one provider, and one runner is still written so each can change alone, within the combinations vendors offer.
