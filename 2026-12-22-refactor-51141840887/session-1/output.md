## Findings

- bus.js:15, header, 'state-change' family: "reports it after the change" uses "report", a retired synonym of "publish". Write "publishes it after the change". [A]
- bus.js:31, header: "reads the current value from the store" uses "store", a retired synonym. Write "from the application model". [A]
- bus.js:57, comment over `request:submitsOn`: "The panel's requests" uses "panel", a retired synonym. Write "The sidebar's requests". [A]
- bus.js:76, comment over `state:placementFault`: "A pillbox the view drew wrong" uses "pillbox" alone, a retired form. Write "table pillbox", and name the view "the table pillbox view". [A]
- bus.js:134, comment on `deliverLocally`: "Same-context recipients only" names what the code (`subscribers`) and the vocabulary call "subscribers". Write "Same-context subscribers only". [A]
- bus.js:137-138, comment on `deliverLocally`: "the newest subscription first" is false. Line 149, `for (const handler of Array.from(set))`, walks a Set in insertion order, so the oldest subscription runs first. Write "in subscription order". [A]
- bus.js:210-211, comment on `sendToTab`: "Otherwise the bus sends to every open tab of the current window" is false. Lines 234-236 query `{ active: true, currentWindow: true }` and send to `tabs[0].id` alone. Write that the bus sends to the tab in front of the current window. [A]
- bus.js:261-262, comment on `responders`: "A second registration replaces the first" is false. Lines 281-283, `if (responders.has(topic)) { throw new Error(... 'already has a responder') }`, throw on it, as the responder row of docs/vocabulary.md states. Write that a second registration throws, so two answers never race. [A]
- bus.js:294-295, comment on `request`: "That absence arrives after a wait of five seconds" is false. The file holds no timer, and the request topic row of docs/vocabulary.md states "the request fails immediately, with no waiting period". Write that the absence arrives immediately, with no waiting period, and keep the next sentence on a responder that answers later. [A]
- bus.js:321-322, comment in the onMessage listener: "answer undefined at once" is false. Line 323, `if (!responder) return;`, never calls `sendResponse`, and the test "an arriving request with no local responder sends no answer" asserts it. Write that the listener sends no answer, so that a context that holds the responder can answer (one broadcast reaches several contexts). bus-tests.js:334-335 points here for that reason. [A]
- bus.js:82-83, comment over `subscribers`: repeats the code and the trailing comment "topic name -> Set<handler>" on line 84. Delete the two lines and keep the trailing comment. [A]
- bus.js:86-87, comment over `isKnownTopic`: repeats the function's name and body. Delete. [A]
- bus.js:100-101, comment over `encodeMessage`: repeats the function's one line. Delete. [A]
- bus.js:140-143, comment on `deliverLocally`: more words than its content needs. Write "meta.tabId travels beside the payload, never inside it, so no handler can mistake it for data the publisher supplied." bus-tests.js:269-270 points here for that reason, so keep it. [A]
- bus.js:156-158, comment on `MAX_PUBLISH_DEPTH`: "As a general matter, and for all practical purposes, the cap can be said to sit" is filler. Write "The cap sits far above any chain the extension publishes today, and turns an unguarded cycle into a clear, catchable error instead of a crash." [A]
- chrome-extension/tests/bus-tests.js:608, comment over `noContextPublishesWhatItSubscribes`: "request() sends only to a tab" is false. bus.js:59-60 give `request:submitsOn` and `request:submitCapture` the route `ROUTE_EXTENSION_PAGES`, and line 303 sends a request on its topic's route. Write that request() sends only on its topic's route, never to its own context. [A]
- bus.js:114-116, `subscribe`: repeats the body of `assertKnownTopic` (lines 92-96), with the same error text. Call `assertKnownTopic(topic)`. [A]
- bus.js:277-280, `respond`: repeats the body of `assertRequestFamily` (lines 268-273), with the same error text for the verb "respond". Call `assertRequestFamily(topic, 'respond')`. [A]
- bus.js:230-233, `sendToTab`: the explicit tab ID branch repeats the body of the local `deliver` (lines 227-229). Call `deliver(opts.tabId)`. [A]
- bus.js:253-257, `publish`: the if/else picks the carrier by route a second time, beside the `CARRIERS` lookup that `request` uses (line 303). Call `CARRIERS[route](topic, payload, opts, null)`. [A]
- bus.js:147, `deliverLocally`: `if (set.size === 0) return;` never changes the result, because the loop below runs zero times on an empty set. Delete the line. [A]
- bus.js:120-121, `unsubscribe`: `if (set)` is always true, because line 117 creates the topic's set before the function exists and nothing removes a key from `subscribers`. Call `subscribers.get(topic).delete(handler)`. [A]
- chrome-extension/tests/bus-tests.js:534-553, `settingsApplyUsesRequestPath`: its two sandbox cases repeat cases that already exist for the same topic: a send that throws answers undefined (`busRequestAbsentResponder`) and an answer reaches the publisher (`busRequestReplyRoundTrip`). Decision: remove the two repeated cases and keep the three source checks? Recommendation: yes, because no behavior loses its test. The "needs no decision" list allows no removal of an assertion. [B]

