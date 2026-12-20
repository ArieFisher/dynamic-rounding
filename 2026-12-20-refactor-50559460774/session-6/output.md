# Benchmark session output: refactor skill

## Findings

### docs/private/asx-20261220-chrome-extension-app-model.js.md

- controller-tests.js, scan (e) near line 327: the test names "static scan: app/model.js declares its seven private fields (sanity check on the scan itself)" and "static scan (hardened): neither table-pillbox-view.js nor content.js assigns DR_MODEL's private field names directly" name the mechanism ("static scan", "sanity check on the scan itself") and carry review history ("hardened"), against the test-name rule in AGENTS.md "Code style"; two of the seven names the test lists, `ACTIVE_TABLE_NOTICES` and `ERROR_ROW_LIMIT`, are constants, not fields. Rename to the input and the result, e.g. "app/model.js declares seven private bindings" and "neither table-pillbox-view.js nor content.js assigns a private binding of the application model". [A]
- controller-tests.js line 853: the test function name `registrySprint_reregisterAfterUnregisterGetsFreshEntry` carries a sprint label, not the behavior; rename to `registry_reregisterAfterUnregisterGetsFreshEntry`. [A]
- Lines 7-10, header comment: "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false for two of the four publishing setters: `DR_BUS.publish('state:lensMetricsChanged', {});` (line 47) and `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {});` (line 70) publish an empty payload. Only `recordError` and `setTableSettings` publish the new value. Correct to "A publishing setter updates its field, then publishes the change through DR_BUS", matching docs/design.md line 82. [A]
- Lines 22-23: "The record is plain-value data, so the notice can cross to the extension's pages" is false: the lens metrics notice carries no record, `DR_BUS.publish('state:lensMetricsChanged', {});` (line 47), and the vocabulary row "lens metrics notice" states "Its payload is empty". Cut the sentence. [A]
- Lines 18-22: the reasons for publishing or not ("its answer already carries them", "no settings notice follows a pass") are written in full here and again beside both callers in content.js ("The answer already carries the lens metrics, so the responder stores them without publishing the lens metrics notice" in the `request:activeTable` responder; "A re-apply pass sends no settings notice, so the model publishes the lens metrics notice" in the re-apply pass). The callers pass the `publishes` flag, so the reason belongs beside each call; cut it from the model comment. [A]
- Lines 51-71: `getActiveTable`, `ACTIVE_TABLE_NOTICES`, and `setActiveTable` sit under the "--- The active table's lens metrics ---" heading, while the "--- Active table ---" heading (line 14) holds only `let activeTable`. Move the three under the "Active table" heading. [A]
- Line 58: "With no change, the setter publishes nothing." repeats `if (change) DR_BUS.publish(...)` (line 70). Cut it. [A]
- Lines 159-177 and 219-235: seven registry readers and writers repeat the same entry lookup; `getTableMaxMagnitude` and `getTableFingerprint` are identical but for the field (`const entry = tableRegistry.get(table); return entry ? entry.<field> : null;`), and `setTableMaxMagnitude` and `setTableFingerprint` likewise (`_ensureEntry(table).<field> = value`). A private helper that reads one entry field with a fallback serves both getters, and `getTableOriginal`, `hasTableOriginal`, `deleteTableOriginal`, and `hasTableSettings` can read the entry through it. Exports stay unchanged. [A]
- Lines 24, 39-41: `getActiveLensMetrics` has no production reader: a search of the repository finds it only in chrome-extension/tests/controller-tests.js. The stored figures serve production only as the comparison in `setActiveLensMetrics`. Options: remove the getter and have the tests read the lens metrics notice and the redraw read's answer (removes an exported function), or keep it as a test reader. Recommend removal under the orphan rule. [B]
- Lines 43-49: `setActiveLensMetrics(metrics, publishes)` takes a boolean flag by which the caller determines whether the model publishes; the header and docs/design.md line 82 say the setter publishes. Options: split into a store that never publishes (redraw read) and a setter that publishes on a change (re-apply pass), or keep the flag. Splitting changes the exported interface. [B]
- Lines 137-138 and 110-135: every setter creates a registry entry for a table `registerTable` never saw, a second path into the registry. Reading content.js's call sites, production always registers first (`registerDataTable` calls `registerTable`, then `setTableFingerprint`); the implicit path exists for tests, and it is the only source of an entry with a null fingerprint, which the null branch of `revalidateTableShape` in content.js and the fingerprint comment at lines 125-130 cover. Options: setters write only an existing entry (removes the null-fingerprint branch and its test, and every test that writes before registering must register), or keep both paths. [B]
- Line 68: `if (table !== activeTable) activeLensMetrics = null;` keeps the old figures when a shape change registers the same element fresh and the controller publishes `switched`, though the vocabulary row "register" holds that a table that registers fresh enters as a new table, and the comment at lines 66-67 says "a switch drops the previous table's". The stale figures are visible today only to `getActiveLensMetrics` (tests), since the sidebar's redraw read on `state:tableSwitched` stores fresh figures. Options: drop the figures on every call that carries a change, or narrow the comment to "a change of element". [B]
- Lines 232-235: `getTableFingerprint` returns the stored fingerprint object, while `getTableSettings`, `getErrorState`, and `getActiveLensMetrics` return copies so a caller cannot change stored state through what it read. Options: return a copy, or keep the shared reference (the one reader, `revalidateTableShape`, only compares). [B]

