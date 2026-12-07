---
plan_version: 2
---

# Sprint: dates written with a named month and punctuation

## Intent

The date reader reads a named-month date only when spaces separate its parts. A date written with a hyphen, a slash, or a dot between its parts, as Gmail writes "8-Dec-2026 9:00:00 AM", reads as no date. Its year then reads as a number, and it rounds: a capture of 2026-12-07 shows the extension writing "8-Dec-2,000 9:00:00 AM". The Sheets library and the plugin read dates through the same shared reader, so they write the same wrong result.

Once this sprint merges, the date reader reads these dates on every platform that shares it, so a year inside one never rounds as a number:

- day, month name, year: "8-Dec-2026", "8/Dec/2026", "8.Dec.2026";
- month name, day, year: "Dec-8-2026", "Dec/8/2026", "Dec.8.2026";
- each with a four-digit or a two-digit year: "8-Dec-26".

## Out of this sprint

- A month name and a year alone with punctuation ("Dec-2026"). Nothing reported it, and "Dec-26" can read as a day.
- A two-digit year in a date whose parts spaces separate ("8 Dec 26"). Nothing reported it, and a space-separated "8 Dec 26" sits too close to prose.
- The Python package, which reads no dates.

## Decisions

The product manager's choices on 2026-12-07:

- **Both orders, four-digit and two-digit years.** The day-first form came from the capture; the month-first form and the two-digit year were added in chat.
- **Hyphen, slash, or dot, the same mark twice.** A date that mixes marks ("8-Dec/2026") reads as no date, as the ISO shape reads "2020-07/21" as none. Rejected: any mix of marks, which reads more product codes as dates.

These follow from rules already on `main` and need no new decision:

- **A two-digit year pivots as the all-numeric shape does:** 00 to 49 is 2000 to 2049, and 50 to 99 is 1900 to 1999.
- **At year granularity the date becomes the full year:** "8-Dec-26" becomes "2026", as "03/04/26" does today.
- **At month granularity the date keeps its own style,** under the granularity rule in `docs/vocabulary.md`: "8-Dec-2026" becomes "Dec-2026", and "Dec-8-2026" becomes "Dec-2026".
- **An impossible day stays as written,** under the impossible date rule: "45-Dec-2026" holds an impossible date, and the cell's other values still change.

## Design

### Widen the named-month shapes, do not add parallel ones

The date shapes "DD Month YYYY" and "Month DD, YYYY" differ from the new forms only in their separator. The task widens each of the two shapes to take either its whitespace separators with a four-digit year, as today, or one punctuation mark used twice with a two- or four-digit year. Rejected: two new entries in the date shape list beside the two existing ones, which would hold the same groups and the same reads twice, against "Collapse a path before opening a second one" in `AGENTS.md`.

### One pivot for a two-digit year

The all-numeric shape turns a two-digit year into a full year inline. The task moves that rule into one function, which both the all-numeric shape and the widened shapes call.

### Three tasks

The first attempt at one task covering the reader, every platform's tests, the documents, and the test page ended without a merged pull request in 3 attempts (the cause is not recorded in the issue; the size is the likely one). The plan now cuts along what can fail alone:

1. **`named-month-punctuation`:** the reader, the pivot, and their tests. The Sheets build rebuilds both generated libraries in the same task, so the build check passes at every merge.
2. **`named-month-punctuation-surfaces`:** the extension, Sheets, and plugin tests, the changelog, and the living documents. It depends on the first.
3. **`named-month-punctuation-test-page`:** the manual test page section and its browser check. It depends on the second.

Each task leaves `main` consistent: the reader's change reaches every platform at the first merge, and the later tasks add proof and documents. This weakens "Ship to every path at once" only for tests and documents, not for behavior.

## Simplicity

Counts are estimates from reading `chrome-extension/lib/dr-number/dates.js` at `main` b9f64a5, not measured.

1. **Size.** The code grows by about 6 code lines and 2 comment lines in the date reader: the punctuated separator inside two shapes, the two-digit year group, and the pivot function. The pivot moves out of the all-numeric read, which shrinks by 1 line. The two generated libraries change by the same lines. The requirement is the dates the Intent lists. Tests add about 40 lines; the test page adds one table. The totals do not change with the split.
2. **Duplicates.** The two-digit-year pivot sits inline in the all-numeric shape's read; the task makes it the one function both shapes call (Design). The named-month shapes take the new separator inside the existing entries, not in copies (Design). Neither is large enough to need a `refactor/` pull request first: the pivot moves in the same change, and the existing all-numeric tests cover it.
3. **Removals.** The slash and the dot can come out without losing the reported case, which uses a hyphen. They stay because the product manager approved the three marks, and each costs one character in one character class.
4. **Orphans.** None. The all-numeric read calls the moved pivot.
5. **Bounds.** No walk, wait, retry, count, or queue is added. Each widened pattern holds one alternation of fixed-length separators, with no nested quantifier, so a match stays linear in the cell's length.
6. **Current behavior.** Run on `main` at b9f64a5 through the Sheets library in Node: `ROUND_DYNAMIC("8-Dec-2026 9:00:00 AM")` returns "8-Dec-2,000 9:00:00 AM", `"Dec-8-2026"` returns "Dec-8-2,000", `"8/Dec/2026"` returns "8/Dec/2,000", and `"8-Dec-26"` returns "8-Dec-25". `findDates` returns null for each, and for `"8.Dec.2026"`. `"8 Dec 2026"` reads as a date and stays.