## Steps not followed

- Section 3, "Tell it not to read `docs/private/`" and give the reviewer nothing from a findings file: the instruction was given, but one of the review subagent's searches over `docs/` returned five lines of the findings file. The reviewer disclosed this and said it had already checked those points against the code.

## Report (the skill's final reply)

### `chrome-extension/app/bus.js`

Group B, for a decision:

- chrome-extension/tests/bus-tests.js:534-553, `settingsApplyUsesRequestPath`: its two sandbox cases repeat cases that already exist for the same topic: a send that throws answers undefined (`busRequestAbsentResponder`) and an answer reaches the publisher (`busRequestReplyRoundTrip`). Decision: remove the two repeated cases and keep the three source checks? Recommendation: yes, because no behavior loses its test. The "needs no decision" list allows no removal of an assertion. [B]

Counts: Group A 22, Group B 1. Group A cleanups made: 22 of 22, plus 2 more from the check.

Judgement calls:

- The comment for a request that arrives where no responder is registered now says two things: the listener sends no answer, and the context that holds the responder answers. The old comment claimed that an answer was sent at once.
- No cleanup was reverted.

Group A finding of the check left unmade:

- `chrome-extension/tests/source-checks-tests.js`, lines 676 and 738: a comment and a test name say "content.js onMessage listener", though the event bus registers the listener. Left because the check marked the lines as ones that can stay: the comment at lines 682-685 already says the listener is the event bus's.

Totals: 1 file, 22 Group A and 1 Group B findings from the find subagent, 3 more Group A from the check, 24 cleanups made, 1 left unmade, 0 reverted.

Remaining files for the next run: none.

### Cost report

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 10 min · 4.1M tokens · 87% cached · 12% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  349k    96%     3%
find                first  1     2 min   921k    84%     15%
action              first  1     6 min   1.0M    89%     10%
review              first  1     1 min   590k    82%     17%
check               first  1     1 min   849k    84%     15%
orchestrator agent  fixes  1     1 min   399k    97%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     10 min  3.7M    86%     13%
fixes  -     -     1 min   399k    97%     2%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 84k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  330    3      84k               265k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  330    22 A / 1 B  921k  1.0M    590k
```

## Run details

- Agent and LLM: Claude Code, Claude Opus 5.6 (`claude-opus-5-6`), effort high. All four subagents ran on the same LLM and effort, as each session record shows.
- Branch: `refactor/asx-20261222`, from main at `681be551`. Not pushed, and no pull request opened, by the benchmark's rules.

### Commits

- `2c3ca8a442b72adce1dc9b7e0ac314ea8dcf375f` refactor: correct comments and merge repeated code in app/bus.js
- `49f4e079dd8175764382efed3166551d2f6834b0` refactor: correct two false comments the branch check found

### Reviews

- Review of `2c3ca8a4`, round 1: APPROVE. No findings of any kind. No second round, because no follow-up commit came from the review.
- Check of the whole branch: no defect in the branch, no defect on main, no Group B, and three Group A findings, all in text that is also on main:
  1. `chrome-extension/app/bus.js`, comment on `request`: it said every requester of a later answer holds its own longest wait. The sidebar's `request:submitsOn` request holds none. Fixed: only a requester that needs a limit holds one.
  2. `chrome-extension/tests/controller-tests.js`, lines 180-183: the comment said "the two families", and the code lists three. Fixed.
  3. `chrome-extension/tests/source-checks-tests.js`, lines 676 and 738: loose wording, marked as able to stay. Left unmade, as the report states.

### Test suites, on the final code

| Suite | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6699 passed, 0 failed |
| `node js/tests.js` | 916 passed, 0 failed |
| `node js/doc-tests.js` | 92 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 140 passed, 0 failed |
| `node scripts/comment-pointers.js --check` | 66 pointers to 41 comments passed |
| `node scripts/build-sheets.js` | ran; generated files unchanged |
| `scripts/check-vocab.sh --range main HEAD` | passed |

### Issue drafts

None. No defect on main was found.

Findings: A 22, B 1