### docs/private/asx-20261220-chrome-extension-app-model.js.review.md (Round 1)

- 1. Test function names keep the sprint prefix beside the one renamed. Location: chrome-extension/tests/controller-tests.js:853 (renamed `registry_reregisterAfterUnregisterGetsFreshEntry`); the prefix stays at controller-tests.js:567, 604, 646, 797, 820 (a comment naming one of them), and table-registration-tests.js:1036. Severity: nit. Kind: Group A. The commit renames one registry test function from `registrySprint_` to `registry_`, and six other test functions in the same group keep the `registrySprint_` prefix, a name that records the sprint the test came from. A reader now sees two prefixes for one group of tests. Renaming the other six the same way, and the comment at controller-tests.js:820 that names one of them, makes the group consistent. These lines can stay as they are: the function names never print in a test result, and the other six sit outside the model file's own tests. Fix pass: left unmade. The reviewer marked these lines as ones that can stay, and the other six functions sit outside this file's findings.

### docs/private/asx-20261220-chrome-extension-app-bus.js.md

- chrome-extension/tests/bus-tests.js:568,575-578: test names "one mechanism: the worker holds no Chrome message listener" and the `'the worker'` responder labels use a short form of the vocabulary term "service worker"; rename to "the service worker". [A]
- chrome-extension/app/bus.js:10-12: in the 'intent' family entry, "The publisher only publishes it." repeats what the next sentence states ("The controller ... determines what changes"); cut it. [A]
- chrome-extension/app/bus.js:33-36: the header restates the load lists of the manifest, background.js, and sidebar.html ("after the core folder and the lib/ packages", "at the top of background.js", "before sidebar.js"); the bus reads none of the core or lib/ globals, so the only constraint is that it loads before any file that publishes or subscribes, app/model.js in the content script. Cut to that constraint so the comment does not go false when a load list changes. [A]
- chrome-extension/app/bus.js:120: "The sidebar compares it with its bound tab's tab ID." names one reader of meta.tabId; the service worker's placement fault subscriber also reads it (background.js:190, `if (meta.tabId === null) return;` and `submitCapture(meta.tabId, ...)`). Name both readers. [A]
- chrome-extension/app/bus.js:197-199: "the service worker does, for the right-clicked tab" covers one of its tab-routed sends; `submitCapture` in background.js:76 also passes the tab of a placement fault and the sidebar submit's bound tab (`DR_BUS.request('request:capture', withVersion, resolve, { tabId })`). Reword to the tab its menu click, placement fault, or submit came from. [A]
- chrome-extension/tests/bus-tests.js:607-608: "request() sends only to a tab, never to its own context" is false; bus.js:286 sends on the topic's route (`CARRIERS[TOPICS[topic].route](topic, payload, opts, callback)`), and request:submitsOn and request:submitCapture take the extension-pages route. Cut "only to a tab," and keep "never to its own context". [A]
- chrome-extension/app/bus.js:151-164, 310-313: `withDepthGuard` names its callback `deliver`, but the onMessage listener passes it a responder call, and the listener needs an outer `let answer` to get the responder's return value out. Rename the parameter to `run` and return its value, so the listener reads `const answer = withDepthGuard('responding to', topic, () => responder(payload, { tabId }));`. [A]
- chrome-extension/app/bus.js:241, 283, 292: three copies of the Chrome runtime presence test (`typeof chrome === 'undefined' || !chrome.runtime`) in publish(), request(), and the listener registration; one helper serves all three, with the listener keeping its extra onMessage test. [A]
- chrome-extension/app/bus.js:155-158: the depth error text reads "publish depth exceeded ... likely an unguarded reentrant publish cycle" on the responder path too ("while responding to"), where the cycle runs through responders and no publish; rewording it changes a failure path's text and two test regexes (bus-tests.js:92, 502). [B]

