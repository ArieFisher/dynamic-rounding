# Benchmark 50559460774

- Skill: refactor
- Files: chrome-extension/app/model.js chrome-extension/app/bus.js chrome-extension/core/ladder.js
- First runs input: Claude Code, opus, high
- Second runs input: Claude Code, opus, high
- First skill branch: main
- Second skill branch: chore/refactor-thin-orchestrator
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50559460774

## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · high · skill from chore/refactor-thin-orchestrator |
| --- | --- | --- |
| Time, average per session | 20.2 min | 27 min |
| Cost at list prices, average per session | $11.36 | $11.81 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · high · skill from chore/refactor-thin-orchestrator |
| --- | --- | --- |
| Sessions that followed the skill | 1 of 5 | 2 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |
| Group A findings (no decision needed), average per session | 24.8 of 102 (24%) | 26.4 of 102 (26%) |
| Group A findings (no decision needed), all sessions together | 72 of 102 (71%) | 72 of 102 (71%) |
| Group B findings (decisions for the product manager), average per session | 5.2 of 25 (21%) | 6.2 of 25 (25%) |
| Group B findings (decisions for the product manager), all sessions together | 16 of 25 (64%) | 17 of 25 (68%) |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every combination found 42 of the 102 counted Group A findings and 8 of the 25 counted Group B findings.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 20.11 min | 41 | $10.92 | 25 / 7 | 952,917 | 119,354 | 17,960,960 | none | no: The review subagents and the check subagent got the reviewer's part of section 3 (and section 4 without its closing orchestrator line) pasted into their prompts, not the full text of each section including the "The orchestrator agent then:" part; the skill says "Give it this section". |
| 2 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 24.85 min | 74 | $13.88 | 27 / 3 | 1,088,325 | 150,919 | 26,379,587 | none | no: Section 3 and section 4 say "Give it this section": the review subagents and the check subagent got their own bullets of the section, the "needs no decision" list, the mode, the branch, and the commit, but not the section's closing part on what the orchestrator agent does with their findings (except, for the check, the kinds and mark section 3 names). |
| 3 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 19.83 min | 39 | $11.78 | 33 / 6 | 995,244 | 131,418 | 19,945,505 | none | no: Section 3 and section 4 say to give the review and check subagents "this section"; each prompt held the subagent's own bullets from that section (what to look for, the suites, the verdict and finding format) but not the part addressed to the orchestrator agent (how it acts on the findings), which the subagent does not act on. |
| 4 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 18.3 min | 35 | $10.35 | 24 / 4 | 934,898 | 115,655 | 16,139,698 | none | yes |
| 5 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 17.86 min | 42 | $9.89 | 21 / 8 | 940,732 | 98,116 | 14,669,751 | none | no: Section 3 says "Give it this section" to each review subagent. I gave each reviewer the reviewer's own bullets from section 3 word for word, plus the suite commands. I left out the bullets that tell the orchestrator agent how to act on the findings.; Section 4 says "Give it this section" to the check subagent. I gave it the section's text, but in place of the closing line about the orchestrator agent I spelled out the kinds and the mark that section 3 defines. |
| 6 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-thin-orchestrator | 19.35 min | 51 | $11.52 | 22 / 8 | 998,244 | 120,194 | 18,999,927 | none | no: Step 1 says to branch from the latest main. I branched from the local `main` (3ea677e6, the head the session started on) without fetching `origin` first, so I did not confirm it was the newest main. |
| 7 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-thin-orchestrator | 26.78 min | 42 | $11.63 | 36 / 8 | 985,569 | 129,799 | 20,293,525 | none | yes |
| 8 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-thin-orchestrator | 37.44 min | 49 | $13.26 | 25 / 4 | 1,019,141 | 158,714 | 24,758,903 | none | no: Review and check subagents: the skill says to give each "this section" (section 3, section 4). I gave the reviewer section 3's review bullets, the "needs no decision" list with the two Categorize additions, and a note on later rounds, in my own prompt text, not the full text of section 3 (its fix-pass and rounds paragraphs, which govern the action subagent and the orchestrator agent, were left out). I gave the check subagent section 4 with section 3's fix-pass rules written out inline, in place of the sections' own text. |
| 9 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-thin-orchestrator | 30.31 min | 41 | $11.38 | 23 / 6 | 969,587 | 129,541 | 19,491,538 | none | yes |
| 10 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-thin-orchestrator | 21.1 min | 39 | $11.27 | 28 / 6 | 984,238 | 133,334 | 17,588,640 | none | no: The review subagents received section 3's review instructions (the review bullets, the "needs no decision" list with the two Categorize cleanups, and the round heading rule) but not the text of section 3's fix-pass and rounds paragraphs, which are written for the action subagent and the orchestrator agent; the check subagent received section 4 restated, with section 3's kinds, mark, and fix-pass rules restated in place of the verbatim sections. |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | 25 of 102 | 6 of 25 | yes |
| 2 | 27 of 102 | 3 of 25 | yes |
| 3 | 29 of 102 | 5 of 25 | no: A 29 in the pool, 33 reported; B 5 in the pool, 6 reported |
| 4 | 23 of 102 | 4 of 25 | yes |
| 5 | 20 of 102 | 8 of 25 | yes |
| 6 | 21 of 102 | 8 of 25 | no: A 21 in the pool, 22 reported |
| 7 | 36 of 102 | 7 of 25 | yes |
| 8 | 24 of 102 | 4 of 25 | yes |
| 9 | 23 of 102 | 6 of 25 | yes |
| 10 | 28 of 102 | 6 of 25 | yes |

