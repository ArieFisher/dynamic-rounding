# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.6.46] - 2027-01-01

### Fixed

- **Fewer counts and amounts read as a postal address.** A street word counts at the end of its phrase, or in a capitalized street name. "Close", "Park", "Point", "Row", "Run", and "Walk" count only with a capital letter. A currency code or a currency word beside a number, or a percent sign after it, keeps it a number.
  Before: `ROUND_DYNAMIC("1250 people walk to work")` → `"1250 people walk to work"` and `ROUND_DYNAMIC("1250 USD per court")` → `"1250 USD per court"`
  After: `ROUND_DYNAMIC("1250 people walk to work")` → `"1,500 people walk to work"` and `ROUND_DYNAMIC("1250 USD per court")` → `"1,500 USD per court"`
- **More postal addresses stay as written in full.** A street name can hold accented letters and letters outside A to Z, and a ZIP code after a capitalized city needs no state code.
  Before: `ROUND_DYNAMIC("742 Curé-Labelle Blvd")` → `"750 Curé-Labelle Blvd"` and `ROUND_DYNAMIC("1250 Main St, Springfield 62704")` → `"1250 Main St, Springfield 65,000"`
  After: `ROUND_DYNAMIC("742 Curé-Labelle Blvd")` → `"742 Curé-Labelle Blvd"` and `ROUND_DYNAMIC("1250 Main St, Springfield 62704")` → `"1250 Main St, Springfield 62704"`

## [0.6.45] - 2026-12-31

### Fixed

- **A postal address stays as written**, and the cell's other numbers round. A street line, a PO box or US state code with a ZIP code, a street number before a postal code, and a street number above a ZIP code line keep their digits.
  Before: `ROUND_DYNAMIC("742 maple road\n60614 Springfield")` → `"750 maple road\n60,000 Springfield"` and `ROUND_DYNAMIC("PO Box 12345")` → `"PO Box 10,000"`
  After: `ROUND_DYNAMIC("742 maple road\n60614 Springfield")` → `"742 maple road\n60614 Springfield"` and `ROUND_DYNAMIC("PO Box 12345")` → `"PO Box 12345"`

## [0.6.44] - 2026-12-31

### Fixed

- **A line break separates whole numbers in one cell**, so each number on its own line rounds, digit groups split by spaces included. A phone number written across lines, such as "416" above "555" above "1234", still stays as written.
  Before: `ROUND_DYNAMIC("12345\n98765")` → `"12345\n98765"` and `ROUND_DYNAMIC("4165 5512\n4165 5513")` → `"4165 5512\n4165 5513"`
  After: `ROUND_DYNAMIC("12345\n98765")` → `"10,000\n100,000"` and `ROUND_DYNAMIC("4165 5512\n4165 5513")` → `"4,000 5,500\n4,000 5,500"`

## [0.6.43] - 2026-12-30

### Fixed

- **A number of three or more space-separated groups right after an underscore, "@", a dot, or a comma stays as written**, as one right after a letter already did, instead of rounding each group on its own.
  Before: `ROUND_DYNAMIC("order_1 234 567")` → `"order_1 250 550"`
  After: `ROUND_DYNAMIC("order_1 234 567")` → `"order_1 234 567"`
- **Both ends of a hyphen range that starts with a bracketed currency amount take the two decimals of a currency amount.**
  Before: `ROUND_DYNAMIC("$(1.24)-1.86", -1)` → `"$(1.20)-1.9"`
  After: `ROUND_DYNAMIC("$(1.24)-1.86", -1)` → `"$(1.20)-1.90"`

## [0.6.42] - 2026-12-30

### Fixed

- **Digits right after a letter of any alphabet stay as written**, as digits right after the letters A to Z already did. A quantity written directly after a word with no space, such as "約12,345", no longer rounds, unless the word is a listed currency word, such as "Kč12,345".
  Before: `ROUND_DYNAMIC("Ä12345")` → `"Ä10,000"` and `ROUND_DYNAMIC("約12,345")` → `"約10,000"`
  After: `ROUND_DYNAMIC("Ä12345")` → `"Ä12345"` and `ROUND_DYNAMIC("約12,345")` → `"約12,345"`
