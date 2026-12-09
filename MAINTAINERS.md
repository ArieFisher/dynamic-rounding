# Maintainers

[AGENTS.md](AGENTS.md) holds the conventions for every contributor, the test suites, the merge train, and how versions move. [CONTRIBUTING.md](CONTRIBUTING.md) holds this repository's setup and commit checks. This guide holds this repository's release steps, the bump workflow token, and the changelog.

## Releasing

By merge time, the bump workflow has already moved each touched package's version, as [How versions move](AGENTS.md#how-versions-move) describes.

### Chrome extension

Merging to `main` is the release. Distribution is load-unpacked from the repository; there is no store listing to update.

### JavaScript (Google Sheets)

Update the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4) with the new `js/round_dynamic.js`.

### Python

To publish to PyPI:

```bash
cd python
rm -rf dist build *.egg-info
python3 -m build
twine upload dist/*
```

### Claude Code plugin

Merging to `main` is the release. The marketplace file at the repository root lists the plugin, and a user installs it from this repository with the line in the README. Before merging a pull request that touches the plugin, run the two engine commands under [Testing](AGENTS.md#claude-code-plugin) again under the newest Claude Code.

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

## Sprints

A sprint runs unattended from the merge of its plan to the merge of its last task. The [design](docs/sprint-plans/autonomous-sprints.md) holds the reasoning; the header comment of `scripts/sprint-controller.js` holds what each pass of the sprint controller reads and does.

- **Start:** Merge a pull request that adds a sprint folder, written with the sprint-plan skill. One sprint runs at a time; `Repo hygiene` fails a pull request that adds a second.
- **Dashboard:** The `Sprint dashboard: <slug>` issue shows each task's state, start, merge time, and session modes on the sprint's dependency graph, with each task's name linked to its task file, and the sprint's total elapsed time. The header comment of `scripts/sprint-controller.js` holds when it opens, changes, and closes.
- **Merges:** A task or replan pull request merges with no review once its checks pass: the sprint session workflow turns on auto-merge, and the sprint controller merges one that can merge at once. The workflow publishes no session commit that changes a protected path, a file under `.github/` or a script that runs with the sprint secrets; it opens a plan-change issue instead, and a person makes the change. The comment above the list of protected paths in `.github/workflows/sprint-session.yml` holds the reason.
- **Stop:** Open an issue with the `sprint-halt` label. The sprint controller does nothing while one is open, and running sessions finish.
- **Usage limit:** A sprint session that stops on the Claude usage limit opens a `Sprint halted: <slug>` issue holding the limit message; its last sentence holds who closes it. For the 5-hour limit, the sprint controller closes it at its first pass after the reset time the message holds, within an hour of the reset because the backstop pass runs hourly. Past the per-sprint resume cap in the sprint controller's caps, or once the issue holds a comment, the issue stays open: close it after the reset. Close any other usage-limit halt after the limit lifts.
- **Resume:** Close every open `sprint-halt` issue. Closing a `Sprint halted: <slug>` issue, by hand or by the sprint controller after a 5-hour reset, also restarts the counts behind the session and replan caps and each task's attempt count.
- **End:** The sprint controller opens a `Sprint complete: <slug>` issue listing every unchecked manual test of the sprint's task pull requests, and starts the end-of-sprint bump.

### Sprint setup

The `plan-change`, `sprint-halt`, `sprint-complete`, and `sprint-dashboard` labels exist; without `sprint-dashboard`, the sprint controller opens no dashboard, each pass fails, and the sprint never completes. The workflows read three secrets from two environments, set in Settings, then Environments:

1. Create a GitHub App at https://github.com/settings/apps/new: any name, this repository's address as the homepage, the webhook's Active box cleared, and Read and write on Actions, Contents, Issues, and Pull requests. Leave Workflows at No access, so code run with the App token cannot add or change a workflow file. Install it on this repository alone.
2. Create the `sprint` and `sprint-session` environments, each with Deployment branches and tags set to Selected branches and tags and one rule, `main`. Add each secret below to its environment, not to the repository.
3. `SPRINT_APP_CLIENT_ID`, in `sprint`: the Client ID on the App's settings page.
4. `SPRINT_APP_PRIVATE_KEY`, in `sprint`: the whole text of a private key generated on the App's settings page.
5. `CLAUDE_CODE_OAUTH_TOKEN`, in `sprint-session`: the output of `claude setup-token`, which bills sessions to the subscription of the person who runs it. The token lasts one year; when it expires, sessions fail at the start until the secret holds a new one.

## Changelog

- `js/CHANGELOG.md` is the only changelog, in [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.
- Python has none; PyPI release history and git history serve.
- The Chrome extension and the Claude Code plugin have none; each one's version moves with every merged pull request that touches it.
