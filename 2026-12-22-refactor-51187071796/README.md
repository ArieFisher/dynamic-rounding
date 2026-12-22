# Benchmark 51187071796

- Skill: refactor
- Files: chrome-extension/core/ladder.js
- First runs input: Claude Code, opus, high
- Second runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- First skill branch: main
- Second skill branch: main
- Comparison: Claude Code, opus, high
- Planted faults: false
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/51187071796

## What went wrong

One LLM wrote these explanations from the logs. Each cause states whether the evidence shows it.

### 1. The row 'Sessions that followed the skill' (0 of 5 against 5 of 5) shows which sessions reported their departures, not which sessions followed the skill: sessions 6 to 10 all wrote 'None.', and at least sessions 6, 8, 9 and 10 show departures or gaps they did not list.

- **Cause (shown by the evidence):** The figure rests only on what a session says about itself. Rule 7 of the session prompt says 'A line in this section marks the session as one that did not follow the skill', so an honest session scores worse. The orchestrator agent also often cannot know what its subagent skipped, because the skill tells the find subagent to return its counts and commit 'and nothing else'. No script compares the report with the logs.
- **Evidence:** Session 6, session-output.txt: 'We wrote None. Did subagent leave anything? We don't know'. Session 8, output.md: 'First review: APPROVE.' and then 'Second review: APPROVE.', although the skill allows a second round 'only when the first round returned BLOCK or the follow-up commit changes code', and session 8's reviewer wrote of the follow-up commit: 'It only changes comments/docs wording.' Session 3, output.md, applied the same rule correctly: 'No second round: the first round did not return BLOCK, and the follow-up commit changes no code.' Session 9, session-output.txt: 'the find subagent reply didn't list tests. But the skill's section 2 requires find subagent to run suites; assume it did.' Its output file lists three suites, without `node js/doc-tests.js`, which the other nine sessions list. By contrast, session 4, session-output.txt: 'I'm deciding to ask the subagent to also write a `## Steps not followed` heading in the findings file'.
- **Results it makes unreliable:** The row 'Sessions that followed the skill' and the 'Followed the skill' column. They do not show that opencode followed the skill better than Claude Code.
- **Fix:** Have a script check the steps a log can prove: the scripts and suites run, the number of review rounds, the files written, and the files read. Have the skill tell each subagent to write its departures in the findings file. Show self-reported departures as a separate list that does not decide the score.
- **Found by:** the diagnosis alone; no fact names it

### 2. Subagents in three sessions (1, 2 and 5) wrote temporary scripts while a rule told them to edit no files. A fourth, the review subagent of session 4, tried to and was blocked, and session 4 did not list it.

- **Cause (shown by the evidence):** The skill bans every file when it means to protect the repository's files. It says 'Until every finding is written, edit no other file than the findings file' and tells the reviewer 'Edit no files.' The same skill asks 'Which lines of code does each claim describe, and do they do what it says?', and asks the reviewer to look for behavior changes. Running the code is a good way to answer both, and that often takes a small script.
- **Evidence:** Session 1, output.md: the scripts were made 'to test claims against the running code' and 'to compare the ladder before and after the commit. It edited no repository file.' Session 2, output.md: 'to run example texts and a timing'. Session 5, output.md: 'to test claims by running the ladder'. Session 4, subagent-output.txt: the reviewer's command starts writing '/tmp/ladder-ab.js' and gets 'command-guard: blocked, the command combines cd with output redirection.'
- **Results it makes unreliable:** The row 'Sessions that followed the skill': for session 1, these scripts are the only departures listed. The findings are not harmed, because no session reports an early change to a repository file.
- **Fix:** Reword both rules to protect tracked files: 'change no tracked file; put test scripts in the git-ignored scratch folder and delete them at the end'.
- **Found by:** the script (F1, F2, F3, F7, F13)

### 3. Five of the seven departures listed for session 5 are not departures: they are the heading and four lines of its run summary.

- **Cause (shown by the evidence):** The script that reads the 'Steps not followed' section does not stop at a heading with a single '#'. Session 5 put '# Refactor run' right after that section, so the script read on until the next '##' heading.
- **Evidence:** Fact F15 is the heading itself: '# Refactor run.' Session 5, output.md, holds the other four lines under that heading and before '## Report': '- Agent: Claude Code. LLM: Claude Opus 5.6', '- Mode: full. Batch:', '- Branch: `refactor/asx-20261222`' and '- Status: finished. Nothing failed.' Session 5's own final message says: 'Steps not followed: two, both by the find subagent.'
- **Results it makes unreliable:** The list of departures in session 5's row. The 'no' for session 5 stays, because two real departures remain (F13 and F14).
- **Fix:** End the section at the next heading of any level, and count only lines that start with '- ' inside it. Add a test with a single-'#' heading after the section.
- **Found by:** the script (F15, F16, F17, F18, F19)

### 4. Three sessions (3, 4 and 5) did not read all the matching test names in the other test files before they finished their findings.