- **A number of three or more space-separated groups right after a letter that ends no currency word stays as written**, instead of rounding each group on its own.
  Before: `ROUND_DYNAMIC("A1 234 567")` → `"A1 250 550"`
  After: `ROUND_DYNAMIC("A1 234 567")` → `"A1 234 567"`

## [0.6.41] - 2026-12-29

## [0.6.40] - 2026-12-29

### Changed

- **The Sheets library exposes only `ROUND_DYNAMIC` and names that start with `DR_`**: its helper functions, such as `toNumber`, are no longer top-level names, so a script of your own that called one no longer can. Formulas return the same results.

## [0.6.39] - 2026-12-28

### Fixed

- **A number right before an underscore stays as written**, as a number right after one already did, and the text's other numbers still round.
  Before: `ROUND_DYNAMIC("2024_01")` → `"2,000_01"` and `ROUND_DYNAMIC("5,678 and 12345_east")` → `"5,500 and 10,000_east"`
  After: `ROUND_DYNAMIC("2024_01")` → `"2024_01"` and `ROUND_DYNAMIC("5,678 and 12345_east")` → `"5,500 and 12345_east"`
- **`num_top` takes a whole number of 1 or more**: any other value returns an error that names the parameter and shows the value.
  Before: `ROUND_DYNAMIC(A1:A3, 0, -1, 0)` → `[4400000, 980000, 42000]`
  After: `ROUND_DYNAMIC(A1:A3, 0, -1, 0)` → the error `num_top must be a whole number of 1 or more, got 0`

## [0.6.38] - 2026-12-28

### Fixed

- **A whole-number offset typed as text rounds as its number**, as a fractional one already did.
  Before: `ROUND_DYNAMIC(1234, "-1")` → `NaN`
  After: `ROUND_DYNAMIC(1234, "-1")` → `1200`
- **An offset that is not a number returns a clear error**: the error names the parameter and shows the value.
  Before: `ROUND_DYNAMIC(1234, "abc")` → an error about the call stack
  After: `ROUND_DYNAMIC(1234, "abc")` → the error `offset must be a number, got "abc"`

## [0.6.37] - 2026-12-28

## [0.6.36] - 2026-12-27

## [0.6.35] - 2026-12-22

## [0.6.34] - 2026-12-22

## [0.6.33] - 2026-12-22

## [0.6.32] - 2026-12-19

### Changed

- **A month-day stays as written**: a month name beside a day number with no year ("Nov 29", "29 Nov", "November 29", "Nov 29th") keeps its digits, and the cell's other numbers round.
  Before: `ROUND_DYNAMIC("Nov 29")` → `"Nov 30"` and `ROUND_DYNAMIC("Due Nov 29, 12,345 units")` → `"Due Nov 30, 10,000 units"`
  After: `ROUND_DYNAMIC("Nov 29")` → `"Nov 29"` and `ROUND_DYNAMIC("Due Nov 29, 12,345 units")` → `"Due Nov 29, 10,000 units"`

## [0.6.31] - 2026-12-18

## [0.6.30] - 2026-12-18

## [0.6.29] - 2026-12-17

## [0.6.28] - 2026-12-16

## [0.6.27] - 2026-12-15

## [0.6.26] - 2026-12-15

## [0.6.25] - 2026-12-12

## [0.6.24] - 2026-12-10

### Changed

- **A final period keeps the sign before it**: a cell that ends in a currency or percent sign and a period keeps the sign and the period, and an identifier followed by a final period stays as written.
  Before: `ROUND_DYNAMIC("45%.")` → `"45"`, and `ROUND_DYNAMIC("1,234 kr.")` → `"1,000"`
  After: `ROUND_DYNAMIC("45%.")` → `"45%."`, and `ROUND_DYNAMIC("1,234 kr.")` → `"1,000 kr."`
