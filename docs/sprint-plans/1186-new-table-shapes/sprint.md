---
plan_version: 1
---

# Sprint: new table shapes

## Intent

Three shapes of table read wrongly, or not at all, on `main`:

- **A stacked table.** Wikipedia draws its table of film franchises as one outer table that holds a separate table for the header and one for each franchise. Each inner table registers alone, so the page shows one table pillbox per franchise, and each franchise row is the first row of its own table and stays as written.
- **A label-and-value column.** Google Finance draws its key figures as columns of rows, each a label at the left edge and a value at the right edge. A right-click on one finds no table.
- **Delimited text.** CSV and TSV text in a preformatted block or in a model's reply holds rows and cells, and no platform reads them.

Once this sprint ends:

1. A stacked table registers once, and a press on its one table pillbox simplifies every row below the header.
2. A right-click on a label-and-value column of four or more rows registers the column.
3. A right-click on a preformatted block of CSV or TSV registers the block, and a toggle simplifies its numbers and dates in place.
4. The toggle command simplifies each fenced code block labeled `csv` or `tsv`.

## Before this sprint

**This plan merges after one pull request that a person's session makes, from the branch `feature/delimited-reader`.** The plugin reads shared code only through the plugin library, and the Sheets build's script holds the list of shared files and the names the plugin library exports. That script is a protected path, so a sprint session cannot publish a change to it. The pull request adds, with no visible change:

- `chrome-extension/core/delimited.js`, listed in the Sheets build and in the extension's manifest. It holds `readDelimitedText(text, delimiter)`, which returns `null` or `{ delimiter, rows }`. `rows` holds one list per row, and each field is `{ start, end, isQuoted }`: positions in `text`, with a quoted field's outer quotes left out. With no `delimiter`, the function reads the text as tab-separated when tabs divide it into even rows, and as comma-separated otherwise.
- The name `readDelimitedText` on the plugin library's export line.
- The vocabulary rows for "delimited text", "delimited block", and "field".

The reader's rules, each checked on a prototype:

| Text | Result |
| --- | --- |
| rows ending in a line feed, or in a carriage return and a line feed | the line end belongs to no field |
| blank lines before the first row or after the last | no extra row |
| `a,"1,234"` | the quoted field is `1,234` |
| `a,"say ""9"""` | a doubled quote does not close the field |
| a line break inside quotes | part of the field |
| `5" pipe,1200` | a quote inside a field is a plain character |
| rows with different field counts, a blank line between rows, or one field per row | `null` |

## Out of this sprint

- Years in brackets. The product manager left them out on 2026-12-21, so "The Revenge (2026)" still becomes "The Revenge (2,000)" in a franchise's film rows, as on `main`.
- Semicolon and pipe delimiters, and any new setting.
- Sheets and Python. Their results do not change.
- `.csv` and `.tsv` files that the browser downloads. "Decisions" holds the reason.

## Decisions

The product manager's choices on 2026-12-21:

- **Tables without headers merge.** Separate tables of the same width, stacked in one layout table, share one table pillbox.
- **The first-row switch stays off by default,** so the top value of each label-and-value column stays as written.
- **The minimum count of children is four, for every unmarked grid.** Four-row grids and groups of four price cards connect on a right-click. A panel of four columns side by side connects as one table, as a panel of five does on `main`.
- **A right-click also connects other lists of that shape,** such as mail folders with counts at the right edge.
- **CSV:** an unquoted number takes no group marks, a quoted number takes them, and no spaces are added.
- **TSV:** when a value gets shorter, spaces after it keep the field at its original length. When a value gets longer, it takes group marks unless they would move the next column. If they would, it shows none. A value that has no room even then moves the column: `9999999` becomes `10000000`.
- **Raw files:** the extension covers only a file the browser opens as plain text. In Chromium 159, a file sent as `text/csv` or `text/tab-separated-values`, or opened from disk with a `.csv` or `.tsv` name, downloads, and no content script runs. A file sent as `text/plain` opens, and one does.
- **Page text:** only a `<pre>` element qualifies as a delimited block, because ordinary sentences can also hold matching counts of commas.
- **Tab width:** the extension reads the block's own tab width, and the plugin uses 8.
- **Cells of a delimited block show no hover text,** and text copied while the block is on holds the simplified numbers and the added spaces.

Recommended, and approved by merging this plan:

