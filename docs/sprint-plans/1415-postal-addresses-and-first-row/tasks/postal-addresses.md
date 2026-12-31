---
id: postal-addresses
branch_prefix: feature
plan_version: 1
---

## Goal

A postal address stays as written in every text cell, in the extension, the plugin, and Google Sheets, and every other number in the cell still rounds. A postal address takes one of the four forms `sprint.md` lists under "Postal addresses": a street line, a PO box or a state code with a ZIP code, a street number before a postal code, and a street number above a line that opens with a ZIP code. No form reads a heading.

`sprint.md` holds the choices under "Decisions" and the reasoning under "The postal address".

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table holds texts that stay as written, where "/" stands for a line break:
  - "Aaaaaaaa aaaaaaa / Aaaa Aaaaaa / 742 aaaaa aaaa / 60614 Aaaaaaaaa / Aaaaaaaa / Aaaaaa Aaaaaa", the synthetic copy of the capture
  - "742 maple hill, / 60614 Springfield" and "125 rue de Rivoli / 75001 Paris"
  - "742 maple road", "742 Maple Rd.", "1255A Baker Street", "1255 St. James Place", "1255 O'Connor Dr", and "1255 Martin Luther King Jr Blvd"
  - "1250 W 42nd St" and "10-1255 Bloor St W, Toronto, ON M5V 2T6"
  - "1250 5th Ave, Apt 1205, New York, NY 10036", and the same address with a line break in place of its first two commas
  - "1250 Main Street Suite 1400, Springfield, IL 62704-1234" and "1250 Main St / Springfield, IL 62704"
  - "1250 Main St, 1375 Oak Ave" and "1250 main st 60614"
  - "PO Box 12345", "P.O. Box 12345", and "PO Box 12345, Reno, NV 89501"
  - "Springfield, IL 62704"
  - "1255 Broadway, New York, NY 10001", the same address with a line break in place of its first comma, and "1255A Broadway, New York, NY 10001"
  - "1255 Broadway, Apt 1205, New York, NY 10001" and "1255 Broadway, #1205, New York, NY 10001"
  - "Ship to 1255 Broadway, New York, NY 10001"
  - "1255 The Esplanade, Toronto, ON M5V 2T6" and "1255 Piccadilly, London W1J 9LL"
  - "Sold 1250 units in Springfield, IL 62704", a named cost
  - "2024 May Street, Reno", which holds no date
- The same table gives these results at the default offset:

  | Text | Result |
  | --- | --- |
  | Ship to 1250 Main St, Springfield. Total $12,345 | Ship to 1250 Main St, Springfield. Total $10,000 |
  | 742 maple road / 60614 Springfield / $12,345 | 742 maple road / 60614 Springfield / $10,000 |
  | Shipping address / 742 maple / 60614 Springfield | Shipping address / 750 maple / 60,000 Springfield |
  | 1250 units sold / 12345 views | 1,500 units sold / 10,000 views |
  | 1250 likes / 12345 Views | 1,500 likes / 10,000 Views |
  | 1,250 units sold / 12345 Views | 1,500 units sold / 10,000 Views |
  | Springfield, IL 62704 sold 12,345 units | Springfield, IL 62704 sold 10,000 units |
  | 1250 Main St, 2,450 sq ft, $1,234,567 | 1250 Main St, 2,500 sq ft, $1,000,000 |
  | 12,345 sold at 1255 Broadway, New York, NY 10001 | 10,000 sold at 1255 Broadway, New York, NY 10001 |
  | 1,250 units in Springfield, IL 62704 | 1,500 units in Springfield, IL 62704 |
  | $1250 in Springfield, IL 62704 | $1,500 in Springfield, IL 62704 |
  | 1250 packs of A4 5mm paper | 1,500 packs of A4 5mm paper |
  | 1,250 people on the road | 1,500 people on the road |
  | $1250 per court | $1,500 per court |
  | 1250 square feet | 1,500 square feet |
  | 90210 | 90,000 |
  | 1255 Broadway | 1,500 Broadway |

- A line break written as a carriage return and a line feed gives the same results.
- In the plugin suite, a markdown table cell "742 maple road<br>60614 Springfield" and a quoted `csv` field with the same two lines stay as written, and the amounts beside them round.
- The Sheets suite holds "742 maple road / 60614 Springfield" and "PO Box 12345", and both stay as written.
- The extension suite holds the synthetic copy of the capture as a native table and as a grid. The first row holds one cell across two columns, with a heading element and, in a block below it, five lines divided by `<br>` tags. With the first-row and first-column switches on, the cell stays as written, and a count in another cell of the same table rounds.
- Every existing identifier shape case and every timed test pass unchanged.
- The manual test page holds a section on postal addresses, in a native table and a grid, with a count beside them that rounds.
- The vocabulary holds rows for "postal address" and "street line", and its rows for "address", "identifier shape", and "masked range" agree with them. The extension's README, the plugin's README, and `js/README.md` state the rule and the addresses that still round. The changelog's Unreleased section holds an entry with a before and an after.