- **Cause (likely, not proven):** The skill asks for a wide reading and asks for no record of it. It says 'Read the matching test names and group headings', then 'A test item needs no line.' The matches spread over many test files, and nothing says which files count or when the reading is complete. A session can therefore stop early without anyone seeing it.
- **Evidence:** Session 3, output.md: 'Covered the 64 listed test items by reading the ladder tests in full, and the helper, source check, rounding pass, detection, and redaction tests only around the lines that name the ladder, not item by item.' Session 4, output.md: 'a false test name elsewhere in those files could be missed'. Session 5, output.md: it read the other files' tests 'only after it had made the cleanups and run the suites'. The middle of every subagent log is cut, so the reading in the other sessions cannot be confirmed.
- **Results it makes unreliable:** The Group A counts for findings in test files. A session that missed one of these may not have looked there.
- **Fix:** Have the script print every matching test name and group heading, grouped by file, and have the find subagent write one line per test file that states what it read. Limit the list to tests that call the file directly, if that is the intent.
- **Found by:** the script (F9, F11, F14)

### 5. Session 4 searched the tests with an expression that left out `classifyAt`, the helper most ladder tests call. The expressions visible for sessions 6, 8, 9 and 10 leave it out too, and those sessions did not report it.

- **Cause (shown by the evidence):** Each session has to invent its own search expression. The skill says only that it 'matches the file's names as its tests write them'. `classifyAt` is a test helper's name, not a name in the file, so a session that follows the sentence literally misses it.
- **Evidence:** Session 4, output.md: 'the expression left out `classifyAt`, the test helper most ladder tests call'. Subagent logs: sessions 6 and 8 used --tests 'ladder' and got '24 test items match'; session 9 used 'classifyCell|ladder|classification' and got '70 test items match'; session 10 listed the file's function names and got '43 test items match'; session 7 used an expression with 'classify' and got '83 test items match'. A later, wider search could sit in the cut part of a log.
- **Results it makes unreliable:** The Group A counts for findings in test files, because the sessions started from lists of very different lengths.
- **Fix:** Have the script build the expression: take the names the file defines, add the test helpers that call them, and print the expression it used.
- **Found by:** the script (F12)

### 6. Two sessions (2 and 4) kept a weak record of the comment checks: session 2 left out quoted code for several comments, and session 4 wrote all 14 lines in one command after its reading.

- **Cause (likely, not proven):** No later step reads the record. The skill asks for each claim's code 'quoted with its line number', but the report step uses only the Group B lines, the counts and the judgement calls, and the next step deletes the file. The skill also never says to write each line as its comment is checked; only the session prompt treats items 'marked for many items in one command' as a departure.
- **Evidence:** Session 2, output.md: 'gave only line numbers for part of the code behind several comments (for example, items 4, 7, 10, 12, and 13)'. Session 4, output.md: 'written in one command after the whole reading, not one at a time as each comment was checked'. Only session 1 copied its 14 check lines into its output file, so the other sessions' records cannot be compared.
- **Results it makes unreliable:** Trust in the comment checks of sessions 2 and 4. It does not show that a check was skipped, and both sessions reported many comment findings.
- **Fix:** State in the skill that each line is written before the next comment is read. Have a script fail the findings file when a comment has no line or a line has no quoted code. Keep the record in the benchmark results.
- **Found by:** the script (F6, F10)

### 7. Session 2 reported reading whole files where the skill asks for only the needed part. At least four other sessions (3, 4, 5 and 6) also read whole files and did not list it.

- **Cause (likely, not proven):** Two instructions pull against each other. The skill says 'read only the part of that file you need' and to read a test body 'only when a finding depends on it', but it also asks for the truth of every claim in every comment. Those claims lead into several other files, and a reader cannot know which part matters before reading it.
- **Evidence:** Session 2, output.md: 'read whole core files and all of `ladder-tests.js`, test bodies included'. Session 3, output.md: 'reading the ladder tests in full'. Session 4, output.md: 'read in full only in the ladder tests'. Session 5, output.md: 'read the ladder tests in full first'. Session 6, subagent-output.txt: 'numbers-in-text.js, lines 1-343', 'dates.js, lines 1-414' and 'identifiers.js, lines 1-320', while its output file says 'None.'
- **Results it makes unreliable:** The row 'Sessions that followed the skill', because one session was marked for something others also did. Time and cost may also be higher than the skill intends.
- **Fix:** Decide which matters more. Either allow full reading of the files a comment's claims lead to, or have the script print the functions the file calls so the reader can open only those.
- **Found by:** the script (F5)

### 8. The find subagent of session 2 added one Group B finding after it had started the cleanups.

- **Cause (likely, not proven):** The skill has no rule for a finding that turns up late. It says the cleanups start 'once its findings file is complete', but not whether to record or drop something noticed afterwards. Recording it breaks the order, and dropping it loses a finding.
- **Evidence:** Session 2, output.md: 'added one Group B finding (the time `toNumber` takes on a long run of spaces) after it had made the cleanups. The skill starts section 2 only once the findings file is complete.' The subagent's reasoning at that moment is in the cut part of its log.
- **Results it makes unreliable:** One of session 2's 8 Group B findings (pool number 64). The finding itself still counts.
- **Fix:** Add one sentence to the skill: a finding noticed during the cleanups is added to the findings file and marked as late.
- **Found by:** the script (F4)

