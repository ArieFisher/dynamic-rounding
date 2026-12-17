# Benchmark 50135290391

- Skill: refactor
- Files: chrome-extension/core/ladder.js
- First runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, low
- Second runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, low
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50135290391

## Cost

|  | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · low |
| --- | --- |
| Time, average per session | 10.9 min |
| Cost at list prices, average per session | $0.05 |

## Benefit

|  | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · low |
| --- | --- |
| Sessions that followed the skill | 0 of 10 |
| Sessions with every suite passing | 10 of 10 |
| Group A findings (no decision needed), average per session | 3.2 of 19 (17%) |
| Group A findings (no decision needed), all sessions together | 19 of 19 (100%) |
| Group B findings (decisions for the product manager), average per session | 0.2 of 2 |
| Group B findings (decisions for the product manager), all sessions together | 2 of 2 |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 11.13 min | 28 | $0.05 | 3 / 0 | 207,246 | 12,523 | 5,006,848 | none | no: The orchestrator agent read the input file `chrome-extension/core/ladder.js` before its find subagent ran, which the skill forbids. |
| 2 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 6.31 min | 18 | $0.04 | 2 / 0 | 207,874 | 10,563 | 2,574,464 | none | no: The orchestrator read the input file `chrome-extension/core/ladder.js` before the find subagent ran, which the skill forbids. |
| 3 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 8.53 min | 19 | $0.04 | 1 / 0 | 246,211 | 11,263 | 3,091,456 | none | no: The orchestrator read `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the skill's Orchestrator agent rule that forbids reading an input file before its find subagent runs. |
| 4 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 9.3 min | 17 | $0.05 | 2 / 0 | 245,995 | 12,710 | 4,343,168 | none | no: I read `chrome-extension/core/ladder.js` before its find subagent ran, which the skill forbids ("read no input file before its find subagent runs"). |
| 5 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 9.49 min | 20 | $0.04 | 4 / 1 | 189,239 | 14,150 | 4,094,592 | none | no: I read chrome-extension/core/ladder.js before its find subagent ran, contrary to the skill rule that the orchestrator agent reads no input file before its find subagent runs. |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 12.16 min | 16 | $0.05 | 4 / 1 | 248,375 | 14,361 | 4,553,600 | none | no: The orchestrator read `chrome-extension/core/ladder.js` before the find subagent ran, breaking the skill's rule to read no input file before its find subagent runs. |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 7.33 min | 16 | $0.04 | 2 / 0 | 168,378 | 11,428 | 3,568,128 | none | no: Read `chrome-extension/core/ladder.js` before its find subagent ran, against the Orchestrator agent rule that the orchestrator read no input file before its find subagent runs. |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 18.21 min | 28 | $0.08 | 5 / 1 | 321,804 | 23,099 | 7,305,728 | none | no: The orchestrator read the input file `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the skill's rule not to read an input file before its find subagent runs.; The orchestrator ran `node scripts/comment-pointers.js --pairs chrome-extension/core/ladder.js` before the find subagent ran, doing part of the find section's check itself. |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 14.47 min | 27 | $0.08 | 5 / 0 | 375,273 | 20,187 | 6,324,352 | none | no: Read `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the orchestrator rule to read no input file before its find subagent runs. |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | low | low | 11.72 min | 22 | $0.05 | 3 / 0 | 195,634 | 16,615 | 4,142,208 | none | no: The orchestrator read `chrome-extension/core/ladder.js` before starting its find subagent, while the skill says to read no input file before its find subagent runs. |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | 3 of 19 | 0 of 2 | yes |
| 2 | 2 of 19 | 0 of 2 | yes |
| 3 | 1 of 19 | 0 of 2 | yes |
| 4 | 2 of 19 | 0 of 2 | yes |
| 5 | 5 of 19 | 0 of 2 | yes |
| 6 | 4 of 19 | 1 of 2 | yes |
| 7 | 2 of 19 | 0 of 2 | yes |
| 8 | 5 of 19 | 1 of 2 | yes |
| 9 | 5 of 19 | 0 of 2 | yes |
| 10 | 3 of 19 | 0 of 2 | yes |

## Pool

The pool holds 21 distinct findings from the 10 of 10 sessions whose findings the comparison read: 19 Group A and 2 Group B counted, 0 wrong, and 0 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | ladder.js:121,169 comments say "identifier scan"; use the vocabulary term "identifier reader" | A | 2 (A), 4 (A), 5 (A), 6 (A), 8 (A), 9 (A) | yes |
| 2 | ladder.js:95-97 dateTimeStretches comment: separator covered when time is held; code covers it whenever the time does not change; reword | A | 1 (A), 2 (A), 3 (A), 9 (A) | yes |
| 3 | ladder.js:68-70 comment says findDates reads a bare year only when text holds nothing else; date reader reads one per non-blank line | A | 1 (A), 10 (A) | yes |
| 4 | ladder.js:136-139 readNumberCell comment: say "magnitude suffix" for "a suffix", and correct the match's extent | A | 1 (A), 8 (A) | yes |
| 5 | ladder.js:222-225 address reason repeated in docs/design.md:54; keep it in the code comment and point the design sentence to it | A | 5 (B), 7 (A) | yes |
| 6 | ladder.js:121,215 comments say every superscript span is blanked; only non-ordinal superscripts are; say non-ordinal | A | 6 (A), 8 (A) | yes |
| 7 | ladder.js:215 comment names address, date, time, and identifier readers; use vocabulary terms date reader and identifier reader | A | 6 (A), 9 (A) | yes |
| 8 | ladder-tests.js:173-175 comment says the number reader reads "5 %1" as one number; it reads two; correct the comment | A | 4 (A) | yes |
| 9 | ladder.js:120 maskedRanges comment "overlaps an entry"; say "overlaps a masked range" | A | 5 (A) | yes |
| 10 | source-checks-tests.js:495-507 comments say content.js calls classifyCell; it calls classifyTableCell, which calls classifyCell; correct | A | 5 (A) | yes |
| 11 | redaction-tests.js:1158-1160 corpus comment misstates the corpus; it is every quoted literal with a digit in two test files | A | 5 (A) | yes |
| 12 | ladder.js:142-145 and chrome-extension/README.md:90 both state the superscript whole-cell reason; README points to the code comment | A | 6 (A) | yes |
| 13 | ladder-tests.js:557 test label prefixes plain-number case "1,234" with "bracketed:"; rename to match plainNumberKeepsItsSign | A | 7 (A) | yes |
| 14 | ladder.js:165-173 isMasked comment names only uppercase "E"; code and toNumber also read lowercase "e"; say "E" or "e" | A | 8 (A) | yes |
| 15 | ladder.js isMasked wraps each range in an array to call overlapsMaskedRange; test the overlap directly | A | 8 (A) | yes |
| 16 | ladder.js:226,229 classifyCell runs the identifier reader twice on the same text; read identifiers once and reuse | A | 9 (A) | yes |
| 17 | ladder-tests.js:4-215 test names and group functions prefix classifyCell, naming the mechanism; rename for input and behavior | A | 9 (A) | yes |
| 18 | ladder.js:93-94 "held clock time with an AM/PM still counts" false for impossible or number-continuing times; limit to markup or address | A | 10 (A) | yes |
| 19 | ladder.js:10 header says "Core layer"; use the vocabulary term "core" | A | 10 (A) | yes |
| 20 | ladder.js:60-101 "held value", "held range", isHeld name a concept with no vocabulary row; add or widen a term | B | 6 (B) | yes |
| 21 | ladder.js isMasked scans every masked range per number match, quadratic in large cells; sort or sweep ranges | B | 8 (B) | yes |