- **A footnote marker on each line of stacked years leaves them as written**: a cell whose every non-blank line is a year from 1900 to 2099 reads each line as a bare year.
  Before: `ROUND_DYNAMIC("2024*\n2025*")` → `"2,000*\n2,000*"`
  After: `ROUND_DYNAMIC("2024*\n2025*")` → `"2024*\n2025*"`

## [0.6.23] - 2026-12-08

## [0.6.22] - 2026-12-07

### Changed

- **A named-month date written with a hyphen, a slash, or a dot reads as a date**: a year inside "8-Dec-2026", "8/Dec/2026", or "Dec.8.2026" no longer rounds as a number.
  Before: `ROUND_DYNAMIC("8-Dec-2026")` → `"8-Dec-2,000"`
  After: `ROUND_DYNAMIC("8-Dec-2026")` → `"8-Dec-2026"`

## [0.6.21] - 2026-12-05

## [0.6.20] - 2026-12-05

### Changed

- **A number with a base prefix stays as written**: a number in base 16, 8, or 2, written with its prefix, is an identifier shape, and its digits are not decimal digits.
  Before: `ROUND_DYNAMIC("0x1E5")` → `"500"`
  After: `ROUND_DYNAMIC("0x1E5")` → `"0x1E5"`
- **A format mark inside a number gives no number**: a space, a currency sign, or a percent sign between a text's first digit and its last no longer disappears before the text is read, so the two parts read apart.
  Before: `ROUND_DYNAMIC("1$5")` → `"15"`
  After: `ROUND_DYNAMIC("1$5")` → `"1$5"`

## [0.6.19] - 2026-12-05

## [0.6.18] - 2026-12-03

## [0.6.17] - 2026-12-03

## [0.6.16] - 2026-12-02

## [0.6.15] - 2026-12-02

### Changed

- **An address stays as written, wherever it sits**: a web address, an email address, or a host name or an IP address with what follows it up to the next space (a port number, a path, a query, or a fragment) keeps every character, a date or a time included, alone in a cell or inside text. A host name without a port number ("db-12.prod.example.com") and an IPv6 address that ends in an IPv4 address ("64:ff9b::192.0.2.33") count too.
  Before: `ROUND_DYNAMIC("localhost:3000/api/users/4217")` → `"localhost:3000/api/users/4,000"`
  After: `ROUND_DYNAMIC("localhost:3000/api/users/4217")` → `"localhost:3000/api/users/4217"`

## [0.6.14] - 2026-12-02

## [0.6.13] - 2026-12-01

## [0.6.12] - 2026-12-01

## [0.6.11] - 2026-11-30

## [0.6.10] - 2026-11-30

## [0.6.9] - 2026-11-30

## [0.6.8] - 2026-11-29

## [0.6.7] - 2026-11-27

## [0.6.6] - 2026-11-27

## [0.6.5] - 2026-11-27

## [0.6.4] - 2026-11-27

## [0.6.3] - 2026-11-27

## [0.6.2] - 2026-11-26

## [0.6.1] - 2026-11-26

## [0.6.0] - 2026-11-25

## [0.5.22] - 2026-11-25

## [0.5.21] - 2026-11-25

## [0.5.20] - 2026-11-25

## [0.5.19] - 2026-11-25

## [0.5.18] - 2026-11-25

## [0.5.17] - 2026-11-24

## [0.5.16] - 2026-11-23

## [0.5.15] - 2026-11-23

## [0.5.14] - 2026-11-23

## [0.5.13] - 2026-11-23

## [0.5.12] - 2026-11-22

## [0.5.11] - 2026-11-20

## [0.5.10] - 2026-11-20

## [0.5.9] - 2026-11-19

## [0.5.8] - 2026-11-19

## [0.5.7] - 2026-11-18

## [0.5.6] - 2026-11-18

## [0.5.5] - 2026-11-18

## [0.5.4] - 2026-11-17

## [0.5.3] - 2026-11-17

