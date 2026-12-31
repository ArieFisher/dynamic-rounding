---
plan_version: 1
---

# Sprint: postal addresses and adding judgement to first row simplification

## Intent

This sprint acts on two sidebar submits of 2026-12-31.

Once this sprint ends:

1. A table whose first row holds an amount or a percentage simplifies that row under the defaults. On a receipt, "Subtotal $14.00" rounds like the rows below it. On a quote page, "Dividend 0.34%" does too.
2. A postal address stays as written. "742 maple road" above "60614 Springfield" keeps both numbers, and the other numbers in the table round.

## The submits

| Remarks | Task |
| --- | --- |
| "if the first row contains a currency then by default 'first column' should be enabled" | `first-row-values` |
| "Addresses should not simplify." | `postal-addresses` |

The product manager added percentages to the first task while this plan was in review.

## Decisions

Each decision is recommended. Merging this plan approves them all.

### The first row

- **The plan turns on the first-row switch, not the first-column switch.** The remarks name the first column. In the capture, the first column holds labels alone, and the one amount left as written sits in the first row. The first-row exclusion holds that amount, so the first-column switch would change nothing in that table.
- **Only a cell that is an amount or a percentage from end to end counts.** "$14.00", "1,234 USD", "$4.91tn", and "0.34%" count. "in $1,000s", "Basic $9.99", "Under $50", and "Top 10% of users" do not. With a looser rule, the column title "in $1,000s" turned the switch on, and the title "Dec 31, 2024" beside it became "2024".
- **The count of columns and the text of the first column play no part.** A table of trials can hold a label and any count of results in each row, and its labels can hold numbers ("2026 Results:"). The first-column exclusion keeps the labels as written.
- **A date alone never turns the switch on.** "Ex dividend date" beside "Nov 9, 2026" stays as written. When an amount or a percentage in the same row turns the switch on, the row's dates and counts simplify too: "Dec 31, 2024" becomes "2024", and "1,234 seats" becomes "1,000 seats".
- **A column title that is an amount or a percentage rounds.** With "$1,250" and "$4,999" as titles, the reader sees "$1,500" and "$5,000". Of 18 common percentage titles from "1%" to "100%", three change: "97.5%", "99%", and "99.9%". "99%" becomes "100%". A title such as "2024 USD" reads as an amount too and becomes "2,000 USD". The first-row switch in the sidebar turns the rule's result off for that table.
- **No rule separates such a title from a value.** "Try 1:" beside "15%" and "17%" holds results, and "Test" beside "90%" and "95%" holds titles, in tables of the same shape. Rejected: count only a table of two columns with labels in the first. It leaves out the table of trials.
- **The first row joins the dataset.** It can change the max magnitude and the starting lens. At the finer lens, "$12.00" shows "$13".
- **The plugin follows the same rule.** It has no switch, so a reader there can only turn the whole plugin off. Google Sheets already rounds the first row.
- **A first row of plain numbers stays as written, as today.** "Open 337.91" above "High 338.49" keeps its top value. A year or a count in a title looks the same as a plain value. Rejected: turn the switch on for each table with no header row. Many pages mark no header row, so their titles would round.

### Postal addresses

- **The rule reads English street words, postal codes, and the lines of an address.** Four forms count:
  1. A street line: a street number, one to four words, and a street word such as "Street", "Rd", or "Ave", in any case. A unit number after it ("Apt 1205") and the US ZIP code after it belong to the address.
  2. A PO box, or a US state code after a comma with a ZIP code after it (", IL 62704").
  3. A street number before a postal code, with no other number but a unit number between them: "1255 Broadway, New York, NY 10001". The postal code is a state code with a ZIP code, or a Canadian or UK postal code in capitals.
  4. A street number and two or more words on one line, with a line right below it that opens with a five-digit number and a capitalized word: "742 maple hill" above "60614 Springfield".
- **No form reads a heading.** The product manager holds every rule that reads a heading for later work. "Shipping address" plays no part, in the same cell or in another one.
- **The fourth form comes from the capture.** The capture holds its words as redacted text, so it holds no street word to read. The fourth form keeps both numbers of that cell, from the digits and the shape of the lines alone.
- **Some counts stay as written.** "1250 cars per lane" and "12345 units this way" read as street lines. In "Sold 1250 units in Springfield, IL 62704", 1250 reads as a street number. In "1250 units sold" above "12345 Views", both counts stay. A comma or a currency sign prevents it: "1,250 people on the road" and "$1250 per court" round. The design document already chooses this side: when a reading is in doubt, the text stays as written.
- **Some addresses still round.** These do: a street with no street word and no postal code ("1255 Broadway"), one word above a ZIP code ("1255 Broadway" above "10001 New York"), an address in another language on one line ("125 rue de Rivoli, 75001 Paris"), a four-digit postal code ("Sydney NSW 2015"), and a ZIP code alone in a cell ("90210"). By its text alone, a ZIP code cannot be told from a count.
- **The rule reaches every platform that reads text cells:** the extension, the plugin, and Google Sheets. The rule sits in the shared core.

## Design

