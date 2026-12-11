---
id: metrics-module
branch_prefix: feature
plan_version: 1
---

## Goal

The extension's number library holds one module of pure functions that turn a list of pairs, each an original value beside its simplified value, into the three lens metrics, and one pure function that holds the lens choice rule. The module reads no page, no settings, no bus, and no rounding function: which values join the list, and how each was simplified, is the caller's input. `docs/sprint-plans/lens-metrics-foundation/sprint.md` holds the definitions, the rule, and its edge cases.

- Rounding error: the sum of each pair's absolute difference over the sum of the absolute originals, as a share; none when that sum is 0.
- Distinct values: the count of different values in a list, by numeric value, for the originals and for the simplified values.
- Significant digits: for one value, the count from its first nonzero digit to its last nonzero digit, with the sign, the decimal mark, group marks, and leading and trailing zeros left out; a zero inside the run counts; 0 counts as 1. The figure is the mean over the list, for the originals and for the simplified values.
- The lens choice rule: given the figures at -0.5 and at -0.25, it returns -0.25 or -0.5.

One case table, beside the rounding case table under `js/`, holds the contract: each case lists originals, simplified values, and the expected figures, and a second set of cases lists two metrics records and the expected lens. The content script loads the module from the manifest's content script list.

## Acceptance tests

- `node chrome-extension/tests.js` runs every case of the new case table against the module and passes; changing one expected figure in the table makes it fail.
- The case table holds at least: an empty list, a list of zeros, negatives, decimals, a value already round, 20 beside 20.0 (one distinct value), 20 beside -20 (two), 1,005 (4 significant digits), 4,200,000 and 0.25 (2 each), and 0 (1).
- The rule's cases hold each of the five worked datasets in the sprint's Design, as metrics records, with its expected lens, and these edge cases: equal distinct values (-0.5), rounding error at -0.5 of 0 (-0.5), rounding error at -0.5 of none (-0.5), significant digits at -0.25 of exactly 2 with distinct values lower and a fall of exactly 70% (-0.5).
- `docs/vocabulary.md` defines each term the module introduces that the vocabulary lacks, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