- **A stacked table and its inner tables never both hold a table pillbox,** also when the page adds or removes inner tables after load. On the prototype, an inner table that registered alone kept its table pillbox after a second inner table arrived and the outer table registered.
- **The last field of a TSV row takes no added spaces,** because no column follows it.
- **Text the page adds to a delimited block that is on joins the originals.** On the prototype without this rule, a line added to the block garbled its text, and the originals were lost.
- **A `<code>` element around a delimited block is no markup range for its fields.** Pages commonly write a code block as `<pre><code>`, and a markup range keeps every number inside it, so no such block would change.
- **The plugin leaves a labeled block with no closing fence as written.** While a reply is still arriving, a half-written row makes the rows uneven, so the block could switch between simplified and original as each row fills in.
- **The test page check learns the right-click.** The check presses only table pillboxes present at load, so no section reached by a right-click has an automated check. The task `label-value-column` adds one, and `delimited-extension` uses it.

One consequence to know: in a preformatted block of code, lines that each hold the same count of commas, such as `foo(1234, 2);` above `bar(5678, 3);`, read as delimited text. A right-click there registers the block. Nothing changes until the user toggles it.

## Order

`stacked-table`, `label-value-column`, and `delimited-extension` all edit table detection, its tests, the vocabulary, and the manual test page, so they run in a chain. The stacked table comes first because it changes the row list every layer reads. `delimited-format` edits the core and runs beside `stacked-table`. `label-value-column` waits for `delimited-format` as well, because both rebuild the plugin library. `delimited-plugin` waits for `delimited-extension`, because both edit the vocabulary, the design document, and the capability map.

The task names also set the agents, because the sprint controller assigns the agents in turn by task id: `delimited-extension`, `delimited-plugin`, and `stacked-table` run on Claude Code, and `delimited-format` and `label-value-column` run on opencode.

## Acceptance tests for every task

Each task file points here:

- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- The change edits no protected path. `scripts/build-sheets.js` is one; running it is allowed.

## Design

### stacked-table: the adapters join the rows

A table is a stacked table when all of these hold:

- It has two or more rows. Every row holds one cell, and that cell holds only a table: one element, native table or grid, and no other text.
- The first rows of the inner tables have the same count of cells, two or more.
- No inner table below the top one opens with a header row, as the shape fingerprint reads a header row.

The root cause is that each adapter reads its own element's rows alone, and every layer above trusts that list. The fix joins the rows at that point: each adapter returns the inner tables' rows, in order, when its element is a stacked table. Detection, the first-row exclusion, the max magnitude, the restore, and the table pillbox then follow with no change of their own. Each inner table counts its own grid columns before the join, so a merged cell in one never reaches into the next. The nomination step skips an inner table of a stacked table. The rule reads one level: an outer table whose rows hold stacked tables has first rows of one cell, so it does not qualify, and each stacked table inside it registers.

**The scan must not read a stack once per inner table.** The prototype asked, for each inner table, whether the table around it is a stacked table, and read the whole stack each time. The first table pillbox appeared after about 1.4 seconds for 100 inner tables, 2.6 for 400, and 7.5 for 1,000, browser start included.

Rejected: simplify first rows by default. It would round year headers and leave one table pillbox per franchise.

### label-value-column: a second way to line up

The geometry probe rejects the Google Finance columns in two places. It requires at least 80% of the sampled first cells to share a width, and labels differ in width. It requires five children, and one column holds four.

When the first cells of a row-first grid differ in width, the probe also compares row edges. The step passes when at least 80% of the sampled rows share the same left edge and the same right edge, and each row's last cell sits to the right of its first. The comparison reads at most the existing sample of 10 rows and uses the existing 80% setting. A style probe that reads no boxes gives no match.

Rejected: an exception to the minimum for this shape alone. One minimum for every unmarked grid is simpler, and the product manager accepted its consequences.

### delimited-format: the table step fits patches to the delimiter

A classified cell from delimited text carries `delimited: { delimiter, isQuoted }` and its `rowIndex`. After the table step builds each cell's patches, a function in `chrome-extension/core/delimited.js` fits them to the delimiter under the CSV and TSV rules in "Decisions". It reads `tabWidth` from the settings the caller passes, 8 when there is none. The spaces after a shorter TSV value are one more patch, at the end of the field, with nothing to replace. Both callers then apply plain patches, and the plugin library needs no new export.

The function counts one column per character, so a character the browser draws two columns wide can still move a column. That is a known limit.

Rejected: a second write-back for delimited text. The marks depend on the other fields of the row, which the write-back never sees.

### delimited-extension: one record for the block

A delimited block is one element with no cell elements, and the application model stores originals, sorts rewritten cells, and restores by cell element. A third adapter lists the fields as cells, each with its text and its place in the block, and the pass classifies each one alone. The write then gathers every field's patches and writes them once, through the block's own cell object, so the block holds one record. On and off, the restore, and a page that rewrites the whole text work through the existing record. The design rule that every write is a patch inside one text piece holds, so the block keeps its nodes, and a value that syntax coloring splits across elements stays as written.

