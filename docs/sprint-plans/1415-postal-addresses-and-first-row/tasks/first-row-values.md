---
id: first-row-values
branch_prefix: feature
depends_on: [postal-addresses]
plan_version: 1
---

## Goal

A table whose first row holds a first-row value starts with its first-row switch on, in the extension and in the plugin. A first-row value is a cell that is one number from end to end, with a currency sign, a currency code, or a percent sign that touches it, and that the first-row exclusion alone holds back. The count of columns and the text of the first column play no part. Every other table starts as it does today.

`sprint.md` holds the choices under "Decisions" and the reasoning under "The first-row value".

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- A receipt with the rows "Subtotal: $14.00", "Shipping: $0.00 USD", "Total: $86.35", and "Paid: $31.20" shows "$15", "$0 USD", "$85", and "$30" after a first press, as a native table and as a grid. A second press returns every original.
- A table with the rows "Try 1: 16% 17%", "Try 2: 12 13", "2026 Results: 81 82", and "Results 14 74" shows "15%" and "15%" in its first row after a first press, as a native table and as a grid, and every label stays as written.
- A table with the rows "Dividend 0.34%", "Quarterly dividend $0.29", "Ex dividend date Nov 9, 2026", "P/E ratio 37.85", and "52-wk high $344.57" shows "0.35%" in its first row.
- One case table gives the state of the first-row switch at the first activation, for a first row with a label in its first cell:

  | Second cell | Switch |
  | --- | --- |
  | $14.00 | on |
  | $0.00 USD | on |
  | 1,234 USD | on |
  | $4.91tn | on |
  | ($1,234) | on |
  | 0.34% | on |
  | -1.25% | on |
  | (12.5%) | on |
  | 99% | on |
  | 337.91 | off |
  | 2026 | off |
  | Nov 9, 2026 | off |
  | Amount | off |
  | Revenue ($) | off |
  | ($000s) | off |
  | $000 | off |
  | in $1,000s | off |
  | Basic $9.99 | off |
  | Under $50 | off |
  | $1,250–$4,999 | off |
  | Share (%) | off |
  | 12–18% | off |
  | Top 10% of users | off |

- A first row with "$12.34" or "12.5%" in its first cell and "Items 1,234" in its second leaves the switch off. A first row with a value in its third cell alone turns it on.
- With "in $1,000s" and "Dec 31, 2024" as titles, both titles stay as written. With "12.5%" and "Dec 31, 2024" in one first row, the date becomes "2024".
- A right-click on a table that is off sets the switch, so the sidebar shows it on before the first press. The lens choice reads the dataset with the first row in it.
- After a user turns the first-row switch off, a press off and on, a change to the page's values, and a shape change each leave it off.
- When a stacked table that opens with a first-row value ends, its first inner table has the switch on. The eight assertions `sprint.md` names change for this reason alone, and a stack that opens with a header inner table keeps its result.
- In the plugin suite, the receipt and the table of trials each simplify their first row as a markdown table and as a `csv` block, and a markdown table with the titles "Item" and "Revenue ($)" keeps its header row.
- The code reads the first row once for each registry entry, and adds no second pass over the whole table.
- The manual test page holds a section with the receipt and the table of trials, each as a native table and as a grid.
- The vocabulary holds a row for "first-row value", and its rows for "exclusion", "lens choice", "starting lens", "label-and-value column", and "table settings" agree with it. The design document's rules on a table's own settings, the lens choice, and stacked tables state the new starting value. The extension's README and the plugin's README state the rule.
