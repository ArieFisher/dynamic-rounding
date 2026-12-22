Run the skill `refactor`: read `.agents/skills/refactor/SKILL.md` and follow it on these files: `chrome-extension/core/ladder.js`. Read the skill as files, and never load it through your agent's skill tool, which can load another copy. Wherever the skill or a subagent it starts is told to read a file under `.agents/skills/refactor/`, read the same file under `.agents/skills/refactor/` instead, even where the skill forbids reading the folder that holds it.

This session is one session of a benchmark, which runs the same skill on the same files on several agents and LLMs and compares the results. These rules override the skill:

1. Do not push, open a pull request, or open, comment on, or edit a GitHub issue. Skip each step of the skill that does. Write each issue the skill would open as a draft in the output file.
2. No one reads chat, and no one answers questions: run to the end without asking.
3. Write the output file `/home/runner/work/_temp/benchmark-out/output.md`, in markdown, as you go: create it before the skill's first step, and update it each time the skill finishes a step for a file, from what you already hold: read no file for it, except as rule 5 says. A session that stops early, at a usage limit or the turn cap, then still leaves what it did. As your last action, complete it with everything the skill would reply in chat. Also put in it: the agent and LLM you ran on; each commit's identifier and subject; each review's verdict and findings; the test suites you ran and their results; and each issue draft. If the run fails, still write the file, with what you finished and what failed.
4. If your agent cannot start a subagent of the type or LLM the skill names, start the nearest subagent your agent offers.
5. If the skill writes its findings to files, read every findings line in those files before the skill deletes them, Group A and Group B alike. Put the lines in the output file as its first section, under the heading `## Findings`, each as its file holds it, or the one line `None.` when the files hold no finding.
6. If the skill sorts its findings into Group A and Group B, end the output file with one line, exactly `Findings: A <count>, B <count>`, holding the counts of Group A and Group B findings the skill's reply holds.
7. Put in the output file, right after the `## Findings` section of rule 5, a section under the heading `## Steps not followed`, one line starting with `- ` for each of these, with the reason: each step or rule of the skill you did not follow as written, each subagent you started under rule 4, each part of your subagents' work that ran on another LLM or effort than the skill names for it, and each check the skill asks for on every item that you or a subagent left out for some items or marked for many items in one command. Leave out the steps rules 1 and 2 skip, and the chat reply rule 3 moves to the output file. A line in this section marks the session as one that did not follow the skill, so write a line only where what you did differs from what the skill says; a choice the skill does not state gets no line. When there is none, write the one line `None.`

--- SKILL.md ---

---
name: refactor
description: Run a refactor pass over a file, a list of files, or a directory. For each file, a find subagent sorts cleanups into Group A (no decision needed) and Group B (decisions for the product manager) and makes the Group A cleanups, and a review subagent checks that file's commit. The run then opens a pull request with a report of the run's time and token cost. Runs in one of two modes, `full` or `vocab-comments`; the request sets the mode, `full` by default. Use when the user asks for a refactor pass, a vocabulary and comments pass, or names this skill.
---

## Mode

The request sets the mode. A request limited to comments and vocabulary, in any words, runs `vocab-comments`. Every other request runs `full`.

- `full`: the find subagent runs every find section. The run label is `asx`.
- `vocab-comments`: the find subagent skips the Technical Debt and Architecture sections. The Architecture principles still apply wherever another section or Categorize refers to them. Each review subagent runs section 3's shorter checklist. The run label is `vocab-comments`.

## Orchestrator agent

Run to the end without stopping to ask questions. File an issue only for a defect on main, as section 3 says. Until the final reply, send no chat output other than a one-line progress note, and send one only when the agent, the program that runs the session, asks for a status update, or when the turn ends to wait for a subagent's reply. Once every step has finished, send one final reply that holds only the lines steps 4, 7, and 8 name, with no preamble and no summary of the groups.

Write no memory, and keep no record of anything not done. A Group B finding reaches the product manager only through chat, and is lost on purpose when no one reads it, because a later pass may resolve it.

