## Findings

chrome-extension/app/model.js:8-9: the header comment says a publishing setter publishes "the whole new value" through DR_BUS, but setActiveTable and setActiveLensMetrics publish notices with empty payloads `{}` (the whole settings and error state are published only by setTableSettings and recordError); correct the comment to say the setter publishes its state-change topic [A]
chrome-extension/app/model.js:22-23: the lens-metrics comment says "The record is plain-value data, so the notice can cross to the extension's pages", but the lens metrics notice carries an empty payload; the record crosses in the redraw read's answer; correct the comment [A]
chrome-extension/app/model.js:55-58: the comment says "With no change, the setter publishes nothing" directly after "A switch to the same element still publishes"; "no change" means no change kind passed to setActiveTable, so say "With no change kind passed" [A]
chrome-extension/app/model.js:19-20, chrome-extension/content.js:190-191, chrome-extension/tests/controller-tests.js:2490: the reason a redraw read publishes no lens metrics notice ("its answer already carries the figures") is written in full in three code comments (and restated in docs/vocabulary.md:227); keep the reason once beside the model's setter and point to it from the other places [A]
chrome-extension/tests/controller-tests.js:387-422: the table-settings test names name the mechanism (`DR_MODEL.getTableSettings:` / `DR_MODEL.setTableSettings:`) instead of stating the input and expected result [A]
chrome-extension/app/model.js:7-8, 159-162, 232-235: the header comment says callers change stored state only through setters, but getTableOriginal and getTableFingerprint return the stored record and fingerprint by reference, so a caller can mutate them without a setter; decide whether to copy them like settings, lens metrics, and error rows, or state the exception in the comment [B]

## Steps not followed

None.

# Refactor run: chrome-extension/app/model.js

Agent: opencode
LLM: DeepSeek V4.1 Flash 1214 (provider: deepinfra)
Mode: full
Run label: asx
Branch: refactor/asx-20261221
Start time (UTC): 2026-12-21T01:27:42Z

## Commits

- `244885c0f7892931037356b0f3bf639d882f4d92` — `refactor: correct chrome-extension/app/model.js comments and test names`

## Reviews

- Review round 1 (commit `244885c0`): APPROVE — no findings. All changes are Group A: comment corrections, comment-pointer additions, test-name corrections, and the generated `docs/code-reasons.md` entry. No behavior, state, signatures, return values, or callers changed. The new comments and test names are accurate against the code, and the pointer sentence in `docs/vocabulary.md` matches the comment beside `setActiveLensMetrics`.
- Check (whole branch `refactor/asx-20261221`): No findings.

## Test suites run

- `node chrome-extension/tests.js` — Passed: 6307, Failed: 0
- `node scripts/comment-pointers.js --check` — 59 pointers to 40 comments passed
- `node scripts/comment-pointers.js --pairs chrome-extension/app/model.js docs/vocabulary.md` — pointer sentence and comment reviewed, they match
- `bash scripts/check-vocab.sh --range main HEAD` — passed
- `node scripts/build-sheets.js --check` — exit 0
- `node js/doc-tests.js` — 92 passed, 0 failed
- `node scripts/check-license-lines.js` — 92 files checked, passed
- `git show 244885c0 --check` — clean

## Issue drafts

None.

## Chat reply

chrome-extension/app/model.js
- chrome-extension/app/model.js:7-8, 159-162, 232-235: the header comment says callers change stored state only through setters, but getTableOriginal and getTableFingerprint return the stored record and fingerprint by reference, so a caller can mutate them without a setter; decide whether to copy them like settings, lens metrics, and error rows, or state the exception in the comment
- Group A: 5, Group B: 1
- Judgement calls: None.

Totals: Group A: 5, Group B: 1.

### Cost report

```text
Refactor cost: refactor/asx-20261221, mode full, 1 files (estimates)
Elapsed 11 min · 7.1M tokens · 95% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  920k    95%     0%
find                first  1     5 min  3.3M    95%     0%
action              first  1     3 min  1.6M    96%     0%
review              first  1     1 min  623k    91%     0%
check               first  1     1 min  686k    90%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     11 min  7.1M    95%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 83k)
File                           Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js  264    13     48k               715k

Find, action, and review, by file
File                           Lines  Findings   Find  Action  Review
chrome-extension/app/model.js  264    5 A / 1 B  3.3M  1.6M    623k
```

Findings: A 5, B 1
