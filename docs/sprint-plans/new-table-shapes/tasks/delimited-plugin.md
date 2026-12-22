---
id: delimited-plugin
branch_prefix: feature
depends_on: [delimited-extension]
plan_version: 1
---

## Goal

While the plugin is on, each fenced code block in a reply block whose label's first word is `csv` or `tsv`, in any case, shows simplified numbers and dates. Every other fenced code block stays as written, and so does a labeled block with uneven rows or with no closing fence.

`sprint.md` holds the rules under "Decisions" and the design under "delimited-plugin". The markdown adapter lists the fields as cells, and the text table step takes them beside the markdown tables' cells. The plugin uses a tab width of 8.

## Acceptance tests

- One case table in the plugin suite gives a reply block and its expected text: a `csv` block, a `tsv` block, a `CSV` label, a label with words after it, a fence of tildes, a quoted field that holds a line break, and a markdown table above a `csv` block, each table with its own max magnitude. The labeled cases fail on `main`.
- A second case table holds the blocks that stay as written: no label, a `json` label over comma-separated numbers, uneven rows, one field per row, and a labeled block with no closing fence.
- A `csv` label reads commas alone, and a `tsv` label reads tabs alone.
- A link or a backtick inside a labeled block is plain text, because markdown draws neither there.
- The engine test, `claude-code-plugin/hooks/register.test.tsx`, holds a reply block with a `csv` block and expects its simplified text on every surface. `claude plugin validate --strict claude-code-plugin` passes.
- The plugin test prompt in `claude-code-plugin/README.md` makes the model write a `csv` block and a `tsv` block, with the expected text under the prompt. The README's Use section, its list of what simplifies, and its known limits state the new rule.
- The "delimited block" and "markdown table" rows of `docs/vocabulary.md`, `docs/design.md`, and `docs/capability-map.md` state that the plugin reads labeled blocks.
- The tests under "Acceptance tests for every task" in `sprint.md` pass.

The pull request lists one manual test: the plugin test prompt in a terminal session. The TSV columns must stay aligned, which also checks that the terminal draws a tab at a width of 8.
