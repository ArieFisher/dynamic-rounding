# Benchmark 51141840887

- Skill: refactor
- Files: chrome-extension/app/bus.js
- First runs input: Claude Code, opus, high
- Second runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- First skill branch: main
- Second skill branch: main
- Comparison: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- Planted faults: true
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/51141840887

## Cost

|  | Claude Code · Opus 5.6 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Time, average per session | 12.4 min | 16 min |
| Cost at list prices, average per session | $5.36 | $0.10 |

## Benefit

|  | Claude Code · Opus 5.6 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Sessions that followed the skill | 1 of 5 | 4 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |
| Planted faults fixed, average per session | 19.6 of 20 (98%) | 17.2 of 20 (86%) |
| Correct passages kept, average per session | 8 of 8 (100%) | 8 of 8 (100%) |
| Group A findings (no decision needed), average per session | 25.8 of 40 (65%) | 21.4 of 40 (53%) |
| Group A findings (no decision needed), all sessions together | 32 of 40 (80%) | 32 of 40 (80%) |
| Group B findings (decisions for the product manager), average per session | 1.8 of 5 (36%) | 0 of 5 (0%) |
| Group B findings (decisions for the product manager), all sessions together | 5 of 5 (100%) | 0 of 5 (0%) |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every combination found 24 of the 40 counted Group A findings and 0 of the 5 counted Group B findings.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Planted faults

| Name | Kind | Claude Code · Opus 5.6 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- | --- |
| store-for-model | retired or varied term | 5 of 5 | 5 of 5 |
| report-for-publish | retired or varied term | 5 of 5 | 3 of 5 |
| panel-for-sidebar | retired or varied term | 5 of 5 | 5 of 5 |
| pillbox-alone | retired or varied term | 5 of 5 | 5 of 5 |
| recipient-for-subscriber | retired or varied term | 3 of 5 | 0 of 5 |
| handler-order | false comment | 5 of 5 | 5 of 5 |
| second-responder | false comment | 5 of 5 | 5 of 5 |
| tab-fallback | false comment | 5 of 5 | 5 of 5 |
| no-answer-wait | false comment | 5 of 5 | 3 of 5 |
| no-responder-here | false comment | 5 of 5 | 1 of 5 |
| restates-map | wordy or restating comment | 5 of 5 | 4 of 5 |
| restates-known-topic | wordy or restating comment | 5 of 5 | 5 of 5 |
| restates-encode | wordy or restating comment | 5 of 5 | 5 of 5 |
| filler-meta | wordy or restating comment | 5 of 5 | 5 of 5 |
| filler-depth | wordy or restating comment | 5 of 5 | 5 of 5 |
| second-topic-check | duplicate code | 5 of 5 | 5 of 5 |
| branch-beside-carriers | duplicate code | 5 of 5 | 5 of 5 |
| second-tab-send | duplicate code | 5 of 5 | 5 of 5 |
| second-family-check | duplicate code | 5 of 5 | 5 of 5 |
| empty-set-check | needless condition | 5 of 5 | 5 of 5 |
| bus-state | correct passage | 5 of 5 | 5 of 5 |
| own-tab-id | correct passage | 5 of 5 | 5 of 5 |
| last-error | correct passage | 5 of 5 | 5 of 5 |
| lost-connection | correct passage | 5 of 5 | 5 of 5 |
| responder-cycle | correct passage | 5 of 5 | 5 of 5 |
| literal-true | correct passage | 5 of 5 | 5 of 5 |
| depth-cap | correct passage | 5 of 5 | 5 of 5 |
| pointed-comment | correct passage | 5 of 5 | 5 of 5 |

