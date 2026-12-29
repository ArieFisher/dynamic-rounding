# Maintainers

This guide is for whoever merges, releases, and runs sprints. [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md) hold the conventions and setup for every contributor.

## Releasing

By merge time, the bump workflow has already moved each touched package's version, as [How versions move](#how-versions-move) describes.

### How versions move

After each merged pull request outside a sprint, the bump workflow `Bump package versions on merge` (`.github/workflows/bump-version.yml`) runs `scripts/bump-versions.py`. That script reads its package table and bumps each package modified by the pull request, documentation included.

- **Patch or minor:** The bump workflow bumps the patch version by default. When the merged pull request has the `minor` label, the bump workflow bumps the minor version and resets the patch to 0. Add the `minor` label before merging to release a minor version.
- **JavaScript:** The bump workflow also runs the Sheets build and turns the `## [Unreleased]` heading in `js/CHANGELOG.md` into the new version's heading.
- **Claude Code plugin:** The plugin's version file is its manifest, `claude-code-plugin/.claude-plugin/plugin.json`. No build follows its bump; the comment on `claude-code-plugin/.claude-plugin/plugin.json` in `scripts/bump-versions.py` holds the reason.
- **Shared library files:** After a change to a shared library file, the Sheets build rewrites the Sheets library and plugin library. The bump workflow then bumps the extension, the Sheets library, and the plugin.
- **During a sprint:** While a sprint is active, the bump workflow skips the bump. When the sprint ends, the sprint controller starts one bump covering every file changed on `main` since the sprint started. That bump is a minor bump when any pull request merged in that time has the `minor` label.
- **The bump pull request:** The bump workflow opens a pull request titled `chore(version): bump after #NNN`, or `chore(version): bump after sprint <slug>`, using the [bump workflow token](#bump-workflow-token). The bump workflow enables auto-merge so GitHub merges the pull request once required checks pass. Any bump pull request that cannot merge stays open for the product manager.

### Chrome extension

Merging to `main` is the release. Distribution is load-unpacked from the repository; there is no store listing to update.

### JavaScript (Google Sheets)

Update the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4) with the new `js/round_dynamic.js`.

### Python

To publish to PyPI, run these from the repository root:

```bash
rm -rf python/dist python/build python/*.egg-info
```

```bash
python3 -m build python
```

```bash
twine upload python/dist/*
```

### Claude Code plugin

