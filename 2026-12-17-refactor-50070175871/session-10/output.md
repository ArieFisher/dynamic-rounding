## Findings
- chrome-extension/core/ladder.js:121,169 — the comments call the identifier reader the "identifier scan"; use the vocabulary term "identifier reader" from docs/vocabulary.md. [A]
- chrome-extension/tests/ladder-tests.js:173-175 — the comment says the number reader reads "5 %1" as one number; toNumber returns null and extractNumbersInText reads "5" and "1" separately, with the superscript masked range removing "1". [A]
- chrome-extension/core/ladder.js:201-202 — the JSDoc says the column post-pass settles the day and month of an ambiguous date stretch; under a mixed or ambiguous format hint the post-pass removes every date stretch of each cell that holds an ambiguous date (table.js resolveAmbiguousDates; docs/vocabulary.md column post-pass row). [A]
- chrome-extension/core/ladder.js:24-27 — isWholeCellQuoted repeats the ASCII double-quote span rule held by getQuoteMaskedRanges in core/numbers-in-text.js; derive the whole-cell check from that helper so the quote rule has one copy. [A]
- chrome-extension/core/ladder.js:178 — isMasked wraps each masked range in a one-element array to call overlapsMaskedRange; use a single-range overlap helper in core/numbers-in-text.js that both overlapsMaskedRange and isMasked call, removing the per-range array. [A]
- docs/capability-map.md:43 — the classification ladder row says a stretch has its "position in the cell"; the vocabulary stretch row and classified text row say its start and end count in the classified text. [A]

## Steps not followed
- Read `chrome-extension/core/ladder.js` in full before its find subagent ran; the skill's Orchestrator agent section says to read no input file before its find subagent runs.
- Read the full commit diff after the find subagent ran, including input-file lines beyond those a finding names; the skill says to read only the lines a finding names after the find subagent runs.

## Agent and LLM
- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider: DeepInfra; model ID: `deepseek-ai/DeepSeek-V4.1-Flash-1214`)
- Subagents: find, action, review, and check all ran as the `general` subagent type on the same session LLM and effort, with no model or effort override.

## Commits
- `a25023b85d56e05702da2f7fc5bad8ee306f6d14` — `refactor: clean up chrome-extension/core/ladder.js`

## Reviews
- Review subagent for `chrome-extension/core/ladder.js` (commit `a25023b85d56e05702da2f7fc5bad8ee306f6d14`): APPROVE. Findings: none.
- Check subagent for branch `refactor/asx-20261217`: APPROVE. Findings: none.

## Test suites
- `node chrome-extension/tests.js`: Passed: 6248, Failed: 0
- `node js/tests.js`: 913 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: Passed: 112, Failed: 0
- `node scripts/build-sheets.js --check`: exit 0 (no output)

## Issue drafts
None.

## Skill chat reply

chrome-extension/core/ladder.js
- Group B findings: none.
- Group A and Group B counts: 6 Group A, 0 Group B.
- Judgement calls: None.

Totals: 6 Group A, 0 Group B.

### Cost report

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 28 min · 9.5M tokens · 95% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   920k    96%     0%
find                first  1     16 min  5.0M    95%     0%
action              first  1     4 min   2.1M    97%     0%
review              first  1     3 min   921k    91%     0%
check               first  1     3 min   550k    86%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     27 min  9.5M    95%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 173k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  243    9      62k               600k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  243    6 A / 0 B  5.0M  2.1M    921k
```

Findings: A 6, B 0
