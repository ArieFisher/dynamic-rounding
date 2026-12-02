# Maintainers

This guide holds the rules for whoever merges and releases: the merge train, how versions move, the release steps, and the changelog. [CONTRIBUTING.md](CONTRIBUTING.md) holds the conventions for every contributor, the test suites, setup, and commit checks, and [AGENTS.md](AGENTS.md) holds the rules for agents only. In these guides, "I" and "me" stand for the repository owner.

## Merge train

- CI runs only on pull requests based on `main`. To start the checks on one based elsewhere, merge `main` into its head branch and push.
- Never delete a merged branch while an open pull request uses it as base: GitHub closes the dependent, and it cannot be reopened. Retarget dependents first.
- Raced version-bump pull requests carry identical diffs. Merge the oldest and close the rest with a comment.
- Never enable auto-merge. I own every merge decision.

## How versions move

After each merged pull request, the `Bump package versions on merge` workflow (`.github/workflows/bump-version.yml`) reads the package table in `scripts/bump-versions.py` and bumps each package the pull request touched, documentation included. Never edit version lines or release headings by hand.

- **Patch or minor:** The workflow bumps the patch version, or the minor version with the patch reset to 0 when the merged pull request carries the `minor` label. To release a minor version, add the label before merging.
- **JavaScript:** The workflow also runs the Sheets build and turns the `## [Unreleased]` heading in `js/CHANGELOG.md` into the new version's heading.
- **Claude Code plugin:** The plugin's version file is its manifest, `claude-code-plugin/.claude-plugin/plugin.json`. No build follows its bump; the comment on the plugin row of the package table holds the reason.
- **Shared library files:** A change to a shared library file touches the Sheets library and the plugin library through the rebuild, so it bumps the extension, the Sheets library, and the plugin.
- **The bump pull request:** The workflow opens a pull request titled `chore(version): bump after #NNN` with the [bump workflow token](#bump-workflow-token), waits for the required checks, merges it, and deletes the bump branch.

### Bump workflow token

The bump workflow opens each version-bump pull request with the `BUMP_PR_TOKEN` repository secret when one is set. GitHub then runs the pull request's checks at once, and the pull request appears as created by the token's owner. Without the secret, the workflow opens the pull request with its own token, and GitHub can hold the checks until someone approves them in the Actions tab.

To set the secret:

1. In GitHub, open your account settings (not the repository's), then Developer settings, then Personal access tokens, then Fine-grained tokens, and generate a new token.
2. Set the resource owner to the repository's owner, and under Repository access choose Only select repositories and pick this repository.
3. Under Repository permissions, set Contents and Pull requests to Read and write. GitHub adds Metadata as Read-only on its own. Leave every other permission at No access.
4. Choose an expiration date and generate the token.
5. In this repository, open Settings, then Secrets and variables, then Actions, and add a repository secret named `BUMP_PR_TOKEN` holding the token.

When the token expires, the bump workflow fails at the pull request step. Generate a new token the same way and replace the secret's value.

## Releasing

By merge time, the bump workflow has already moved each touched package's version, as [How versions move](#how-versions-move) describes.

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

Merging to `main` is the release. The marketplace file at the repository root lists the plugin, and a user installs it from this repository with the line in the README. Before merging a pull request that touches the plugin, run the two engine commands under [Testing](CONTRIBUTING.md#claude-code-plugin) again under the newest Claude Code.

An installed copy takes a new version when its user runs `claude plugin update dynamic-rounding` and restarts Claude Code.

### Tags

The repository carries tags through `js-v0.2.4`, `py-v0.1.2`, and `v0.1.0`. Releases since the bump automation are untagged; create a tag only when cutting a GitHub Release.

## Changelog

- `js/CHANGELOG.md` is the only changelog, in [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.
- Python has none; PyPI release history and git history serve.
- The Chrome extension and the Claude Code plugin have none; each one's version moves with every merged pull request that touches it.
