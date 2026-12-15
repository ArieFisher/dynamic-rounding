## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Time | 19 min ± 3 min | 30 min ± 5 min |
| Cost at list prices | $8.00 ± $2.50 | $0.10 ± $0.05 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| A findings (no decision needed) | 14.5 ± 2 | 6 ± 2 |
| B findings (decisions for the product manager) | 1.5 ± 1 | 0.5 ± 1.5 |

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | A / B findings | New input tokens | Output tokens | Cache read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | high | high | 18.54 min | 30 | $9.04 | 13 / 1 | 616,357 | 110,661 | 17,436,142 |
| 2 | Claude Code | Opus 5.5 | Anthropic | high | high | 21.66 min | 26 | $9.37 | 16 / 1 | 580,483 | 120,103 | 19,717,043 |
| 3 | Claude Code | Opus 5.5 | Anthropic | high | high | 16.78 min | 46 | $6.10 | 15 / 2 | 426,877 | 69,379 | 12,339,826 |
| 4 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 27.28 min | 17 | $0.09 | 5 / 0 | 408,643 | 18,444 | 6,018,688 |
| 5 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 34.78 min | 39 | $0.10 | 8 / 0 | 351,473 | 30,771 | 9,390,720 |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 27.97 min | 23 | $0.10 | 5 / 2 | 408,400 | 21,909 | 8,776,704 |

## Quality

|  | Claude Code · Opus 5.5 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Review verdict | approved in round 1 (3 sessions), each approved again in round 2 after its round 1 fixes | approved in round 1 (2 sessions), blocked in round 1 and approved in round 2 (1 session) |
| Errors introduced | 12, all low severity. Its own review or check found 8, and all 8 were fixed (sessions 1, 2, and 3). I found 4 more, and none was fixed (sessions 1 and 2). | 9, all low severity. Its own review or check found 3, and all 3 were fixed (session 5). I found 6 more, and none was fixed (sessions 4, 5, and 6). |
| Findings missed | 8 | 17 |
| Tests | Every suite passed in all 3 sessions. | Every suite passed in all 3 sessions. Session 5 had one failure mid-run and fixed it before committing. |

Each session's review ran on the session's own agent and LLM, so each verdict is a self-review.

## Findings only some combinations made

**Claude Code · Opus 5.5 (Anthropic) · high only**

- **The exclusion check returns a reason word that no caller reads** (session 1 and session 2 as Group A, session 3 as Group B). Right: `classifyCell` only tests whether a reason exists, and the suites stayed green after the change. Session 3's routing is the right one, because the rename changes a top-level function in the Sheets library.
- **Ladder tests merged into case tables under behavior headings** (sessions 1, 2, and 3). Right: AGENTS.md asks for one case table for each behavior.
- **Test names use option keys (`simplifyFirstRow is false`) instead of switch names** (sessions 2 and 3). Right: the vocabulary and the sidebar name the switches.
- **The ladder header's list of callers is narrower than the real callers** (sessions 1, 2, and 3). Plausibly right: the general wording cannot go false when a caller is added. No session named a missing caller.
- **The ladder reads a cell's identifiers twice** (session 1 made the change; session 2 found it and skipped it). Right as a finding. Session 1's fix removes `getAddressRanges` and changes the output of `getIdentifierMaskedRanges`, so it needs the decision session 2 describes.
- **`findDates` returns null when it finds nothing** (session 1). Right as a cleanup. It changes an exported function's output, which raises the same classification question.
- **The quoted cell vocabulary row names the extension alone** (sessions 2 and 3). Right: Sheets and the plugin run the same `classifyCell`.
- **The address reason sits in two places** (sessions 1 and 2, moved in opposite directions). Session 2 is right: it kept the reason beside the code and left a pointer in the design document, as "Keep the reason beside the code" asks. Session 1 moved the reason out of the code.
- **The `isMasked` comment names only superscript cells as split by `extractNumbersInText`** (session 2). Right: a cell with a date or time also goes to `extractNumbersInText`.
- **Test names mix "date switch" with "dates switch"** (session 3, issue draft). Right. It was correctly kept out of scope.
- **Group B: an impossible time with AM/PM does not hold its neighbor without AM/PM** (session 1). Right: the session ran the ladder on both texts.
- **Group B: a quoted date or time inside a cell changes, while quoted numbers stay** (session 2). Right: `readDatesAndTimesHoldingRanges` receives only markup and address ranges, and the quote ranges join the masked range list for numbers alone.
- **Group B: the quoted-cell helper's name** (session 3). Right as routing: renaming a top-level function in the Sheets library changes an interface outside the repository.

**opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high only**

