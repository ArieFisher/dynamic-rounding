## Findings

chrome-extension/core/ladder.js:68 — The comment "findDates reads a bare year only when the text holds nothing else" does not match the date reader: findDates reads bare years when the whole text or every non-blank line is one (chrome-extension/core/dates.js:143-145), including stacked bare years. State that rule. [A]
chrome-extension/core/ladder.js:93-94 — "A held clock time with an AM/PM still counts for that last rule" is false for a time marked impossible or continuesANumber: readClockTime returns no meridiem on an impossible time (chrome-extension/core/dates.js:234-245) and findClockTimes returns no meridiem on a time that continues a number (chrome-extension/core/dates.js:262-267), while line 102 checks t.meridiem. Limit the sentence to a time held by a markup range or an address. [A]
chrome-extension/core/ladder.js:10 — The header uses "Core layer" where the vocabulary term is "core" (docs/vocabulary.md:302). [A]

## Steps not followed

- The orchestrator read `chrome-extension/core/ladder.js` before starting its find subagent, while the skill says to read no input file before its find subagent runs.

## Run details

- Agent: OpenCode
- LLM: DeepSeek V4.1 Flash 1214 (`deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214`)
- Branch: `refactor/asx-20261217`
- Mode: `full`
- Start time (UTC): `2026-12-17T19:13:37Z`

## Commits

- `4cac50e` refactor: correct comments in chrome-extension/core/ladder.js
- `496e52a` refactor: use the core vocabulary term in chrome-extension/core/table.js

## Reviews

### Review subagent: `chrome-extension/core/ladder.js`

Verdict: APPROVE

Findings: None.

Test suites run by the review subagent:
- `node scripts/build-sheets.js --check` — passed
- `node js/tests.js` — 913 passed, 0 failed
- `node js/doc-tests.js` — 90 passed, 0 failed
- `node chrome-extension/tests.js` — 6248 passed, 0 failed
- `node claude-code-plugin/tests.js` — 112 passed, 0 failed
- `bash scripts/check-vocab.sh --range 4cac50e~1 4cac50e` — passed
- `node scripts/comment-pointers.js --pairs chrome-extension/core/ladder.js` — no pairs
- `git show 4cac50e --check` — no whitespace errors

### Check subagent

Verdict: APPROVE

Finding:
- Location: `chrome-extension/core/table.js:14` (also present in the changed generated files at `js/round_dynamic.js:1768` and `claude-code-plugin/hooks/library.js:1762`)
- What: The comment says `Core layer: reads no page and calls no Chrome.`, while the changed comment in `chrome-extension/core/ladder.js:10` (and its copies at `js/round_dynamic.js:1520` and `claude-code-plugin/hooks/library.js:1514`) now says `Core: reads no page and calls no Chrome.` The two comments for the same core boundary now use different labels.
- Kind: Group A
- Mark: none (actionable; not marked as lines that can stay)

The finding was fixed in `496e52a`.

Test suites run by the check subagent:
- `node scripts/build-sheets.js --check` — exit 0
- `node js/tests.js` — 913 passed, 0 failed
- `node chrome-extension/tests.js` — 6248 passed, 0 failed
- `node claude-code-plugin/tests.js` — 112 passed, 0 failed
- `node js/doc-tests.js` — 90 passed, 0 failed

## Test suites run after the check fix

- `node scripts/build-sheets.js` — rebuilt `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`
- `node js/tests.js` — 913 passed, 0 failed
- `node js/doc-tests.js` — 90 passed, 0 failed
- `node chrome-extension/tests.js` — 6248 passed, 0 failed
- `node claude-code-plugin/tests.js` — 112 passed, 0 failed
- `node scripts/comment-pointers.js --pairs chrome-extension/core/table.js` — no output, exit code 0

## Issue drafts

None.

## Chat reply

chrome-extension/core/ladder.js — Group A: 3, Group B: 0
Judgement calls: None.
Totals: Group A: 3, Group B: 0

## Cost

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 11 min · 4.2M tokens · 94% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  363k    93%     0%
find                first  1     5 min   2.2M    94%     0%
action              first  1     1 min   376k    95%     0%
review              first  1     2 min   545k    94%     0%
check               first  1     2 min   389k    89%     0%
orchestrator agent  fixes  1     1 min   245k    99%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     10 min  3.9M    94%     0%
fixes  -     -     1 min   245k    99%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 59k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  241    6      36k               225k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  241    3 A / 0 B  2.2M  376k    545k
```

Findings: A 3, B 0