### docs/private/asx-20261220-chrome-extension-app-bus.js.review.md (Round 1)

None. (The review file states "No findings.")

### docs/private/asx-20261220-chrome-extension-core-ladder.js.md

- ladder.js:141 (readNumberCell doc comment): "a suffix" is the retired short form; the vocabulary row "magnitude suffix" retires "suffix (a magnitude suffix)". Write "a magnitude suffix". [A]
- ladder.js:16, :147, :215 (header comment, readNumberCell comment, classifyCell comment): the comments say "superscript span(s)" while the code names the same thing `superscriptRanges` and `getSuperscriptRanges`, and the ladder's other lists are "ranges" (masked ranges, markup ranges). Write "superscript range(s)" in all three comments. [A]
- ladder.js:197-198 (classifyCell doc comment): "the readers after it never read its characters" is false for the number reader: line 230 runs `extractNumbersInText(text)` over the whole text, and line 233 `.filter((m) => !isMasked(masked, m))` drops a number that overlaps a held value. Only the date and time readers read the text with earlier values blanked (readDatesAndTimes). Correct it to say no later value takes its characters: the date and time readers read the text with it blanked, and a number that overlaps it is dropped. [A]
- ladder.js:164-172 (isMasked comment): the comment uses more words than its content needs ("True when the match overlaps a masked range." restates the function; the exponent reason runs across three sentences). Tighten, keeping every fact: an identifier range counts against the digits before the first "E" only; a match holds an "E" only when toNumber reads the whole cell as scientific notation ("1.2E+05", "1.2E−05"), whose exponent "05" the identifier reader reads as a leading-zero identifier; among words and in a cell with a superscript, extractNumbersInText reads "1.2" and "05" as two numbers, so "05" stays an identifier there; every other masked range counts against the whole match. [A]
- ladder.js:208 and :212 (classifyCell): the local `trimmedText` has one reader; call `isWholeCellQuoted(text.trim())` and drop the local. [A]
- ladder.js:131 (maskedRanges): the era-year masked ranges read `text`, with superscripts, while the identifier reader, the date reader, and the month-day ranges read `textWithoutSuperscripts`; the comment at lines 214-218 and the vocabulary's masked range row ("it reads dates and times with each superscript blanked") state the blanked reading. Run on `classifyCell`: "AD<sup>1</sup> 79" (text "AD1 79", superscript at 2-3) returns a number stretch over 79, while "AD 79" returns no stretch, so a footnote marker after an era marker lets the year round. Decision: read era years from the text with non-ordinal superscripts blanked, a visible change for cells of that shape. [B]
- ladder.js:225, :129, :153 (classifyCell, maskedRanges, readNumberCell): the identifier reader (findIdentifiers) scans one cell up to three times: getAddressRanges, getIdentifierMaskedRanges, and matchIdentifierShape, each with its own arguments (address shapes alone; all shapes; all shapes with digitsSpanPieces on the trimmed text). The identifiers.js header says the reader "searches a cell's text once for every shape". One scan per cell, with the three results drawn from it, would cut the repeated work on every cell of every pass; whether the three argument sets give the same identifiers from one scan is unverified, so the merge can change which numbers round. Decision: merge into one scan, or correct the identifiers.js header to state the three calls. [B]