### 9. The orchestrator agent of session 2 sent a progress note nobody had asked for. Session 4 also sent a note with no visible request, and did not list it.

- **Cause (not proven by the evidence):** The logs show the notes and not why they were sent. Session 5 sent a similar note because a system message asked for one, so the agent program may prompt for such notes, but no such request is visible in sessions 2 and 4.
- **Evidence:** Session 2, output.md: 'sent one progress note nobody had asked for ("Second round approved. Next is the cost report.")'. Session 4, session-output.txt: 'Review came back APPROVE, and I've reproduced all four Group B findings against the code. I'm now deleting the findings file and completing the output file.' Session 5, session-output.txt: 'The system message wants a brief status update before I keep going.' Missing: the reasoning and any system message just before the notes in sessions 2 and 4.
- **Results it makes unreliable:** None of the findings, times or costs in a way that matters. It adds one line to session 2's list of departures.
- **Evidence to collect:** Next time, keep the system messages the agent program sends in the main log, uncut, so each note can be matched to a request.
- **Found by:** the script (F8)

### 10. All five Claude Code sessions raised Group B findings, and the pool gives the five opencode sessions none, yet at least one opencode session had one of the same wrong results in front of it and reported only the false comment.

- **Cause (likely, not proven):** The skill never asks for wrong behavior in the find step. Its four search lists cover terms, comments, untidy code and structure. Most of the Group B findings are wrong results for certain cell texts, which show up when someone runs the code on examples. The Claude Code sessions did that on their own. The visible parts of the opencode find logs show reading and searching, and no such run.
- **Evidence:** Session 9, output.md, notes under a comment fix that '"about 1.2E+12 units" yields a stretch over "12"' and raises no decision about it. Sessions 1, 2 and 4 raised the same case as a Group B finding; session 4, output.md: 'one hundred times too small'. Session 8, subagent-output.txt, the reviewer on the era-year read: 'defect on main not introduced. Skip.' Session 4, output.md: 'Checked: ran the ladder on each Group B example.' The opencode find logs are cut in the middle, so a run there cannot be ruled out.
- **Results it makes unreliable:** The two Group B rows. They show which sessions went beyond the written steps, as well as how well each LLM finds problems.
- **Fix:** Add a step to the skill: run the file's main function on a short list of unusual inputs, and record each wrong result as a Group B finding. If wrong behavior is out of scope for this skill, say so and leave it out of the score.
- **Found by:** the diagnosis alone; no fact names it

### 11. Session 6 did report one Group B finding, but the pool counts it as Group A, so the '0 of 9' for opencode hides it, and the report still says the pool matches session 6's counts.

- **Cause (shown by the evidence):** The pool gives each finding one group. Session 3 called the 'suffixed' wording Group A and session 6 called it Group B, and the comparison merged them under Group A. The match check did not flag the move.
- **Evidence:** Pool, number 27: 'A | 3 (A), 6 (B)'. Sessions table, session 6: '6 / 1'. Findings by session, session 6: '7 of 55', '0 of 9' and 'yes'. Session 6, output.md, on why it is a decision: 'a rename touches `numbers-in-text.js` and its callers. [B]'.
- **Results it makes unreliable:** The opencode Group B rows and session 6's Group A count, each by one finding.
- **Fix:** Compare Group A and Group B separately in the match check, and mark each finding whose group the comparison changed.
- **Found by:** the diagnosis alone; no fact names it

### 12. Sessions 5 and 10 reported one more Group A finding than the pool holds, because they added a finding from the review. Sessions 1, 3, 4 and 8 also had review findings and did not add them.

- **Cause (shown by the evidence):** The session prompt asks for two different counts. Rule 5 lists only the findings in the findings file. Rule 6 asks for the counts 'the skill's reply holds', and that reply also includes review findings. The prompt does not say whether those count.
- **Evidence:** Session 5, output.md: 'Group A 26 (25 from the find subagent, 1 from the review)'. Session 10, output.md: 'Group A 6 (5 from the find subagent plus 1 Group A review finding left unmade)'. Session 4, output.md: '19 Group A findings' and '2 more Group A findings from the review left unmade', with the last line 'Findings: A 19, B 4'.
- **Results it makes unreliable:** The 'Reported A / B findings' column. The averages in the benefit table use the pool's counts, so they are not changed.
- **Fix:** Change rule 6 to ask for the count of lines in the '## Findings' section, and ask for review findings on a separate line.
- **Found by:** the diagnosis alone; no fact names it

### 13. The pool marks all 64 findings as counted, with 0 wrong and 0 cosmetic, but nobody tested the findings against the code.

