# Benchmark 49853517264

- Skill: refactor
- Files: chrome-extension/core/ladder.js
- First runs input: Claude Code, opus, medium
- Second runs input: Claude Code, opus, low
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/49853517264

## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · medium | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| Time, average per session | 6.7 min | 3.5 min |
| Cost at list prices, average per session | $3.40 | $2.39 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · medium | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| Sessions that followed the skill | 1 of 5 | 2 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |
| Group A findings (no decision needed), average per session | 4.8 of 17 (28%) | 4.2 of 17 (25%) |
| Group A findings (no decision needed), all sessions together | 13 of 17 (76%) | 9 of 17 (53%) |
| Group B findings (decisions for the product manager), average per session | 1.2 of 9 (13%) | 1.8 of 9 (20%) |
| Group B findings (decisions for the product manager), all sessions together | 6 of 9 (67%) | 5 of 9 (56%) |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every combination found 5 of the 17 counted Group A findings and 2 of the 9 counted Group B findings.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | medium | medium | 7.5 min | 20 | $3.68 | 6 / 2 | 343,850 | 38,080 | 5,642,801 | none | no: Section 3 says to give the review subagent its section, the "needs no decision" list, the mode, the branch, and the commit "and nothing else". Its prompt also listed the suite commands to run and asked it to check each comment claim against the code, to make the run reproducible without the skill file.; Section 4 says to give the check subagent its section, the mode, and the branch "and nothing else". Its prompt also held the diff command and one-line definitions of the finding kinds.; The action subagent's prompt also held the repository's commit rules (author flags, rebuild of the generated libraries, staging by name), which AGENTS.md sets and the skill does not name. |
| 2 | Claude Code | Opus 5.5 | Anthropic | medium | medium | 8.77 min | 21 | $3.84 | 7 / 1 | 361,145 | 39,558 | 5,764,690 | none | no: Step 1: git set origin/main as the branch's upstream when it created the branch from origin/main; I unset the upstream right after, so the branch ends with none.; Check finding (rounding pass versus simplification pass): the skill says to make a Group A finding as given. In place of renaming "rounding pass" to "simplification pass" in the four places the check named, I changed the ladder header, a line already in the branch's diff, back to "rounding pass". The term "rounding pass" appears in about 20 places, a test piece's file name included, so the rename would have grown the diff far past the file; the one-line edit removes the same disagreement. |
| 3 | Claude Code | Opus 5.5 | Anthropic | medium | medium | 6.89 min | 17 | $3.18 | 7 / 0 | 321,377 | 28,573 | 4,692,145 | none | no: Subagents ran as the `general-purpose` type, the agent's general subagent type, with no model or effort passed, so none falls under rule 4.; Review round 1 finding 2 recommended going back to "the core folder's number files". I wrote "the core folder's files loaded ahead of this file" in its place, because isInRanges comes from settings.js, not a number file. The round 2 review approved that wording. |
| 4 | Claude Code | Opus 5.5 | Anthropic | medium | medium | 5.02 min | 17 | $3.33 | 5 / 0 | 363,690 | 24,384 | 3,948,904 | none | no: Section 3 and section 4 say to give the review and check subagents their section, the mode, the branch, and the commit "and nothing else". I also gave them the repository's test suite commands and a one-line meaning of each finding kind, so they could run the suites and sort findings without opening the skill file. |
| 5 | Claude Code | Opus 5.5 | Anthropic | medium | medium | 5.16 min | 15 | $2.95 | 5 / 2 | 310,451 | 26,479 | 4,061,934 | none | yes |
| 6 | Claude Code | Opus 5.5 | Anthropic | low | low | 4.43 min | 19 | $2.71 | 6 / 1 | 298,608 | 21,360 | 3,649,376 | none | no: Subagents ran as Claude Code's general-purpose type on Opus 5.5; the effort the session ran at (low) was inherited, as the skill asks.; Step 7 (push, pull request) skipped under benchmark rule 1, so no `## Cost` pull request body exists; the cost report is below. |
| 7 | Claude Code | Opus 5.5 | Anthropic | low | low | 3.42 min | 15 | $2.06 | 3 / 2 | 261,986 | 12,851 | 2,306,820 | none | no: Review round 1 finding 2 (Group A nit: replace the two filtered lists in isMasked with one `some` pass) was not made. The one-pass form would repeat the overlap helper's test, and the reviewer agreed the current code can stay. |
| 8 | Claude Code | Opus 5.5 | Anthropic | low | low | 3.81 min | 16 | $2.36 | 6 / 2 | 279,033 | 17,596 | 2,887,022 | none | no: Step 4 (cost report) ran after the check but before review round 3 finished, so round 3 of the review is missing from its figures. |
| 9 | Claude Code | Opus 5.5 | Anthropic | low | low | 2.36 min | 9 | $2.65 | 6 / 1 | 345,087 | 14,452 | 2,138,780 | none | yes |
| 10 | Claude Code | Opus 5.5 | Anthropic | low | low | 3.62 min | 15 | $2.18 | 6 / 1 | 271,889 | 13,947 | 2,514,964 | none | yes |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | 5 of 17 | 2 of 9 | yes |
| 2 | 6 of 17 | 1 of 9 | yes |
| 3 | 5 of 17 | 1 of 9 | yes |
| 4 | 4 of 17 | 0 of 9 | yes |
| 5 | 4 of 17 | 2 of 9 | yes |
| 6 | 4 of 17 | 3 of 9 | yes |
| 7 | 2 of 17 | 2 of 9 | yes |
| 8 | 5 of 17 | 2 of 9 | yes |
| 9 | 5 of 17 | 1 of 9 | yes |
| 10 | 5 of 17 | 1 of 9 | yes |

