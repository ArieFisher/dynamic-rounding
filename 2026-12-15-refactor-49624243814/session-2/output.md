# Refactor run: chrome-extension/core/ladder.js

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`), for the orchestrator agent and every subagent.
- Skill: `refactor`, mode `full`, run label `asx`.
- Branch: `refactor/asx-20261215`, from main at `d539411`. Not pushed.
- Start time: 2026-12-15T19:12:54Z.
- Subagents: each one ran as the `general-purpose` agent type on Opus, as the skill names, with the descriptions `find chrome-extension/core/ladder.js`, `action chrome-extension/core/ladder.js`, `review chrome-extension/core/ladder.js`, and `check`. The orchestrator agent did not pass the Agent tool's effort setting. The skill asks for high effort, which permits that setting, so leaving it out was an oversight. Each prompt asked the subagent in words to work at high effort instead, so the subagents may have run at their usual effort. Round 2 of the review went to the same review subagent as a message.

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

Decisions for you (Group B):

- **Quoted text inside a cell holds numbers but not dates or times.** Double quotes keep the numbers inside them as written. A link or an address keeps every value inside it. So in `Said "Jan 2020" and 12,345`, the quoted date changes. In `Meet "14:30" or 12,345`, the quoted time changes. When the same date or time is the whole cell, in quotes, it stays as written. (The find subagent found this by running the ladder on these cells. The check subagent found the same with `Product "Jan 15, 2020" ships 12345` and `Said "3:45 PM" and 12345`.) **Recommendation:** make quoted text keep every value inside it, the way a link does. A direct quote is a direct quote whatever it holds. The change also turns two quote rules into one. Cost: users see a change on cells that hold a quoted date or time, and the design document and the masked range row change with it.

Counts: Group A 16, Group B 1.

Judgement calls by the action subagent:

- **One cleanup skipped: reading a cell's identifiers once instead of twice.** The ladder now reads them twice for every cell. The single-read version works, but it leaves two exported helpers used only by tests. Removing those helpers also removes two functions from the Sheets library, the file a user pastes in, and the Group A rules forbid that. Keeping them leaves unused product code. Neither choice was clearly better, so the cleanup stays out. This Group A finding was not made.
- **The exclusion check now returns yes or no, and takes its arguments in a new order.** This check is the one that skips the first row or first column. It also lives in the Sheets library. A Sheets formula cannot pass the settings object the check reads, so no formula can call it usefully.
- **The masked range row in the vocabulary now says two lists.** Keeping identifier ranges in their own list made the row's old "one list" sentence false, so the row now says the ladder builds one list for identifier shapes and one for the rest.
- **The address reason now has one home.** The ladder's comment and the design document both explained why an address keeps the dates inside it. The ladder's comment keeps the full reason, and the design document points to it.
- **Four test groups became one case table.** The groups covered the range expression, the first-row and first-column exclusions, and the percent and currency switches. The merged table is named as one behavior: each of these settings determines whether a cell's number holds a stretch.

Group B findings from the reviews and the check: one, from the check. It is the quoted date and time question above, so it is not listed twice.

Totals: 1 file, Group A 16 (15 made, 1 skipped), Group B 1. Review findings: 2 Group A, both made. Check findings: 2 Group A, both made, plus 1 Group B that repeats the one above.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261215, mode full, 1 files (estimates)
Elapsed 21 min · 19.8M tokens · 97% cached · 3% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  528k    97%     2%
find                first  1     6 min   5.7M    97%     3%
action              first  1     8 min   7.1M    97%     2%
review              first  1     2 min   1.9M    94%     5%
check               first  1     3 min   3.1M    95%     4%
orchestrator agent  fixes  1     1 min   1.2M    98%     2%
review              fixes  1     <1 min  346k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     19 min  18.3M   96%     3%
fixes  -     -     2 min   1.6M    98%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 218k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  239    4      74k               309k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  239    16 A / 1 B  5.7M  7.1M    1.9M
```