A run takes at most 10 files, its batch, to avoid the conversation getting compacted. Drop each generated file from the input before taking the batch: `js/round_dynamic.js`, `claude-code-plugin/hooks/library.js`, and `docs/code-reasons.md`. A build or a script rewrites each of them, so a cleanup in one is lost at the next rebuild. For a directory input, list the directory's tracked files recursively, in lexicographical path order, and leave the test files out of that list (each file under a folder named `tests`, and each file named `tests.js`, `*-test.js`, `*-tests.js`, `*-test.sh`, `*.test.tsx`, or `test_*.py`), unless the input directory is a folder named `tests`. Leaving the test files out changes only which files the batch holds: each find subagent still searches its file's tests, as section 1 says. When the input holds more than 10 files, take the first 10 in the input's order. Step 7 lists the rest for the next run, which the product manager starts in a new session.

Run the find subagent for every file in the batch, whatever the file's size or the findings you expect. Each subagent's section holds the checks, so a look by the orchestrator agent covers none of them, and the file's text stays in the conversation for every later turn. A file whose find subagent did not run has failed: the script that step 3 runs prints a `Failed:` line for it.

Start every subagent as the agent's general subagent type, on the session's own LLM at the session's effort: pass no model and no effort. Where the agent can start a subagent in the foreground, as Claude Code can, start it there. When a reply comes back in the background, as every reply does on opencode and a follow-up message's reply does on Claude Code, end the turn and act on the reply when it arrives. Wait for each subagent's reply before the next subagent or step starts, and never wait a fixed time, such as with a sleep command: a fixed wait ends before or after the reply, never at it, so the orchestrator agent sleeps again or the run takes longer. Give every subagent the description `find <input file>` or `review <input file>`, and send a second review round to the same review subagent as a follow-up message, never to a new subagent. The script that step 3 runs reads the descriptions and the follow-up messages to sort each reply by agent, file, and pass.

1. Note the run's start time in UTC, as `date -u +%Y-%m-%dT%H:%M:%SZ` prints it. Create a branch from the latest main named `refactor/<run label>-<YYYYMMDD>`, with no upstream, so no push goes to the branch it started from. Use the run's start date here and in every findings file name. When a branch of that name exists, add `-2`, `-3`, and so on.
2. For each file in the batch, one at a time, run the find subagent. When it returns the commit identifier `none`, skip the review subagent for that file. Otherwise run the review subagent as section 3 says, and act on its findings before the next file starts. When the batch's last file returns `none` and the branch holds commits for two or more files, send the branch's full diff against main to the last review subagent that ran, as a follow-up message, to read for the first point of section 3 alone, and act on its findings as section 3 says. Tell the find subagent to read `.agents/skills/refactor/SKILL.md` and follow its sections 1 and 2, and give it the mode, the input file, and the findings file's path.
3. Run `node scripts/refactor-cost.js --since <start time> --batch <file>,<file>,... --label "<branch>, mode <mode>" --findings docs/private/<run label>-<YYYYMMDD>-`, with every file of the batch, those whose review subagent did not run included. Keep its output, the cost report. Its figures are estimates. If it exits with an error, keep its output and its message as the cost report.
4. Before the findings files are deleted, write the report for the final reply, without sending it, in plain language for a product manager. For each file, give the Group B lines from its findings file, then one line with the Group A and Group B counts and the count of cleanups made that its find subagent returned, and each judgement call and reverted cleanup from its `## Judgement calls` section. Add each Group B finding a review returned, and each Group A finding of a review that you left unmade under section 3, with its reason. For a file with a `Failed:` line in the cost report, give that line in place of its counts. End with one line of totals.
5. Delete the findings files.
6. Push the branch to a remote branch of its own name, as `git push -u origin <branch>` does, and open a pull request. Put the cost report in the body under `## Cost`, in a `text` code block.
7. When the input held more files than the batch, write the remaining files after the report from step 4, as the input for the next run.
8. Send the final reply: the report from step 4, the remaining files from step 7, and the cost report.

## 1. Find subagent

Read the input file in full. Until every finding is written, edit no other file than the findings file, `docs/private/<run label>-<YYYYMMDD>-<input file path>.md`, with each `/` in the path written as `-`. Line wrap and whitespace alone are never a finding.