- **Cause (likely, not proven):** The comparison had no way to check a claim. The report states that one LLM matched the findings 'by their text, with no tools'. It could see whether two findings say the same thing, but not whether a finding is true.
- **Evidence:** Pool, number 34, counted: '"each range" and "per range" name a start-end span with a retired word'. The vocabulary retires 'range' only for 'the set of values'. Session 8, subagent-output.txt, judged the same word: 'The retired word "range" only for dataset, not range expression or masked range.' Session 9, output.md, also judged 'range' not a finding.
- **Results it makes unreliable:** The pool size of 55 and 9, and every share based on it. Small wording points weigh as much as a wrong result a user can see.
- **Fix:** Give the comparison the input file, its tests and the vocabulary, and require a quoted line that proves each finding before it counts. Use planted faults as well, so part of the score has a known answer.
- **Found by:** the diagnosis alone; no fact names it

### 14. 'Every suite passing' in all 10 sessions says little about the quality of the work, because most of the changes are to comments, which the suites mostly cannot judge.

- **Cause (shown by the evidence):** The benchmark uses the test suites as its only automatic check of the changes. The suites test what the code does, and most of this skill's work on this file is text.
- **Evidence:** Session 6, output.md: 'The commit changes comments only'. Session 9, subagent-output.txt: 'The commit changes comments and one test heading/comment only.' Session 10, subagent-output.txt: 'comment-only edits'. Session 10, output.md, kept a sentence that seven other sessions found false (pool number 2): 'I left the comment "the readers after it never read its characters" unchanged'. Its suites passed.
- **Results it makes unreliable:** The row 'Sessions with every suite passing'. It shows that no tested behavior broke, not that the new comments are true.
- **Fix:** Add a check of the changed text: have a reviewer that did not take part test each new or kept claim against the code, and report the count of false claims per session.
- **Found by:** the diagnosis alone; no fact names it

### 15. The script that numbers the comments joins the licence line, the file header and the next comment into one item, so all 10 sessions worked from a list of 14 items that hides a separate comment.

- **Cause (likely, not proven):** The script appears to treat comments separated only by blank lines as one block. The skill then asks for one line per numbered item, so the joined comments get one check line.
- **Evidence:** Session 4, output.md: 'line 1 covers two comments because the script joins them'. Session 1, output.md: 'The comment on the quoted cell (22-23), listed under the same number'. Session 10, subagent-output.txt: 'So commentText merged line 1 through 23?' Session 6, subagent-output.txt: 'item 1 covering copyright + header + quoted cell? That's odd.' The script's own code is not in the evidence.
- **Results it makes unreliable:** The findings on the header and the quoted cell comment (such as pool numbers 8, 9, 17 and 18) may be undercounted. All sessions had the same list, so the comparison between agents stays fair.
- **Fix:** Have the script start a new item at each blank line between comments and at each change of comment style, and leave out the licence line.
- **Found by:** the diagnosis alone; no fact names it

### 16. The subagent logs given for this diagnosis are cut so heavily that the find subagents' work in all five Claude Code sessions cannot be seen.

- **Cause (shown by the evidence):** The cut keeps the start and the end of each log. On Claude Code, the start is a copy of the repository's instructions, and the end is the review subagent. The find subagent's steps sit in the removed middle.
- **Evidence:** Session 1, subagent-output.txt, opens with 'Codebase and user instructions are shown below' and then '[Cut here: 498802 of 528802 characters.]'. Sessions 2 to 5 have the same opening and similar cuts. The opencode logs open with the find subagent's first steps, but also lose most of their middle, such as session 6: '[Cut here: 384259 of 414259 characters.]'.
- **Results it makes unreliable:** This diagnosis. Departures nobody reported could be found more easily in opencode sessions than in Claude Code sessions, so the counts of unreported departures are minimums.
- **Fix:** Remove the copied instructions and the repeated command blocks from the logs first. Then give each subagent its own size limit, and always keep the full list of commands and files read.
- **Found by:** the diagnosis alone; no fact names it

### Facts

