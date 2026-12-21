## Findings

- `chrome-extension/app/model.js:9-10`: the header says a publishing setter publishes the whole new value, but the active-table notices and the lens metrics notice carry an empty payload [A]
- `chrome-extension/app/model.js:22-23`: the activeLensMetrics comment says the plain-value record crosses to the extension's pages on the lens metrics notice, but the notice carries no payload; the record crosses in the redraw read's answer [A]
- `chrome-extension/app/model.js:19-23`: the redraw-read and re-apply publishing reasons are repeated in `chrome-extension/content.js` (lines 190-191, 957-960) and `docs/vocabulary.md`'s lens metrics notice row; keep the reason once beside `setActiveLensMetrics` and point the other copies to it [A]
- `chrome-extension/app/model.js:56-57,66-67`: comments call a change of active table a switch, the vocabulary's term for a sidebar on/off control, and line 67 leaves out the referent figures; say table switch or change of active table, and name the figures [A]
- `chrome-extension/app/model.js:75`: the error-state comment says a warning is logged, where the vocabulary term is warn row [A]
- `chrome-extension/app/model.js:155`: `setTableOriginal`'s parameter `value` holds a CellRecord, not a value; rename it `record` to match its callers and its stored record [A]
- `chrome-extension/app/model.js:110-230`: `_ensureEntry` is the file's only private helper with a leading underscore while `copyLensMetrics`, `sameLensMetrics`, and `copyErrorRow` have none; rename it `ensureEntry` and update its callers and comment [A]
- `chrome-extension/app/model.js:35-37,44`: `sameLensMetrics` is a one-caller wrapper around a `JSON.stringify` comparison and adds nothing; inline the comparison in `setActiveLensMetrics` [A]
- `chrome-extension/app/model.js:160,165,175,195,208,224,233`: seven registry accessors repeat the same `tableRegistry.get` entry lookup; share one private entry-field reader [A]
- `docs/design.md:82`: the rule says the setter of each field a view draws publishes the change, but `setActiveLensMetrics` stores the active table's figures without publishing on a redraw read; qualify the rule and point to the setter comment [A]
- `chrome-extension/tests/controller-tests.js:269`: the test name names `DR_MODEL.getActiveTable()` instead of the behavior; name the input and result [A]
- `chrome-extension/tests/controller-tests.js:387-422`: eight test names use `DR_MODEL.getTableSettings:` or `DR_MODEL.setTableSettings:` mechanism prefixes instead of the behavior checked; rename them for their input and result [A]
- `chrome-extension/tests/controller-tests.js:895,906`: the test names name the functions `registerTable` and `unregisterTable` instead of the behavior; rename them for their input and result [A]
- `chrome-extension/tests/controller-tests.js:336`: the test name's "(hardened)" describes review history rather than the behavior; drop it [A]
- `chrome-extension/tests/controller-tests.js:431`: the comment names settings keys `firstRow` and `firstColumn`, which do not exist; the settings keys are `simplifyFirstRow` and `simplifyFirstColumn` [A]
- `chrome-extension/tests/controller-tests.js:559-562`: the comment says the simplified/original flag lives in DR_MODEL, a retired concept; say each table's on/off value [A]
- `chrome-extension/app/model.js:75-80`: `ERROR_ROW_LIMIT` is 50 with a reason for bounding the rows but no reason for the value 50; decide the reason or value [B]
- `chrome-extension/app/model.js:66-68`: the comment says a switch drops the previous table's figures, but a switch to the same element (a fresh registration after a shape change) keeps `activeLensMetrics` because the code clears it only when `table !== activeTable`; decide whether to clear it on any switch and match the comment [B]
- `chrome-extension/app/model.js:159-161`: `getTableOriginal` returns the stored CellRecord itself, so a caller can change stored originals without a setter, unlike the copied settings, error rows, and lens metrics; decide whether to copy it or document read-only access [B]

## Steps not followed

None.

## Run details

- Agent: opencode, general subagent type
- LLM: DeepSeek V4.1 Flash 1214 (deepinfra)
- Mode: full
- Run label: asx
- Branch: `refactor/asx-20261221`
- Start time: 2026-12-21T01:27:42Z

### Commits

- `775f2e1f9e71b5ac159d8469acf3e40d87d03a69` — refactor: clean up comments, terms, and registry helpers in chrome-extension/app/model.js
- `0aa985701a633f9e4b0b739f11124dadaddde690` — refactor: correct comments and design rule for chrome-extension/app/model.js

