## Findings

- `bus.js:13-15` (header, 'state-change'): "reports it after the change" uses "report", a retired synonym of "publish" in `docs/vocabulary.md`. Write "publishes it after the change". [A]
- `bus.js:31` (header): "reads the current value from the store" uses "store", a retired synonym of "application model". Write "from the application model". [A]
- `bus.js:57` (comment over `request:submitsOn`): "The panel's requests" uses "panel", a retired synonym of "sidebar". Write "The sidebar's requests". [A]
- `bus.js:76` (comment over `state:placementFault`): "A pillbox the view drew wrong" uses "pillbox" alone, a retired synonym, and "the view" is one of three views. Write "A table pillbox the table pillbox view drew wrong", or "A failed placement check". [A]
- `bus.js:134` (comment on `deliverLocally`): "Same-context recipients only" uses a second word for "subscribers", the term of the vocabulary and of the `subscribers` map the function reads. Write "Same-context subscribers only". [A]
- `bus.js:215` and `bus.js:296`: "every requester" and "its requester" name the party that the header (line 17), line 322, and the vocabulary rows for request topic and responder call the "publisher". Use "publisher" in both. [A]
- `bus.js:82-83` (comment over `subscribers`): repeats the code, and the trailing `// topic name -> Set<handler>` on line 84 already holds the same fact. Delete the two-line comment and keep the trailing one. [A]
- `bus.js:86-87` (comment over `isKnownTopic`): repeats the function's name and its one line. Delete it. [A]
- `bus.js:100-101` (comment over `encodeMessage`): repeats the function's name and its one line. Delete it. [A]
- `bus.js:137-138` (comment on `deliverLocally`): false, "every handler runs, the newest subscription first". Line 149 is `for (const handler of Array.from(set))`, and a Set iterates in insertion order, so the oldest subscription runs first. Write "in subscription order". [A]
- `bus.js:140-143` (comment on `deliverLocally`): wordy. Cut to "meta.tabId travels beside the payload, never inside it, so no handler can mistake it for data the publisher supplied." Keep the reason, because `tests/bus-tests.js:269-270` points to it. [A]
- `bus.js:154-158` (comment on `MAX_PUBLISH_DEPTH`): wordy. Cut "As a general matter, and for all practical purposes, the cap can be said to sit" to "The cap sits", and keep the rest: far above any chain the extension publishes today, and turns an unguarded cycle into a clear, catchable error instead of a crash. [A]
- `bus.js:210-211` (comment on `sendToTab`): false, "Otherwise the bus sends to every open tab of the current window". Line 234 queries `{ active: true, currentWindow: true }` and line 236 sends to `tabs[0].id` alone. Write "Otherwise the bus sends to the tab in front of the current window". [A]
- `bus.js:208-210` (comment on `sendToTab`): incomplete, "the service worker does, for the right-clicked tab". `background.js:180-184` also passes the sidebar's bound tab on a sidebar submit, and `background.js:189-191` the sending tab on a placement fault. Name no list of tabs, for example "The service worker and the sidebar each pass the tab they act on." [A]
- `bus.js:261-262` (comment over `responders`): false, "A second registration replaces the first". Lines 281-283 throw `already has a responder`, the vocabulary's responder row says a second registration fails, and the test `bus request: a second responder for one topic throws` checks it. Write "A second registration throws, so two answers never race." [A]
- `bus.js:294-295` (comment over `request`): false, "That absence arrives after a wait of five seconds". No timer exists in the file: lines 187, 194, 220, 237, and 301 call the callback at once, the vocabulary's request topic row says "with no waiting period", and `tests/bus-tests.js:307-309` says "immediately" and points to this comment. Write "That absence arrives at once, with no waiting period." [A]
- `bus.js:321-322` (comment in the `onMessage` listener): false, "answer undefined at once". Line 323 is `if (!responder) return;`, which never calls `sendResponse`, and the test `bus request: an arriving request with no local responder sends no answer` checks it. Write that this context sends no answer and holds no reply channel open, so the publisher's callback never waits on a context holding no answer. Keep the reason, because `tests/bus-tests.js:334-335` points to it. [A]
- `tests/controller-tests.js:180-183` (comment, "discipline: DR_BUS.TOPICS enumerates..."): false, "no topic falls outside the two families". `KNOWN_FAMILIES` on the lines below holds three, and the test name says "three known families". Write "three families", and drop the "The third family, request" add-on sentence that patches the old count. [A]
- `tests/controller-tests.js:204` and `:221` (comments): "The content script's seven reports" uses "report", a retired synonym of "publish". Write "The seven topics the content script publishes to the sidebar". [A]
- `tests/controller-tests.js:213` (comment over `WORKER_TOPICS`): "Every moved topic" describes a past change, not the code; the table holds the topics that cross between contexts. Write "Cross-context topics, each with the family and route the topic list states." [A]
- `tests/controller-tests.js:216` (`WORKER_TOPICS`): the name is false, because seven of its eleven rows are topics the content script publishes to the sidebar. Rename to `CROSS_CONTEXT_TOPICS`, in its three uses. [A]
- `tests/controller-tests.js:253-254` (comment): "the registry stays authoritative" uses "registry", the vocabulary's term for the list of tables, for the topic list. Write "so the topic list stays the one list of topics". The words "unregistered topic" there and in the test name on line 261 become "unknown topic", the word the thrown error uses. [A]
- `tests/bus-tests.js:607-609` (comment over `noContextPublishesWhatItSubscribes`): false, "request() sends only to a tab, never to its own context". `bus.js:59-60` route `request:submitsOn` and `request:submitCapture` to 'extension-pages', and `bus.js:303` sends each request on its topic's route. Write "request() never delivers to its own context's subscribers". [A]
- `tests/controller-tests.js:184-251` and `tests/bus-tests.js:147-161`: the family and route of the topics are checked in three places: one table, separate assertions for `intent:activateTable`, `intent:toggleTable`, and `request:applySettings`, and a second loop over the list in the bus tests. "Code style" in `AGENTS.md` asks for one case table. Merging them edits tests beyond what the "needs no decision" list allows. Recommendation: one table with a row per topic, in the bus tests. [B]
- `bus.js:114-116` (`subscribe`): repeats the body of `assertKnownTopic` (lines 92-96), with the same message. Call `assertKnownTopic(topic)`. [A]
- `bus.js:147` (`deliverLocally`): `if (set.size === 0) return;` never changes the result, because the loop over an empty set runs no handler. Delete the line. [A]
- `bus.js:230-233` (`sendToTab`): line 231 repeats the body of the local `deliver` on lines 227-229. Call `deliver(opts.tabId)`. [A]
- `bus.js:253-257` (`publish`): the if/else on the route repeats the choice the `CARRIERS` map (line 241) holds and `request()` reads on line 303. Write `CARRIERS[route](topic, payload, opts, null);`. [A]
- `bus.js:277-280` (`respond`): repeats the body of `assertRequestFamily` (lines 268-273), with the same message. Call `assertRequestFamily(topic, 'respond')`. [A]

