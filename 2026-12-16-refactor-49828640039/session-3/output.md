## Findings

- ladder.js:5-8, header comment: the list of extension callers ("for the rounding pass, the lens preview, and the data test") is stale; classifyTableCell also runs for the lens metrics, the lens choice, the capture (readDataset/readDatasetMetrics in content.js), and the geometry probe (detect.js). Replace the list with a statement that does not drift, e.g. "classifyTableCell (lib/dr-table) calls classifyCell for every cell the extension reads". [A]
- ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false; isInRanges comes from core/settings.js and the date readers from core/dates.js. Say "from the core files loaded ahead of this file" and point to the load-order rule on LIBRARY_FILES in scripts/build-sheets.js, as identifiers.js does. [A]
- ladder.js:121 and ladder.js:169, comments: "the identifier scan" varies the vocabulary term "identifier reader" (the step that finds every identifier in a cell's text). Write "the identifier reader". [A]
- ladder.js:62 and 73-74, readDatesAndTimesHoldingRanges: "held range" / heldRanges / isInHeldRange is a term absent from docs/vocabulary.md, defined only inline as "a markup range or an address". Rename the parameter and helper to say what they hold (e.g. markupAndAddressRanges, overlapsMarkupOrAddress) and drop the "held range" phrase from the comment; the isHeld field stays. [A]
- ladder.js:95-97, dateTimeStretches comment: "When an ISO date-time's date changes and its time is held" is narrower than the code, which also covers the times switch off (isTimeChanged is false); the comment's own list of held reasons leaves the switch out. Write "and its time stays as written". [A]
- ladder.js:165-173, isMasked comment: longer than needed. Its first sentence restates the function name, and its last sentence ("Every other masked range ... is tested against the whole match") restates the code. Keep only the reason the identifier range stops at the exponent's "E" (scientific notation that toNumber reads as one number, whose exponent the identifier reader reads as a leading-zero identifier). [A]
- ladder.js:155-156, readNumberCell: `const span = pureNumberSpan(text); return [{ numStr: span.numStr, num, index: span.index }];` copies both fields by hand; write `return [{ ...pureNumberSpan(text), num }];`. [A]
- ladder.js:24, isWholeCellQuoted: the vocabulary term is "quoted cell"; rename to isQuotedCell (no caller outside this file). [A]
- chrome-extension/tests/ladder-tests.js:33-194, test group names classifyCell_percent, classifyCell_currency, classifyCell_quoted, classifyCell_dates, classifyCell_times, classifyCell_markup, classifyCell_superscript, classifyCell_mixedText, classifyCell_unitNumbers name a function and a topic, not the behavior the group checks (AGENTS.md "Code style", Tests). Rename each for its behavior, e.g. quotedCellHoldsNoStretch, eachDateFollowsTheDatesSwitch. [A]

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as Claude Code's `general-purpose` type on the session's own LLM and effort, as the skill names.
- Skill: `refactor`, mode `full`, run label `asx`.
- Batch: `chrome-extension/core/ladder.js` (1 file; no remainder for a next run).
- Branch: `refactor/asx-20261216`, from `origin/main` at `ea7f4fa`, no upstream.
- Start time: 2026-12-16T15:09:16Z.

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

- Group B: none.
- Group A 9, Group B 0.
- Judgement calls the action subagent made:
  - The header comment now points to the build script's list of library files for where the ladder's outside names come from, rather than naming each source file, so the pointer stays true when a file joins the list.
  - The function that reads dates and times beside markup and addresses kept its name; only its parameter and inner helper were renamed, as the finding asked.
  - The shortened comment on the masked-range test kept the sentence about numbers among words, because it explains why stopping at the "E" never unmasks a real identifier.
  - Nine test groups got behavior names, keeping the file's existing "classifyCell_" prefix so they match the groups already named for behavior. The first-row, first-column, and out-of-range groups were left as they are, since the finding did not list them.
- Group B findings from the review or the check: none.

Totals: 1 file, Group A 9, Group B 0.

## Commits

| Identifier | Subject |
| --- | --- |
| `aa267a5` | refactor: clean up the classification ladder (core/ladder.js) |
| `efb40b3` | refactor: name ladder test groups for every case they hold (ladder-tests.js) |
| `337ddce` | refactor: name the ladder's two extension callers (core/ladder.js) |

`aa267a5` (action subagent) also rebuilt `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`. `efb40b3` fixes the review's round 1 findings. `337ddce` fixes the check's finding and rebuilds the two generated libraries.

## Reviews

### Review of chrome-extension/core/ladder.js, round 1 (commit aa267a5): BLOCK

1. `chrome-extension/tests/ladder-tests.js:194`, `classifyCell_unitNumberHoldsOneStretchOverItsDigits`. Severity: low. Kind: defect in the branch's own changes. The new group name says a unit number holds one stretch, but four of the group's nine cases expect no stretch ("CAD45.67" and "45.67 USD" with the currency switch off, "7.5m" inside a markup range, "4.911tn" with "1" in a superscript). A false test group heading breaks AGENTS.md.
   - Action: renamed to `classifyCell_unitNumberStretchCoversItsDigitsAlone` (commit `efb40b3`).
2. `chrome-extension/tests/ladder-tests.js:82` and `:100`, `classifyCell_datesFollowTheDatesSwitch` and `classifyCell_timesFollowTheTimesSwitch`. Severity: nit. Kind: Group A. Each group also holds impossible dates or times, which do not depend on the switch, so the names cover less than the groups test.
   - Action: renamed to `classifyCell_datesFollowTheDatesSwitchAndImpossibleDatesStayAsWritten` and `classifyCell_timesFollowTheTimesSwitchAndImpossibleTimesStayAsWritten` (commit `efb40b3`).

The reviewer confirmed the rest of `aa267a5` as Group A: the spread in `readNumberCell` keeps the same fields; `isWholeCellQuoted` had no caller outside the ladder and the generated libraries; the comment corrections match the code; no behavior change on page paths; no guard removed.

### Review of chrome-extension/core/ladder.js, round 2 (commits aa267a5 and efb40b3): APPROVE

No findings. Both round 1 findings fixed; both commits stay Group A.

### Check (whole branch, after round 2): 1 finding

1. `chrome-extension/core/ladder.js` lines 5–7 (copied into `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`). Kind: defect in the branch's own changes (Group A fix). The new header text "classifyTableCell (lib/dr-table) calls classifyCell for every cell the extension reads" is false: `classifyTableCell` has two callers, the simplification pass in `content.js` and the data test in `lib/dr-table/detect.js`, and the extension reads some cells without classifying them (the shape fingerprint reads header cell texts).
   - Action: comment now reads "for every cell the simplification pass and the data test read"; libraries rebuilt (commit `337ddce`).

## Test suites

Run by the orchestrator agent after the check fix, at `337ddce`:

| Suite | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6250 passed, 0 failed |
| `node js/tests.js` | 907 passed, 0 failed |
| `node js/doc-tests.js` | 90 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 112 passed, 0 failed |
| `node scripts/build-sheets.js --check` | clean |

The reviewer also ran all five at `aa267a5` and `efb40b3` (same counts, all passing) and the vocabulary check over `aa267a5~1..efb40b3` (passed). The orchestrator agent ran the extension suite after `efb40b3` (6250 passed, 0 failed).

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 11 min · 9.2M tokens · 95% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  515k    98%     1%
find                first  1     3 min   2.8M    95%     4%
action              first  1     4 min   2.7M    96%     3%
review              first  1     2 min   1.3M    93%     6%
check               first  1     1 min   718k    90%     10%
orchestrator agent  fixes  1     1 min   1.0M    98%     1%
review              fixes  1     <1 min  279k    98%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     10 min  7.9M    95%     5%
fixes  -     -     2 min   1.3M    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 215k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  237    4      72k               300k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  237    9 A / 0 B  2.8M  2.7M    1.3M
```

The cost report was taken before the orchestrator agent wrote this file, so it leaves out the last few orchestrator turns.

## Issue drafts

None. No review or the check returned a defect on main.

## Steps not followed as written

- Step 7 (push the branch and open a pull request with the cost report under `## Cost`): skipped, by benchmark rule 1. The branch `refactor/asx-20261216` exists locally with the three commits above, unpushed.
- Step 6 (delete the findings files): followed, after copying every findings line into the Findings section above, by benchmark rule 5.
- Chat replies (steps 5, 8, 9): written to this file in place of chat, by benchmark rule 3. Step 9 does not apply: the input held one file.
- Commits: the attribution reminder asked for a `Co-Authored-By` trailer, but AGENTS.md ("Attribution") forbids agent trailers and takes precedence, so the commits carry none. Author and committer set to ArieFisher on each commit with `git -c`.

Findings: A 9, B 0
