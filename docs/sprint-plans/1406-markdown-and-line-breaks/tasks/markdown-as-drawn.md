---
id: markdown-as-drawn
branch_prefix: fix
depends_on: [line-breaks-between-numbers]
plan_version: 1
---

## Goal

The plugin reads three markdown forms as markdown draws them: a link's target, a reference definition inside a list item or a block quote, and a code block that opens after a list marker and a tab. A number inside a drawn link or drawn code stays as written, and a number in plain text rounds.

`sprint.md` lists the parts of CommonMark 0.31.2 in scope and out of scope under "Markdown", and the choices under "Decisions". A finding on a part out of scope is no work for this task. The pull request closes [#1392](https://github.com/ArieFisher/dynamic-rounding/issues/1392), [#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108), and [#1318](https://github.com/ArieFisher/dynamic-rounding/issues/1318).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- **Link targets.** One case table in the plugin suite covers a markdown table cell at the shipped defaults.
  - These are links, so 12,345 stays: `[12,345](<a b>)`, `[12,345](a "t 98,765")`, `[12,345](a 't')`, `[12,345](a (t))`, `[12,345](a "x \" y")`, `[12,345]( a )`, `[12,345]()`, `[12,345](a\)b)`, `[12,345](a<br>b)`, and `[12,345](a b)` with a no-break space.
  - These are no links, so 12,345 becomes 10,000: `[12,345](a b)`, `![12,345](a b)`, `[12,345](<a b)`, `[12,345](<a>b)`, `[12,345](a\ b)`, `[12,345](a "t" x)`, `[12,345](a "t)`, `[12,345]("two words")`, and `[12,345](a(b c))`.
  - ``` [a](b `c) d` 7 `12,345` ``` stays unchanged. In ``` [a](b "c`d") `12,345` 98,765 ```, 98,765 alone becomes 100,000.
- **Definitions.** One case table gives the result of a cell `[12,345][ref]` for a definition elsewhere in the reply block.
  - 12,345 stays when `[ref]: x` sits right after "- ", "-" and a tab, "> ", or "> - ". It stays when the line is a continuation of a list item, indented four spaces under "- item", five under "10. a", and six under a nested item.
  - 12,345 stays for `[ref]: x` indented four spaces outside a list, the cost `sprint.md` names.
  - 12,345 becomes 10,000 when the line is `- [ref]: a b`, `-[ref]: x`, or `[ref]: <a`, and when `- [ref]: x` sits inside a fenced code block.
- **Fences.** For each list marker start below, a `text` block that holds a markdown table stays as written, and the same table after the block simplifies: a dash and a tab, a dash with a space and a tab, a dash with a tab and a space, "1." and a tab, "10." and a tab, "100." and a tab, two spaces before a dash and a tab, two dashes each with a tab, and "- -" and a tab.
- After each of those starts, a `tsv` block whose row has an empty first field simplifies its numbers, and the tab of the empty field stays.
- A dash with two tabs, and a dash with three spaces and a tab, each put the fence five or more columns after the marker. Both give the result of `main`.
- Every existing case for links, reference links, code spans, and fences passes unchanged, the timed ones included.
- The "markup range" row of `docs/vocabulary.md` states the forms of a target and where a definition can sit. The comments on the target, the definition line, and the fence state the new rules.