## [0.5.2] - 2026-11-17

## [0.5.1] - 2026-11-16

## [0.5.0] - 2026-11-11

### Changed

- **A line break never groups digits**: digits on two lines read as two numbers, so a line break between digit groups no longer joins them into one spaced number. A space still groups.
  Before: `ROUND_DYNAMIC("Revenue 1 234\n567 units")` → `"Revenue 1,000,000 units"`
  After: `ROUND_DYNAMIC("Revenue 1 234\n567 units")` → `"Revenue 1 250\n550 units"`

## [0.4.0] - 2026-11-11

## [0.3.10] - 2026-11-10

## [0.3.9] - 2026-11-09

### Changed

- **A space groups thousands as a comma does, inside words too**: a space between digit groups counts only in the group shape, so a space-grouped number inside words rounds as one number, and spaced digit groups outside the shape read as no number.
  Before: `ROUND_DYNAMIC("Revenue 1 034 567 units")` → `"Revenue 1 034 550 units"`
  After: `ROUND_DYNAMIC("Revenue 1 034 567 units")` → `"Revenue 1,000,000 units"`

## [0.3.8] - 2026-11-05

### Changed

- **A digit run with a leading zero stays as written**: an account number, a code, or a ZIP code such as "02134" is an identifier shape, as a whole cell and inside text. "0", "0.5", and "0.0625" still round.
  Before: `ROUND_DYNAMIC("0012345678")` → `"10,000,000"`
  After: `ROUND_DYNAMIC("0012345678")` → `"0012345678"`

## [0.3.7] - 2026-11-04

### Changed

- **A code with a currency sign or brackets around it stays as written**: a phone number, an ISBN, or another identifier shape that fills the cell apart from a currency sign, a percent sign, a sign, or brackets stays, as it already did inside text.
  Before: `ROUND_DYNAMIC("$ 4165 5512")` → `"$ 40,000,000"`
  After: `ROUND_DYNAMIC("$ 4165 5512")` → `"$ 4165 5512"`

## [0.3.6] - 2026-11-04

## [0.3.5] - 2026-11-03

## [0.3.4] - 2026-10-28

## [0.3.3] - 2026-10-23

### Changed (2026-10-23)

- **Text cells read like extension cells**: `ROUND_DYNAMIC` reads each text value through the Chrome extension's classification ladder and table step. Numbers inside text, unit numbers, and bracketed numbers round their digits in place; identifier shapes, dates, and times stay as written. A number still returns a number.
  Before: `ROUND_DYNAMIC("about 1,234 users")` → `"about 1,234 users"`
  After: `ROUND_DYNAMIC("about 1,234 users")` → `"about 1,000 users"`
- **A text cell that holds one number returns text**: the typed sign stays, as it does in the extension. The `RESULT_KIND` constant holds this choice.
  Before: `ROUND_DYNAMIC("$1,011")` → `1000`
  After: `ROUND_DYNAMIC("$1,011")` → `"$1,000"`
- **A year inside text rounds**, and a bare year typed as text stays, because dates are off. A year typed as a number rounds, as before.
  Before: `ROUND_DYNAMIC("2020")` → `2000`
  After: `ROUND_DYNAMIC("2020")` → `"2020"`
- **The full currency list**: every sign and code the extension reads, letter signs included, in place of `$`, `€`, `£`, `¥`.
  Before: `ROUND_DYNAMIC("R47")` → `"R47"`
  After: `ROUND_DYNAMIC("R47")` → `"R45"`
- **Identifier shapes stay**: digit groups split by spaces read as an identifier.
  Before: `ROUND_DYNAMIC("416 555 1234")` → `4000000000`
  After: `ROUND_DYNAMIC("416 555 1234")` → `"416 555 1234"`

## [0.3.2] - 2026-10-23

### Changed (2026-10-23)

- **Built from the shared library**: the Sheets file is now generated from the Chrome extension's shared rounding code and the Sheets entry source. `ROUND_DYNAMIC` returns what it returned before.

