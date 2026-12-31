---
plan_version: 1
---

# Sprint: receipts and postal addresses

## Intent

This sprint acts on two sidebar submits of 2026-12-31. Both came from tables of an order receipt.

Once this sprint ends:

1. A table whose first row holds an amount simplifies that row under the defaults. On a receipt, "Subtotal $14.00" rounds like the rows below it.
2. A postal address stays as written. "742 maple road" above "60614 Springfield" keeps both numbers, and the other numbers in the table round.

## The submits

| Remarks | Task |
| --- | --- |
| "if the first row contains a currency then by default 'first column' should be enabled" | `first-row-amounts` |
| "Addresses should not simplify." | `postal-addresses` |

## Decisions

Each decision is recommended. Merging this plan approves them all.

### The first row

- **The plan turns on the first-row switch, not the first-column switch.** The remarks name the first column. In the capture, the first column holds labels alone, and the one amount left as written sits in the first row. The first-row exclusion holds that amount, so the first-column switch would change nothing in that table.
- **Only a cell that is an amount from end to end counts.** "$14.00", "1,234 USD", and "$4.91tn" count. "in $1,000s", "Basic $9.99", and "Under $50" do not. With a looser rule, the column title "in $1,000s" turned the switch on, and the title "Dec 31, 2024" beside it became "2024".
- **A column title that is an amount rounds.** With "$1,250" and "$4,999" as titles, the reader sees "$1,500" and "$5,000". A title such as "2024 USD" reads as an amount too, becomes "2,000 USD", and turns the switch on for the whole row. The first-row switch in the sidebar turns the rule's result off for that table.
- **The first amount joins the dataset.** It can change the max magnitude and the starting lens. At the finer lens, "$12.00" shows "$13".
- **The plugin follows the same rule.** It has no switch, so a reader there can only turn the whole plugin off. Google Sheets already rounds the first row.
- **A first row of plain numbers stays as written, as today.** "Open 337.91" above "High 338.49" keeps its top value. The remarks name a currency, and a year or a count in a title looks the same as a plain value. Rejected: turn the switch on for each table with no header row. Many pages mark no header row, so their titles would round.

### Postal addresses

- **The rule reads English street words, and a heading.** Three forms count:
  1. A street line: a street number, one to four words, and a street word such as "Street", "Rd", or "Ave", in any case. A unit number after it ("Apt 1205") and the US ZIP code after it belong to the address.
  2. A PO box, or a US state code after a comma with a ZIP code after it (", IL 62704").
  3. A cell that opens with an address heading, such as "Shipping address" or "Address:". Every value after the heading stays as written, so an address in any language or form stays.
- **The capture holds its words as redacted text.** The digits and the shape of the lines show a street number above a ZIP code. The words are not readable, so nobody can check from the capture that the street line ends in a listed street word. The heading form covers the cell if its first line is an address heading.
- **Some counts stay as written.** "1250 cars per lane" and "12345 units this way" read as street lines. A comma or a currency sign prevents it: "1,250 people on the road" and "$1250 per court" round. The design document already chooses this side: when a reading is in doubt, the text stays as written.
- **Some addresses still round.** Without a heading, these do: a street with no street word ("1255 Broadway"), an address in another language ("125 rue de Rivoli, 75001 Paris"), a four-digit postal code ("Sydney NSW 2015"), and a ZIP code alone in a cell ("90210"). By its text alone, a ZIP code cannot be told from a count.
- **The rule reaches every platform that reads text cells:** the extension, the plugin, and Google Sheets. The rule sits in the shared core.

## Design

### The first-row amount

The lens choice already runs once for each registry entry, at the table's first activation, and sets where the table settings start. The first-row amount is a second answer from the same moment. It comes first, because the lens choice reads the dataset, and the first row joins the dataset when the switch is on.

One function in the core answers the question from the first row's classified cells, read with the first-row switch on. The extension and the plugin both call it. A cell in the first column does not count while the first-column switch is off, because the exclusion would still hold it.

The answer never runs again for the same registry entry. A user who turns the switch off keeps it off, and a table whose shape changes keeps its settings.

When a stacked table ends, its first inner table takes the stacked table's settings. When the stacked table's first row holds an amount, the first inner table therefore has the switch on. Eight assertions of the extension suite expect it off for a stack that opens with an amount, and they change with this rule.

### The postal address

The new shape joins the one list of identifier shapes, so every platform reads it. A date inside a postal address stays as written too, by the path that a network address takes today.

The vocabulary's "address" is a network address. The new term is "postal address", and the row for "address" says which of the two it means.

### The chain

Both tasks edit the vocabulary, the design document, the manual test page, the plugin's tests, and the generated libraries, so the skill calls for a chain. `postal-addresses` runs first, because it changes three platforms and is the riskier one.

No task file holds an agent, so the sprint controller assigns one to each task.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1305-silent-wrong-numbers/sprint.md`. No issue holds either remark, so the item on closing issues does not apply.

No test, page, or pull request holds a value from a capture. The values in this plan are invented.

## Simplicity

Measured on a prototype of both rules on `main` at b0aa213, run through the suites and headless Chromium, and then discarded.

1. **Altitude.** The first-row rule sits where a table's settings start, not in the exclusion, so the switch in the sidebar shows the real state. The postal address sits in the list of identifier shapes, beside the phone number and the postal code.
2. **Size.** The product sources grow by 34 lines, 38 added and 4 removed, before new comments, tests, and generated files:
   - `postal-addresses`: 17 lines more, for the list of street words, the list of state codes, and the three forms.
   - `first-row-amounts`: 17 lines more, for one function in the core and its two callers.
3. **Reuse and duplicates.** The first-row rule reuses the per-cell read, the unit number, and the test for a currency sign that touches a number. The postal address reuses the identifier list and the path that holds a date inside an address. The currency signs come from the currency list; the extension suite fails when a second file spells them out.
4. **Removals.** Nothing comes out. The first-row switch and its default stay, because a table with no amount in its first row still needs both.
5. **Orphans.** The prototype leaves none. Each task checks again.
6. **Efficiency and bounds.** Times are from one run on one machine, at the design limit of 1,000 characters in a cell.
   - A cell of 100 near matches took 0.7 ms, against 0.6 ms on `main`.
   - Each repeat in a street line has a cap: four words of 31 characters, and 80 characters between the street line and its ZIP code.
   - A first version of the patterns failed two timed tests of the extension suite, on texts of 100,000 characters. With the caps, both pass.
   - The first-row rule reads one row once for each registry entry.
7. **Vocabulary.** The tasks touch "address", "exclusion", "identifier shape", "lens choice", "starting lens", and "table settings". "Postal address", "street line", and "first-row amount" need new rows.
8. **Current behavior.** Both defects reproduce on `main` at b0aa213, in headless Chromium and in the plugin:
   - "$14.00" in the first row of a receipt stays as written, and the amounts below it round.
   - "742 maple road" becomes "750 maple road", and "60614 Springfield" becomes "60,000 Springfield". In Google Sheets, the same text gives the same result.
   - With the prototype, a native table and a grid give the results under "Intent". The Sheets, doc example, and plugin suites pass with no change to a test. The extension suite fails only the eight assertions named under "The first-row amount". The 57 sections of the manual test page give the same results as on `main`.

## Dependency graph

```mermaid
flowchart TD
  t_first_row_amounts["first-row-amounts"]
  t_postal_addresses["postal-addresses"]
  t_postal_addresses --> t_first_row_amounts
```