## Steps not followed

- "Until the final reply, send no chat output other than a one-line progress note": the orchestrator agent wrote one extra line in chat, before it made the check's finding. It was a habit, not a choice the skill allows.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.6 (`claude-opus-5-6`), for the orchestrator agent and all four subagents.
- Skill: `.agents/skills/refactor/SKILL.md`, mode `full`. Started 2026-12-22T18:55:12Z.
- Branch: `refactor/asx-20261222`, from main at `ab244ddd`. Local only: not pushed, and no pull request opened, as the benchmark rules say.
- The run finished. Nothing failed.

## Commits

- `6ff33faf11c7d817133909c4a9d0eb0dad6ca91e` refactor: correct comments and remove repeated code in chrome-extension/app/bus.js
- `565d6d9fa63cdff85bae0562edf46ef2810d4480` refactor: correct the header comment of chrome-extension/app/model.js

## Reviews

### Review of chrome-extension/app/bus.js, round 1: APPROVE

No defect in the branch's own changes, no defect on main, no Group B finding. One finding, which led to no follow-up commit, so there was no second round:

- `chrome-extension/tests/controller-tests.js`, the `movedRespondersAnswerThroughTheBus` tests (about lines 2368 to 2411). Trivial, Group A, lines can stay as they are. The function name and test names say "moved responders", which describes a past change, not the behavior tested. Left unmade: the reviewer marked it as one that can stay.

