# Refactor run: chrome-extension/core/ladder.js

- **Agent:** Claude Code
- **LLM:** Claude Opus 5.5 (`claude-opus-5-5`); every subagent ran as the `general-purpose` type on Opus
- **Mode:** full (run label `asx`)
- **Branch:** `refactor/asx-20261215`, from `origin/main` at `d539411`, not pushed
- **Run start:** 2026-12-15T19:12:46Z

## Chat reply (step 5)

### chrome-extension/core/ladder.js

Group B:

- The exclusion check, the step that tells the ladder whether a cell sits in an excluded first row or first column, returns a reason word ("first-row", "first-column") that no product code reads. The ladder only asks whether a reason exists. Changing it to a plain yes or no would delete one test that exists only to fake a reason the code can never return. Trade-off: the function is part of the number library's public object, so it would lose an output that other code outside the ladder could read. Recommendation: make the change; nothing in the product reads the word. (Found by the find subagent.)
- The helper that detects a quoted cell has a name that does not match the vocabulary term "quoted cell". Renaming it also renames a top-level function in the Sheets library that users paste into Apps Script, and Google Sheets can call any top-level function as a formula. Nobody realistically calls this helper from a cell, but under a strict reading the rename changes how code outside the repository can call a function. So the run reverted the rename and kept the comment fixes. Recommendation: allow the rename; the helper is undocumented. (Raised by the review, round 1.)

Counts: Group A 12, Group B 2. The find subagent counted 13 Group A and 1 Group B. The helper rename then moved from Group A to Group B after the review.

Judgement calls the action subagent made:

- It did not make one Group A finding. The finding said a header comment wrongly claims that the ladder's bare names all come from "the core folder's number files". The action subagent read "number files" as covering every core file loaded before the ladder, including the settings, date, and identifier files, so it left the comment as written. The table step's header comment uses the same phrase and also stays.
- Test names now say "the first-row switch" and "the first-column switch", not "exclusion", because every other test name already uses the switch wording.
- The comment on the column post-pass, the second pass that settles ambiguous dates using the whole column, now says the pass settles each ambiguous date or removes every date in that cell. That is a little wider than the finding's wording, because under a mixed or ambiguous column the pass removes all of the cell's dates.
- The action subagent counted the helper rename as invisible to users. The review disagreed under a strict reading, and the run reverted the rename, as the second Group B finding above states.
- Lines changed by rewording were rewrapped to the file's line width.

Review and check Group A findings the run made after the action step:

- The shortened comment on one ladder test again states why its stand-in function takes effect: it is declared after the real one.
- The vocabulary row for "quoted cell" now says the extension, the Sheets library, and the plugin all leave a quoted cell unsimplified, not the extension alone. All three run the same ladder. The review checked this by running the Sheets function.
- The five test names this branch rewrote now say "dates switch" and "times switch", as the sidebar labels and the vocabulary write them, not "date switch" and "time switch".

