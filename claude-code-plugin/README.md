# DynamicRounding for Claude Code

The Claude Code plugin simplifies the numbers in the tables of a session: its markdown tables, and its fenced code blocks labeled `csv` or `tsv`. It changes what the transcript shows and leaves the model's reply as written.

## Install

In a terminal:

```
claude plugin install dynamic-rounding --marketplace ArieFisher/dynamic-rounding
```

## Use

Run `/simplify-data`, the toggle command. Every markdown table and every fenced code block labeled `csv` or `tsv` in the transcript shows simplified numbers, and the status entry "simplify-data: on" shows. Run the command again, and every table shows as the model wrote it.

- The plugin is off at the start of every session.
- The engine keeps each reply block as the model wrote it. Turn the plugin off to see the originals.
- Numbers in prose stay as written. Every other fenced code block stays as written too, a markdown table inside one included.

## What simplifies

The plugin reads each cell of a markdown table, and each field of a labeled block, the way the Chrome extension reads a table cell, under the extension's default settings. It has no settings of its own.

- The first column stays as written. The first row does too, unless one of its cells outside the first column is an amount or a percentage from end to end, such as "$14.00", "1,234 USD", or "0.34%". The whole first row then simplifies like the rows below it, a header cell such as "99%" included. The plugin has no switch for the first row, so turn the plugin off to read it as written.
- A number rounds to the nearest half of its own order of magnitude.
- A currency amount, a percentage, a bracketed number, and a unit number round their digits and keep their marks.
- A date simplifies to its year, and a number beside it in the same cell still rounds. A month-day, a month name beside a day number with no year ("Nov 29", "29 Nov"), stays as written, and a number beside it still rounds. A time stays as written.
- An identifier shape, such as a phone number, an address, or a postal address, stays as written. An address is a web address, a host name or an IP address with what follows it up to the next space, or an email address, and a date inside one stays as written too. A postal address is a street line (a street number, one to four words, and a street word such as "Street", "Rd", or "Ave", in any case), with an optional unit designator, capitalized city, and US ZIP code after it; a PO box, or a US state code after a comma with a ZIP code after it; a street number before a postal code, with no other number but a unit designator and its number between them; or a street number and two or more words on one line above a line that opens with a five-digit number and a capitalized word. The street word ends its phrase, so "1250 people walk to work" rounds; one or two letters for a direction may follow it ("1255 king st w"), except after "square" or "sq" in small letters, because "sq m" is a unit of area. When the street name and the street word are capitalized, other words may follow ("742 Maple Road north of the river"), except a unit of area ("2450 Living Sq Ft"). "Close", "Park", "Point", "Row", "Run", and "Walk" count only with a capital letter, because a count often comes before them ("1250 shares at close"). A comma or a currency sign before the street number, a currency code, a currency word, or a currency sign such as "€" beside it, or a percent sign after it keeps it a number. These still round: a street line in small letters with other words right after it ("742 maple road north of the river"), a street with no street word and no postal code ("1255 Broadway"), one word above a ZIP code ("1255 Broadway" above "10001 New York"), a postal address in another language on one line ("125 rue de Rivoli, 75001 Paris"), a four-digit postal code ("Sydney NSW 2015"), and a ZIP code alone in a cell ("90210").
- In a markdown table, a `<br>` tag (`<br>`, `<br/>`, or `<br />`, in any case) is a line break, so two years on separate lines stay as written, and each number on its own line still rounds. A phone number written across lines stays as written, and so does any other value written across the tag. A `<br>` tag inside a link or a code span is no line break.
- In a markdown table, a number, a date, or a time inside a link or an image, its target included, or inside a code span stays as written, and the cell's other numbers round. A target holds a destination in angle brackets or one with no space or ASCII control character, an optional title in double quotes, single quotes, or parentheses, and spaces or tabs around each; a target whose destination holds a space outside angle brackets is plain text. A reference link, `[text][label]`, `[text][]`, or `[text]`, counts as a link when the reply block defines its label, as `[label]: target`, on a line after any indentation, block quote marks, or list markers.
- A fenced code block can open after a list marker, with spaces or tabs between them. A tab counts to the next multiple of four columns, and five or more columns after the marker make the text indented code, so no fence opens.