### The first-row value

The lens choice already runs once for each registry entry, at the table's first activation, and sets where the table settings start. Whether the first row holds a first-row value, an amount or a percentage from end to end, is a second answer from the same moment. It comes first, because the lens choice reads the dataset, and the first row joins the dataset when the switch is on.

One function in the core answers the question from the first row's classified cells, read with the first-row switch on. The extension and the plugin both call it. A cell in the first column does not count while the first-column switch is off, because the exclusion would still hold it.

The answer never runs again for the same registry entry. A user who turns the switch off keeps it off, and a table whose shape changes keeps its settings.

When a stacked table ends, its first inner table takes the stacked table's settings. When the stacked table's first row holds a first-row value, the first inner table therefore has the switch on. Eight assertions of the extension suite expect it off for a stack that opens with an amount, and they change with this rule.

### The postal address

The new shape joins the one list of identifier shapes, so every platform reads it. A date inside a postal address stays as written too, by the path that a network address takes today.

The vocabulary's "address" is a network address. The new term is "postal address", and the row for "address" says which of the two it means.

### The chain

Both tasks edit the vocabulary, the design document, the manual test page, the plugin's tests, and the generated libraries, so the skill calls for a chain. `postal-addresses` runs first, because it changes three platforms and is the riskier one.

No task file holds an agent, so the sprint controller assigns one to each task.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1305-silent-wrong-numbers/sprint.md`. No issue holds either remark, so the item on closing issues does not apply.

No test, page, or pull request holds a value from a capture, because this repository is public and the inbox is private. Each task holds a synthetic copy of its capture, with the same structure and invented values.

## Simplicity

Measured on a prototype of both rules on `main` at b0aa213, run through the suites and headless Chromium, and then discarded.

1. **Altitude.** The first-row rule sits where a table's settings start, not in the exclusion, so the switch in the sidebar shows the real state. The postal address sits in the list of identifier shapes, beside the phone number and the postal code.
2. **Size.** The product sources grow by 44 lines, 48 added and 4 removed, before new comments, tests, and generated files:
   - `postal-addresses`: 23 lines more, for the list of street words, the list of state codes, and the four forms.
   - `first-row-values`: 21 lines more, for one function in the core and its two callers.
3. **Reuse and duplicates.** The first-row rule reuses the per-cell read, the unit number, and the tests for a currency sign and a percent sign that touch a number. The postal address reuses the identifier list and the path that holds a date inside an address. The currency signs come from the currency list; the extension suite fails when a second file spells them out.
4. **Removals.** Nothing comes out. The first-row switch and its default stay, because a table with no first-row value still needs both.
5. **Orphans.** The prototype leaves none. Each task checks again.
6. **Efficiency and bounds.** Times are from one run on one machine, at the design limit of 1,000 characters in a cell.
   - A cell of 90 near matches took 0.6 ms, against 0.5 ms on `main`.
   - Each repeat in a street line has a cap: four words of 31 characters, and 80 characters between a street line or a street number and its postal code.
   - A first version of the patterns failed two timed tests of the extension suite, on texts of 100,000 characters. With the caps, both pass.
   - The first-row rule reads one row once for each registry entry.
7. **Vocabulary.** The tasks touch "address", "exclusion", "identifier shape", "lens choice", "starting lens", and "table settings". "Postal address", "street line", and "first-row value" need new rows.
8. **Current behavior.** Both defects reproduce on `main` at b0aa213, in headless Chromium and in the plugin:
   - "$14.00" in the first row of a receipt stays as written, and the amounts below it round. "0.34%" in the first row of a quote page's column does the same.
   - "742 maple road" becomes "750 maple road", and "60614 Springfield" becomes "60,000 Springfield". In Google Sheets, the same text gives the same result.
   - The two captures, rebuilt as tables in headless Chromium, show on `main` the simplified text they were submitted with. With the prototype, the address cell keeps both numbers with both exclusion switches on, and the receipt simplifies its first row.
   - With the prototype, a native table and a grid give the results under "Intent". The Sheets, doc example, and plugin suites pass with no change to a test. The extension suite fails only the eight assertions named under "The first-row value".
   - The test page check reads 28 of the 57 sections of the manual test page. Those 28 give the same results as on `main`. The other 29 list no expected values. Outside the inner tables of section 50, no table on the page opens with a first-row value.

## Dependency graph

```mermaid
flowchart TD
  t_first_row_values["first-row-values"]
  t_postal_addresses["postal-addresses"]
  t_postal_addresses --> t_first_row_values
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 2 of 2 tasks done
> - 46m elapsed
> - 2 tries · 44m agent time

