## Findings

- bus.js:13-15 header: "reports it after the change" uses the retired "report"; the term is "publish". [A]
- bus.js:29-31 header: "reads the current value from the store" uses the retired "store"; the term is "application model". [A]
- bus.js:57 comment: "The panel's requests" uses the retired "panel"; the term is "sidebar". [A]
- bus.js:76-78 comment: "A pillbox the view drew wrong" uses the retired bare "pillbox" and does not name a failed placement check, which is what the topic carries. [A]
- bus.js:82-83 comment: repeats the declaration under it; the end-of-line comment "topic name -> Set<handler>" already states the types. [A]
- bus.js:86-87 comment on isKnownTopic: repeats the function's name and its one line. [A]
- bus.js:100-101 comment on encodeMessage: repeats the function's one line. [A]
- bus.js:113-116 subscribe(): a written-out copy of assertKnownTopic(), with the same message. [A]
- bus.js:120-121 unsubscribe(): the check that the topic's set exists is always true, because subscribe() creates the set and nothing deletes an entry of the map. [A]
- bus.js:134-135 comment: "recipients" stands for the vocabulary's "subscribers". [A]
- bus.js:137-138 comment: "the newest subscription first" is false; `for (const handler of Array.from(set))` runs a Set in insertion order, so the oldest subscription runs first. [A]
- bus.js:140-143 comment: filler around one reason ("It is important to keep in mind at this point", "the reason for this being the case"). [A]
- bus.js:147 deliverLocally(): the early return on an empty set changes nothing; the loop over an empty set runs no handler. [A]
- bus.js:156-158 comment: filler in the cap's reason ("As a general matter, and for all practical purposes", "can be said to"). [A]
- bus.js:177-178 comment on sendThenAnswer: "One Chrome send" and "the responder's answer" are false for one caller; sendToTab() also passes chrome.tabs.query, whose answer is a list of tabs. [A]
- bus.js:208-211 comment on sendToTab: "sends to every open tab of the current window" is false; the query is `{ active: true, currentWindow: true }` and the send goes to `tabs[0]` alone. [A]
- bus.js:208-210 comment on sendToTab: the service worker's tab ID is not always the right-clicked tab; background.js also passes the sidebar's bound tab and a placement fault's sending tab to request:capture. [A]
- bus.js:215, bus.js:296, background.js:176 comments: "requester" names the party the vocabulary's request topic row calls the publisher. [A]
- bus.js:231 sendToTab(): repeats the send that the local function deliver() above it holds. [A]
- bus.js:253-257 publish(): a branch on the route that repeats the CARRIERS lookup request() uses. [A]
- bus.js:261-262 comment on responders: "A second registration replaces the first" is false; `if (responders.has(topic))` throws. [A]
- bus.js:277-280 respond(): a written-out copy of assertRequestFamily(topic, 'respond'), with the same message. [A]
- bus.js:294-295 comment on request(): "arrives after a wait of five seconds" is false; no timer exists in the file, and the vocabulary's request topic row says the request fails immediately. [A]
- bus.js:321-322 comment in the onMessage listener: "answer undefined at once" is false; `if (!responder) return` never calls sendResponse. [A]
- bus.js:144-152 deliverLocally(): a subscriber that throws stops every later subscriber, and publish() then never sends to the other context, so one failing view can keep the sidebar from redrawing. Isolating each subscriber changes behavior, and the depth guard relies on throws passing through. [B]
- tests/bus-tests.js:487-489 comment: "goes from one responder to another" is false; the test registers one responder, which sends its own topic again. [A]
- tests/bus-tests.js:534-536 comment: "the load-bearing one" is a metaphor, which the writing style bars, and "with nothing" stands for undefined. [A]
- tests/bus-tests.js:574-591 test names and case rows: "the worker" stands for the vocabulary's "service worker". [A]
- tests/bus-tests.js:602-613 comment: "request() sends only to a tab" is false; request:submitsOn and request:submitCapture have the extension-pages route. [A]
- tests/controller-tests.js:180-183 comment: "no topic falls outside the two families" is false; KNOWN_FAMILIES under it holds three, and the note on the third family repeats the bus.js header. [A]
- tests/controller-tests.js:187, 253-262 test names and comment: "registered", "unregistered", and "the registry" name the topic list; the registry is the application model's list of tables. [A]
- tests/controller-tests.js:201-203, 222-223 comments: "seven reports" uses the retired "report" for topics, and the second repeats the reason written in bus.js above state:settingsChanged. [A]
- tests/controller-tests.js:213-215 comment: "Every moved topic" describes a past change, and is false; request:applySettings, request:activeTable, and state:placementFault also cross contexts and are not in the list. [A]
- tests/controller-tests.js:275-277 comment: "the model's current snapshot" misuses "snapshot", the vocabulary's copy of one table; the test reads the active table. [A]

