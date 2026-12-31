---
plan_version: 1
---

# Sprint: markdown as drawn, and line breaks between numbers

## Intent

This sprint fixes the four open defects that the [design limits](../../design.md#what-we-design-for) leave no reason to accept. In three, the plugin reads markdown differently from the way markdown draws it, so a number inside code or a link can round. In the fourth, two numbers on two lines stay as written in one kind of cell and round in another.

Once this sprint ends:

1. Text in brackets followed by "(two words)" is plain text to the plugin, as it is to a reader. A number in a later code span stays as written.
2. A number in a reference link stays as written when the link's definition sits inside a list item or a block quote.
3. A code block that starts after a list marker and a tab is a code block to the plugin. Its numbers stay as written, and the tables after it simplify.
4. "12345" above "98765" is two numbers wherever the two lines sit: a CSV or TSV field, a table cell, or a Google Sheets cell.

## The issues

| Issue | Task |
| --- | --- |
| [#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193) numbers on separate lines of one field | `line-breaks-between-numbers` |
| [#1392](https://github.com/ArieFisher/dynamic-rounding/issues/1392) link target that holds a space, [#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108) definition inside a list item, [#1318](https://github.com/ArieFisher/dynamic-rounding/issues/1318) tab after a list marker | `markdown-as-drawn` |

## Decisions

Each decision is recommended. Merging this plan approves them all. Each one differs from what an issue asks for, or names a cost it does not. They came from trying a prototype on inputs the issues do not list.

- **[#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193) changes Google Sheets and page tables too.** The issue names CSV and TSV fields. The rule that causes the defect sits in the shared core. In Google Sheets, a cell that holds "12345" above "98765" stays as written today and rounds after this sprint. A page cell that holds both lines in one text piece changes the same way.
- **[#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193): digit groups on several lines round in a field and in Google Sheets, as they already do in a table cell.** "4165 5512" above "4165 5513" becomes "4,000 5,500" twice. The cost: two phone numbers written with spaces alone, "44 20 7946 0958" above "44 20 7946 0959", start to round there. "4165 5512" alone in a cell stays as written, as today. Rejected: keep the whole cell when one of its lines reads as an identifier. The same text would then give one result in a table cell and another in a field.
- **[#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193): three lines that together form a phone number stay as written.** "416" above "555" above "1234" in one field stays as today. A phone number that wraps onto a second line would otherwise round. This shape is the one exception to the rule that a line break separates numbers.
- **[#1392](https://github.com/ArieFisher/dynamic-rounding/issues/1392): a link whose target holds an unquoted space loses its protection.** In `[12,345](my report.md)`, 12,345 rounds. Markdown draws that text as plain text, so the reader sees no link.
- **[#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108): the plugin reads a definition at any indentation, and tracks no list item.** The issue recommends tracking the indentation of each list item, which takes more code. The cost of the simpler rule: when a definition line is indented four spaces outside a list, markdown draws it as code, and the plugin still counts it. A number in a matching link then stays as written. No number is wrong.
- **[#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108) covers block quotes too.** The issue states that the plugin already reads a definition inside a block quote. On `main` it does not, and the same change fixes both.
- **[#1318](https://github.com/ArieFisher/dynamic-rounding/issues/1318) is worse than the issue states.** The issue reports only that later tables stay as written. On `main`, a table inside the code block also rounds.

## Design

### Line breaks

The identifier shape for digit groups split by whitespace tests the whole cell, and a line break counts as whitespace there. The number reader already has a pattern for whitespace that leaves out a line break, because a line break never groups digits. The fix has the shape use that pattern. A cell with one line gives today's result.

The phone number shape takes one whitespace character between its groups, and a carriage return with a line feed is two. With the first change alone, a phone number on three such lines would start to round, so the shape takes that pair as one line break.

The input adapters also state whether a cell's digits sit in more than one text piece, so that two such pieces never read as one identifier. In the plugin, only a line break divides text pieces, so the fact changes no result after the fix and comes out of the plugin. The extension keeps it, because a page can divide two pieces with a space. The larger part of [#1212](https://github.com/ArieFisher/dynamic-rounding/issues/1212) is that fact. The issue stays open for the empty values a field still states.

### Markdown

The reference is CommonMark 0.31.2. In scope:

- **Link destination and link title (sections 4.7 and 6.3),** for a target on one line: a destination in angle brackets, or one with no space and no control character; an optional title in double quotes, single quotes, or parentheses; and spaces or tabs around each. A no-break space is an ordinary character of a destination.
- **Link reference definition (section 4.7),** on one line, after any indentation, block quote marks, and list markers.
- **List marker and tab stops (sections 2.2 and 5.2),** for the whitespace between a marker and an opening fence. A tab runs to the next multiple of four columns. Five or more columns after a marker make the text indented code, so no fence opens.

Out of scope, and unchanged: a definition or a target that spans lines, a definition right after a line of prose, a table or a fence inside a block quote, a link inside another link, and an HTML tag as a unit of text.

The definition line and the link target share one pattern for an angle bracket target and one for a title. One walk over a line's start replaces the opening fence pattern, because a pattern cannot count tab stops.

### The chain

Both tasks edit the plugin's test suite, its README, and the vocabulary, so the skill calls for a chain. `line-breaks-between-numbers` runs first, because it changes three platforms and is the riskier one.

The three markdown issues share one source file and one specification, so they are one task. No task file holds an agent, so the sprint controller assigns one to each task.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1305-silent-wrong-numbers/sprint.md`.

Section 20 of the manual test page passes the test page check on `main`.

## Simplicity

Measured on a prototype of all four fixes on `main` at 7ab1e99, run through the suites and headless Chromium, and then discarded.

1. **Altitude.** Each fix sits in the rule that causes the defect. [#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193) could instead be fixed in the plugin's markdown adapter and again in the extension. That would leave Google Sheets different and hold the rule twice.
2. **Size.** The product sources grow by 20 lines, 51 added and 31 removed, before new comments, tests, and generated files:
   - `line-breaks-between-numbers`: 2 lines fewer, for the fact that comes out of the plugin.
   - `markdown-as-drawn`: 22 lines more. The walk that counts tab stops and the reading of a target in its allowed forms take most of them. A session can find a smaller form.
3. **Reuse and duplicates.** The shape for digit groups reuses the number reader's pattern for whitespace with no line break. The definition line and the link target share their patterns for a target and a title, which `main` writes out in one of them alone.
4. **Removals.** The plugin no longer states whether a cell's digits sit in more than one text piece. The opening fence pattern comes out, and so does the separate count of a tab as four columns wherever it stands.
5. **Orphans.** The prototype leaves none. Each task checks again.
6. **Efficiency and bounds.** Times are from one run on one machine, at the design limit of 1,000 characters in a cell.
   - A cell of 90 links with titles took 1.0 ms, against 0.6 ms on `main`.
   - The line break fix adds no pass over a cell's text.
   - The limit of 32 open parentheses in a target stays. The plugin suite's timed cases pass unchanged.
7. **Vocabulary.** The tasks touch "field", "group shape", "identifier shape", "labeled block", "markup range", and "text piece". None needs a new row. "List marker", "code span", "link destination", "link title", and "block quote" are markdown's own terms.
8. **Current behavior.** Each defect reproduces on `main` at 7ab1e99:
   - [#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193): "12345" above "98765" stays as written in a quoted CSV field, in the plugin and in headless Chromium, and in the Sheets library. With a `<br>` tag between the two numbers in a markdown table, both round.
   - [#1392](https://github.com/ArieFisher/dynamic-rounding/issues/1392): ``` [a](b `c) d` 7 `12,345` ``` rounds the number in its last code span, and `[12,345](a b)` stays as written.
   - [#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108): `[12,345][ref]` becomes `[10,000][ref]` when `[ref]: x` sits in a list item indented four spaces, right after a list marker, or in a block quote.
   - [#1318](https://github.com/ArieFisher/dynamic-rounding/issues/1318): with a tab between a dash and the opening fence, a table inside the block rounds, and the table after the block stays as written.
   - With the prototype, all four give the result under "Intent". The Sheets, doc example, and extension suites pass with no change to a test. Seven assertions of the plugin suite fail, and each one reads the fact that comes out of the plugin.

## Dependency graph

```mermaid
flowchart TD
  t_line_breaks_between_numbers["line-breaks-between-numbers"]
  t_markdown_as_drawn["markdown-as-drawn"]
  t_line_breaks_between_numbers --> t_markdown_as_drawn
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 2 of 2 tasks done
> - 44m elapsed
> - 2 tries · 41m agent time

```mermaid
flowchart TD
  t_line_breaks_between_numbers["line-breaks-between-numbers<br/>merged · #1408"]
  t_markdown_as_drawn["markdown-as-drawn<br/>merged · #1410"]
  t_line_breaks_between_numbers --> t_markdown_as_drawn
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_line_breaks_between_numbers,t_markdown_as_drawn done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [line-breaks-between-numbers](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1406-markdown-and-line-breaks/tasks/line-breaks-between-numbers.md) | merged · #1408 | 1 | 11m | Claude Code |
| [markdown-as-drawn](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1406-markdown-and-line-breaks/tasks/markdown-as-drawn.md) | merged · #1410 | 1 | 30m | opencode |
| **Total** | 2 done | 2 | 41m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

## Session lines

- [run line-breaks-between-numbers v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52882792679), published: Sprint session in run mode: 49 turns, 10m, on `claude-opus-5-6` at medium effort.
- [run markdown-as-drawn v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52884444712), published: Sprint session in run mode: 102 turns, 28m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