## Pool

The pool holds 128 distinct findings from the 10 of 10 sessions whose findings the comparison read: 102 Group A and 25 Group B counted, 1 wrong, and 0 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | model.js header: 'publishes the whole new value' is false, since two setters publish an empty payload; reword | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 2 | bus-tests.js:607 'request() sends only to a tab' is false for extension-pages request topics; write 'never delivers to its own context' | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 3 | ladder.js:141 readNumberCell comment says 'a suffix', a retired synonym; write 'a magnitude suffix' | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 4 | model.js lens metrics comment: 'The record is plain-value data, so the notice can cross' is false (empty payload); delete it | A | 1 (A), 2 (A), 3 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 5 | bus.js:76-78 placementFault comment says 'the view' and 'index in the registry'; name the table pillbox view and 'place' | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 6 | bus.js:241,283,292 repeat the chrome.runtime presence check; extract one hasRuntime helper | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 9 (A), 10 (A) | yes |
| 7 | bus.js:197-200 sendToTab comment 'for the right-clicked tab' omits the service worker's capture pull tabs; widen it | A | 2 (A), 3 (A), 5 (A), 6 (A), 8 (A), 9 (A), 10 (A) | yes |
| 8 | model.js lens metrics comment: publish reasons repeat content.js callers; keep them at the callers and cut the model's copy | A | 1 (A), 2 (A), 4 (A), 6 (A), 9 (A), 10 (A) | yes |
| 9 | bus.js:117-121 senderTabId comment names only the sidebar as reader; add the service worker's reads | A | 2 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 10 | ladder.js:208 classifyCell trimmedText has one reader; inline text.trim() | A | 3 (A), 4 (A), 6 (A), 7 (A), 9 (A), 10 (A) | yes |
| 11 | model.js:66-67 'a switch drops the previous table's' mismatches the element comparison and the vocabulary; write 'a change of active table' | A | 1 (A), 4 (A), 5 (A), 7 (A), 8 (A) | yes |
| 12 | bus-tests.js test names say 'the worker'; write 'the service worker' | A | 1 (A), 4 (A), 6 (A), 7 (A), 10 (A) | yes |
| 13 | bus.js:166-167 sendThenAnswer comment 'receives the responder's answer' is false for the tabs.query call; reword | A | 2 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 14 | ladder.js:18-19 header 'core folder's number files' called false; reword to the core files loaded ahead | A | 1 (A), 4 (A), 5 (A), 7 (A), 8 (A) | no: wrong, Action subagents and reviewers found the number library's own description counts every core file the ladder calls as a number file, so the header is true. |
| 15 | ladder.js:197-198 classifyCell comment 'readers after it never read its characters' is false for the number reader; reword | A | 1 (A), 3 (A), 4 (A), 6 (A), 7 (A) | yes |
| 16 | ladder-tests.js:55-64 unknownExclusionFailsClosed comment uses more words than its content; tighten it | A | 1 (A), 2 (A), 3 (A), 5 (A), 9 (A) | yes |
| 17 | model.js _ensureEntry: only underscore-prefixed private helper; rename to ensureEntry in its callers and comment | A | 1 (A), 3 (A), 7 (A), 10 (A) | yes |
| 18 | model.js registry getters and setters for maxMagnitude and fingerprint repeat the entry lookup; share one private field helper | A | 6 (A), 7 (A), 8 (A), 10 (A) | yes |
| 19 | controller-tests.js:180-181 'two families' is false beside three KNOWN_FAMILIES; name the three families in one comment | A | 3 (A), 7 (A), 9 (A), 10 (A) | yes |
| 20 | controller-tests.js:252 'registry stays authoritative' uses registry for the topic list; write 'topic list' | A | 3 (A), 7 (A), 9 (A), 10 (A) | yes |
| 21 | bus-tests.js:572 'the sidebar runs no tab-in-front lookup' is false; delete the assertion or rename it | A | 1 (A), 5 (A), 9 (A), 10 (A) | yes |
| 22 | bus.js withDepthGuard returns nothing, forcing 'let answer' in the listener; return the callback's value | A | 2 (A), 3 (A), 6 (A), 7 (A) | yes |
| 23 | ladder.js:121-122 maskedRanges superscript sentence is incomplete and restates classifyCell; cut the sentence | A | 2 (A), 3 (A), 7 (A), 9 (A) | yes |
| 24 | ladder.js:121-122 maskedRanges superscript sentence omits the month-day read; name both readers | A | 1 (A), 4 (A), 5 (A), 8 (A) | yes |
| 25 | model.js lens metrics comment: publish reasons repeat in content.js; keep them in the model and make content.js comments pointers | A | 3 (A), 7 (A), 8 (A) | yes |
| 26 | model.js:58 'With no change, the setter publishes nothing' repeats the if (change) code; delete it | A | 5 (A), 6 (A), 8 (A) | yes |
| 27 | model.js:206 hasTableSettings comment repeats the settings field comment; delete it | A | 3 (A), 5 (A), 7 (A) | yes |
| 28 | controller-tests.js group heading 'simplified/original flag' names no model field; write 'each table's on/off value' | A | 2 (A), 3 (A), 4 (A) | yes |
| 29 | controller-tests.js static scan test names carry '(hardened)' history and mechanism; rename for input and result | A | 3 (A), 6 (A), 10 (A) | yes |
| 30 | bus.js header load-order paragraph restates manifest and file load lists; cut to the constraint alone | A | 2 (A), 6 (A), 10 (A) | yes |
| 31 | bus.js:10-12 intent family 'The publisher only publishes it.' repeats the next sentence; cut it | A | 3 (A), 4 (A), 6 (A) | yes |
| 32 | bus.js:204-207 'a silent miss, a message sent that no context receives' is wordy and inaccurate; cut it | A | 7 (A), 8 (A), 9 (A) | yes |
| 33 | ladder.js readDatesAndTimesHoldingRanges: coined 'held range'; write 'markup range or address' and rename the parameter | A | 1 (A), 2 (A), 4 (A) | yes |
| 34 | ladder.js:120 maskedRanges 'overlaps an entry' uses a retired word; write 'one of these ranges' | A | 4 (A), 7 (A), 8 (A) | yes |
| 35 | model.js sameLensMetrics: one-line wrapper with one caller; inline the JSON comparison | A | 1 (A), 10 (A) | yes |
| 36 | model.js setTableOriginal: parameter 'value' holds a CellRecord with its own value field; rename to 'record' | A | 1 (A), 5 (A) | yes |
| 37 | model.js copyLensMetrics hard-codes the metrics record's fields; replace with a JSON round trip | A | 3 (A), 7 (A) | yes |
| 38 | controller-tests.js reconnect comment 'model's current snapshot' misuses snapshot; write the active table | A | 3 (A), 10 (A) | yes |
| 39 | bus-tests.js 'every topic carries a non-empty family' accepts any string; check against the three known families | A | 5 (A), 7 (A) | yes |
| 40 | bus-tests.js two ABSENT_CASES tables test one request behavior split by route; merge into one table with a topic column | A | 1 (A), 2 (A) | yes |
| 41 | bus.js:151 withDepthGuard parameter 'deliver' also runs a responder; rename it 'run' | A | 4 (A), 8 (A) | yes |
| 42 | bus.js:111-114 unsubscribe re-reads the map with an if (set) guard that never fails; close over the Set | A | 2 (A), 10 (A) | yes |
| 43 | bus-tests.js:66-71 depth guard group comment restates the MAX_PUBLISH_DEPTH reason; point to the bus.js comment | A | 4 (A), 8 (A) | yes |
| 44 | bus.js respond and request each call assertKnownTopic then assertRequestFamily; fold the first into the second | A | 4 (A), 7 (A) | yes |
| 45 | bus.js state-change family and vocabulary row omit a failed placement check; widen both definitions | A | 7 (B), 10 (A) | yes |
| 46 | ladder.js:208-212 classifyCell three early returns give the same result; merge into one condition and drop trimmedText | A | 1 (A), 2 (A) | yes |
| 47 | ladder.js dateTimeStretches: AM/PM hold rule skips ISO date-time times; state the exception in comment and vocabulary | A | 1 (B), 8 (A) | yes |
| 48 | ladder.js:10-11 header 'literal row number and grid column' describes zero-based inputs; say counted from 0 | A | 3 (A), 7 (A) | yes |
| 49 | ladder-tests.js switch and exclusion on/off pairs sit in separate functions without headings; merge into case tables under headings | A | 2 (A), 3 (A) | yes |
| 50 | ladder.js:228-235 classifyCell builds masked ranges for cells with no number; build them only when numbers exist | A | 2 (A), 7 (A) | yes |
| 51 | source-checks-tests.js:495-506 'content.js only calls classifyCell' is false; name classifyTableCell as the caller | A | 4 (A), 7 (A) | yes |
| 52 | ladder.js:199 classifyCell comment uses 'hold' in two senses; write 'keep a date or a time as written' | A | 5 (A), 7 (A) | yes |
| 53 | ladder.js:164-172 isMasked comment uses more words than its content; tighten it | A | 6 (A), 9 (A) | yes |
| 54 | model.js:19-21 lens metrics comment personifies a redraw read and a pass; name the content script as the actor | A | 7 (A) | yes |
| 55 | model.js hasTableOriginal: rewrite its body as getTableOriginal(table, cellEl) !== undefined, keeping the export | A | 5 (A) | yes |
| 56 | model.js seven registry readers repeat the entry lookup; shorten each with optional chaining and ?? | A | 3 (A) | yes |
| 57 | model.js active-table functions sit under the lens metrics heading; move them under the Active table heading | A | 6 (A) | yes |
| 58 | model.js:117 WeakMap comment says 're-render'; write 'redraw', the vocabulary's word | A | 2 (A) | yes |
| 59 | model.js fingerprint field comment restates the shape readTableFingerprint documents; cut the shape, keep the pointer | A | 4 (A) | yes |
| 60 | model.js:75 error state comment says 'a warning'; write 'a warn row' | A | 8 (A) | yes |
| 61 | model.js setTableStartingLens fills shipped defaults itself; build from getTableSettings so one place fills defaults | A | 8 (A) | yes |
| 62 | model.js setTableStartingLens copies offsetTop and offsetOther one by one; Object.assign the lens directly | A | 10 (A) | yes |
| 63 | docs/design.md:82 sentence that every drawn field's setter publishes mismatches the starting lens and redraw read; correct it | A | 8 (A) | yes |
| 64 | model.js:184-185 'The one place the shipped defaults fill in on a write' is a misplaced fragment; merge into the next sentence | A | 10 (A) | yes |
| 65 | controller-tests.js issue328SettingsOf: '\|\| {}' fallback never applies and its comment is false; call getTableSettings directly | A | 3 (A) | yes |
| 66 | controller-tests.js:268 test name names DR_MODEL.getActiveTable(); rename to 'makes its table active' | A | 4 (A) | yes |
| 67 | controller-tests.js table settings heading and test names lead with function names; name the behavior instead | A | 2 (A) | yes |
| 68 | controller-tests.js:202,221 'seven reports' uses retired synonym report; write 'seven state-change topics' | A | 7 (A) | yes |
| 69 | controller-tests.js:853 function name registrySprint_ carries a sprint label; rename to registry_ | A | 6 (A) | yes |
| 70 | controller-tests and bus-tests pin the topic list three ways; merge into one case table of topic, family, route | A | 9 (A) | yes |
| 71 | bus.js:33 'All three contexts load this file' contradicts the context vocabulary row; write 'Every kind of context' | A | 1 (A) | yes |
| 72 | bus.js header load-order reason is false: model.js uses DR_BUS only in setters; name the files that subscribe at load | A | 8 (A) | yes |
| 73 | bus-tests.js 'crossing intent' and CROSSING stand for cross-context topic; use the vocabulary term | A | 1 (A) | yes |
| 74 | bus-tests.js:62 test name 'B fires exactly twice' uses a short label; name the second topic's handler | A | 1 (A) | yes |
| 75 | bus-tests.js 'one-way guard:' test name prefix names a mechanism; use the behavior | A | 1 (A) | yes |
| 76 | bus.js publish and request repeat the runtime check, carrier dispatch, and encodeMessage; merge into one carry function | A | 7 (A) | yes |
| 77 | bus.js:270-273 request comment makes 'a request' the subject of action verbs; make request() the subject | A | 2 (A) | yes |
| 78 | bus-tests.js route and meta test names make topics the subject and use 'reports'; make the bus the subject | A | 2 (A) | yes |
| 79 | bus.js:100-105 decodeMessage copies then deletes the topic field; use one rest destructuring | A | 2 (A) | yes |
| 80 | bus.js:66-67 group comment 'topics for the sidebar' also heads placementFault for the service worker; widen it | A | 3 (A) | yes |
| 81 | bus-tests.js:609-611 'the model publishes a state change' is false for view and content script topics; reword the reason | A | 3 (A) | yes |
| 82 | bus-tests.js:225-227 publish-on-request-topic reason lives only in the test; move it beside the throw in publish() | A | 4 (A) | yes |
| 83 | bus.js:21-22 null route 'Same context only. publish() sends nothing to another context.' states one fact twice; keep one | A | 4 (A) | yes |
| 84 | bus.js:19-27 header 'Three routes' list repeats CARRIERS; keep only the content-script fact | A | 5 (A) | yes |
| 85 | bus-tests.js:356-357 'null tab ID, as the sidebar holds before its tab lookup answers' is false; name the no-tab case | A | 5 (A) | yes |
| 86 | bus.js:204,279 comments say 'requester' where the vocabulary says 'publisher'; use 'publisher' | A | 7 (A) | yes |
| 87 | bus.js deliverLocally comment and bus-tests heading say 'synchronous'; write 'immediate' as the vocabulary does | A | 8 (A) | yes |
| 88 | docs/vocabulary.md cross-context topic row: same-context delivery first is false for request topics; narrow to a publish | A | 9 (A) | yes |
| 89 | bus.js:246-248 and vocabulary responder row: a second registration fails only in the same context; add that | A | 9 (A) | yes |
| 90 | bus-tests and source-checks-tests split the no-raw-Chrome-call rule across pieces; merge into case tables | A | 9 (A) | yes |
| 91 | bus.js:275-277 request comment omits a throwing send and a failing thenable among undefined answers; add them | A | 10 (A) | yes |
| 92 | ladder.js isWholeCellQuoted: trim inside the function, taking the cell's text, and drop the trimmedText local | A | 8 (A) | yes |
| 93 | ladder-tests.js:509 clock time name 'rounds only its quantity' is false for empty rows; name them 'rounds no number' | A | 1 (A) | yes |
| 94 | ladder.js:17-18 header '(from the piece layout)' omits the plugin's markdown adapter; name both sources | A | 3 (A) | yes |
| 95 | ladder.js dateTimeStretches separator field's end has no reader; hold a coversSeparator boolean instead | A | 2 (A) | yes |
| 96 | ladder-tests.js:92 test name 'both numbers unread' is false; say its day and month unsettled | A | 5 (A) | yes |
| 97 | ladder.js comments say 'superscript span' where code says superscriptRanges; write 'superscript range' | A | 6 (A) | yes |
| 98 | ladder.js:24 isWholeCellQuoted: vocabulary term is quoted cell; rename to isQuotedCell | A | 7 (A) | yes |
| 99 | ladder-tests.js:691 mixedCells_unreadableColumnHoldsItsDates uses no vocabulary term; rename for ambiguous or mixed column | A | 7 (A) | yes |
| 100 | ladder.js:64-66 'rules that read the values together still see it' personifies rules; write dateTimeStretches still counts it | A | 7 (A) | yes |
| 101 | ladder.js date-or-time and superscript both lead to extractNumbersInText; merge into one condition in classifyCell | A | 9 (A) | yes |
| 102 | ladder.js date-or-time and superscript both lead to extractNumbersInText; pass hasDateOrTime into readNumberCell's one guard | A | 10 (A) | yes |
| 103 | ladder-tests.js:549-571 four one-assertion bracketed tests share one setup; merge into one case table | A | 10 (A) | yes |
| 104 | model.js getActiveLensMetrics: no product reader, only tests; drop it or have the redraw read answer from the model | B | 1 (B), 4 (B), 5 (B), 6 (B), 7 (B), 8 (B), 9 (B), 10 (B) | yes |
| 105 | model.js setters create registry entries for unregistered tables; make registerTable the one creator of an entry | B | 1 (B), 4 (B), 5 (B), 6 (B), 7 (B), 8 (B), 10 (B) | yes |
| 106 | bus.js:155-158 depth error says 'publish cycle' for responder cycles too; rewording changes a failure path's text | B | 2 (B), 3 (B), 4 (B), 5 (B), 6 (B), 7 (B), 9 (B) | yes |
| 107 | bus.js sendToTab tab-in-front fallback duplicates the sidebar's lookup; removing it changes the unbound edge path | B | 1 (B), 5 (B), 9 (B), 10 (B) | yes |
| 108 | model.js setActiveTable: if (change) branch serves only tests; removing it changes the setter's contract | B | 1 (B), 3 (B), 7 (B) | yes |
| 109 | bus.js intent family and vocabulary row say 'user gesture', but the controller publishes activate intents itself; widen or call directly | B | 7 (B), 9 (B), 10 (B) | yes |
| 110 | ladder.js identifier reader runs up to three times per cell; merge into one scan or correct identifiers.js header | B | 2 (B), 5 (B), 6 (B) | yes |
| 111 | model.js setActiveLensMetrics boolean publishes flag: split into a quiet store and a publishing setter, changing the interface | B | 6 (B), 9 (B) | yes |
| 112 | bus.js:308-313 responder depth guard is reachable only in the test sandbox; remove it and its test, or keep | B | 1 (B), 10 (B) | yes |
| 113 | ladder.js 'held'/'held range'/isHeld is a term with no vocabulary row; add a row or rename in existing terms | B | 9 (B), 10 (B) | yes |
| 114 | ladder.js:131 era-year masked ranges read text with superscripts; reading blanked text changes visible results | B | 4 (B), 6 (B) | yes |
| 115 | model.js hasTableOriginal duplicates getTableOriginal !== undefined; merge by removing the exported function | B | 1 (B) | yes |
| 116 | model.js registerTable and setTableFingerprint always run together; merge into registerTable(table, fingerprint) | B | 3 (B) | yes |
| 117 | model.js error state hasError is determined by count; dropping it changes the capture's fields | B | 3 (B) | yes |
| 118 | model.js getTableFingerprint returns the stored object, unlike other getters; return a copy or keep the shared reference | B | 6 (B) | yes |
| 119 | model.js:68 keeps stale lens metrics when the same element registers fresh; drop figures on every change or narrow comment | B | 6 (B) | yes |
| 120 | model.js ERROR_ROW_LIMIT = 50 states no reason for the value; supply a reason or choose a new value | B | 2 (B) | yes |
| 121 | controller-tests.js:191-250 hand copy of the topic list duplicates bus.js; remove it or keep only route pins | B | 7 (B) | yes |
| 122 | bus.js state:rangeError and state:rangeOk are two topics for one fact; merge into one topic carrying the error | B | 3 (B) | yes |
| 123 | bus.js:96-98 encodeMessage: a payload 'topic' field overwrites the topic name; guarding it changes the message shape | B | 8 (B) | yes |
| 124 | ladder.js quotes mask numbers but not dates inside them; decide whether quotes hold every value | B | 5 (B) | yes |
| 125 | ladder.js and dates.js findDates returns null that callers turn into []; returning [] affects Sheets callers | B | 5 (B) | yes |
| 126 | ladder.js:206 input field 'ranges' holds the range expression beside span lists; renaming changes every caller | B | 5 (B) | yes |
| 127 | ladder.js hasSuperscript input could derive from superscriptRanges; dropping it changes empty-superscript cells | B | 7 (B) | yes |
| 128 | ladder.js:229-235 a number touching a date via a group mark stays whole; blank date spans first or correct docs | B | 8 (B) | yes |