The script ran before the last commit and the writing of this file, so its figures leave those out.

Step 9: the input held one file, inside the batch of 10, so no files remain for a next run.

## Commits

| Identifier | Subject |
| --- | --- |
| `ce8f75c` | refactor: chrome-extension/core/ladder.js |
| `260a453` | refactor: ladder review notes |
| `20306ca` | refactor: ladder check notes |

`ce8f75c` (action subagent) has three parts:

- **Comments:** it corrects the ladder's comments to match the vocabulary and the code.
- **Code:** it tests identifier masked ranges as their own list and drops the per-range tag. It moves the date-and-time condition into the number cell reader. It turns `getExclusionReason` into the yes/no `isExcluded`.
- **Tests and documents:** it merges four test groups into one case table and adds a quoted date test row. It also corrects the quoted cell row in the vocabulary, the design document's pointer to the address reason, and two comments in the source-check tests.

`260a453` and `20306ca` (orchestrator agent) make the Group A findings from the review and the check. Each commit also holds the rebuilt `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`.

## Reviews

**Review round 1, commit `ce8f75c`: APPROVE.** The commit has no defects. The reviewer compared the old and new ladder on 734,688 runs and found 0 differences. Findings:

1. Nit, Group A. `chrome-extension/core/ladder.js:140-144`: the comment above the whole-cell skip explained the superscript case only, not the date-and-time case. **Made in `260a453`.**
2. Nit, Group A. `chrome-extension/tests/ladder-tests.js:28`: the group `quotedCell_holdsNoStretch` held an unquoted row that does hold a stretch, and its three checks were not a case table. **Made in `260a453`:** the checks are now one case table, `quotesAroundTheWholeCell_holdEveryValue`.
3. FYI, Group A. In Apps Script every top-level function is a global, so the rename swaps one undocumented global, `getExclusionReason`, for another, `isExcluded`. No action needed.

**Review round 2, commits `ce8f75c` and `260a453`: APPROVE, no findings.**

**Check, whole branch:**

1. Labeled "defect in the branch's own changes, Group A": an incomplete comment, not false text. `chrome-extension/core/ladder.js:169-171`: the `isMasked` comment named only superscript cells as the cells where the number reader splits "1.2" and "05". The reader comment the branch changed names date, time, and superscript cells. **Made in `20306ca`.**
2. Group A. `docs/vocabulary.md`, the quoted cell row: the Rule column said "The extension leaves it unsimplified", which is narrower than a rule that holds on every platform. **Made in `20306ca`.**
3. Group B. The quoted date and time question from the chat reply above.

The skill runs the check for one round, so no second check round ran after `20306ca`. After `20306ca` the orchestrator agent reran every suite and the vocabulary check.

## Test suites (after the last commit, `20306ca`)

- `node chrome-extension/tests.js`: 6250 passed, 0 failed
- `node js/tests.js`: 907 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- `bash scripts/check-vocab.sh --range main HEAD`: passed

## Issue drafts

None. No review or check reported a defect on main, so the skill opens no issue. The quoted date and time question is a Group B finding, and the skill sends it to chat only.

## Steps not followed as written

- **Step 7, pushing the branch and opening a pull request:** skipped, because the benchmark forbids pushing and pull requests. The cost report is above, in place of the pull request's `## Cost` section.
- **Section 3, filing a `[follow-up]` issue for each defect on main:** none was needed, and the benchmark forbids opening issues anyway.
- **Subagent effort:** the skill asks for high effort, but the orchestrator agent left out the Agent tool's effort setting by oversight. Each prompt asked for high effort in words instead.
- **Commit trailer:** commits carry no `Co-Authored-By` trailer, because `AGENTS.md` (Attribution) forbids it and overrides the tool's default.
- **One Group A finding not made:** the action subagent skipped "read identifiers once", for the reason in its judgement calls above.

Findings: A 16, B 1