## Pool

The pool holds 29 distinct findings from the 10 of 10 sessions whose findings the comparison read: 17 Group A and 9 Group B counted, 2 wrong, and 1 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | ladder.js readDatesAndTimesHoldingRanges: "held range" and heldRanges name no vocabulary term; say markup range or address and rename the parameter | A | 2 (A), 3 (A), 5 (A), 8 (A), 9 (A), 10 (A) | yes |
| 2 | ladder.js isMasked: wraps each range in a one-item array for overlapsMaskedRange; split identifier ranges from the rest or compare directly | A | 4 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 3 | ladder.js header: the extension caller list (rounding pass, lens preview, data test) is incomplete; replace it with wording that covers every page cell | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | yes |
| 4 | ladder.js header: "the core folder's number files" called false for the sources of bare names; reword to the core folder's files loaded ahead | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | no: wrong, Session 1's review and session 4's check found that the number files span rounding.js through identifiers.js, which covers every name the ladder calls. |
| 5 | ladder.js maskedRanges comment: "overlaps an entry" uses the retired synonym entry; reword to "one of them" or "a masked range" | A | 2 (A), 3 (A), 4 (A), 5 (A), 7 (A) | yes |
| 6 | ladder.js isMasked comment: nine lines, last sentence restates the code; shorten to the exponent rule and one example | A | 3 (A), 6 (A), 8 (A), 9 (A), 10 (A) | yes |
| 7 | ladder.js header: the list of callers on every platform drifts and duplicates the capability map; remove the caller list from the comment | A | 6 (A), 8 (A), 9 (A), 10 (A) | yes |
| 8 | ladder.js dateTimeStretches comment: "its time is held" leaves out a time unchanged because the times switch is off; reword | A | 1 (A), 2 (A), 3 (A) | yes |
| 9 | ladder.js blankRanges comment: the performance reason runs three lines; shorten it to one line | A | 7 (A), 9 (A) | no: cosmetic |
| 10 | ladder.js classifyCell: three early returns of { stretches: [] } can merge into one condition | A | 5 (A), 9 (A) | yes |
| 11 | ladder.js readNumberCell and classifyCell comments: the superscript reason is written twice; keep one and point to it | A | 8 (A), 10 (A) | no: wrong, Sessions 8 and 10 found the two comments give different reasons, so neither repeats the other. |
| 12 | ladder.js header: the sentence on what classifyCell takes restates the destructuring; keep only what the code cannot show | A | 4 (A) | yes |
| 13 | ladder.js dateTimeStretches comment: it restates the clock time vocabulary row's rule; point to the row instead | A | 6 (A) | yes |
| 14 | ladder.js valuesRead: the name does not say it flattens the ISO pairs; rename to allDateTimeValues | A | 8 (A) | yes |
| 15 | ladder.js numberStretch: write the conditional takesPadding spread as one object expression | A | 10 (A) | yes |
| 16 | classify.js and markdown-adapter.js: digitsSpanPieces computed by the same expression twice; merge into one shared core function | A | 2 (A) | yes |
| 17 | ladder-tests.js "5 %1" superscript case comment: claims the number reader reads one number, but it reads none; correct the comment | A | 1 (A) | yes |
| 18 | ladder-tests.js superscript and markup-range cases: same behavior under one setup; fold each set into one case table | A | 1 (A) | yes |
| 19 | ladder-tests.js scientific notation test names: "gives one stretch" differs from siblings; reword to "holds one number stretch" | A | 2 (A) | yes |
| 20 | source-checks-tests.js dateTimeSwitches comments: "content.js only calls classifyCell" is false; content.js reaches it through classifyTableCell | A | 1 (A) | yes |
| 21 | ladder.js held/isHeld wording: "held" has no vocabulary row and sits near the retired "held cell"; add a row or rename throughout | B | 2 (B), 6 (A), 7 (B), 8 (B) | yes |
| 22 | ladder.js numberStretch: always write takesPadding as a boolean to drop the branch; changes the stretch shape callers and tests compare | B | 7 (B), 9 (B) | yes |
| 23 | ladder.js isWholeCellQuoted: rename to isQuotedCell to match the vocabulary term; the function is a Sheets library global | B | 5 (B), 6 (A) | yes |
| 24 | ladder.js classifyCell: a cell holding any date or time skips readNumberCell's whole-cell shapes and identifier check; decide whether they apply | B | 6 (B), 8 (B) | yes |
| 25 | ladder.js classifyCell: the identifier scan runs up to three times per cell; one scan could feed all three uses | B | 5 (B) | yes |
| 26 | numbers-in-text.js getExclusionReason: no caller reads the reason; replace it with a yes-or-no exclusion test in the ladder | B | 1 (B) | yes |
| 27 | ladder.js classifyCell input: hasSuperscript and superscriptRanges overlap; derive hasSuperscript inside the ladder | B | 1 (B) | yes |
| 28 | ladder.js findDates callers: "\|\| []" written twice because findDates returns null; make findDates return an empty list | B | 10 (B) | yes |
| 29 | numbers-in-text.js overlapsMaskedRange: called on lists that are not masked ranges; rename to overlapsAnyRange in every caller | B | 3 (A) | yes |