Totals: 1 file, 15 Group A findings (14 made, 1 not made because the finding was wrong), 2 Group B findings.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261215, mode full, 1 files (estimates)
Elapsed 16 min · 12.1M tokens · 96% cached · 3% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  452k    98%     1%
find                first  1     4 min  2.5M    94%     5%
action              first  1     6 min  4.1M    97%     3%
review              first  1     2 min  1.5M    94%     6%
check               first  1     1 min  764k    90%     10%
orchestrator agent  fixes  1     2 min  2.0M    99%     1%
review              fixes  1     1 min  692k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     13 min  9.3M    95%     4%
fixes  -     -     3 min   2.7M    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 146k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    4      73k               306k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  240    13 A / 1 B  2.5M  4.1M    1.5M
```

The cost script ran before the check fix commit. Its findings column shows the find subagent's counts.

## Remaining files (step 9)

None. The input held 1 file.

## Commits

| Identifier | Subject |
| --- | --- |
| `4f991352d13a86cad296b4597043bb01a9fdfab0` | refactor: chrome-extension/core/ladder.js: align comments, names, and tests with the vocabulary |
| `3fc6c4ba76eb44a789244c25112961bb716643a9` | refactor: chrome-extension/core/ladder.js: keep the quoted-cell helper's name |
| `795e01216a355172e912ebdc5e4f3a782f3c3eb8` | refactor: chrome-extension/tests/ladder-tests.js: name the dates and times switches as the sidebar labels them |

Files the branch changes: `chrome-extension/core/ladder.js` (comments only), `chrome-extension/tests/ladder-tests.js`, `docs/vocabulary.md` (the quoted cell row), and the two generated files `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`, which the Sheets build rewrote.

## Reviews

### Review, round 1 (commit `4f99135`): APPROVE

1. Group B, low severity, `js/round_dynamic.js:1534`: the helper rename changes a top-level function name in the Sheets library, which a formula can call. Action: the run reverted the rename in `3fc6c4b` and holds the finding as Group B (above).
2. Group A, nit, `chrome-extension/tests/ladder-tests.js:54-57`: the shortened test comment no longer says the stand-in function works because it is declared after the real one. Action: made in `3fc6c4b`.
3. Reviewer's kind "defect on main", low severity, `docs/vocabulary.md:113`: the quoted cell row said only the extension leaves a quoted cell unsimplified, but Sheets and the plugin run the same ladder. Action: reclassified as a Group A documentation fix, because it is a sentence that does not match the code, not wrong behavior a user can hit. Made in `3fc6c4b`, so no issue draft.

### Review, round 2 (commits `4f99135` and `3fc6c4b` together): APPROVE

No findings. The reviewer confirmed that the rename is fully reverted, that the restored comment is true, and that the widened quoted cell rule holds on all three platforms.

### Check (whole branch, after round 2): no defects

1. Group A, `chrome-extension/tests/ladder-tests.js:77, 81, 95, 98, 111`: the new test names say "date switch" and "time switch", while the vocabulary and the sidebar labels say "dates" and "times". Action: made in `795e012` for the five names this branch wrote. The older test names across the suite already mix both forms; the run left them alone and drafted an issue for them (below).

## Test suites

Each suite ran after every commit; final results at `795e012`:

- `node scripts/build-sheets.js --check`: passed (the generated files match their sources)
- `node js/tests.js`: 907 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node chrome-extension/tests.js`: 6250 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `scripts/check-files.sh --staged`: passed on each commit the orchestrator agent made
- `scripts/check-vocab.sh --staged`: passed on each commit the orchestrator agent made; the reviewer also ran it over `4f99135`, and it passed

The Python suite did not run: no Python file changed.

## Issue drafts

### [follow-up] Test names call the dates and times switches by two names

Labels: `follow-up`, `tech-debt`

1. **TL;DR:** Clutter, not a defect. Test names call the same two sidebar switches "date switch" or "dates switch", and "time switch" or "times switch". Users see no effect. Decision: pick one form and use it in every test name.
2. **Vocabulary:** A *switch* is an on/off control in the sidebar for one simplification option. The sidebar labels these two switches "dates" and "times".
3. **The problem:** The vocabulary allows one term per concept. The clock time row of the vocabulary and the sidebar labels write "times". Most existing test names write the singular: the rounding pass tests, and the test group heading "date and time switches" in the rounding pass tests and the source checks. The ladder tests and a few others write "times switch" and "dates switch". A search counted about 18 singular uses and 11 plural uses for times, and 12 and 2 for dates.
4. **The change requested:** Either (a) use "dates switch" and "times switch" everywhere, as the sidebar labels and the vocabulary write them (recommended), or (b) adopt the singular form and add it to the vocabulary.
5. **The consequence of doing nothing:** Contributors keep copying whichever form the nearest test uses, and searches for one form miss the other.
6. **Priority:** Low. Only naming is affected, and no behavior.

Original finding: the check subagent of refactor run `refactor/asx-20261215` reported: "these new names say 'the time switch'. Lines 480 and 781 of the same file say 'the times switch'. The clock time row in `docs/vocabulary.md` calls it the 'times' switch … Across the repository the two forms are already mixed … The same split exists between 'date switch' (12 uses) and 'dates switch' (2 uses)." The run fixed the five names its own branch wrote, in `795e012`.

## Steps not followed as written

- **Step 7 (push and open a pull request):** skipped under the benchmark rules. The branch exists only locally, and the cost report is in this file in place of a pull request body.
- **Section 3, filing a `[follow-up]` issue for a defect on main:** no issue was filed. The one finding the reviewer called a defect on main was a documentation sentence, so the run fixed it as Group A. The issue draft above is for an out-of-scope cleanup the check found.
- **Steps 5, 8, and 9 (chat replies):** written to this file, under the benchmark rules.
- **Subagent effort:** the skill asks for Opus at high effort. Every subagent ran on Opus as the `general-purpose` type, but the run did not set an explicit effort level on the subagent calls, so each ran at the agent's default effort.
- **Revert of a review finding:** section 3 says to hold a Group B finding and act on none of them. The rename was a change the branch itself made, and it failed the Group A rules. The run reverted it to the text on `main`, as a revert of a cleanup that does not qualify, and holds it as Group B. It did not leave a Group B change on the branch.
- **Check finding scope:** the check asked for one form in every test name. The run made the change only on the lines this branch wrote. Changing the older names across other test files would grow the diff past the input file, so the run drafted the issue above for them.

Findings: A 15, B 2
