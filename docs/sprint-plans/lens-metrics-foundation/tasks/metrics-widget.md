---
id: metrics-widget
branch_prefix: feature
depends_on: [metrics-module]
plan_version: 1
---

## Goal

The sidebar holds a "Lens metrics" section: a disclosure, open by default, below the lens control and above the "Advanced" disclosure, styled as "Advanced" is. It holds three rows of label and value:

```
rounding error        4.3%
distinct values       9 → 5
significant digits    7.0 → 1.7
```

Rounding error shows one decimal place as a percentage, so 0.04% shows as 0.0%. Distinct values shows two integers. Significant digits shows two figures with one decimal place each. One sidebar function draws the three rows from a lens metrics record in the shape the metrics module returns, and draws three blank values from null. This task draws from a record a test supplies; it connects no topic and changes no request.

## Acceptance tests

- `node chrome-extension/tests.js` passes and holds tests that:
  - the section sits after the lens control section and before the "Advanced" disclosure, and is open when the sidebar loads;
  - the draw function writes "4.3%", "9 → 5", and "7.0 → 1.7" for a record holding those figures;
  - it writes "0.0%" for a rounding error of 0.0004;
  - it writes three blank values for null.
- `chrome-extension/README.md` describes the section, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