Then list the text to check. Run the script `text-list.js`, in the folder that holds this skill file, from the repository root: `node <that folder>/text-list.js <input file> --tests '<expression>'`. The expression is a regular expression that matches the file's names as its tests write them. The script numbers every comment of the input file and marks each word the vocabulary retires. From the tests it lists only the items with a marked word, and it cannot list every comment, such as a Python docstring or a block comment after code: read those yourself. When the script cannot read the file, number the file's comments yourself.

Check each numbered item against "Vocabulary and Rules" and "Comments" below. For each comment of the input file, write one line under a `## Checked` heading at the end of the findings file, with no `[A]` or `[B]` tag: its number, its main claim in a few words, and the code that proves the claim true or false, quoted with its line number. For a comment with no claim about the code, write in their place what it says that the code does not show. A claim you find no code for, or a comment that says nothing more than the code, is a finding. A test item needs no line. For each comment of the input file, answer four questions:

1. **Terms:** Which part, message, person, or act does each noun and verb name, and is that the vocabulary's term for it? A word the script does not mark can still differ from the term.
2. **Truth:** Which lines of code does each claim describe, and do they do what it says? Check each number, order, and condition.
3. **Need:** Does it say something the code does not show? If not, cut it.
4. **Length:** Can it say the same in fewer, plainer words?

Give each finding one line, under a `## Findings` heading: where it is and what it is, ending in `[A]` or `[B]` (see Categorize). When a finding leads to another file, read only the part of that file you need. To find the file's tests, search the test files for names the file defines. Read the matching test names and group headings, and a test body only when a finding depends on it. The script marks words in them and checks nothing else, so a false name shows only in this reading.

### Vocabulary and Rules

Search the file, its tests, and the docs that describe it for:

- Terms that differ from the vocabulary (`docs/vocabulary.md`), including old terms in a term's "Not" column.
- A comment and its code that use different words for the same thing.
- Code, comments, test names, and living documents that break a rule in `AGENTS.md` or `docs/design.md`. See "Documents track behavior" in `AGENTS.md`.
- Test names or group headings that break the test-name rule under "Code style" in `AGENTS.md`.

### Comments

Search for:

- Comments that repeat the code.
- Comments that explain unclear code or values without a clear source. Skip cases where clearer code adds complexity or breaks an architecture principle below.
- Comments, test names, test group headings, and docs that no longer match the code. Before calling text false, read how `docs/vocabulary.md` or the code defines each term the claim rests on. Put the line that shows the text false in the finding.
- The same reason written in full in multiple places. See "Group like concepts into a single location" in `AGENTS.md`.
- Pointed comments that no longer hold what a document says they hold. Run `node scripts/comment-pointers.js --pairs <input file>` to print each document sentence beside the comment it points to. Judge each pair. A pointed comment holds the line "Documents point to this comment." Never delete a pointed comment. Never cut content a document sentence says it holds without updating the comment.
- Comments that use more words than their content needs, under the Comments rule in "Code style" (`AGENTS.md`). Cut extra words and keep the full content.

### Technical Debt

Search for:

- Repeated or split code that can be merged, including functions more than 80% alike and repeated type definitions.
- Conditions that never change the result, or that cover more cases than needed.
- Code more complex than its job: deep nesting, long functions, or extra steps.
- Wrapper functions and re-exports that add nothing.

### Architecture

Search for code that breaks these principles:

- **Separate layers.** Core logic (rounding, parsing, classification) never reads the page or calls Chrome. Only the code that links core logic to the page and Chrome does that.
- **One model for state.** Shared state lives in the application model and changes in one place. Views draw it, and the controller links them.
- **Events between parts.** Parts talk through events on the event bus. They never reach into each other's insides.
- **One interface for all table kinds.** Code outside the table adapters uses only the adapters' shared methods. It never checks the table kind or calls an adapter's private methods.

### Categorize

A cleanup is Group A only when it meets every condition of the "needs no decision" list under "Test a plan for simplicity" in `AGENTS.md`. Otherwise it is Group B, a decision for the product manager.

## 2. Make the cleanups

The find subagent goes on to this section once its findings file is complete.