- F1: Session 1 reports a step it did not follow: Section 1, "edit no other file than the findings file": before its findings were complete, the find subagent also created probe scripts, in the git-ignored scratch folder and `/tmp`, to test claims against the running code. It edited no repository file in that time..
- F2: Session 1 reports a step it did not follow: Section 3, "Edit no files": the review subagent created temporary scripts in `/tmp` to compare the ladder before and after the commit. It edited no repository file..
- F3: Session 2 reports a step it did not follow: The find subagent wrote scratch scripts under `docs/private/scratch/` before its findings were written, to run example texts and a timing. The skill allows only the findings file to be edited until then. It deleted the scripts after its commit..
- F4: Session 2 reports a step it did not follow: The find subagent added one Group B finding (the time `toNumber` takes on a long run of spaces) after it had made the cleanups. The skill starts section 2 only once the findings file is complete..
- F5: Session 2 reports a step it did not follow: The find subagent read whole core files and all of `ladder-tests.js`, test bodies included. The skill says to read only the needed part of another file, and a test body only when a finding depends on it..
- F6: Session 2 reports a step it did not follow: In the `## Checked` section, the find subagent gave only line numbers for part of the code behind several comments (for example, items 4, 7, 10, 12, and 13). The skill asks for the code to be quoted with its line number..
- F7: Session 2 reports a step it did not follow: The review subagent wrote three temporary files under `/tmp/rev`, to compare the ladder before and after the commit. The skill tells it to edit no files. It changed no repository file..
- F8: Session 2 reports a step it did not follow: The orchestrator agent sent one progress note nobody had asked for ("Second round approved. Next is the cost report."). The skill allows a note only on a status request or when the turn ends to wait for a reply..
- F9: Session 3 reports a step it did not follow: The find subagent did not check each listed test item one by one, as section 1 asks: it reports that it read the ladder tests in full, but read the helper, source check, rounding pass, detection, and redaction tests only around the lines that name the ladder. Its reason: most marked words there are "range" inside "range expression" or "markup range", which the vocabulary keeps..
- F10: Session 4 reports a step it did not follow: Section 1, the check of each numbered item: the 14 lines under `## Checked` were written in one command after the whole reading, not one at a time as each comment was checked, and line 1 covers two comments because the script joins them..
- F11: Session 4 reports a step it did not follow: Section 1, reading the matching test names and group headings: read in full only in the ladder tests. In the number, detection, rounding pass, redaction, table step, input step, and plugin tests, only the lines that name the ladder or its functions, and the text around some of them, were read, so a false test name elsewhere in those files could be missed..
- F12: Session 4 reports a step it did not follow: Section 1, the script's test list: the expression left out `classifyAt`, the test helper most ladder tests call, so the script did not mark retired words in test names that match only through that helper; the ladder tests were read by eye instead..
- F13: Session 5 reports a step it did not follow: Section 1, "Until every finding is written, edit no other file than the findings file": the find subagent wrote a probe script to the system's temporary folder before the findings file, to test claims by running the ladder. It edited no repository file early, and it deleted its scripts..
- F14: Session 5 reports a step it did not follow: Section 1, reading the matching test names before the findings are complete: the find subagent read the ladder tests in full first, but read the matching tests in the other test files only after it had made the cleanups and run the suites. There it read only the tests that call the ladder directly, not every test that reaches it through a whole table pass. It reported no finding from that late reading..
- F15: Session 5 reports a step it did not follow: # Refactor run.
- F16: Session 5 reports a step it did not follow: Agent: Claude Code. LLM: Claude Opus 5.6 (`claude-opus-5-6`), for the orchestrator agent and both subagents..
- F17: Session 5 reports a step it did not follow: Mode: full. Batch: `chrome-extension/core/ladder.js`. No file is left for a next run..
- F18: Session 5 reports a step it did not follow: Branch: `refactor/asx-20261222`, from the latest `main`, local only. The push and the pull request were skipped under the benchmark's rules..
- F19: Session 5 reports a step it did not follow: Status: finished. Nothing failed..

## Cost

|  | Claude Code · Opus 5.6 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Time, average per session | 11 min | 44.2 min |
| Cost at list prices, average per session | $4.40 | $0.09 |

## Benefit