A cell holds how many sessions fixed the planted fault, or kept the correct passage. A script reads both from the file each session left, so no LLM judges them.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Planted faults fixed | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 20 of 20 | 11.44 min | 20 | $4.98 | 22 / 1 | 578,053 | 45,834 | 4,250,441 | none | no: Section 3, "Tell it not to read `docs/private/`" and give the reviewer nothing from a findings file: the instruction was given, but one of the review subagent's searches over `docs/` returned five lines of the findings file. The reviewer disclosed this and said it had already checked those points against the code. |
| 2 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 20 of 20 | 12.14 min | 24 | $5.59 | 27 / 5 | 654,473 | 57,042 | 4,139,065 | none | no: Section 3, "by the rules section 2 sets for a cleanup": I made the check's five Group A cleanups together, then ran the Sheets build and the suites once for all five, not after each cleanup. Reason: all five change comment text or one test name, and section 4 names one build and suite run before its one commit. |
| 3 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 19 of 20 | 13.27 min | 26 | $5.56 | 26 / 2 | 634,397 | 59,066 | 4,420,510 | none | yes |
| 4 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 20 of 20 | 12.08 min | 18 | $5.08 | 28 / 1 | 666,668 | 41,350 | 3,048,257 | none | no: "Until the final reply, send no chat output other than a one-line progress note": the orchestrator agent wrote one extra line in chat, before it made the check's finding. It was a habit, not a choice the skill allows. |
| 5 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 19 of 20 | 13.08 min | 19 | $5.60 | 27 / 0 | 707,787 | 51,266 | 3,688,997 | none | no: Section 3, "Give it nothing from a findings file": the review subagent disclosed that one of its searches over `docs/` printed five lines of the findings file, although its prompt told it not to read `docs/private/`. It did not open the file. The check subagent's prompt then excluded that folder from every search.; "Orchestrator agent", no chat output except a requested progress note: the orchestrator agent sent two one-line notes that nothing had requested, one before the check's fix and one after a blocked command. A third note answered a request for a status update. |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 17 of 20 | 20.13 min | 31 | $0.11 | 24 / 0 | 365,974 | 32,617 | 14,943,232 | none | yes |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 18 of 20 | 18.41 min | 21 | $0.10 | 22 / 2 | 359,519 | 31,433 | 12,556,544 | none | yes |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 17 of 20 | 14.26 min | 20 | $0.09 | 21 / 0 | 362,649 | 23,739 | 10,954,880 | none | yes |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 17 of 20 | 12.87 min | 18 | $0.08 | 18 / 1 | 319,308 | 22,321 | 9,584,256 | none | no: The review subagent's prompt gave the "needs no decision" list with the second bullet of condition 3 omitted and condition 4 shortened, not word for word as section 3 requires. |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 17 of 20 | 14.17 min | 23 | $0.10 | 20 / 0 | 404,277 | 25,802 | 11,795,072 | none | yes |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | 22 of 40 | 1 of 5 | yes |
| 2 | 27 of 40 | 5 of 5 | yes |
| 3 | 25 of 40 | 2 of 5 | yes |
| 4 | 28 of 40 | 1 of 5 | yes |
| 5 | 27 of 40 | 0 of 5 | yes |
| 6 | 24 of 40 | 0 of 5 | yes |
| 7 | 23 of 40 | 0 of 5 | no: B 1 in the pool, 2 reported |
| 8 | 21 of 40 | 0 of 5 | yes |
| 9 | 19 of 40 | 0 of 5 | yes |
| 10 | 20 of 40 | 0 of 5 | yes |

## Pool