### Reviews

- Review subagent, first round, commit `775f2e1f9e71b5ac159d8469acf3e40d87d03a69`: APPROVE. Findings: none.
- Check subagent, branch `refactor/asx-20261221` against main: findings:
  - `docs/design.md:82` — severity medium — defect in the branch's own changes: the new exception says a redraw read is the only setter exception; `setTableStartingLens` in `chrome-extension/app/model.js:201-204` also writes table settings, which the sidebar lens control draws, without publishing a settings notice.
  - `chrome-extension/app/model.js:62-64` — severity low — defect in the branch's own changes: the comment says a table switch drops the previous table's figures, but `setActiveTable` clears `activeLensMetrics` only when `table !== activeTable`.
  - `chrome-extension/sidebar.js:545-547` — severity low — defect in the branch's own changes: the comment says a re-apply pass publishes the lens metrics notice unconditionally; `setActiveLensMetrics` publishes only when the figures changed.
- Review subagent, follow-up round, commit `0aa985701a633f9e4b0b739f11124dadaddde690`: APPROVE. Findings: none.

### Test suites

- `node scripts/comment-pointers.js` — wrote `docs/code-reasons.md` from 41 comments
- `node scripts/build-sheets.js` — rewrote generated libraries (`js/round_dynamic.js`, `claude-code-plugin/hooks/library.js`)
- `node chrome-extension/tests.js` — Passed: 6307, Failed: 0
- `node js/doc-tests.js` — Doc examples: 92 passed, 0 failed
- `node scripts/comment-pointers.js --check` — 61 pointers to 41 comments passed
- `bash scripts/check-vocab.sh --range main HEAD` — passed
- Review subagent also ran `node chrome-extension/tests.js` (6307 passed, 0 failed), `node js/doc-tests.js` (92 passed, 0 failed), `node scripts/comment-pointers.js --check` (passed), and `bash scripts/check-vocab.sh --range main HEAD` (passed) in both rounds.

### Issue drafts

None.

## Report

`chrome-extension/app/model.js`

Group B findings:
- `chrome-extension/app/model.js:75-80`: `ERROR_ROW_LIMIT` is 50 with a reason for bounding the rows but no reason for the value 50; decide the reason or value.
- `chrome-extension/app/model.js:66-68`: the comment says a switch drops the previous table's figures, but a switch to the same element (a fresh registration after a shape change) keeps `activeLensMetrics` because the code clears it only when `table !== activeTable`; decide whether to clear it on any switch and match the comment.
- `chrome-extension/app/model.js:159-161`: `getTableOriginal` returns the stored CellRecord itself, so a caller can change stored originals without a setter, unlike the copied settings, error rows, and lens metrics; decide whether to copy it or document read-only access.

The find subagent returned 16 Group A findings and 3 Group B findings. The run made 16 Group A cleanups.

Judgement calls:
- Beyond the named copies of the lens metrics publishing reason, the action subagent pointed the same explanation in the sidebar comment and two test comments to the setter comment, so the reason lives in one place.
- It changed one more comment that called a change of active table a switch to say table switch, so the vocabulary term is consistent.
- It corrected the same comment naming two settings keys that do not exist in another test file.

Totals: 1 file, 16 Group A findings, 3 Group B findings, 16 Group A cleanups made.

Remaining files: none.

## Cost

```text
Refactor cost: refactor/asx-20261221, mode full, 1 files (estimates)
Elapsed 25 min · 23.6M tokens · 97% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  394k    93%     0%
find                first  1     9 min   5.8M    96%     0%
action              first  1     7 min   13.2M   99%     0%
review              first  1     3 min   787k    90%     0%
check               first  1     <1 min  42k     67%     0%
orchestrator agent  fixes  1     1 min   797k    97%     0%
review              fixes  1     1 min   387k    98%     0%
check               fixes  1     4 min   2.2M    95%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     20 min  20.2M   97%     0%
fixes  -     -     5 min   3.3M    96%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 73k)
File                           Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js  261    7      37k               278k

Find, action, and review, by file
File                           Lines  Findings    Find  Action  Review
chrome-extension/app/model.js  261    16 A / 3 B  5.8M  13.2M   787k
```

Findings: A 16, B 3