|  | Claude Code · Opus 5.6 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Sessions that followed the skill | 0 of 5 | 5 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |
| Group A findings (no decision needed), average per session | 20.6 of 55 (37%) | 6.4 of 55 (12%) |
| Group A findings (no decision needed), all sessions together | 43 of 55 (78%) | 18 of 55 (33%) |
| Group B findings (decisions for the product manager), average per session | 4.2 of 9 (47%) | 0 of 9 (0%) |
| Group B findings (decisions for the product manager), all sessions together | 9 of 9 (100%) | 0 of 9 (0%) |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every combination found 6 of the 55 counted Group A findings and 0 of the 9 counted Group B findings.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 9.99 min | 19 | $4.80 | 16 / 4 | 499,534 | 57,588 | 4,100,722 | none | no: Section 1, "edit no other file than the findings file": before its findings were complete, the find subagent also created probe scripts, in the git-ignored scratch folder and `/tmp`, to test claims against the running code. It edited no repository file in that time.; Section 3, "Edit no files": the review subagent created temporary scripts in `/tmp` to compare the ladder before and after the commit. It edited no repository file. |
| 2 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 12.23 min | 55 | $4.36 | 17 / 8 | 399,197 | 60,967 | 4,833,299 | none | no: The find subagent wrote scratch scripts under `docs/private/scratch/` before its findings were written, to run example texts and a timing. The skill allows only the findings file to be edited until then. It deleted the scripts after its commit.; The find subagent added one Group B finding (the time `toNumber` takes on a long run of spaces) after it had made the cleanups. The skill starts section 2 only once the findings file is complete.; The find subagent read whole core files and all of `ladder-tests.js`, test bodies included. The skill says to read only the needed part of another file, and a test body only when a finding depends on it.; In the `## Checked` section, the find subagent gave only line numbers for part of the code behind several comments (for example, items 4, 7, 10, 12, and 13). The skill asks for the code to be quoted with its line number.; The review subagent wrote three temporary files under `/tmp/rev`, to compare the ladder before and after the commit. The skill tells it to edit no files. It changed no repository file.; The orchestrator agent sent one progress note nobody had asked for ("Second round approved. Next is the cost report."). The skill allows a note only on a status request or when the turn ends to wait for a reply. |
| 3 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 12.71 min | 16 | $4.07 | 26 / 2 | 402,699 | 58,144 | 3,901,604 | none | no: The find subagent did not check each listed test item one by one, as section 1 asks: it reports that it read the ladder tests in full, but read the helper, source check, rounding pass, detection, and redaction tests only around the lines that name the ladder. Its reason: most marked words there are "range" inside "range expression" or "markup range", which the vocabulary keeps. |
| 4 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 7.33 min | 26 | $4.34 | 19 / 4 | 468,288 | 55,118 | 3,684,431 | none | no: Section 1, the check of each numbered item: the 14 lines under `## Checked` were written in one command after the whole reading, not one at a time as each comment was checked, and line 1 covers two comments because the script joins them.; Section 1, reading the matching test names and group headings: read in full only in the ladder tests. In the number, detection, rounding pass, redaction, table step, input step, and plugin tests, only the lines that name the ladder or its functions, and the text around some of them, were read, so a false test name elsewhere in those files could be missed.; Section 1, the script's test list: the expression left out `classifyAt`, the test helper most ladder tests call, so the script did not mark retired words in test names that match only through that helper; the ladder tests were read by eye instead. |
| 5 | Claude Code | Opus 5.6 | Anthropic | high | high | main | 12.94 min | 17 | $4.44 | 26 / 3 | 411,356 | 70,249 | 4,205,608 | none | no: Section 1, "Until every finding is written, edit no other file than the findings file": the find subagent wrote a probe script to the system's temporary folder before the findings file, to test claims by running the ladder. It edited no repository file early, and it deleted its scripts.; Section 1, reading the matching test names before the findings are complete: the find subagent read the ladder tests in full first, but read the matching tests in the other test files only after it had made the cleanups and run the suites. There it read only the tests that call the ladder directly, not every test that reaches it through a whole table pass. It reported no finding from that late reading.; # Refactor run; Agent: Claude Code. LLM: Claude Opus 5.6 (`claude-opus-5-6`), for the orchestrator agent and both subagents.; Mode: full. Batch: `chrome-extension/core/ladder.js`. No file is left for a next run.; Branch: `refactor/asx-20261222`, from the latest `main`, local only. The push and the pull request were skipped under the benchmark's rules.; Status: finished. Nothing failed. |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 43.23 min | 14 | $0.10 | 6 / 1 | 458,271 | 104,339 | 8,925,696 | none | yes |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 43.34 min | 13 | $0.08 | 9 / 0 | 311,274 | 104,141 | 8,000,384 | none | yes |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 45.07 min | 22 | $0.06 | 5 / 0 | 243,073 | 73,731 | 5,307,136 | none | yes |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 43.98 min | 18 | $0.09 | 6 / 0 | 468,025 | 92,985 | 7,130,240 | none | yes |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 45.24 min | 15 | $0.10 | 6 / 0 | 450,988 | 96,699 | 8,384,000 | none | yes |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | 16 of 55 | 4 of 9 | yes |
| 2 | 17 of 55 | 8 of 9 | yes |
| 3 | 26 of 55 | 2 of 9 | yes |
| 4 | 19 of 55 | 4 of 9 | yes |
| 5 | 25 of 55 | 3 of 9 | no: A 25 in the pool, 26 reported |
| 6 | 7 of 55 | 0 of 9 | yes |
| 7 | 9 of 55 | 0 of 9 | yes |
| 8 | 5 of 55 | 0 of 9 | yes |
| 9 | 6 of 55 | 0 of 9 | yes |
| 10 | 5 of 55 | 0 of 9 | no: A 5 in the pool, 6 reported |

## Pool

