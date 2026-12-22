---
id: hidden-copy
branch_prefix: fix
depends_on: [refactor-content]
plan_version: 1
---

## Goal

A patch lands only in a text piece the browser shows, on both table kinds. A cell that holds its value twice, once in a text piece the browser does not show and once in one it shows, rounds on screen, in either order, and the hidden piece keeps its text. A cell whose value no shown text piece holds takes no patch, so it carries no marker class and no hover text. This fixes the shop.app capture of 2026-12-08, where "$21.93" stayed as written beside a rounded "$109.00".

`sprint.md` holds the design: the map from a cell's rendered text to its text pieces reads only the pieces the browser shows. Read Chrome's documentation for the visibility read before stating how it behaves. A split value, such as a price drawn one character per element, stays as written.

## Acceptance tests

- An extension comparison test draws the same cells as a native table and as a grid: "$109.00" alone; "$21.93" in a `display: none` piece before a shown "$21.93"; the same with the hidden piece after; and a hidden "$4.56" before a shown "$21.93". After simplification under the shipped defaults, every cell shows its rounded value on screen, each hidden piece holds the text it held, and both tables show the same text. The test fails on `main`.
- A test of a cell whose only matching text piece is hidden finds the cell with no marker class and no hover text after simplification.
- A test built from the shop.app capture's shape, as a minimized synthetic copy under "Regression fixtures" in `AGENTS.md`, rounds the shipping cell and leaves the one-character-per-element total as written.
- A new section of `docs/test-pages/test-tables-1.html` holds a native table and a grid of these cells, with tester's notes and an expected-value comment the test page check reads, and `node scripts/check-test-page.js <that section>` passes on both tables.
- The rendered text row of `docs/vocabulary.md` states that a patch lands only in a text piece the browser shows.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