## [0.3.1] - 2026-10-22

### Added (2026-10-22)

- **Version on the help card**: the `ROUND_DYNAMIC` help card in Sheets shows a `[VERSION]` line. The bump workflow raises it after every merge that touches the Sheets function and writes the matching release heading in this changelog.

### Changed (2026-09-28)

- **A comma counts only in the group shape**: a first group of one to three digits, then groups of exactly three, before the decimal dot. Any other comma makes the string non-numeric, so it passes through unchanged. A European decimal comma is not read. The chrome extension and the Python port take the same rule.
  Before: `ROUND_DYNAMIC("13,63", -0.5)` → `1500`
  After: `ROUND_DYNAMIC("13,63", -0.5)` → `"13,63"`

### Fixed (2026-08-25)

Brought `ROUND_DYNAMIC`'s string parsing and float cleanup in line with the chrome extension's copy of the same logic, which already handled these cases correctly. A new shared test-case table (`js/round-dynamic-cases.json`) now runs against the extension, this file, and the Python port, so the three stay in agreement going forward.

- **Percent-sign inputs** now get the `%` stripped and the numeric value rounded, instead of passing through unchanged.
  Before: `ROUND_DYNAMIC("50%", -0.5)` → `"50%"`
  After: `ROUND_DYNAMIC("50%", -0.5)` → `50`
- **Sub-unit fractional-offset steps** now strip IEEE-754 floating-point noise, instead of returning it.
  Before: `ROUND_DYNAMIC(7, -0.6)` → `7.199999999999999`
  After: `ROUND_DYNAMIC(7, -0.6)` → `7.2`
- **Unicode dash and minus-sign variants** (en dash, em dash, minus sign, and other Unicode hyphen forms) at the start of a value now normalize to an ASCII `-` and read as a negative sign, instead of passing through unchanged.
  Before: `ROUND_DYNAMIC("−87654321", -0.5)` → `"−87654321"` (U+2212 MINUS SIGN)
  After: `ROUND_DYNAMIC("−87654321", -0.5)` → `-90000000`
- **Symbol-only and separator-only strings** (a currency symbol or thousands separator with no digits, e.g. `"$"`, `","`, `"€"`, `"  $  "`) now pass through unchanged, instead of returning `0`. Stripping the symbol used to leave an empty string, and `Number("")` is `0`; a value with no digits at all is now treated as non-numeric instead.
  Before: `ROUND_DYNAMIC("$", -0.5)` → `0`
  After: `ROUND_DYNAMIC("$", -0.5)` → `"$"`
- **Results carrying more than 12 significant digits** are now truncated to 12 significant digits, as a side effect of the float-noise strip above. This is a real precision loss at fine offsets on large or highly precise inputs, not only a fix for trailing float noise.
  Before: `ROUND_DYNAMIC(1234567890123, -12)` → `1234567890123`
  After: `ROUND_DYNAMIC(1234567890123, -12)` → `1234567890120`

## [0.3.0] - 2026-05-28

### Changed

- **Breaking:** Redefined the meaning of fractional offsets (`+0.5`, `+0.25`, `+1.5`, etc.) so that the sign of the offset determines whether the half/quarter step sits above or below the current order of magnitude. Previously `+0.5` and `-0.5` produced identical results (a latent bug); now `+0.5` rounds toward one-OoM-larger steps and `-0.5` rounds toward current-OoM steps. The default offset (`-0.5`) is bytewise-unchanged, so callers on the default path are unaffected.
- Whole-number results now return as integers, trimming a trailing `.0` from results under 10 (2026-05-26).
- The version record moved: the `Version:` header line was removed from `js/round_dynamic.js`, and this changelog is now the authoritative JS version record.

### Added

