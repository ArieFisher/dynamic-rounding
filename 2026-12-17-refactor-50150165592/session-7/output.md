## Findings

chrome-extension/core/ladder.js:61-83,100-101 — “held range” and its related local names give the canonical masked-range concept a second term; use masked-range terminology in the comment, helper, locals, and isHeld property. [A]
chrome-extension/core/ladder.js:89-94 — The held-value paragraph restates the filters at lines 100-113 and the clock-time rule in docs/vocabulary.md without adding a reason or constraint; remove the duplicate explanation. [A]
chrome-extension/core/ladder.js:100-113 — isDateChanged and isTimeChanged test whether a value is eligible for a stretch, not whether simplification changes its text; rename them to state the eligibility they test. [A]
chrome-extension/core/ladder.js:198-200 — “the readers after it never read its characters” is false: lines 230-236 pass the full text to extractNumbersInText and only then filter overlapping matches; state that later stretches do not take the held value’s characters. [A]
docs/capability-map.md:60-65 — The extension’s source-fact list omits the separate hasSuperscript value that chrome-extension/core/ladder.js:13-18 documents and chrome-extension/lib/dr-table/classify.js:89-103 supplies beside superscriptRanges. [A]
chrome-extension/tests/ladder-tests.js:222-225 — The group name says “untrimmed text” while the accompanying rule and canonical term are “classified text”; rename classifyCell_stretchesIndexTheUntrimmedText accordingly. [A]
chrome-extension/tests/ladder-tests.js:504-531 — dates_aFootnoteMarkerAfterADateLeavesTheDateWhole also covers an ordinal superscript inside a date and a date wholly inside a superscript at rows 512-515; name the group for dates beside superscripts generally. [A]
chrome-extension/tests/ladder-tests.js:630-651 — currencyPadding_aCurrencyResultWithAFractionShowsTwoDecimals also checks whole currency results, non-currency controls, and suffixed amounts; rename the group for the broader currency-padding behavior it checks. [A]
chrome-extension/tests/ladder-tests.js:742-764 — signsHoldTheirNumbers also contains the final-period case table at lines 756-764; move those cases under a group heading for final-period behavior. [A]
chrome-extension/tests/number-tests.js:2030-2066 — currencies_oneListDrivesEveryRule names the shared-list mechanism rather than the behavior under test; rename the group for listed currency signs and codes reading and keeping their marks. [A]

## Steps not followed

None.

## Run

- Agent: OpenCode
- LLM: Kimi K3.1 Pro (`deepinfra/moonshotai/Kimi-K3.1-Pro`)
- Mode: `full`
- Branch: `refactor/asx-20261217`
- Start time: `2026-12-17T20:28:35Z`
- Input file: `chrome-extension/core/ladder.js`
- Final worktree: clean

## Commits

- `95d23592b686fd8b01c7bb5c2144c13384cc4d20` — `refactor: align ladder terminology and test groups`
- `5d9d6ab6cddf39d0b8094f8790c91861ac97a519` — `refactor: restore held-value limit in ladder comment`

## Reviews

### File review, round 1

Verdict: **APPROVE**.

Findings: None. Diff inspection and caller searches confirmed that every change was Group A: internal renames were fully propagated, generated libraries matched their sources, tests only moved or renamed groups, and the capability-map addition matched the adapter code.

### Whole-branch check

The check returned one finding:

- **Location:** `chrome-extension/core/ladder.js:193`, with the same comment in `claude-code-plugin/hooks/library.js:1697` and `js/round_dynamic.js:1703`
- **Kind:** A defect in the branch’s own changes.
- **Finding:** “A value that stays as written takes no stretch” is false. The code returns stretches for already-rounded numbers whose text remains unchanged, and for dates that need no change at the selected granularity. The previous statement covered only values the ladder held.

Resolution: Restored the held-value limit in the source comment, rebuilt both generated libraries, ran all covering suites, and committed the correction as `5d9d6ab6cddf39d0b8094f8790c91861ac97a519`.

### File review, round 2

Verdict: **APPROVE**.

Findings: None. The combined commits remained Group A. The follow-up restored the held-value limit in the classification comment without changing behavior, and the regenerated shared libraries matched their sources.

## Test suites

The baseline runs before the cleanups, both review rounds, and the verification run after the branch-check correction passed.

| Suite or check | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6,248 passed, 0 failed |
| `node js/tests.js` | 913 passed, 0 failed |
| `node js/doc-tests.js` | 90 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 112 passed, 0 failed |
| `node scripts/build-sheets.js --check` | Passed |
| `node scripts/comment-pointers.js --check` | 58 pointers to 39 comments passed |

## Skill reply

`chrome-extension/core/ladder.js`

Group B findings: None.

Group A: 10; Group B: 0.

Judgement calls:

- Used `isMasked` and `readDatesAndTimesWithMaskedRanges` for the range terminology, and `isDateEligible` and `isTimeEligible` for the stretch predicates, because these names state the existing concepts without changing any interface outside the file.
- Named the broadened test groups for their covered inputs and behavior, and named the new final-period group `finalPeriod_staysOutsideTheNumberSpan` to state the rule its cases share.
- Gave the final-period group its own currency-off setting so moving its cases leaves the sign group and the final-period group independent.

Totals: Group A 10, Group B 0.

## Cost

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 31 min · 7.0M tokens · 84% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   1.3M    94%     0%
find                first  1     11 min  880k    56%     0%
action              first  1     8 min   2.8M    93%     0%
review              first  1     3 min   479k    84%     0%
check               first  1     6 min   531k    67%     0%
orchestrator agent  fixes  1     2 min   779k    89%     0%
review              fixes  1     1 min   243k    64%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     29 min  6.0M    85%     0%
fixes  -     -     3 min   1.0M    83%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 104k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  235    18     35k               1.0M

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  235    10 A / 0 B  880k  2.8M    479k
```

## Issue drafts

None.

Findings: A 10, B 0