```mermaid
flowchart TD
  t_first_row_values["first-row-values<br/>merged · #1421"]
  t_postal_addresses["postal-addresses<br/>merged · #1419"]
  t_postal_addresses --> t_first_row_values
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_first_row_values,t_postal_addresses done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [postal-addresses](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1415-postal-addresses-and-first-row/tasks/postal-addresses.md) | merged · #1419 | 1 | 29m | opencode |
| [first-row-values](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1415-postal-addresses-and-first-row/tasks/first-row-values.md) | merged · #1421 | 1 | 15m | Claude Code |
| **Total** | 2 done | 2 | 44m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

### Manual tests

- [ ] On the plugin test prompt in the plugin's README, run `/simplify-data`: the South row's postal address stays as written, and the amounts beside it round. (#1419)

## Session lines

- [run postal-addresses v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/53046697134), published: Sprint session in run mode: 176 turns, 27m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run first-row-values v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/53050370681), published: Sprint session in run mode: 60 turns, 13m, on `claude-opus-5-6` at medium effort.

## Sprint skill retro

Read from the sprint dashboard, the run records, each session's output folder, and the commits on `main`. Both tasks merged on their first try, with no retry, conflict session, replan, or halt, so no change would have saved a try or a halt. The first change below would have shortened this sprint. The next three would have settled choices before the code was written, or saved work inside the sessions, by an amount the records do not show. The last one saves a person's time.

The 44 minutes of agent time split into 41 minutes inside the sessions and 3 minutes of workflow steps around them (sums from the run records and session statistics). The sessions reported a cost of $8.08 in total.

1. **Put the agent choice to the person when a sprint plan is one chain.** [#1239](https://github.com/ArieFisher/dynamic-rounding/issues/1239) holds this change, and this sprint adds a case. The plan is one chain of two tasks, and it left the agent of each task to the sprint controller.
   - **The wait:** opencode ran `postal-addresses` in 28 minutes, for $0.36. Claude Code ran `first-row-values` in 14 minutes, for $7.73. The second task could not start until the first one merged.
   - **Estimate:** The Claude Code sessions in #1239 took 10 to 14 minutes each and cost $5.21 to $7.36. At that pace, the sprint would have ended 14 to 18 minutes sooner and cost about $5 to $7 more. The tasks differ, so the figure is rough.

2. **State in the plan each word list a rule reads.** The plan describes a street word as "a street word such as 'Street', 'Rd', or 'Ave'" and gives no list. Its prototype held a list, and the planner discarded the prototype.
   - **The result:** The session wrote its own list of 47 words. Close, Park, Point, Row, Run, and Walk are among them, and each is an everyday word too.
   - **The cost nobody approved:** "1250 shares at close", "1250 points per row", and "1250 visitors to the park" rounded before the sprint and now stay as written (checked by running the plugin at b0aa2134 and at 39a7e2d4). The plan accepts this kind of cost and names two examples, on "lane" and "way". Neither the plan nor [#1419](https://github.com/ArieFisher/dynamic-rounding/pull/1419) shows how many everyday words the list holds.

3. **Try each exception a plan names in every form its input can take.** [#1412](https://github.com/ArieFisher/dynamic-rounding/issues/1412) holds this change, and both tasks of this sprint add a case. The planner tried a prototype, and three forms still passed through.
   - **A space after the currency sign:** The plan states that a currency sign before the street number keeps it a number, and its one case with a street word is "$1250 per court". Without the session's later fix, "$ 1250 per court" stops rounding (checked by running the plugin with that part of the pattern removed). The commits of #1419 place the fix after the cleanup review's changes.
   - **A currency code in place of the sign:** "USD 1250 per court" and "1250 USD per court" rounded before the sprint and now stay as written (same check). Neither the pull request nor its follow-up issues name them, so this retrospective opens an issue on the rule itself.
   - **An amount in bold:** In the plugin, `**$14.00**` in the first row does not turn the first-row switch on. The independent reviewer found this form, and it reached the product manager only in [#1420](https://github.com/ArieFisher/dynamic-rounding/issues/1420).
   - **A wider rule:** #1412 recommends each kind of cell, each platform, and spaces around each separator. The currency code shows one more form to try: each other way to write the same mark.

4. **Keep a plan's prototype for the sessions that repeat its work.** [#1353](https://github.com/ArieFisher/dynamic-rounding/issues/1353) holds this change, and this is the fourth sprint in the last five to show the cost. The planner built both rules, ran the suites and headless Chromium on them, and discarded the result. Two sessions then wrote the same rules again in 41 minutes.
   - **The size:** The plan measured 23 more lines for `postal-addresses` and 21 for `first-row-values`, before new comments. The merged changes grew the product sources by 57 and 36 lines (counted without comments, blank lines, and generated files). Part of the growth covers forms the plan did not list.
   - **A wider rule:** #1353 recommends keeping a prototype only for a mechanical change across several tasks. These rules were not mechanical, and neither were the fixes of sprints 1390-wrong-and-half-restored-numbers and 1406-markdown-and-line-breaks.

5. **State which part of the plugin test prompt still needs a person.** `postal-addresses` left a person one manual test: run the prompt, and check that the postal address stays as written and the amounts beside it round. The plugin suite already makes that comparison, because it runs the prompt's tables and compares the result with the README.
   - **The cause:** The contributor guide asks for a manual test only where no automatic check can run. Its line on the plugin says where a manual test runs, and not what the suite already covers.
   - **The other session:** `first-row-values` also changed the plugin, and listed no manual test.
