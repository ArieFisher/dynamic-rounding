---
id: delimited-extension
branch_prefix: feature
depends_on: [label-value-column]
plan_version: 1
---

## Goal

A right-click on a `<pre>` element that holds CSV or TSV text registers it as a delimited block, and its table pillbox, the sidebar, and the menu toggle then act on it as on any table. The text stays in place: only numbers, dates, and the spaces after a shorter TSV value change, and a toggle off returns the page's text exactly. A delimited block gets no table pillbox at page load. The same holds for a file the browser opens as plain text.

`sprint.md` holds the rules under "Decisions" and the design under "delimited-extension": a third adapter lists the fields as cells, and the block holds one record.

## Acceptance tests

- In extension tests, a right-click on a `<pre>` of CSV and on one of TSV registers the block. Uneven rows, one field per row, one row alone, rows with no value to round, and the same text in a `<p>` register nothing. The load-time scan registers no `<pre>`.
- On and then off returns the exact text for each of these: a plain `<pre>`, a `<pre><code>`, and a `<pre>` whose values sit in colored `<span>` elements. In the `<pre><code>`, the numbers round. A number inside a link stays as written, and a value split across two elements stays as written.
- With the block on, no field has hover text. A re-apply pass on unchanged text writes nothing.
- With the block on, a toggle off returns the page's own text whole in each of these cases: a line added to the text node, a line that arrives in two parts, a new text node, and a page that rewrites the whole text.
- The first-row and first-column switches, a range expression, the lens preview, and the lens metrics read the fields as cells. With a range expression, the pulse covers the boxes of the fields in the range, not the whole block.
- The same TSV text at tab widths of 4 and 8 keeps its column positions in each. A tab width the browser reports as a length counts as 8.
- A capture of a delimited block states its kind and holds its text as redacted text alone. A test checks that no word of the block's text is in the capture.
- Sections 19 and 20 of `docs/test-pages/test-tables-1.html` expect no table pillbox at load and one after a right-click. Section 19 also holds numbers with no group marks. The note in section 20 no longer states that the browser shows a raw `.csv` file this way. `node scripts/check-test-page.js 19 20` passes.
- A run in headless Chromium on a file served as `text/plain` registers the block after a right-click and simplifies it. The pull request states the result.
- The documents state the third table kind and how it differs from the other two, each difference with the reason it is forced: `docs/design.md`, `docs/table-kind-pairs.md`, `docs/capability-map.md`, "Table kinds behave alike" in `AGENTS.md`, `chrome-extension/README.md`, and the "delimited block", "hover text", and "markup range" rows of `docs/vocabulary.md`. The extension README states that a file the browser downloads is out of reach, and that lines of code with matching counts of commas read as delimited text.
- The tests under "Acceptance tests for every task" in `sprint.md` pass.

The pull request lists one manual test: on the manual test page, an apply from the sidebar with a range expression on section 20 shows the pulse over those fields alone.