Text the page appends to a text piece needs its own rule: when a piece starts with its written text and goes on, its original is the stored original followed by the added text. The prototype confirmed four cases, each with the originals whole after a toggle off: a whole line added to the text node, a line that arrives in parts, a new text node, and a page that rewrites the whole text. In the second case, the uneven row made the block unregister with its originals restored, as a table whose shape changed does on `main`.

The prototype did not cover the range highlight, the sidebar, or the capture on a delimited block.

Rejected: wrap each field in an element of its own. The extension never adds or replaces a node, because a page's own code can hold references to the nodes it drew.

### delimited-plugin: the walk already finds the fences

The markdown adapter's walk passes over each fenced code block. The task keeps the ones whose label's first word is `csv` or `tsv`, in any case, and lists their fields as cells. The text table step takes them beside the markdown tables' cells.

No documentation was found that states how the terminal draws a tab, so the tab width of 8 is an assumption. The task's manual test checks it.

## Simplicity

Line counts come from prototypes of all three plans on `main` at `c1f3828`, before tests and documents.

1. **Altitude.** Each change sits where the shape enters: the adapters' row list, the geometry probe's alignment step, the table step's patches, and one new input adapter per platform. No change names a site.
2. **Size.** `stacked-table` adds 50 lines and removes 1. `label-value-column` adds 22 and removes 5. The reader and `delimited-format` add about 65 together. `delimited-extension` adds about 75, with the range highlight and the capture still to come. `delimited-plugin` adds about 25. Each addition serves a rule under "Decisions".
3. **Reuse and duplicates.** Every task reuses the classification ladder, the table step, and the restore. `stacked-table` reuses the shape fingerprint's header row test. `label-value-column` uses one agreement function for widths and edges. Both delimited tasks use one reader and one set of format rules.
4. **Removals.** No setting, topic, or switch is added.
5. **Orphans.** None. The prototypes left no function without a caller.
6. **Efficiency and bounds.** `stacked-table` must keep the scan in step with the count of inner tables, as its design states. `label-value-column` reads at most 10 rows, and only when widths differ. On the prototype, a block of 10,000 rows and 50,000 fields took about 1 second for a right-click and 2 seconds for a press. The re-apply observer's cell cap counts fields, so a page that keeps adding to a large block starts no unbounded pass. The reader stops at the first uneven row, so a right-click on ordinary code costs little.
7. **Vocabulary.** New rows: "stacked table" and "inner table" in `stacked-table`, "label-and-value column" in `label-value-column`, and "delimited text", "delimited block", and "field" in the pull request before the sprint. Rows that change: "geometry probe", "delimited block", "hover text", "markup range", and "markdown table".
8. **Current behavior.** Run on `main` at `c1f3828`, where the build check and these suites pass: 6,307 extension, 113 plugin, 916 Sheets, and 92 doc-example checks.
   - A four-franchise model of the Wikipedia table, in headless Chromium, shows 4 table pillboxes, and each franchise row stays as written after a press. With the prototype it shows 1, ₹3,292.98 becomes ₹3,250, ₹1,602 becomes ₹1,500, and a second press restores every value. The real page was not reachable.
   - A model of the three Google Finance columns finds no table on a right-click. With the prototype, each column registers and simplifies. Three rows, badges beside labels, and a menu with no numbers find no table. The real page was not reachable.
   - Right-clicking 2,550 text elements on the manual test page gives the same tables on `main` and on the stacked table prototype. The label-and-value prototype changes section 18 alone.
   - The plugin's text table step turns the CSV row `c,1234567,2024-05-17` into `c,1,000,000,2024`, five fields in place of three. On `main` a labeled block stays as written, because the markdown adapter skips every fenced code block.
   - The manual test page shows 106 table pillboxes on `main`, and 106 with each of the first two prototypes.
   - With every prototype joined, 6,304 extension checks pass and 3 fail: two hold the minimum of five, and one holds the list of core folder files.

## Dependency graph