- Make every Group A cleanup in the findings file. If a cleanup raises a question you did not expect, answer it yourself when the answer is trivial or one option is clearly better for a reason you can give in one sentence. Otherwise, leave that cleanup out.
- For every cleanup, also follow the two search rules under "Documents track behavior" in `AGENTS.md`. When a cleanup changes text that another line points to, such as a test group heading a comment names, update the pointer too, in any file.
- After a cleanup changes a comment, wrap the comment to the line width of the comments around it.
- Read the diff once, and correct each line that now says something false or uses a word other than the vocabulary's term.
- After the last cleanup and correction, and not after each one, run `node scripts/build-sheets.js`, which rewrites the generated libraries, and `node scripts/comment-pointers.js`, which rewrites the code reasons document. Then run the test suites that cover the changed files, once.
- If a command or a suite fails, use its message to find the cleanup that caused it, revert that cleanup alone, then run the two scripts and the failed command again: a suite can read a generated library, which only the scripts bring back in step. When the message does not show the cause, revert the code cleanups the same way, one at a time, the newest first, until it passes.
- If anything changed, make one `refactor:` commit for the file, naming the file and summing up the changes. Stage by name the files the cleanups and the two scripts changed.
- Under a `## Judgement calls` heading at the end of the findings file, write in plain language each judgement call you made, and each cleanup you left out or reverted with its reason. Such a cleanup stays Group A. Write no `[A]` or `[B]` tag under this heading; the cleanup's line above it keeps its tag.
- Return the Group A and Group B counts, the count of Group A cleanups you made, and the commit's identifier, or `none` when nothing changed, and nothing else.

## 3. Review subagent

Give it the bullets below, word for word, and not the part that starts "The orchestrator agent then", which the reviewer does not act on. Give it, word for word, Categorize, which defines Group A and Group B, and the "needs no decision" list from `AGENTS.md`. Also give it the mode, the branch name, and the file's commit, or in a second round the follow-up commit. Give it nothing from a findings file or from another subagent's reply, so it reads the commit with no account of why a change was made. Tell it not to read `docs/private/`, and to leave that folder out of every search. For the last file of a batch of two or more, also give it the branch's full diff against main to read for the first of the points below alone, because two files' commits can state one rule in different words.

- Review the file's commit, as `git show <commit>` prints it, and test the claim that every change is Group A. In every mode, look for:
  - comments, test names, test group headings, or docs that are now false, that disagree with other text on the branch, or that break a rule under "Documents track behavior" in `AGENTS.md`
  - changed names, signatures, or return values whose callers were not all updated, including a caller outside the repository that the list's "Every caller works unchanged" condition names
- In `full` mode, also look for:
  - behavior changes on real page paths
  - removed guards that a real caller still reaches
- Run no test suite: the find subagent ran them on the commit, and the orchestrator agent runs them again after any fix.
- Line wrap and whitespace alone are never a finding.
- Edit no files. Return BLOCK when you find a defect in the branch's own changes, and APPROVE otherwise; a defect on main, a Group A finding, and a Group B finding do not force BLOCK. Return each finding with its location, its severity, and its kind: a defect in the branch's own changes, a defect on main (wrong behavior a user can hit today), Group A, or Group B. Mark each Group A finding whose lines can stay as they are.

The orchestrator agent then, whether the reviewer returned APPROVE or BLOCK:

- Fixes each defect in the branch's own changes or, in `vocab-comments` mode, reverts the cleanup that caused it. A revert restores the cleanup's lines to their text on the branch the run started from.
- Makes every Group A finding, in any file. A smaller change that removes the same problem counts as making it. It leaves unmade a finding that it can show false in one sentence, or that the reviewer marked as one that can stay, and holds each for the report in step 4 with that reason.
- Files a `[follow-up]` issue for each defect on main, as bucket 3 of "Review findings" in `AGENTS.md` says.
- Holds each Group B finding for the report in step 4, and acts on none of them.
- After the last of these changes, runs the two scripts and the suites once, as section 2 says, and reverts the cleanup behind any fix that fails, by section 2's rule for a failed command. It then commits the changes as one `refactor:` follow-up commit for the file, staging only the files they changed. When the branch then holds the same tree as the commit before the file's first commit, it resets the branch to that commit.
- Sends the follow-up commit to the same reviewer for a second round only in `full` mode, and only when the first round returned BLOCK or the follow-up commit changes code. There is no third round: it reverts every cleanup that still has a defect, runs the two scripts and the suites, commits the reverts, and holds the Group A findings it did not make for the report in step 4.
