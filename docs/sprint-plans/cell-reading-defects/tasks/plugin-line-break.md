---
id: plugin-line-break
branch_prefix: fix
depends_on: [stacked-years]
area: cell-reading
plan_version: 1
---

## Goal

In the plugin, a `<br>` tag in a markdown table cell is a line break between two text pieces, so years stacked in one cell stay as written: `2024<br>2025` shows `2,000<br>2,000` today. This is the plugin's part of [#620](https://github.com/ArieFisher/dynamic-rounding/issues/620), which the `stacked-years` task closes for the extension.

`sprint.md` holds the two decisions and the design:

- The markdown adapter presents each `<br>` tag (`<br>`, `<br/>`, `<br />`, in any case) outside a markup range as a line break of the tag's own length in the cell's classified text, so every position still counts in the reply block's text. The date reader and the rest of the core do not change.
- The markdown adapter states, for each cell, whether its digits sit in more than one text piece, the fact the extension reads from its record of a cell's text pieces. Each number in its own text piece then rounds as today.
- A value whose characters sit across a tag is a split value and stays as written: the text table step drops each stretch that overlaps a tag. The text table step holds its own test; do not move the extension's placement step into the shared library files.
- The rule reads the reply block's markdown text. How a surface draws the tag is no part of it.

The change is the markdown adapter, the text table step, the plugin's suite, the plugin test prompt and the "What simplifies" list in `claude-code-plugin/README.md`, and the markdown table, text piece, and classified text rows of `docs/vocabulary.md`.

## Acceptance tests

- One case table in the plugin suite's adapter tests presents a cell holding `2024<br>2025`, `2024<br/>2025`, and `2024<BR />2025` with a line break in place of each tag, a text of the cell's own length, and the cell's start unchanged; a `<br>` tag inside a code span or a link stays in the text as written.
- One case table in the plugin suite's text table step tests, on `main` plus `stacked-years`, holds:
  - `2024<br>2025`, `2024<br/>2025`, and `2024<BR />2025` stay as written, which fails before this task;
  - `June 21,<br>2020` stays as written, which fails before this task with `June 20,<br>2,000`;
  - `125<br>126` becomes `150<br>150`, `Units<br>2020` becomes `Units<br>2,000`, `2024<br>2100` becomes `2,000<br>2,000`, and `$1,234<br>Jun 2020` becomes `$1,000<br>2020`, each as before this task;
  - a code span holding `2024<br>2025` stays as written, as before this task.
- A cell of 5,000 years, each after a `<br>` tag, stays as written in under one second.
- The table of the plugin test prompt in `claude-code-plugin/README.md` holds one cell of two years with a `<br>` tag between them, the written text under it holds the same cell unchanged, and the README test in the plugin suite passes.
- `claude-code-plugin/README.md` states the rule in its "What simplifies" list, and the classified text row of `docs/vocabulary.md` states that the plugin's classified text holds a line break in place of each `<br>` tag.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
