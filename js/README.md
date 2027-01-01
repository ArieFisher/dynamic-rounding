# Dynamic Rounding for Google Sheets

*Quickly make data more readable.*

This is a custom function for Google Sheets that rounds numbers *declaratively* — you describe the precision you want, and the function adapts to each value's magnitude.

## Installation

**Option A: Copy the template**

1. Open the [template spreadsheet](https://docs.google.com/spreadsheets/d/1GdHvYk3dVzJErrGH7yDULW6srM0gaHeYMGMn3k0-GY4)
2. File → Make a copy
3. Use `=ROUND_DYNAMIC(...)` in your copy

**Option B: Add manually**

1. In your Google Sheet: Extensions → Apps Script
2. Copy the contents of [`round_dynamic.js`](./round_dynamic.js)
3. Paste and save
4. Return to your sheet

---

## Usage

This function has two modes depending on the arguments provided.

### Single mode

**`=ROUND_DYNAMIC(value, [offset])`**

Rounds a single value to the nearest half order of magnitude (default).

| Formula | Result |
|---------|--------|
| `=ROUND_DYNAMIC(4321)` | 4,500 |
| `=ROUND_DYNAMIC(87054321)` | 85,000,000 |
| `=ROUND_DYNAMIC(87054321, 0)` | 90,000,000 |
| `=ROUND_DYNAMIC(87054321, -1)` | 87,000,000 |
| `=ROUND_DYNAMIC(87054321, -1.5)` | 87,000,000 |

### Dataset mode

**`=ROUND_DYNAMIC(range, [offset_top], [offset_other], [num_top])`**

Rounds an entire dataset with set-aware behavior: larger numbers retain more detail.

| A | `=ROUND_DYNAMIC(A1:A4)` |
|---|-------------------------|
| 66,543,210 | 65,000,000 |
| 37,021,373 | 35,000,000 |
| 459,321 | 450,000 |
| 6,543 | 6,500 |

Defaults: `offset_top = -0.5`, `offset_other = matches offset_top`, `num_top = 1`

---

## Offset Reference

Offset is an order-of-magnitude adjustment. Negative = finer precision, positive = coarser.

| Offset | Meaning | 87,054,321 rounds to |
|--------|---------|----------------------|
| 1 | one OoM coarser | 100,000,000 |
| 0.5 | half-step toward the next-larger OoM | 100,000,000 |
| 0 | current OoM | 90,000,000 |
| -0.5 | half-step within the current OoM (default) | 85,000,000 |
| -1 | one OoM finer | 87,000,000 |
| -1.5 | half-step within one OoM finer | 87,000,000 |

**Sign convention for fractional offsets:** The sign of the offset chooses the direction of the half-step. `+0.5` rounds to half of the *next-larger* OoM, `-0.5` to half of the *current* OoM. More generally, the step is `|frac(offset)| × 10^(OoM + ceil(offset))`.

**Order of magnitude floor:** After rounding, the result is at least `10^floor(log10(|value|))` in size. A tens-of-millions value can never collapse to `0`, regardless of the requested offset.

**Integer offset floor:** At a fractional offset above 1 in size, the result is never smaller than the result at the integer offset nearer zero. At a coarse offset, this keeps a large step from dropping the value to its own OoM: `ROUND_DYNAMIC(87054321, 1.5)` returns 100,000,000, the `1` result, not 10,000,000. At a fine offset, it lifts the result: `ROUND_DYNAMIC(87054321, -2.5)` returns 87,100,000, the `-2` result, not 87,050,000.

**12 significant digits:** Results are trimmed to 12 significant digits, with ties rounding away from zero. This strips floating-point noise from sub-unit steps and is a real precision loss at fine offsets on large or highly precise inputs.

**Limits:** Offset must be a number between -20 and 20. A number typed as text counts as its number. Any other offset returns an error that names the parameter. `num_top` must be a whole number of 1 or more; a blank takes the default of 1, and a number typed as text or held in a one-cell array counts as its number. Any other `num_top` returns an error that names the parameter.

---

## Input Handling

`ROUND_DYNAMIC` sorts each value by its type. A custom function receives a cell's value and nothing about the cell's format, so a currency-formatted 1,234 arrives as the number 1234, and a value typed as text arrives as text.

**Numbers:** A number rounds and returns a number, so other formulas still read it. The result takes the formula cell's format, not the source cell's. A percent-formatted 12.3% arrives as 0.123 and rounds to 0.1, which shows as 10% when the formula cell carries a percent format.

**Text:** Text goes through the classification ladder the Chrome extension reads a table cell with. The digits of each number round in place, and every other character stays where it was typed. The rounded digits are grouped with commas and lose their trailing zeros. A currency amount that keeps a fraction shows at least two decimals.
- `"$1,011"` → `"$1,000"`
- `"about 1,234 users"` → `"about 1,000 users"`
- `"1234"` → `"1,000"`
- `"$500.00"` → `"$500"`
- `"$0.101"` → `"$0.10"`
- `"12.5%"` → `"15%"` (the percent sign stays, and the number is not scaled)
- `"(1,234)"` → `"(1,000)"` (a bracketed number: the brackets are its minus sign, and they stay)
- `"−1234"` → `"−1,000"` (Unicode dash and minus variants read as a minus sign)
- `"4.91tn"` → `"5tn"` (a unit number: its magnitude suffix stays)
- `"CAD45.67"` → `"CAD45"` (a unit number: its currency code stays)
- `"R47"` → `"R45"` (a currency sign written in letters)
- `"Q3 2020"` → `"Q3 2,000"` (a year inside text rounds)
- `"2020"` → `"2020"` (a bare year typed as text reads as a date, and dates stay; so does a cell whose every non-blank line is a bare year)
- `"2024-01-15"` → `"2024-01-15"` (dates and times stay)
- `"Paid $12,345 on November 09 2026"` → `"Paid $10,000 on November 09 2026"` (a number beside a date rounds, and the date stays)
- `"Deployed 2026-11-09T19:54:00Z, 12,345 users"` → `"Deployed 2026-11-09T19:54:00Z, 10,000 users"` (a date-time inside text stays, and the number beside it rounds)
- `"Nov 29"` → `"Nov 29"` (a month-day, a month name beside a day number with no year, stays as written)
- `"Due Nov 29, 12,345 units"` → `"Due Nov 29, 10,000 units"` (a number beside a month-day rounds, and the month-day stays)
- `"416-555-1234"` → `"416-555-1234"` (an identifier shape stays)
- `"Call 416-555-1234 about 1,613,245 units"` → `"Call 416-555-1234 about 1,500,000 units"` (inside text, the identifier shape keeps its digits)
- `"0012345678"` → `"0012345678"` (a digit run with a leading zero is an identifier shape)
- `"Endpoint localhost:3000/api/users/4217 served 12,345 requests"` → `"Endpoint localhost:3000/api/users/4217 served 10,000 requests"` (inside text, an address keeps its digits, its path included)
- `"742 maple road"` → `"742 maple road"` (a postal address is an identifier shape)
- `"Ship to 1250 Main St, Springfield. Total $12,345"` → `"Ship to 1250 Main St, Springfield. Total $10,000"` (inside text, a postal address keeps its digits and the other numbers round)
- `"1250 Main St, Springfield 62704"` → `"1250 Main St, Springfield 62704"` (a city and a ZIP code after a street line belong to the postal address)
- `"1250 people walk to work"` → `"1,500 people walk to work"` (a street word inside a phrase makes no postal address)
- `"1250 USD per court"` → `"1,500 USD per court"` (a currency code beside a number keeps it a number)
- `"PO Box 12345"` → `"PO Box 12345"` (a PO box is a postal address)
- `"1255 Broadway"` → `"1,500 Broadway"` (an address with no street word and no postal code still rounds)
- `"Doors at 11:45, 1,613,245 seats"` → `"Doors at 11:45, 1,500,000 seats"` (inside text, a clock time keeps its digits)
- `"0x1E5"` → `"0x1E5"` (a number with a base prefix is an identifier shape)
- `"2024_01"` → `"2024_01"` (digits with an underscore right before or right after them stay)
- `"order_1 234 567"` → `"order_1 234 567"` (a space-grouped number of three or more groups stays right after an underscore, "@", a dot, a comma, or a letter that ends no currency word)
- `"5,678 and 12345_east"` → `"5,500 and 12345_east"` (the text's other numbers round)
- `"1$5"` → `"1$5"` (a format mark between the first digit and the last gives no number)
- `"13,63"` → `"13,63"` (a comma counts only in the group shape, so a European decimal comma is not read)
- `"1.234,56"` → `"1.234,56"` (a comma after the decimal dot is not read)

**Currency signs:** Every currency sign and currency code in the currency list (`CURRENCIES` in [`core/reader.js`](../chrome-extension/core/reader.js)), letter currency signs included. A currency sign written in letters counts only as its own token, so the rand's "R" counts in "R47" and not in "Revenue". A currency code beside a number makes a unit number, so "CAD45.67" and "1,234 USD" round.

**Identifier shapes:** A phone number, an address (a web address, an email address, or a host name or an IP address with an optional port number and then an optional path, query, or fragment, such as "example.com:8080/item/123"), a postal address (a street line with an optional unit designator, capitalized city, and US ZIP code; a PO box or a US state code after a comma with a ZIP code; a street number before a postal code, with no other number but a unit designator and its number between them; or a street number and two or more words above a line that opens with a five-digit number and a capitalized word), digit groups joined by colons ("16:9", "100:250:375") or a key fingerprint, an ISBN, a postal code, a digit run with a leading zero ("02134"), a number with a base prefix ("0x1E5"), and digit groups split by whitespace on one line, outside the group shape ("4165 5512"), stay as written. A line break separates numbers, so "12345" above "98765" in one cell becomes "10,000" above "100,000". The one exception is a phone number written across lines ("416" above "555" above "1234"), which stays as written. In a postal address, the street word ends its phrase, so "1250 people walk to work" rounds; one or two letters for a direction may follow it ("1255 king st w"), except after "square" or "sq" in small letters, because "sq m" is a unit of area. When the street name and the street word are capitalized, other words may follow ("742 Maple Road north of the river"), except a unit of area ("2450 Living Sq Ft"). "Close", "Park", "Point", "Row", "Run", and "Walk" count only with a capital letter, because a count often comes before them ("1250 shares at close"). A comma or a currency sign before the street number, a currency code, a currency word, or a currency sign such as "€" beside it, or a percent sign after it keeps it a number. A street line in small letters with other words right after it ("742 maple road north of the river"), a street with no street word and no postal code ("1255 Broadway"), one word above a ZIP code ("1255 Broadway" above "10001 New York"), a postal address in another language on one line ("125 rue de Rivoli, 75001 Paris"), a four-digit postal code ("Sydney NSW 2015"), and a ZIP code alone in a cell ("90210") still round.

**Result kind:** A text cell that holds one number returns text: a pure cell such as `"$1,011"` or `"12.5%"`, and a bracketed number such as `"(1,234)"`. The sign the user typed stays, as it does in the Chrome extension. A text result stays text in every cell format: `ISNUMBER` returns FALSE, and `SUM` over a range and charts skip it. The `+` operator and `VALUE` read `"$10,000"` when the sign matches the sheet's locale and return `#VALUE!` when it does not. To get a number back, enter the value as a number. The constant `RESULT_KIND` in the Sheets library holds this choice. Its other value, `'number'`, returns the rounded value (1000, 15, -1000) and drops the sign. A cell with words or a unit number returns text under both values.

**Fixed settings:** Numbers inside text, currency, and percent round. Dates, month-days, and times stay as written, and a number beside one in the same text still rounds. The first row and the first column round, so the whole dataset rounds. No formula parameter changes these.

**Dataset mode:** The max magnitude spans every number in the dataset: each number cell, and each number read inside a text cell.

**Commas:** A comma groups thousands only in the group shape: a first group of one to three digits, then groups of exactly three, all before the decimal dot. `"1,234"` and `"1,234.56"` read as numbers. Any other comma leaves that run unread, so `"987,5"` and `"1,234,56"` pass through unchanged. The dot is the only decimal mark.

**Text with no number:** Passes through unchanged. A string with no digits at all — a lone currency symbol or separator like `"$"` or `","` — also passes through instead of reading as `0`.

**Dates and booleans:** A date cell and a boolean pass through unchanged.

**Empty/null values:** Return empty string.

---

## Parameters

### Single mode

| Parameter | Default | Description |
|-----------|---------|-------------|
| value | required | Value to round |
| offset | -0.5 | OoM offset |

### Dataset mode

| Parameter | Default | Description |
|-----------|---------|-------------|
| range | required | The dataset: the values to round, and the source of the max magnitude |
| offset_top | -0.5 | Offset for top magnitude(s) |
| offset_other | matches offset_top | Offset for other magnitudes |
| num_top | 1 | How many orders of magnitude, counting down from the max magnitude and including it, form the top band; a whole number of 1 or more |

---

## Building

`round_dynamic.js` is generated: do not edit it by hand. The Sheets build joins three sources into it: the license header and the Sheets entry source in [`src/`](./src/), and the shared library files the build script lists, which live in the Chrome extension's core folder. The entry source holds `ROUND_DYNAMIC`, its help card text, the `[VERSION]` line, the default offsets, the fixed settings, the result kind, and the Sheets input step. Edit a source, then rebuild from the repository root and commit the rebuilt file:

```bash
node scripts/build-sheets.js
```

`node scripts/build-sheets.js --check` exits with an error when the committed `round_dynamic.js` differs from the build. CI runs it on every pull request and fails the run when a source changed without a rebuild.

## Testing

Run the test suite:

```bash
node tests.js
```

The test suite covers:
- Single mode: offset variations, magnitudes, text cells
- Dataset mode: default/custom parameters, mixed data types
- Date/time handling: dates pass through unchanged
- Parameter validation: offset must be a number between -20 and 20
- Edge cases: undefined, NaN, Infinity, booleans, empty arrays
- Half-step, quarter-step, and floor semantics
- The shared case table (`round-dynamic-cases.json`) — the cross-platform contract that also runs against the Chrome extension and the Python port. Each row's `expected` holds the rounded value of what the number reader reads, or the input when the number reader reads no number, and the extension and Python suites read it. A row whose input holds text also holds `expected_text` and `expected_number`, the Sheets result under each value of the result kind. This suite runs every row under both values and, for a text row, reads the value's field, so flipping the constant needs no change to the table

---

## Note: decimal precision in Sheets

For a number cell, `ROUND_DYNAMIC` returns a numeric value. Google Sheets custom functions cannot set a cell's number format from within the function itself — that capability is reserved for bound scripts and installable triggers, not for custom functions called from a cell formula.

As a result, if your offset parameter implies a specific number of decimal places, you may need to manually set the cell's number format to display the intended precision.

**How to set the format:** select the output cells, then go to Format → Number → Custom number format and enter the desired pattern.

| Formula | Recommended format |
|---|---|
| `=ROUND_DYNAMIC(A1:A10, 0.5)` | `0.0` or `0.0%` to show the one decimal place implied by offset 0.5 |
| `=ROUND_DYNAMIC(A1:A10, 0.25)` | `0.00` or `0.00%` to show the two decimal places implied by offset 0.25 |

The Chrome extension has no such constraint: it writes plain numbers with trailing zeros trimmed, so no minimum decimal count applies, except that a currency amount that keeps a fraction shows at least two decimals.

---

## See Also

- [Design document](../docs/design.md) — How the system is built, and why
- [Python version](../python/) — `pip install dynamic-rounding`
- [Changelog](./CHANGELOG.md)

## License

MIT