### CSV and TSV code blocks

A fenced code block simplifies when the first word of its label is `csv` or `tsv`, in any case. Every row must hold the same count of fields, two or more.

- A `csv` label reads commas alone, and a `tsv` label reads tabs alone.
- In CSV, an unquoted number takes no group marks, so it stays one field. A number in double quotes takes them.
- In TSV, a value that gets shorter takes spaces after it, so the next column stays in place. A value drops its group marks when they would move the next column. The last field of a row takes no spaces.
- A link, a backtick, and a `<br>` tag are plain text inside a code block, so a number beside or inside one rounds.

The markdown table in the plugin test prompt below holds a currency amount, a bracketed number, a percentage, a unit number, a date, a date beside a number, a month-day in a Due column, a link, a code span, three IP addresses, one with a port number and one that ends in an IPv4 address, a host name, a host name with a port number and a path that holds a date, and a postal address across a `<br>` tag; and a cell of two years with a `<br>` tag between them.

## Known limits

- A number that identifies a thing rounds when it has no identifier shape: an issue number, or a line number written after a word. The transcript shows "#718" as "#700" and "line 148" as "line 150". An address keeps every digit, so a port number ("example.com:8080") and a path after a host name ("example.com/users/4217") keep theirs, and so does a line number after a file name ("entry.js:148"), which has the shape of a host name.
- A path written outside a link and outside a code span rounds its numbers unless it starts with a host name: the transcript shows docs/sprint-12/plan.md as docs/sprint-10/plan.md.
- Digits that touch an underscore stay as written, and the plugin does not read underscores as emphasis marks, so the number in `_Total 12,345_` stays as written. The number in `*Total 12,345*` rounds.
- An amount or a percentage inside emphasis marks (`**$14.00**`) or after a backslash (`\$14.00`) is not one from end to end, so it alone does not make the first row simplify. The same text in a row below still rounds.
- A labeled block with uneven rows stays as written, and so does one with no closing fence. A reply that is still arriving therefore shows a labeled block as written until its closing fence arrives.
- A labeled block whose opening fence shares its line with a block quote mark ("> ") stays as written.
- In TSV, a space before an opening quote or after a closing quote makes the quote a plain character, so a tab inside the quotes divides fields, and a number alone in the quotes stays as written.
- For a TSV row, the plugin counts a tab width of 8 and one column for each character. On a surface that draws tabs at another width, beside a character drawn two columns wide, or after a quoted field that holds a line break in an indented block, a TSV column can move.
- Text copied from a simplified CSV or TSV block holds the simplified numbers and the added spaces.

Turn the plugin off to read such a table as written.

## Plugin test prompt

The plugin draws no page, so its manual test runs on tables the model writes. From the repository root, start a terminal session with `claude --plugin-dir claude-code-plugin`, and send this prompt:

````text
Write this markdown table, the line under it, and the two code blocks exactly as they are, with a tab between the fields of the tsv block, and no other text:

| Region | Revenue 2024 | Change | Share | Costs | Updated | Due | Notes |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| North 12 | $4,236,000 | 412,300 | 41.3% | 3.31m | 2024-03-15 | Nov 29 | [report 4,236,000][north] |
| South 7 | $983,321 | (18,250) | 9.6% | 0.82m | 2024-03-18 | 29 Nov | `983,321` from 10.0.0.1:8080, db-12.prod.example.com, and 742 maple road<br>60614 Springfield |
| East | $1,268,450 | 96,400 | 12.4% | 1.14m | 2024-04-02 | November 29 | 1,268,450 per [plan 96,400](plans/east-7.md) via api.example.com:8443/runs/2024-04-02 |
| West | $3,710,900 | (204,700) | 36.2% | 2.37m | 2024-04-09 | Nov 29th | `run 204,700` on Apr 9 2024, then 3,710,900 |
| Online | $52,480 | 8,120 | 0.5% | 0.04m | 2024<br>2025 | Sept 3 | since `2024-04-11`, 52,480 at 2001:db8::8a2e:370:7334 and 64:ff9b::192.0.2.33, then \`52,480\` [a\]52,480](x) [a `]` 52,480](x) [a 12,345](a(b)) \``12,345` |
[north]: reports/north-12.md

```csv
Order,Revenue,Sent,Note
Order 12,4236000,2024-03-15,"983,321 units"
Order 7,983321,2024-03-18,[plan 96400](east.md)
```

```tsv
Order	Revenue	Sent	Units
Order 12	4236000	2024-03-15	412300
Order 7	983321	2024-03-18	18250
```
````

The markdown table holds five revenue figures, with a number in the header row and in two cells of the first column. The Due column holds month-days: a month name beside a day number with no year, in either order, with a full or abbreviated month name and with or without an ordinal suffix. The Notes column holds numbers and a date inside links and inside a code span, beside plain numbers, a date beside a number in one cell, three IP addresses, a host name, a host name with a port number and a path that holds a date, and a postal address across a `<br>` tag. The North row's Notes cell holds a reference link, defined under the table. The last row's Notes cell also holds an escaped backtick, a backslash before two backticks, an escaped bracket, a code span holding a bracket, and a link whose target holds parentheses. The Updated cell of the last row holds two years with a `<br>` tag between them. The `csv` block holds unquoted numbers, dates, a number in a quoted field, and a number in the text of a link. The `tsv` block holds the same revenue figures and dates, with a column after them.

Run `/simplify-data`. Expect the status entry to show, the columns to stay aligned, and the tables to hold these values. In the `tsv` block, expect every column to start where it starts with the plugin off. In the markdown table, every number and date inside a link or a code span keeps its digits, and so does every number and date inside an address or a postal address. The Due column stays as written. A number between escaped backticks is plain text, so it rounds:

````text
| Region | Revenue 2024 | Change | Share | Costs | Updated | Due | Notes |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| North 12 | $4,000,000 | 400,000 | 40% | 3.5m | 2024 | Nov 29 | [report 4,236,000][north] |
| South 7 | $1,000,000 | (20,000) | 9.5% | 0.8m | 2024 | 29 Nov | `983,321` from 10.0.0.1:8080, db-12.prod.example.com, and 742 maple road<br>60614 Springfield |
| East | $1,500,000 | 95,000 | 10% | 1m | 2024 | November 29 | 1,500,000 per [plan 96,400](plans/east-7.md) via api.example.com:8443/runs/2024-04-02 |
| West | $3,500,000 | (200,000) | 35% | 2.5m | 2024 | Nov 29th | `run 204,700` on 2024, then 3,500,000 |
| Online | $50,000 | 8,000 | 0.5% | 0.04m | 2024<br>2025 | Sept 3 | since `2024-04-11`, 50,000 at 2001:db8::8a2e:370:7334 and 64:ff9b::192.0.2.33, then \`50,000\` [a\]52,480](x) [a `]` 52,480](x) [a 12,345](a(b)) \``12,345` |
[north]: reports/north-12.md

```csv
Order,Revenue,Sent,Note
Order 12,4000000,2024,"1,000,000 units"
Order 7,1000000,2024,[plan 95000](east.md)
```

```tsv
Order	Revenue	Sent	Units
Order 12	4000000	2024      	400,000
Order 7	1000000	2024      	20,000
```
````

A failure shows as columns that no longer align, as a code block that stays as written, or as a dim line that reports a skipped hook.

Run `/simplify-data` again. Expect the tables as the model wrote them, and no status entry.