- **Feature 2:** Value-OoM floor. After rounding, the magnitude of the result is at least `10^floor(log10(|value|))` — i.e. a tens-of-millions value can never collapse to 0. Prevents the "small number simplifies to a bigger value than a bigger number" inversion that motivated this release.
- **Feature 3:** "No-coarser-than-x" floor for fractional offsets with `|trunc(offset)| >= 1`. The floor is gated by an internal `X_FLOOR_THRESHOLD` constant (default `1`), not exposed on the public signature.
- **Docs:** Added `## Note: decimal precision in Sheets` section to README (2026-05-24) explaining that `ROUND_DYNAMIC` (as a custom function) cannot set cell number formats directly. Includes guidance on manually applying a custom number format to match the offset's decimal count, with examples for offsets 0.5 and 0.25.

### Internal

- `X_FLOOR_THRESHOLD` is a module-level constant in `js/round_dynamic.js`. Tests exercise the alternate value by re-evaluating the source in a sandbox.

## [0.2.5] - 2026-04-24

### Changed

- `offset_other` now defaults to matching `offset_top` (was `0`), so a dataset call that sets only `offset_top` rounds every band the same way.
- Updated root README with better examples and a story-telling section.
- Added `.obsidian/` to `.gitignore`.

### Removed

- The dataset-aware single mode (`=ROUND_DYNAMIC(value, range, ...)`). The function now has two modes: single and dataset, chosen by whether the first argument is a cell range.

## [0.2.4] - 2026-01-01

### Changed

- **Performance (A1):** Optimized `datasetMode` and `datasetAwareSingleMode` to parse the input dataset once (50% reduction in regex calls).
- **Refactoring:** Extracted regex literals to file-scope constants (`CLEAN_REGEX`, `PARENS_REGEX`).
- **Refactoring:** Extracted default values and internal limits to named constants (`DEFAULT_OFFSET_TOP`, `VALIDATION_LIMIT`, etc.).


## [0.2.3] - 2024-12-31

### Changed

- Default offset changed from 0 to -0.5 in single mode (now consistent across all modes)
- Simplified JSDoc tooltip with link to full documentation
- Renamed modes: single-value → single, array → dataset, sort-safe → dataset-aware single
- Renamed parameter: grain → offset (and grain_top → offset_top, grain_other → offset_other)
- README substantially rewritten with improved examples

### Added

- Parameter validation: offset values must be between -20 and 20
- `tests.js`: Node.js test suite with 110 tests (run with `node tests.js`)
- `design.md`: technical design doc (replaces spec)

### Removed

- `DynamicRounding_Spec_v2_0.md`: replaced by `design.md`

### Verified

- Dates and times pass through unchanged in all modes

## [0.2.1] - 2024-12-27

### Fixed

- Floating point precision bug where boundary values (e.g., 0.35) could round incorrectly

## [0.2.0] - 2024-12-27

### Changed

- **BREAKING:** New offset model - offset is now an order-of-magnitude offset, not a fraction
  - `0` = current OoM (was `1.0`)
  - `-1` = one OoM finer (was `0.1`)
  - `0.5` = half of current OoM
  - `-1.5` = half of one OoM finer (new capability)
- **BREAKING:** New signatures with three distinct modes:
  - Single: `=ROUND_DYNAMIC(value, [offset])` - default offset=0
  - Dataset: `=ROUND_DYNAMIC(range, [offset_top], [offset_other], [num_top])` - defaults -0.5, 0, 1
  - Dataset-aware single: `=ROUND_DYNAMIC(value, range, [offset_top], [offset_other], [num_top])`
- Parameter names simplified: `offset_top_order` → `offset_top`, `num_top_orders` → `num_top`

### Removed

- Parameter validation (no guardrails for now)
- Backward compatibility parameter shifting logic

## [0.1.0] - 2024-12-18

### Added

- Initial release
- `ROUND_DYNAMIC` custom function for Google Sheets
- Magnitude-aware rounding with configurable offset
- Dataset-aware rounding
  - Automatic max magnitude detection from the input dataset
  - Finer offset for top magnitude tier, coarser offset for smaller numbers
- Array input/output (spill ranges)
- Handles numbers formatted as text (parses commas, currency symbols, parentheses)
- Non-numeric values pass through unchanged