### Check of the whole branch: no defect

- `chrome-extension/tests/controller-tests.js`, lines 211-214. Group A, lines can stay as they are. The table is named `CROSS_CONTEXT_TOPICS` but leaves out three cross-context topics. Left unmade: the check marked it as one that can stay.
- `chrome-extension/app/model.js`, lines 7-9. Group A, not marked. The header said each publishing setter publishes the whole new value, but two setters publish an empty payload. Made, in `565d6d9f`.

## Test suites

Results on the final tree, before the second commit. The action subagent also ran the build and every suite below after each cleanup, and the reviewer ran them on the first commit.

| Suite | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6699 passed, 0 failed |
| `node js/tests.js` | 916 passed, 0 failed |
| `node js/doc-tests.js` | 92 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 140 passed, 0 failed |
| `node scripts/build-sheets.js` | ran; neither generated library changed |
| `node scripts/comment-pointers.js --check` | 66 pointers to 41 comments passed |
| `.githooks/pre-commit` (forbidden files and vocabulary), run by hand on the second commit | passed |

The Python suite, the plugin engine test, and the test page check did not run.

## Issue drafts

None. No review found a defect on main.

## Report

### chrome-extension/app/bus.js

Group B, a decision for the product manager:

- `tests/controller-tests.js:184-251` and `tests/bus-tests.js:147-161`: the family and route of the topics are checked in three places: one table, separate assertions for `intent:activateTable`, `intent:toggleTable`, and `request:applySettings`, and a second loop over the list in the bus tests. "Code style" in `AGENTS.md` asks for one case table. Merging them edits tests beyond what the "needs no decision" list allows. Recommendation: one table with a row per topic, in the bus tests. [B]

In plain language: the extension's tests check each message topic's type and destination in three separate places. The recommendation is to merge them into one table with a row for each topic. The gain is one place to update when a topic is added, and the cost is a rewrite of tests that pass today.

Counts: the find subagent returned 28 Group A and 1 Group B. The run made all 28 Group A cleanups.

Judgement calls:

- The word "requester" also stood in one comment in the service worker's file, about the same two requests. It now says "publisher" there too, so the two files use one word for the same role.
- The comment on the placement fault topic now reads "A failed placement check", the shorter of the two wordings the finding offers, because it matches the vocabulary.
- The renamed test table, now called the cross-context topics, does not hold every cross-context topic: separate tests cover some of the others. Its comment therefore does not say "every". The finding on merging those tests stays a decision for the product manager.
- No cleanup was reverted.

Group A findings from the review and the check left unmade:

- The tests named "moved responders" describe a past change. The reviewer marked the lines as ones that can stay.
- The test table named for the cross-context topics leaves out three of them. The check marked the lines as ones that can stay, because the comment is incomplete, not false.

Group A finding from the check that was made: one false comment at the top of the application model's file.

Totals: 1 file, 28 Group A and 1 Group B found; 28 Group A cleanups made, plus 1 from the check; 0 reverted; 2 later Group A findings left unmade.

Remaining files for the next run: none.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 11 min · 3.2M tokens · 81% cached · 18% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  244k    96%     3%
find                first  1     1 min   658k    80%     19%
action              first  1     7 min   785k    73%     25%
review              first  1     1 min   484k    76%     22%
check               first  1     1 min   633k    78%     21%
orchestrator agent  fixes  1     1 min   364k    97%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     11 min  2.8M    78%     20%
fixes  -     -     1 min   364k    97%     2%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 79k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  331    2      79k               166k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  331    28 A / 1 B  658k  785k    484k
```

Findings: A 28, B 1