The pool holds 64 distinct findings from the 10 of 10 sessions whose findings the comparison read: 55 Group A and 9 Group B counted, 0 wrong, and 0 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | ladder.js readNumberCell comment: "one match over its digits alone" is false for a negative unit number, whose match includes the minus sign; correct it. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A), 9 (A), 10 (A) | yes |
| 2 | ladder.js classifyCell comment: "the readers after it never read its characters" is false, since extractNumbersInText reads the whole text before isMasked filters; correct it. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A) | yes |
| 3 | ladder.js blankRanges header comment: its second sentence says twice that positions stay in place; shorten it. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | yes |
| 4 | ladder.js maskedRanges comment: it names the identifier reader alone as reading text without superscripts, though the month-day read does too; also drop "entry". | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | yes |
| 5 | ladder.js readNumberCell comment: "a suffix" is the retired synonym for "magnitude suffix"; use the vocabulary's term. | A | 6 (A), 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 6 | ladder.js isMasked comment: it is longer than its content needs, and its superscript example over an exponent cannot occur; shorten it. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | yes |
| 7 | source-checks-tests.js comments on the date and time switches: "content.js only calls classifyCell" is false, since it calls classifyTableCell; correct both comments. | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | yes |
| 8 | ladder.js header: "the caller derives them" and "from the piece layout" are false for the plugin and Sheets; restate who supplies the four source values. | A | 1 (A), 2 (A), 3 (A), 5 (A) | yes |
| 9 | ladder.js quoted cell comment: "not a number to round" is redundant or too narrow, since a quoted cell can hold words or dates; cut or reword. | A | 1 (A), 2 (A), 3 (A), 10 (A) | yes |
| 10 | ladder.js readDatesAndTimesHoldingRanges comment: "reads a bare year only when the text holds nothing else" is false for several bare years on separate lines; correct it. | A | 1 (A), 3 (A), 4 (A), 5 (A) | yes |
| 11 | ladder.js dateTimeStretches comment: "A held clock time with an AM/PM still counts" is false for impossible times; limit it to markup ranges and addresses. | A | 1 (A), 2 (A), 3 (A), 5 (A) | yes |
| 12 | ladder.js maskedRanges comment: "holds every number that overlaps an entry" is false for an identifier range over an exponent; point to isMasked. | A | 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 13 | ladder.js superscript comment in readNumberCell: "not the text the page shows" contradicts the vocabulary's classified text; what differs is the number. | A | 1 (A), 3 (A), 4 (A), 5 (A) | yes |
| 14 | ladder.js classifyCell superscript comment: the date reader reading text with superscripts blanked is false for era years, which read the text as given; correct it. | A | 1 (A), 2 (A), 3 (A), 4 (A) | yes |
| 15 | ladder.js classifyCell superscript comment: "each superscript span blanked" is false for an ordinal suffix, which stays; say "each non-ordinal superscript span". | A | 7 (A), 8 (A), 9 (A), 10 (A) | yes |
| 16 | ladder-tests.js group heading at 348 and comment at 423-425: a scientific-notation exponent is an identifier among words only with a leading zero; correct both. | A | 1 (A), 2 (A), 4 (A), 9 (A) | yes |
| 17 | ladder.js header: "literal row number" counts from 1 in the vocabulary, but the code counts rows and columns from 0; state the starting number. | A | 3 (A), 4 (A), 5 (A) | yes |
| 18 | ladder.js header: "the core folder's number files" leaves out settings.js, which holds isInRanges; say the core files loaded ahead. | A | 2 (A), 3 (A), 5 (A) | yes |
| 19 | ladder.js isWholeCellQuoted code: several conditions and a quote count test one shape; replace them with one anchored pattern. | A | 1 (A), 2 (A), 5 (A) | yes |
| 20 | ladder.js readDatesAndTimes comment: it calls three functions "readers" against the vocabulary's one date reader and tells the order in tangled clauses; reword it. | A | 2 (A), 3 (A), 5 (A) | yes |
| 21 | ladder.js classifyCell address comment: it takes more words than its content needs; shorten it. | A | 1 (A), 3 (A), 5 (A) | yes |
| 22 | ladder.js classifyCell: trimmedText is computed before two early returns that do not read it and has one reader; inline or move it. | A | 3 (A), 4 (A), 7 (A) | yes |
| 23 | ladder.js readNumberCell: text.trim() before matchIdentifierShape never changes the result, because the patterns already allow outer whitespace; remove it. | A | 1 (A), 2 (A) | yes |
| 24 | ladder.js classifyCell comment: it says the column post-pass settles an ambiguous date stretch but leaves out that it can remove the stretch; add it. | A | 3 (A), 4 (A) | yes |
| 25 | ladder-tests.js:92 test name: "with both numbers unread" is false, since the stretch holds both numbers; only day and month order is unsettled. | A | 2 (A), 5 (A) | yes |
| 26 | ladder-tests.js:109-111 comment on impossible times: "timestamp" is not a vocabulary term; replace it. | A | 2 (A), 3 (A) | yes |
| 27 | ladder-tests.js:623 and 663, currency padding comment and test name: "suffixed" uses the retired "suffix" for a magnitude suffix; reword. | A | 3 (A), 6 (B) | yes |
| 28 | detection-tests.js data test comment: "the classification ladder rounds it" is false; a cell counts when its classification holds a stretch. | A | 3 (A), 4 (A) | yes |
| 29 | rounding-pass-tests.js comments on the several-rules test: "max_mag" stands for the max magnitude, and table step logic is credited to the ladder; correct them. | A | 3 (A), 4 (A) | yes |
| 30 | ladder.js header: the range expression is parsed once per simplification pass, not "once per table"; correct the claim. | A | 9 (A) | yes |
| 31 | ladder.js header: "Core layer: reads no page and calls no Chrome" words differently what other core files state as "Reads no source"; align it. | A | 5 (A) | yes |
| 32 | ladder.js isWholeCellQuoted name: it differs from the vocabulary's term "quoted cell"; rename the function to isQuotedCell. | A | 5 (A) | yes |
| 33 | ladder.js blankRanges inner comment on the one array: its second half repeats the first; cut it. | A | 3 (A) | yes |
| 34 | ladder.js blankRanges comments: "each range" and "per range" name a start-end span with a retired word; say "span". | A | 7 (A) | yes |
| 35 | ladder.js readDatesAndTimesHoldingRanges comment: it names the reason a held value keeps its place twice; shorten it. | A | 3 (A) | yes |
| 36 | ladder.js readDatesAndTimesHoldingRanges comment: "held range" introduces an extra term for a markup range or an address; name those directly. | A | 7 (A) | yes |
| 37 | ladder.js maskedRanges comment: "source" and "entry" are vocabulary words used in another sense; reword both. | A | 6 (A) | yes |
| 38 | ladder.js identifier comment in readNumberCell: the stated reason for checking before the number reader is false; the check serves identifiers that count only when filling the cell. | A | 5 (A) | yes |
| 39 | ladder.js identifier comment in readNumberCell: it says any identifier keeps the whole cell as written; limit it to a shape that fills the cell. | A | 6 (A) | yes |
| 40 | ladder.js isMasked comment: "An identifier range" calls a masked range a range alone; say "An identifier's masked range". | A | 7 (A) | yes |
| 41 | ladder.js isMasked code: a search, a -1 test, and an addition find the length before the "E"; replace them with one split. | A | 5 (A) | yes |
| 42 | ladder.js readNumberCell and classifyCell: two places fall back to extractNumbersInText before the whole-cell shapes; merge them into one condition. | A | 5 (A) | yes |
| 43 | ladder.js classifyCell comment: a stretch's start and end are "in text"; use the vocabulary's "in the classified text". | A | 6 (A) | yes |
| 44 | ladder.js classifyCell superscript comment: "for addresses and for identifiers" names one thing twice, and month-days are left out; reword it. | A | 5 (A) | yes |
| 45 | ladder-tests.js:164 comment: "20 <sup>15</sup>" does not flatten to "20 1015"; the cell is "20 10<sup>15</sup>". | A | 4 (A) | yes |
| 46 | ladder-tests.js comment on the own-switch group: it says each row runs the placement step, but no row gives text pieces; correct it. | A | 4 (A) | yes |
| 47 | ladder-tests.js currency padding comment: "under the shipped defaults" is false, since simplifyColumn turns Times on; state that. | A | 4 (A) | yes |
| 48 | ladder-tests.js:55-66 comment on the unknown exclusion: it lists values getExclusionReason already shows and takes 11 lines for two reasons; shorten it. | A | 5 (A) | yes |
| 49 | tests/helpers.js simplifyColumn comment: "the steps both table kinds run" is false, since there are three table kinds; say every table kind. | A | 3 (A) | yes |
| 50 | tests/helpers.js simplifyColumn comment: it says every text goes through the placement step, but only a cell given text pieces does; correct it. | A | 4 (A) | yes |
| 51 | docs/capability-map.md, "What the input adapter lists": it leaves out that the markdown adapter passes whether digits sit in several text pieces; add it. | A | 3 (A) | yes |
| 52 | chrome-extension/README.md:207: a cell with a superscript "rounds its base number" is false when superscript digits directly follow the number; state the exception. | A | 5 (A) | yes |
| 53 | docs/vocabulary.md quoted cell row: "wrapped in double quotes" is too wide, since a cell with more than one pair is not one; narrow it. | A | 5 (A) | yes |
| 54 | docs/vocabulary.md masked range row: "each superscript blanked" is false for an ordinal suffix, which stays; say "each non-ordinal superscript". | A | 8 (A) | yes |
| 55 | docs/vocabulary.md masked range row: the overlap rule omits the exception for an identifier range over an exponent; point to the isMasked comment. | A | 8 (A) | yes |
| 56 | ladder.js:131 era years: a superscript footnote letter beside the era marker hides it, so the year rounds; read era years with superscripts blanked. | B | 1 (B), 2 (B), 3 (B), 4 (B), 5 (B) | yes |
| 57 | ladder.js:148: a footnote marker skips the whole-cell identifier test, so "416 555 1234" rounds; test the shapes on text with superscripts blanked. | B | 2 (B), 3 (B), 4 (B), 5 (B) | yes |
| 58 | ladder.js number reading: scientific notation among words rounds as two numbers, so "about 1.2E+12 units" shrinks a hundredfold; hold it or read one number. | B | 1 (B), 2 (B), 4 (B) | yes |
| 59 | ladder.js hasSuperscript input: an empty or hidden superscript element skips the whole-cell reading; drop the separate flag and use the superscript spans alone. | B | 1 (B), 4 (B), 5 (B) | yes |
| 60 | ladder.js identifier reads: one cell's text is searched for identifiers up to three times; merge them into one search, which removes functions the tests call. | B | 1 (B), 2 (B) | yes |
| 61 | ladder.js:102: an impossible time with an AM/PM does not hold a clock time without one, so "12:45 - 13:30 PM" changes; count it. | B | 2 (B) | yes |
| 62 | ladder.js:50-52 and 79: a year beside another value rounds as a number in some cells and stays a bare year in others; choose one rule. | B | 2 (B) | yes |
| 63 | ladder.js:128: a quoted date inside a sentence changes while a quoted number stays; hold dates and times inside quotes too, or keep the difference. | B | 2 (B) | yes |
| 64 | ladder.js:155 with reader.js:74: toNumber's time grows with the square of a run of spaces; change the format mark pattern to read each space once. | B | 2 (B) | yes |