## Steps not followed

None.

## Run

- Agent and LLM: Claude Code, Claude Opus 5.6 (claude-opus-5-6), for the orchestrator agent and both subagents (basis: the session's subagent transcripts)
- Start: 2026-12-22T20:31:56Z
- Input: `chrome-extension/app/bus.js`, mode `full`
- Branch: `refactor/asx-20261222`, local only
- Status: every step finished, except the push and the pull request, which the benchmark skips

## Commits

- `98b44a13a82137395b8b64139f53fe278f04077b` refactor: merge repeated code and correct comments in app/bus.js

There is no follow-up commit, because the review left nothing to change.

## Reviews

Round 1, on commit `98b44a13`: **APPROVE**. The reviewer found no defect in the branch's own changes, no defect on main, and no Group B finding. It returned two Group A findings and marked both as lines that can stay:

1. `chrome-extension/app/bus.js:198-199`, trivial: the comment says the service worker passes "the tab a menu click or a submit came from". A sidebar submit comes from an extension page and holds the bound tab's ID, so "the tab a menu click or a submit is for" would be exact.
2. `chrome-extension/tests/controller-tests.js:214`, trivial, already on main: the constant `WORKER_TOPICS` also holds the content script's seven topics for the sidebar, so `CROSS_CONTEXT_TOPICS` would match the comment above it.

There was no second round, because round 1 returned APPROVE.

## Test suites

The find subagent ran the two scripts and the extension suite before its commit: 6,699 passed, 0 failed. The orchestrator agent then ran every suite below on the finished branch:

| Suite | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6,699 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 140 passed, 0 failed |
| `node js/tests.js` | 916 passed, 0 failed |
| `node js/doc-tests.js` | 92 passed, 0 failed |
| `node scripts/build-sheets.js --check` | passed |
| `node scripts/comment-pointers.js --check` | passed, 66 pointers to 41 comments |

The Python suite, the plugin engine test, and the headless Chromium test page check did not run.

## Issue drafts

None. No review found a defect on main.

## Report

### `chrome-extension/app/bus.js`

**Decision for the product manager (Group B)**

- When one subscriber to a message fails, every later subscriber misses the message, and the message never reaches the other context. One failing view can therefore keep the sidebar from redrawing. Isolating each subscriber would remove the problem, but it changes behavior, and the guard against endless message loops relies on errors passing through. (`bus.js:144-152`)

**Counts:** Group A 33, Group B 1, cleanups made 33.

**Judgement calls**

- The comment on the case where a context holds no responder now gives a reason that rests on the code and the tests alone: the context sends no answer, so it never answers in place of the one that holds the responder. It states nothing about how Chrome treats two answers.
- "The worker" became "the service worker" in the event bus tests alone. Other test files use the short form in many test names, which this pass leaves as they are.
- "Requester" also changed in one comment of the service worker's file, so both files use one term for the publisher of a request.
- No cleanup was reverted or left out.

**Review findings left unmade (Group A)**

- The service worker's comment on which tab it passes could say "is for" in place of "came from". Left because the reviewer marked it as one that can stay.
- A test's constant name covers more than the service worker's topics. Left because the reviewer marked it as one that can stay.

**Totals:** 1 file, Group A 33, Group B 1, cleanups made 33, and 2 further Group A findings from the review left unmade.

### Remaining files

None. The input held one file.

### Cost report

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 4 min · 2.0M tokens · 84% cached · 14% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  250k    95%     4%
find                first  1     3 min   1.2M    85%     13%
review              first  1     1 min   392k    70%     29%
orchestrator agent  fixes  1     <1 min  90k     97%     3%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     4 min   1.9M    83%     15%
fixes  -     -     <1 min  90k     97%     3%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 80k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  331    2      82k               170k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  331    33 A / 1 B  1.2M  0       392k
```

Findings: A 33, B 1
