---
id: plugin-markdown-ranges
branch_prefix: fix
plan_version: 1
---

## Goal

The plugin's markdown adapter finds a markup range where markdown draws a link or inline code, in four forms it misreads today ([#736](https://github.com/ArieFisher/dynamic-rounding/issues/736)). `sprint.md` holds the decision under "Markdown links and code".

- A backslash-escaped backtick opens no code span.
- A backslash-escaped bracket inside link text stays inside the link.
- A code span inside link text that holds a bracket stays inside the link.
- A reference link, `[text][label]`, `[text][]`, or `[text]`, is a markup range when the reply block defines its label (`[label]: target`), and the definition line itself is no table cell, so it takes no patch.

The pull request closes #736.

## Acceptance tests

- One case table in the plugin suite, one row per form, gives the text the drawing hook returns at the shipped defaults for a markdown table cell: `` \`12,345\` 67,890 `` becomes `` \`10,000\` 70,000 ``; `[a\]12,345](x) 67,890` keeps `12,345` and rounds `67,890`; ``[a `]` 12,345](x) 67,890`` keeps `12,345` and rounds `67,890`; `[12,345][ref] 67,890` in a block that defines `[ref]: x` keeps `12,345` and rounds `67,890`; `[12,345][ref]` in a block that defines no `[ref]` rounds `12,345`.
- The plugin's existing link and code span cases pass unchanged.
- The "markup range" row in `docs/vocabulary.md` and the plugin README's rules state the reference link form.
- `node claude-code-plugin/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
