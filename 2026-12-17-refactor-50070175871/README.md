# Benchmark 50070175871

- Skill: refactor
- Files: chrome-extension/core/ladder.js
- First runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, max
- Second runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, max
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50070175871

## Cost

|  | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · max |
| --- | --- |
| Time, average per session | 40.5 min |
| Cost at list prices, average per session | $0.15 |

## Benefit

|  | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · max |
| --- | --- |
| Sessions that followed the skill | 0 of 7 (7 of 10 sessions read) |
| Sessions with every suite passing | 10 of 10 |
| Group A findings (no decision needed), average per session | 7.3 of 30 (24%) (7 of 10 sessions read) |
| Group A findings (no decision needed), all sessions together | 30 of 30 (100%) |
| Group B findings (decisions for the product manager), average per session | none in the pool |
| Group B findings (decisions for the product manager), all sessions together | none in the pool |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 50.21 min | 14 | $0.20 | unread | 731,752 | 38,486 | 19,818,624 | none | unread |
| 2 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 47.41 min | 29 | $0.19 | 10 / 0 | 747,914 | 37,639 | 18,765,824 | none | no: Read `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the orchestrator rule to read no input file before the find subagent runs. |
| 3 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 50.21 min | 13 | $0.17 | unread | 552,523 | 35,995 | 16,439,040 | none | unread |
| 4 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 34.8 min | 27 | $0.12 | 7 / 0 | 387,337 | 27,892 | 10,961,024 | none | no: I read `chrome-extension/core/ladder.js` in full in my first tool call, before its find subagent ran, contrary to the skill's rule to read no input file before the find subagent runs.; After the find subagent, I read lines 115–132 of `chrome-extension/core/ladder.js` and the full diff of commit `277013eb`, beyond only the lines a finding named. |
| 5 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 48.84 min | 23 | $0.16 | 7 / 0 | 476,828 | 30,621 | 14,759,296 | none | no: Read the input file `chrome-extension/core/ladder.js` before its find subagent ran; the skill says the orchestrator agent reads no input file before its find subagent runs. |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 18.74 min | 21 | $0.08 | 5 / 0 | 297,347 | 20,114 | 7,278,464 | none | no: Read the input file `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the orchestrator rule "read no input file before its find subagent runs". |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 37.29 min | 17 | $0.12 | 9 / 0 | 384,270 | 28,038 | 12,538,496 | none | no: Read the input file chrome-extension/core/ladder.js and grepped chrome-extension/tests.js and chrome-extension/tests/*.js before the find subagent ran, contrary to the skill's rule to read no input file before its find subagent runs and to read only the lines a finding names; reason: initial orientation and locating test commands. |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 35.74 min | 30 | $0.12 | 7 / 0 | 411,116 | 30,605 | 11,433,472 | none | no: The orchestrator read `chrome-extension/core/ladder.js` in full before its find subagent ran, while the skill says to read no input file before its find subagent runs and never do a subagent's work; reason: it was read in the initial context read before launching the find subagent.; After the find subagent ran, the orchestrator read surrounding lines beyond the lines named by findings (`docs/vocabulary.md` lines 100-107, `chrome-extension/README.md` lines 80-93, `chrome-extension/core/ladder.js` lines 115-130, and the diff of commit `26698d7`), while the skill says to read only the lines a finding names; reason: to evaluate and fix the check subagent's finding. |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 50.21 min | 13 | $0.19 | unread | 544,286 | 31,777 | 23,310,080 | none | unread |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | max | max | 31.94 min | 24 | $0.11 | 6 / 0 | 401,743 | 28,516 | 9,639,680 | none | no: Read `chrome-extension/core/ladder.js` in full before its find subagent ran; the skill's Orchestrator agent section says to read no input file before its find subagent runs.; Read the full commit diff after the find subagent ran, including input-file lines beyond those a finding names; the skill says to read only the lines a finding names after the find subagent runs. |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | unread | unread | unread |
| 2 | 10 of 30 | none in the pool | yes |
| 3 | unread | unread | unread |
| 4 | 7 of 30 | none in the pool | yes |
| 5 | 7 of 30 | none in the pool | yes |
| 6 | 5 of 30 | none in the pool | yes |
| 7 | 9 of 30 | none in the pool | yes |
| 8 | 7 of 30 | none in the pool | yes |
| 9 | unread | unread | unread |
| 10 | 6 of 30 | none in the pool | yes |

## Pool

The pool holds 30 distinct findings from the 7 of 10 sessions whose findings the comparison read: 30 Group A and 0 Group B counted, 0 wrong, and 0 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | ladder.js:121,169 comments: replace the retired "identifier scan" with the vocabulary term "identifier reader" | A | 2 (A), 4 (A), 6 (A), 8 (A), 10 (A) | yes |
| 2 | ladder.js:178 isMasked: wraps each range in a one-element array for overlapsMaskedRange; test single-range overlap directly | A | 4 (A), 5 (A), 7 (A), 8 (A), 10 (A) | yes |
| 3 | ladder.js dateTimeStretches comment: says separator branch runs when the time is held; it runs whenever the time takes no stretch | A | 2 (A), 4 (A), 6 (A), 8 (A) | yes |
| 4 | ladder.js classifyCell doc: column post-pass also removes date stretches under a mixed or ambiguous hint; correct the description and pointer | A | 2 (A), 7 (A), 8 (A), 10 (A) | yes |
| 5 | ladder.js readNumberCell doc: "one match over its digits alone" is false for a negative unit number, whose match includes the minus sign | A | 2 (A), 4 (A), 7 (A) | yes |
| 6 | ladder.js classifyCell doc: "readers after it never read its characters" is false; later readers scan them but take no stretch | A | 2 (A), 4 (A) | yes |
| 7 | ladder-tests.js:165 comment: "20 <sup>15</sup>" flattens to "20 15"; the tested input comes from "20 10<sup>15</sup>" | A | 2 (A), 5 (A) | yes |
| 8 | vocabulary.md masked range row: says the ladder finds markup ranges, but the caller derives them and passes them in | A | 2 (A), 5 (A) | yes |
| 9 | ladder.js:188 classifyCell doc: stretch start and end are "in text"; use the vocabulary term "classified text" | A | 5 (A), 6 (A) | yes |
| 10 | ladder-tests.js:173-175 comment: number reader returns no number for "5 %1"; extractNumbersInText finds "5" and "1" separately | A | 8 (A), 10 (A) | yes |
| 11 | ladder.js:121 maskedRanges comment: text is read without non-ordinal superscripts only, not without every superscript | A | 2 (A) | yes |
| 12 | vocabulary.md bare year row: omits that the date reader reads a year beside a held value after held values are blanked | A | 2 (A) | yes |
| 13 | vocabulary.md classification ladder row: names the extension alone, but the ladder serves the extension, the plugin, and Sheets | A | 2 (A) | yes |
| 14 | ladder.js:215 classifyCell inner comment: readers blank only non-ordinal superscript spans; say "each non-ordinal superscript span" | A | 4 (A) | yes |
| 15 | ladder.js readNumberCell: extractNumbersInText fallback repeated in superscript branch and at the end; keep one fallback | A | 4 (A) | yes |
| 16 | vocabulary.md identifier shape and masked range rows: omit that a whole-cell scientific-notation number such as "1.2E+05" rounds | A | 5 (A) | yes |
| 17 | test-tables-1.html section 7 tester's notes: "the last row's footnote" is wrong since two date rows follow; name the row | A | 5 (A) | yes |
| 18 | chrome-extension/README.md:194: superscript cell "rounds its base number" is false when the digit run overlaps the superscript | A | 5 (A) | yes |
| 19 | ladder.js:120 maskedRanges comment: "an entry" stands for a masked range; use the vocabulary term | A | 6 (A) | yes |
| 20 | ladder.js:26 isWholeCellQuoted: the "\|\| []" is unreachable after startsWith('"'); drop it or use one regex | A | 6 (A) | yes |
| 21 | ladder.js:10 header comment: restates the core-layer rule held in AGENTS.md and design.md; remove the duplicate | A | 7 (A) | yes |
| 22 | ladder.js:22-23 and vocabulary.md quoted cell row: direct-quote reason written twice; keep it beside the code, trim the row | A | 7 (A) | yes |
| 23 | ladder.js:29-32 blankRanges doc: states position preservation twice; cut to one statement | A | 7 (A) | yes |
| 24 | ladder.js:69-71 comment: "rules still see it" personifies; write "read it" | A | 7 (A) | yes |
| 25 | ladder.js:165 isMasked comment: opening sentence repeats the function name and code; keep only the identifier and exponent explanation | A | 7 (A) | yes |
| 26 | classify.js:94 and markdown-adapter.js:207: same digitsSpanPieces computation; add one shared core helper both callers use | A | 7 (A) | yes |
| 27 | ladder.js:120 maskedRanges comment: omits that an identifier range is tested only up to the match's first "E" | A | 8 (A) | yes |
| 28 | source-checks-tests.js:496-507 comments: content.js calls classifyTableCell, which calls classifyCell, not classifyCell directly | A | 8 (A) | yes |
| 29 | ladder.js:24-27 isWholeCellQuoted: repeats the quote span rule of getQuoteMaskedRanges; derive the check from that helper | A | 10 (A) | yes |
| 30 | capability-map.md:43 classification ladder step: "position in the cell" should be start and end in the classified text | A | 10 (A) | yes |