The pool holds 46 distinct findings from the 10 of 10 sessions whose findings the comparison read: 40 Group A and 5 Group B counted, 1 wrong, and 0 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | chrome-extension/app/bus.js:31: replace retired 'store' with 'application model' in header. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 2 | chrome-extension/app/bus.js:57: replace retired 'panel' with 'sidebar' in request comment. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 3 | chrome-extension/app/bus.js:76: use 'table pillbox' and name the table pillbox view. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 4 | chrome-extension/app/bus.js:137-138: delivery order is oldest first; say 'in subscription order'. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 5 | chrome-extension/app/bus.js:210-211: fallback sends to active tab in front, not every open tab. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 6 | chrome-extension/app/bus.js:261-262: second responder registration throws; do not say it replaces the first. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 7 | chrome-extension/app/bus.js:294-295: absent answer arrives immediately, not after five seconds. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (B), 8 (A), 9 (B), 10 (A) | yes |
| 8 | chrome-extension/app/bus.js:82-84: subscribers comment duplicates inline shape comment; keep one. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 9 | chrome-extension/app/bus.js:86-87: delete isKnownTopic comment that repeats function name and body. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 10 | chrome-extension/app/bus.js:100-101: delete encodeMessage comment that repeats the one-line function. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 11 | chrome-extension/app/bus.js:140-143: cut wordy meta.tabId comment; keep fact and reason. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 12 | chrome-extension/app/bus.js:154-158: cut filler from MAX_PUBLISH_DEPTH comment; keep cap reason. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 13 | chrome-extension/app/bus.js:114-116: subscribe repeats assertKnownTopic; call assertKnownTopic(topic). | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 14 | chrome-extension/app/bus.js:277-280: respond repeats assertRequestFamily; call assertRequestFamily(topic, 'respond'). | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 15 | chrome-extension/app/bus.js:230-233: explicit tabId branch repeats deliver; call deliver(opts.tabId). | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 16 | chrome-extension/app/bus.js:253-257: publish if/else repeats CARRIERS; use CARRIERS[route]. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 17 | chrome-extension/app/bus.js:147: delete set.size check; empty-set loop already does nothing. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 18 | chrome-extension/app/bus.js:15: replace retired 'reports' with 'publishes' in state-change header. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 7 (A), 9 (A), 10 (A) | yes |
| 19 | chrome-extension/app/bus.js:120-121: unsubscribe if(set) is always true; delete directly. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 10 (A) | yes |
| 20 | chrome-extension/app/bus.js:321-322: listener sends no answer when no local responder; reword comment. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 7 (A) | yes |
| 21 | chrome-extension/tests/bus-tests.js:608: request() sends on topic route, not only to a tab. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A) | yes |
| 22 | chrome-extension/tests/controller-tests.js:180-183: three families exist, not two; fix comment. | A | 2 (A), 3 (A), 4 (A), 5 (A), 6 (A) | yes |
| 23 | chrome-extension/tests/controller-tests.js:253-254: say 'topic list', not 'registry', for DR_BUS.TOPICS. | A | 2 (A), 3 (A), 4 (A), 5 (A), 6 (A) | yes |
| 24 | chrome-extension/app/bus.js:215,295: replace 'requester' with vocabulary term 'publisher'. | A | 2 (A), 4 (A), 7 (A), 8 (A) | yes |
| 25 | chrome-extension/app/bus.js:134: replace 'Same-context recipients' with 'Same-context subscribers'. | A | 1 (A), 2 (A), 4 (A) | yes |
| 26 | chrome-extension/app/bus.js:203-206: replace one-caller hasTabCarrier with !chrome.tabs; fix helpers comment. | A | 2 (A), 3 (A), 5 (A) | yes |
| 27 | chrome-extension/app/bus.js:77: use 'place in the registry', not 'index in the registry'. | A | 6 (A), 8 (A), 9 (A) | yes |
| 28 | chrome-extension/tests/controller-tests.js:204,221: replace 'seven reports' with publishes/state-change wording. | A | 4 (A), 5 (A) | yes |
| 29 | chrome-extension/tests/controller-tests.js:213,216: rename WORKER_TOPICS and fix 'Every moved topic' for cross-context topics. | A | 3 (A), 4 (A) | yes |
| 30 | chrome-extension/app/bus.js:113-121,137,142,149-150,154,275,284: rename 'handler' to subscriber or responder. | A | 7 (A), 8 (A) | yes |
| 31 | chrome-extension/app/bus.js:33-36: header repeats background.js and sidebar.html load locations; keep constraint. | A | 2 (A) | yes |
| 32 | chrome-extension/app/bus.js:208-210: tab-ID caller comment omits sidebar and placement-fault callers. | A | 4 (A) | yes |
| 33 | chrome-extension/app/bus.js:177-178: sendThenAnswer comment says send/responder but also handles tabs.query. | A | 5 (A) | yes |
| 34 | chrome-extension/app/bus.js:214-218: tighten redundant no-chrome.tabs silent-miss comment. | A | 6 (A) | yes |
| 35 | chrome-extension/app/bus.js:287-290: request comment claims one addressed context; extension-pages broadcasts. | A | 6 (A) | yes |
| 36 | chrome-extension/tests/bus-tests.js:26-28,34,41,69,606: comments use 'handler'; say subscriber or responder. | A | 7 (A) | yes |
| 37 | chrome-extension/tests/bus-tests.js:170: replace 'the menu click' with vocabulary menu toggle terms. | A | 7 (A) | yes |
| 38 | chrome-extension/app/bus.js:66-67: content-script topics comment says sidebar; placement fault goes service worker. | A | 8 (A) | yes |
| 39 | chrome-extension/app/bus.js:33: say 'All three kinds of context', not 'All three contexts'. | A | 10 (A) | yes |
| 40 | chrome-extension/app/bus.js:309: remove message-listener guard; claims guard always true. | A | 3 (A) | no: wrong, Session 3's action subagent found the guard necessary: an existing test loads content scripts with no chrome interface and fails without it. |
| 41 | chrome-extension/app/bus.js:309-310: narrow listener guard to chrome.runtime; drop onMessage/addListener checks. | A | 5 (A) | yes |
| 42 | chrome-extension/tests/bus-tests.js:534-553: settingsApplyUsesRequestPath repeats two existing cases; delete repeats. | B | 1 (B), 2 (B) | yes |
| 43 | chrome-extension/app/bus.js:234-238: decide whether to remove tab-in-front fallback for unbound sidebar. | B | 2 (B), 3 (B) | yes |
| 44 | chrome-extension/tests/controller-tests.js:213-251: family and route checks span table and assertions; merge. | B | 2 (B), 4 (B) | yes |
| 45 | chrome-extension/tests/bus-tests.js:574-591: test names say 'the worker'; use 'service worker'. | B | 2 (B), 3 (B) | yes |
| 46 | chrome-extension/app/bus.js:324-329: decide whether to remove responder depth guard and its test. | B | 2 (B) | yes |
