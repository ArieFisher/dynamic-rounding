## Cost

|  | Claude Code · Sonnet 5.5 (Anthropic) · medium | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| Time | 3 min ± 3 min | 9.5 min ± 13 min |
| Cost at list prices | $2.00 ± $2.00 | $2.50 ± $0.50 |

## Benefit

|  | Claude Code · Sonnet 5.5 (Anthropic) · medium | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| A findings (no decision needed) | 3.5 ± 4 | 4.5 ± 2.5 |
| B findings (decisions for the product manager) | 0 | 0.5 ± 1 |

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | A / B findings | New input tokens | Output tokens | Cache read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Sonnet 5.5 | Anthropic | medium | medium | 25 s | 7 | $0.12 | 0 / 0 | 8,498 | 2,959 | 521,984 |
| 2 | Claude Code | Sonnet 5.5 | Anthropic | medium | medium | 4.08 min | 16 | $2.78 | 5 / 0 | 321,107 | 25,739 | 4,352,910 |
| 3 | Claude Code | Sonnet 5.5 | Anthropic | medium | medium | 4.64 min | 17 | $3.14 | 6 / 0 | 390,730 | 26,548 | 4,552,531 |
| 4 | Claude Code | Opus 5.5 | Anthropic | low | low | 3.71 min | 17 | $2.43 | 7 / 1 | 284,566 | 18,224 | 2,932,872 |
| 5 | Claude Code | Opus 5.5 | Anthropic | low | low | 22.15 min | 19 | $2.27 | 4 / 0 | 275,236 | 14,115 | 2,745,099 |
| 6 | Claude Code | Opus 5.5 | Anthropic | low | low | 2.29 min | 17 | $2.08 | 3 / 0 | 254,630 | 12,037 | 2,669,374 |

## Quality

|  | Claude Code · Sonnet 5.5 (Anthropic) · medium | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| Review verdict | approved in round 1, no round 2 (1 session); approved in round 1 and again in round 2 (1 session); no review, because the session made no commit (1 session) | approved in round 1 and again in round 2 (3 sessions) |
| Errors introduced | 2, both low. 1 fixed: a false "other files" wording in the ladder header (session 2, found by the check). 1 unfixed: a test comment that still reads "whole-cell quoted" after the rename (session 2, found here). | 12, all low or cosmetic. 6 fixed: the action subagent inlined a copy of the shared overlap test (sessions 4, 5, 6, found by review). In session 4, the review or the check also found three more, all fixed: comment reasons that were dropped, a helper placed between a doc comment and its function, and a masking comment that left out the superscript case. 6 unfixed. Session 4: a comment line over 100 characters that the check reported fixed, a sentence that uses both "hold" and "keep as written" for one concept, and a header stripped of its caller facts (all found here). Session 5: a stale commit message (found by review), and two comments made overgeneral (found here). |
| Findings missed | 5 (2 judged right) | 7 (4 judged right, 2 plausible but unverified) |
| Tests | Passed in sessions 2 and 3. Session 1 ran none, because it changed nothing. | Passed in all three sessions |

Each session's review ran on the session's own agent and LLM, so each verdict is a self-review.

## Findings only some combinations made