Merging to `main` is the release. The marketplace file at the repository root lists the plugin, and a user installs it from this repository with the line in the README. After each merge, the `Tests` workflow runs the plugin test with the `CLAUDE_CODE_OAUTH_TOKEN` repository secret, which [Sprint setup](#sprint-setup) describes.

An installed copy takes a new version when its user runs `claude plugin update dynamic-rounding` and restarts Claude Code.

### Bump workflow token

The bump workflow opens each version-bump pull request with the `BUMP_PR_TOKEN` repository secret when one is set. GitHub then runs the pull request's checks at once, and the pull request appears as created by the token's owner. Without the secret, the workflow opens the pull request with its own token, and GitHub holds the checks until someone approves them in the Actions tab.

To set the secret:

1. In GitHub, open your account settings (not the repository's), then Developer settings, then Personal access tokens, then Fine-grained tokens, and generate a new token.
2. Set the resource owner to the repository's owner, and under Repository access choose Only select repositories and pick this repository.
3. Under Repository permissions, set Contents and Pull requests to Read and write. GitHub adds Metadata as Read-only on its own. Leave every other permission at No access.
4. Choose an expiration date and generate the token.
5. In this repository, open Settings, then Secrets and variables, then Actions, and add a repository secret named `BUMP_PR_TOKEN` holding the token.

When the token expires, the bump workflow fails at the pull request step. Generate a new token the same way and replace the secret's value.

### Tags

The repository carries tags through `js-v0.2.4`, `py-v0.1.2`, and `v0.1.0`. Releases since the bump automation are untagged; create a tag only when cutting a GitHub Release.

## Merge train

- **CI on other bases:** CI runs only on pull requests based on `main`. To start checks on a pull request based elsewhere, merge `main` into its head branch and push.
- **Merged base branches:** Never delete a merged branch while an open pull request uses that branch as base. GitHub closes the dependent pull request, and the dependent pull request cannot be reopened. Retarget dependent pull requests first.
- **Raced bumps:** When version-bump pull requests race, they hold identical diffs. GitHub merges the first pull request to pass its checks; close the rest with a comment.
- **Version lines:** Never edit version lines or release headings by hand. The bump workflow moves them, as [How versions move](#how-versions-move) describes.
- **Auto-merge:** Never enable auto-merge, except on these pull requests, which merge once checks pass:
  - the version-bump pull request under [How versions move](#how-versions-move);
  - the sprint task, replan, and retrospective pull requests under [Sprints](#sprints), which the sprint workflows and sprint controller merge.
- The product manager makes every other merge decision.

## Sprints

The [design](docs/sprint-plans/0929-autonomous-sprints.md) holds the reasoning for sprints, and the header comment of `scripts/sprint-controller.js` holds the state each pass of the sprint controller reads, which determines what the pass does.

- **Start:** Merge a pull request that adds a sprint folder, written with the sprint-plan skill.
- **Watch:** Read the sprint dashboard, the `Sprint: <slug>` issue, which shows each task's state, its tries, and the agents that ran them. For each sprint session that publishes to a pull request, the sprint session workflow adds a comment there with the session's turns, its duration, and the models and effort it ran on. The `Sprint dashboard history` workflow commits each version of the dashboard's text to the dashboard history, so the sprint can be replayed after it ends.
- **Choose what runs a session:** To choose a task's agent, write `agent` in its task file before the plan merges; the header comment of `scripts/sprint-plan.js` holds the values it takes. To run one sprint's tasks on Claude Code at another effort, write `claude_effort` in its `sprint.md`; the next sprint returns to the agent table's effort. To change an agent's LLM, provider, or effort for every sprint, edit the agent table in `scripts/sprint-controller.js`. The comment on `AGENT_TABLE` in `scripts/sprint-controller.js` holds what `llm` and `providerName` take, and the source of the effort values.
- **Stop:** Add the `sprint-halt` label to the sprint dashboard. Running sessions finish. The sprint controller and the sprint session workflow halt the same way, and post the cause as a comment on the sprint dashboard.
- **Resume:** Remove the `sprint-halt` label. The sprint controller removes it after a usage-limit halt itself, unless the halt comment's last sentence says a person removes it. The backstop pass runs hourly, so that removal comes within an hour of the reset. The sprint controller never ends a stalled halt: fix the cause its comment points to, such as an expired Claude sign-in or an empty DeepInfra balance, first.
- **Protected paths:** The sprint session workflow publishes no session commit that changes a protected path; it opens a plan-change issue instead, and a person makes the change. The list of protected paths in `.github/workflows/sprint-session.yml` holds the paths, and the comment on `PROTECTED` in `.github/workflows/sprint-session.yml` holds the reason.
- **End:** The pass that completes the sprint closes the sprint dashboard with the `sprint-complete` label. The sprint dashboard lists the unchecked manual tests of the task pull requests; nothing waits on them. The pass then starts the retrospective session. Its run opens a pull request that adds the sprint log to the sprint's `sprint.md`, and up to 5 follow-up issues; the sprint controller updates the pull request's branch when it falls behind `main`, and GitHub merges it once its checks pass. When the retrospective session fails or does not start, close its pull request if one is open, then start the `Sprint session` workflow by hand with the mode `retro`, the sprint's plan version, and the branch `docs/<slug>-sprint-log`. The run fails when the sprint's `sprint.md` already holds a sprint log.

### Sprint setup

The `plan-change`, `sprint-halt`, `sprint-complete`, and `sprint-dashboard` labels exist; without `sprint-dashboard`, the sprint controller opens no dashboard and cannot halt the sprint, each pass fails, and the sprint never completes. The workflows read four secrets, set in Settings, then Environments, and the `Tests` workflow reads one of them as a repository secret:

1. Create a GitHub App at https://github.com/settings/apps/new: any name, this repository's address as the homepage, the webhook's Active box cleared, and Read and write on Actions, Contents, Issues, and Pull requests. Leave Workflows at No access, so code run with the App token cannot add or change a workflow file. Install it on this repository alone.
2. Create the `sprint` and `sprint-session` environments, each with Deployment branches and tags set to Selected branches and tags and one rule, `main`. Add each secret below to its environment.
3. `SPRINT_APP_CLIENT_ID`, in `sprint`: the Client ID on the App's settings page.
4. `SPRINT_APP_PRIVATE_KEY`, in `sprint`: the whole text of a private key generated on the App's settings page.
5. `CLAUDE_CODE_OAUTH_TOKEN`, in `sprint-session` and as a repository secret: the output of `claude setup-token`, which bills the Claude Code sessions and the plugin test to the subscription of the person who runs it. The token lasts one year; when it expires, every sprint session on Claude Code fails until the sprint controller opens a stalled halt, and the plugin test fails, until both secrets hold a new one.
6. `DEEPINFRA_API_KEY`, in `sprint-session`: a DeepInfra API key with the inference scope alone, which bills the opencode sessions to the DeepInfra account that made it. The header comment of `scripts/sprint-controller.js` holds which tasks run on opencode.

## Benchmarks

A benchmark runs one skill on a list of files under two runs inputs, several benchmark sessions for each, and compares the results. The comment on `RUNS_EACH` in `scripts/benchmark.js` holds the count of sessions for each runs input and its reason. Start it from the Actions tab: choose the `Benchmark skill` workflow, then Run workflow, on `main`. Its inputs:

- **skill:** a folder name under `.agents/skills/`.
- **files:** the files the skill runs on, separated by spaces.
- **runs_1** and **runs_2:** the two runs inputs, each written `agent, model [, effort]`, as in `Claude Code, opus, high`. The model is the LLM's name as its provider writes it, without the provider: `deepseek-ai/DeepSeek-V4.1-Flash-1214`, not `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214`. The header comment of `scripts/benchmark.js` holds where each session's provider and effort come from, and the comment on `squeeze` in `scripts/benchmark.js` holds how each part is read and which spellings it accepts.
- **skill_branch_1** and **skill_branch_2:** optional. A branch whose copy of the skill the matching runs input's sessions run in place of main's, to compare two versions of one skill. Leave blank for main.
- **compare:** the agent, LLM, and effort of the comparison, written and read as a runs input: `Claude Code, opus, high` by default. The benchmark diagnosis runs on it too.
- **planted_faults:** off by default. On, each session starts from a copy of one file that holds known faults, and the benchmark report shows how many each session fixed. **files** must then hold that one file, the `file` in `.github/benchmark/planted-faults.json`. The header comment of `scripts/planted-faults.js` holds how the score works and its limits. When a later change to the file makes the list stale, the benchmark stops before any session starts and names the entries to update.

The benchmark sessions read the `sprint-session` environment's two keys, so they bill as sprint sessions do, and the comparison and the benchmark diagnosis bill up to 3 replies each, on the agent the compare input holds. The results land on the `persist/benchmark-skill-results` branch, in a folder named by the date, the skill, and the workflow run: its `README.md` holds the inputs, what went wrong, and the benchmark report, `session-N/` each session's instructions, output file, figures, main log, subagent log, changes, test suite results, and planted fault score, if any, and `comparison/` one folder for each reply try, with its figures, the agent's raw output, and the reason it failed, if it did. Read "What went wrong" first: it states the cause of each failure and which results the failure makes unreliable. The benchmark report row in `docs/vocabulary.md` holds what the report shows.

## Changelog

- `js/CHANGELOG.md` is the only changelog, in [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.
- Python has none; PyPI release history and git history serve.
- The Chrome extension and the Claude Code plugin have none.