- **The "5 %1" test comment says the number reader reads it as one number** (sessions 5 and 6). Right: `readNumberCell` sends a superscript cell to `extractNumbersInText` before the number reader runs. The vocabulary also rules that a format mark between digits gives no number. Session 5's wording names the real path. Session 6's wording is true but implies that the number reader runs.
- **`isMasked` wraps each range in a one-element list for `overlapsMaskedRange`** (session 4 inlined the check, session 5 added a shared helper). Session 5 is right and session 4 duplicates the predicate. Session 2's list split also removes this wrapper, without naming it as a finding.
- **The classification comment says "in text" instead of "in the classified text"** (session 5). Right: "classified text" is the vocabulary term.
- **The `isMasked` comment says "E", but the code tests `[eE]`** (session 6). Right, by the regular expression.
- **The column post-pass comment points to `isAmbiguousDate`, changed to `readAmbiguousDate`** (session 6). Not verified: `isAmbiguousDate` exists, since session 1's test helper calls it. Nothing shown proves `readAmbiguousDate` exists.
- **Rounding-pass test names say "wholeCellQuote"** (session 6). Right: "quoted cell" is the vocabulary term.
- **The masked range row says the ladder finds markup ranges** (session 5). Right: the caller passes them in.
- **The ladder header's load-order claim** (session 5). Session 3's find subagent also raised it, and its action subagent declined. Not verified: the extension loads core files through its manifest, and nothing shown proves the `LIBRARY_FILES` comment covers that order.
- **Group B: an ISO date-time's time escapes the hold for a time without AM/PM** (session 6). Not verified: the body of `dateTimeStretches` is not shown, and no session ran such a cell.
- **Group B: era years are read on text that still holds superscripts** (session 6). Plausible: `maskedRanges` passes `text`, not the blanked text, to `getEraYearMaskedRanges`. No session ran the cell "2024<sup>a</sup> AD".

## Findings every combination made

- "identifier scan" becomes the vocabulary term "identifier reader" (sessions 1, 2, 3, and 4).
- The ISO date-time separator comment no longer says "its time is held" for a time that only takes no stretch (sessions 2, 3, 4, and 5).
- The column post-pass comment now says the pass also removes a cell's dates under a `mixed` or `ambiguous` format hint (sessions 3 and 4).
- The comment on reading with superscripts blanked now names its readers by vocabulary terms (sessions 3 and 6).
- The masked range comment now points to `isMasked` for the identifier exception (sessions 2 and 4).

## Changes that look wrong

- **Session 1:** it filed as Group A changes that remove or reshape exported functions:
  - `getAddressRanges` was removed from `DR_NUMBER` and from the Sheets library.
  - `findIdentifiers` lost its `shapes` input.
  - The outputs of `getIdentifierMaskedRanges` and `findDates` changed.
  - `getExclusionReason` was renamed.

  AGENTS.md lets a cleanup skip a decision only when no exported function loses an input or output. Sessions 2 and 3 held the same kind of change back for a decision.
- **Session 1:** it moved the address reason out of the code comment into a pointer to the design document. This reverses "Keep the reason beside the code."
- **Session 2:** it renamed `getExclusionReason` to `isExcluded` and reordered the arguments as Group A. This changes the same Sheets library global that session 3 routed to Group B.
- **Session 2:** it split the identifier masked ranges into a second list and rewrote the vocabulary's masked range rule from one list to two. The one-list design rested on a stated reason: a new kind of masked text needs only one more source. That reason now covers part of the ranges. This is a design change made with no decision.
- **Session 4:** the inlined overlap test duplicates the predicate in `overlapsMaskedRange`. Session 5's review blocked the same change.
- **Session 5:** the new `values` field holds what `isoPairs`, `dates`, and `times` already determine, and it marks each value twice. AGENTS.md asks for state that other state determines to come out, not go in.
- **Session 5:** `overlapsRange` became a `const` only after a function declaration failed the package-object check. This works around that check instead of satisfying it, though `matchRanges` already does the same.
- **Session 5:** the vocabulary's masked range row now restates the exponent rule that the `isMasked` comment holds, so that rule has two copies.
- **Session 5:** the table step's header comment drops the load-order fact and leaves no pointer to where the fact now lives.
- **Session 6:** the `readAmbiguousDate` pointer replaces a function known to exist with one that nothing shown proves exists.
- **Session 6:** the new "5 %1" comment implies that the number reader runs on a superscript cell. It does not run on that cell.

## Steps a session skipped or could not follow

- **Sessions 1 to 6:** pushing the branch and opening a pull request were skipped, as the benchmark rules require.
- **Sessions 1, 2, and 3:** the subagent effort setting was not passed. Each prompt asked for high effort in words instead, and session 2 calls this an oversight.
- **Sessions 4, 5, and 6:** the `general-purpose` subagent type on Opus is not available in opencode, and opencode has no model or effort setting for subagents. Each session ran `general` subagents on its own LLM. This is a forced difference of the agent.
- **Sessions 4, 5, and 6:** the cost report script exited with "no session transcript found". The message was kept as the cost report.
- **Session 2:** it left one Group A finding unmade: reading identifiers once.
- **Session 3:** it left one Group A finding unmade, because it judged the finding wrong. It applied the check's naming fix only to lines the branch wrote and drafted an issue for the rest.
- **Session 4:** the suite results it reports come from the review subagent. The output does not show the orchestrator agent running the suites.