```mermaid
flowchart TD
  t_delimited_extension["delimited-extension"]
  t_delimited_format["delimited-format"]
  t_delimited_plugin["delimited-plugin"]
  t_label_value_column["label-value-column"]
  t_stacked_table["stacked-table"]
  t_label_value_column --> t_delimited_extension
  t_delimited_extension --> t_delimited_plugin
  t_delimited_format --> t_label_value_column
  t_stacked_table --> t_label_value_column
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 5 of 5 tasks done
> - 1h 40m elapsed
> - 5 tries · 1h 58m agent time

```mermaid
flowchart TD
  t_delimited_extension["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1186-new-table-shapes/tasks/delimited-extension.md'>delimited-extension</a><br/>merged · #1192"]
  t_delimited_format["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1186-new-table-shapes/tasks/delimited-format.md'>delimited-format</a><br/>merged · #1189"]
  t_delimited_plugin["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1186-new-table-shapes/tasks/delimited-plugin.md'>delimited-plugin</a><br/>merged · #1196"]
  t_label_value_column["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1186-new-table-shapes/tasks/label-value-column.md'>label-value-column</a><br/>merged · #1191"]
  t_stacked_table["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1186-new-table-shapes/tasks/stacked-table.md'>stacked-table</a><br/>merged · #1190"]
  t_label_value_column --> t_delimited_extension
  t_delimited_extension --> t_delimited_plugin
  t_delimited_format --> t_label_value_column
  t_stacked_table --> t_label_value_column
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_delimited_extension,t_delimited_format,t_delimited_plugin,t_label_value_column,t_stacked_table done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| delimited-format | merged · #1189 | 1 | 25m | opencode |
| stacked-table | merged · #1190 | 1 | 25m | Claude Code |
| label-value-column | merged · #1191 | 1 | 22m | opencode |
| delimited-extension | merged · #1192 | 1 | 36m | Claude Code |
| delimited-plugin | merged · #1196 | 1 | 8m | Claude Code |
| **Total** | 5 done | 5 | 1h 58m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

### Manual tests

- [ ] Run the plugin test prompt in `claude-code-plugin/README.md` in a terminal, and compare both code blocks with the expected text. In the `tsv` block, every column starts where it starts with the plugin off. (#1196)
- [ ] On the manual test page, section 20: follow the tester's notes to apply a range expression from the sidebar. The pulse covers those fields alone, not the whole block. (#1192)
- [ ] On a Google Finance quote page, a right-click on each column of key figures shows a table pillbox, and a press simplifies the column. (#1191)
- [ ] On the Wikipedia page with the film franchises table, one table pillbox shows, and a press simplifies every franchise row, with a franchise collapsed and expanded. (#1190)

## Session lines

- [run delimited-format v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50936383842), published: Sprint session in run mode: 92 turns, 23m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run stacked-table v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50936386480), published: Sprint session in run mode: 54 turns, 24m, on `claude-opus-5-6` at medium effort.
- [run label-value-column v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50940926626), published: Sprint session in run mode: 110 turns, 21m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run delimited-extension v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50944809024), published: Sprint session in run mode: 168 turns, 34m, on `claude-opus-5-6` at medium effort.
- [run delimited-plugin v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50950620278), published: Sprint session in run mode: 38 turns, 7m, on `claude-opus-5-6` at medium effort.

## Improvements

Read from the sprint dashboard, the run records, and each session's output folder. Every task merged on its first try, with no retry, conflict session, replan, or halt. No improvement below would have saved a try. The first could have saved agent time (estimate), and the other two save work after the sprint. The run records do not show how much time each review round took, so no saving is given in minutes.

1. **Compare a new table shape with every existing rule that reads tables, in the plan.** In the two longest Claude Code sessions, the reviews found cases where the new shape met a rule the plan does not name.
   - `stacked-table` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50936386480), 25 minutes): the plan gives three conditions for a stacked table and mentions neither exclude rules nor accessibility artifacts. The independent reviewer showed that stacked month calendars would round their day numbers, so the session added a fourth condition. The reviewer also found two bugs and a pending table that stayed watched.
   - `delimited-extension` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50944809024), 36 minutes and 168 turns, the most in the sprint): the plan lists four page edits for the restore. The cleanup review and the independent reviewer then found more restore bugs, on blocks with colored values and on blocks the page edits while simplified. The plan also states that its prototype did not cover the range highlight, the sidebar, or the capture.

   The change: when a task adds a table shape or a table kind, the sprint-plan skill has the plan list each existing rule that reads or writes a table, with the result for the new shape and an acceptance test where the two meet. The follow-up issue lists the rules.
2. **Name the edges of an outside specification in the task file.** [#1118](https://github.com/ArieFisher/dynamic-rounding/issues/1118) already holds this change, and this sprint adds two cases. The plan's table of reader rules covers quotes, line ends, and blank lines in CSV, but not a space before an opening quote. On `main`, a `csv` block with the rows `A, "4,236,000"` and `B, "5,236,111"` now shows `B, "5,250,100"`, a wrong number ([#1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194)). The plan also has the plugin read fenced code blocks, but does not say which of markdown's fence forms are in scope. A fence after a list marker is missed, and the markdown table after it stays as written ([#1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195)). Both results come from a run of the plugin's code on `main`.
3. **Give a run session the open follow-up issues.** `AGENTS.md` has a session search the open issues before it files one. A run session holds no GitHub credential, and the workflow writes `follow-up-issues.json` for a retrospective session alone. The `delimited-plugin` session ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50950620278)) wrote three follow-up issues and stated that it searched for no match. None of the three repeats an open follow-up issue, so the gap cost nothing this time. The change: the workflow writes the same file for a run session, and the sprint-session skill has the session read it before it writes a follow-up issue.