### docs/private/asx-20261220-chrome-extension-core-ladder.js.review.md (Round 1)

None. (The review file states "Verdict: APPROVE. No findings.")

### docs/private/asx-20261220-check.review.md (Round 1)

None. (The review file states "No findings.")

## Steps not followed

- Step 1 says to branch from the latest main. I branched from the local `main` (3ea677e6, the head the session started on) without fetching `origin` first, so I did not confirm it was the newest main.

## Run

- Agent: Claude Code
- LLM: Claude Opus 5.5 (`claude-opus-5-5`), for the orchestrator agent and every subagent (all general-purpose, no model or effort passed)
- Mode: `full` (run label `asx`)
- Start time: 2026-12-20T00:29:17Z
- Branch: `refactor/asx-20261220`, from local main at 3ea677e6, no upstream. Not pushed and no pull request opened (benchmark rule 1).
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js` (3 files; no remainder for a next run)

### Commits

- `f9b17e95` refactor: clean up comments and registry reads in chrome-extension/app/model.js
- `993c565a` refactor: clean up comments and runtime checks in chrome-extension/app/bus.js
- `ec897593` refactor: clean up comments in chrome-extension/core/ladder.js

All three are authored by ArieFisher, with no agent trailer.

### Per-file progress

- `chrome-extension/app/model.js`: find returned A 8, B 5. Action returned A 8, B 5, commit `f9b17e95`. Review round 1: APPROVE. Defects in the branch's own changes 0, defects on main 0, Group A 1 (marked as able to stay), Group B 0. Fix pass: "no change", so the review ran no second round.
- `chrome-extension/app/bus.js`: find returned A 8, B 1. Action returned "A 7, B 1", commit `993c565a`. The commit diff shows all 8 Group A cleanups made, so the "7" looks like a miscount (checked by reading the diff). Review round 1: APPROVE, no findings.
- `chrome-extension/core/ladder.js`: find returned A 5, B 2. Action returned A 5, B 2, commit `ec897593`, with the Sheets library and plugin library rebuilt. Review round 1: APPROVE, no findings.
- Check subagent (whole branch): no findings of any kind (defects in branch 0, defects on main 0, Group A 0, Group B 0). It ran no fix pass.

### Reviews

| Review | Verdict | Defect in branch | Defect on main | Group A | Group B |
| --- | --- | --- | --- | --- | --- |
| model.js, round 1 | APPROVE | 0 | 0 | 1 (can stay; left unmade) | 0 |
| bus.js, round 1 | APPROVE | 0 | 0 | 0 | 0 |
| ladder.js, round 1 | APPROVE | 0 | 0 | 0 | 0 |
| check, round 1 | no findings | 0 | 0 | 0 | 0 |

### Test suites

The orchestrator agent ran these on the branch head after step 5:

- `node chrome-extension/tests.js`: 6307 passed, 0 failed
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0, no difference

The reviewers and the check subagent also report `node scripts/comment-pointers.js --check` (58 pointers passed) and the vocabulary check on the branch (passed). I did not re-run these myself.

### Issue drafts

None. No review or check found a defect on main.

## Step 5 reply (what the skill would write in chat)

**chrome-extension/app/model.js**

Group B:
- One function that reads the active table's lens metrics has no reader in the product, only in the tests. Remove it and have the tests read what the sidebar receives (recommended), or keep it as a test reader.
- The function that stores the lens metrics takes an on/off argument from its caller to decide whether to announce the change. One option splits it into a quiet store, used by the sidebar's redraw, and an announcing setter, used by the re-apply pass. The other keeps the argument. A split changes the function's interface.
- Every write to the table list creates an entry for a table that was never registered. Only the tests use this second way in, and it is the only source of an entry with no shape record. One option allows writes only to registered tables, which removes one branch of the shape check and its test. The other keeps both ways in.
- When a table's shape changes and it registers fresh as the same element, its old lens metrics stay stored, although the comment says a switch drops them. Today only the tests can see the stale figures. Clear them on every switch, or narrow the comment to "a change of element".
- The table's shape record is returned as the stored object itself, while every other reader returns a copy. Return a copy, or keep the shared object (its one reader only compares).

Counts: Group A 8, Group B 5.

Judgement calls:
- The two renamed tests now speak of the model's "private bindings", not its "fields", because two of the seven names are constants. The comments and local names around the test use the same word.
- Only the one named test function lost its sprint label. Other tests in the same file still carry it.
- The active-table code moved up under its own heading, above the lens metrics, instead of the heading moving down. This is safe because nothing runs that code until the whole model has loaded.
- The lens metrics comment's reasons for announcing or not were cut, because both callers already state them.
- The new helper that reads one field of a table's entry has no comment, because its name already says what it does.

Group A finding the review left unmade: six other test functions in the same group still carry the sprint label in their names. The reviewer marked them as able to stay, because the names never print in a test result and they sit outside this file's own tests.

**chrome-extension/app/bus.js**

Group B:
- When messages loop too deeply, the error text calls the loop a "publish cycle", even when the loop runs through request answers and never publishes. Rewording it changes an error message and two tests that match it.

Counts: Group A 8, Group B 1.

Judgement calls:
- A third test name in the same block, which used the same short form "the worker", was also renamed to "the service worker".
- The header's load-order sentence now states only the rule: each part of the extension loads the message bus before any file that uses it. The load lists themselves stay in the files that hold them.
- The comment on the sender's tab number names both jobs the service worker uses it for: telling a content script's message from the sidebar's, and finding the tab a placement fault came from.
- The new helper that tests for Chrome's runtime sits beside the existing one that tests for tab messaging, under a matching name.

**chrome-extension/core/ladder.js**

Group B:
- A year with an era marker ("AD 79") stays as written. When a footnote marker sits between the era and the year ("AD¹ 79"), the year rounds, because this one check reads the text with superscripts in place while every other check blanks them. The fix is to read era years with superscripts blanked too. This visibly changes cells of that shape.
- The identifier search runs up to three times on each cell, with different settings each time, although its own header says it searches once. One option merges the three into one search, which saves work on every cell but could change which numbers round, and is unverified. The other corrects the header to describe the three searches.

Counts: Group A 5, Group B 2.

Judgement calls:
- The corrected comment on held values says no later value takes their characters: the date and time readers read the text with them blanked, and an overlapping number is dropped. The list of each masked range was left to the vocabulary.
- The shortened comment on masked matches keeps every fact about scientific notation and leading-zero exponents.
- One comment was rewrapped to the width of the comments around it.

**Check of the whole branch:** no findings.

**Totals:** 3 files. Findings files: Group A 21, Group B 8. Reviews and check: one Group A finding, left unmade. Commits: 3. Issue drafts: 0.

## Cost report (step 4 output; the skill would put it in the pull request body under `## Cost` and reply with it in chat)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 17 min · 19.0M tokens · 95% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   1.1M    98%     1%
find                first  3     7 min   5.8M    94%     5%
action              first  3     5 min   6.0M    95%     4%
review              first  3     3 min   3.1M    92%     7%
check               first  1     2 min   1.9M    95%     5%
orchestrator agent  fixes  1     <1 min  699k    99%     1%
action              fixes  1     <1 min  296k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     17 min  18.0M   94%     5%
fixes  -     -     <1 min  995k    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 232k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    257    6      79k               484k
chrome-extension/app/bus.js      334    2      87k               176k
chrome-extension/core/ladder.js  237    2      90k               182k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/app/model.js    257    8 A / 5 B  2.1M  2.3M    1.1M
chrome-extension/app/bus.js      334    8 A / 1 B  1.7M  2.3M    1.2M
chrome-extension/core/ladder.js  237    5 A / 2 B  2.0M  1.5M    789k
```

## Step 6

The run's seven findings and review files under `docs/private/` were deleted after their lines were copied into the Findings section.

## Skipped under the benchmark rules

- Step 7 (push the branch and open a pull request): skipped under rule 1.
- Step 5 issue filing: no issue drafts existed.
- Step 9: the input held no files beyond the batch.

Findings: A 22, B 8