- **Rename `isWholeCellQuoted` to `isQuotedCell`:** Sonnet, sessions 2 and 3. Right: the vocabulary term is "quoted cell". The reviewer in session 2 asked whether a sheet formula could call this helper by name. No session checked that against the Apps Script documentation.
- **The ladder header's list of callers is out of date:** Sonnet, session 3. Plausible but unverified: the diff does not show whether the lens preview calls `classifyCell`.
- **Source-check test comments say content.js calls `classifyCell` directly:** Sonnet, session 3. Right: the ladder header itself states that `classifyTableCell` calls `classifyCell`.
- **Test comment "whole-cell quoted" becomes "quoted cell":** Sonnet, session 3. Right: "quoted cell" is the vocabulary term.
- **Trim the comment on the unknown-exclusion test:** Sonnet, session 2. Right: the removed lines restated the mechanism, and the kept lines still hold the reason for the isolated scope.
- **ISO date-time comment changes "its time is held" to "its time does not":** Sonnet, session 3. Plausible: under the vocabulary's separator rule, "does not change" covers a time whose switch is off as well as a held time. Not checked against the code.
- **"The readers after it never read its characters" becomes "no value read after it takes its characters":** Sonnet, session 3. Unclear: both read as true, and the diff does not show what the change corrects.
- **New `readDates` helper for `findDates(...) || []`:** Opus, session 4. Doubtful: the helper serves two call sites and adds a top-level name to both generated libraries. Session 1 rejected the same helper because it adds code.
- **Merge the three guard returns in `classifyCell` into one condition:** Opus, session 4. Wrong: behavior does not change, but one condition over 100 characters reads worse than three single-line guards.
- **Trim the header's callers and source pointers:** Opus, session 4. Wrong: those lines state facts about outside callers that the code cannot show, which the code style keeps.
- **Rename parameter `heldRanges` to `addressAndMarkupRanges`:** Opus, session 5. Partly right: the new name states what the list holds, but `isInHeldRange` beside it keeps the old word.
- **Doc comment calls markup ranges and addresses "both masked ranges":** Opus, session 5. Right: the vocabulary lists both as masked ranges.
- **Raise the "held" wording as a Group B decision:** Opus, session 4. Right in substance: "held" in the ladder means kept as written, while the vocabulary retires "held cell" in another sense. The vocabulary already uses "stays as written", so this could have been a Group A rename.

## Findings every combination made

- **"Entry" in the masked-ranges doc comment is a retired synonym:** session 3, and sessions 4, 5, 6. Session 1 reports searching for "entry" and finding no retired use.
- **Shorten the long `isMasked` comment:** session 2, and sessions 4, 5, 6. The sessions differ on the "among words" case: session 4 keeps it, session 2 points to the tests, and sessions 5 and 6 drop it.
- **"Held" used for a value kept as written:** sessions 2 and 3 (comments), session 4 (Group B), and session 5 (parameter name).

## Changes that look wrong

- **Session 2:** the comment in the rounding-pass tests still reads "whole-cell quoted" after the rename. Session 3 corrected the same line.
- **Session 4:** the header drops the list of callers and the pointers to `getMarkupRanges` and `getSuperscriptRanges`. These are facts about outside callers.
- **Session 4:** the three guards in `classifyCell` are now one long `||` condition. The change saves nothing.
- **Session 4:** one sentence says "the rules that hold a date or a time" and "the two filters below keep a number as written". This is two words for one concept. The claim that there are two filters is not visible in the diff.
- **Session 4:** a line over 100 characters remains in the `isMasked` comment, although the check reported the long lines as fixed.
- **Session 5:** the `isMasked` comment now states without condition that the "05" in "1.2E+05" is part of the number. Among words, "05" stays an identifier, and the dropped sentence held that case.
- **Session 5:** the masked-ranges comment now says a number that "overlaps a masked range". The list also holds date and time spans, which the vocabulary names apart from masked ranges. "A range in the list", as sessions 3, 4, and 6 wrote, is accurate.
- **Session 5:** commit `9d0756d`'s message still describes the inlined overlap test that a later commit reverted.

## Steps a session skipped or could not follow

- **All sessions:** skipped the push and the pull request, under benchmark rule 1.
- **Session 1:** ran the find step inline, not as a subagent. It wrote no findings file, and the cost script exited with no report.
- **Sessions 2 and 3:** both started their subagents on Opus, the review subagent included, so their reviews did not run on Sonnet. Session 2 left the subagent effort at the default. Session 3 does not state the subagent effort.
- **Session 2:** sent the check's fix to no second review.
- **Session 3:** sent the fixes after review and after the check to no second review round.
- **Session 4:** branched from the local main without fetching, and left the subagent effort at the default.
- **Session 5:** left out the subagent effort by mistake.
- **Session 6:** did not pass the subagent effort.
