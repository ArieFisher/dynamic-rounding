---
name: refactor
description: Run a refactor pass over a file, a list of files, or a directory. For each file, a find subagent sorts cleanups into Group A (no decision needed) and Group B (decisions for the product manager), an action subagent makes the Group A cleanups, and a review subagent checks that file's commit. A check subagent then reads the whole branch once, and the run opens a pull request with a report of the run's time and token cost. Runs in one of two modes, `full` or `vocab-comments`; the request sets the mode, `full` by default. Use when the user asks for a refactor pass, a vocabulary and comments pass, or names this skill.
---

## Mode

The request sets the mode. A request limited to comments and vocabulary, in any words, runs `vocab-comments`. Every other request runs `full`.

- `full`: the find subagent runs every find section. The run label is `asx`.
- `vocab-comments`: the find subagent skips the Technical Debt and Architecture sections. The Architecture principles still apply wherever another section or Categorize refers to them. Each review subagent runs section 3's shorter checklist, for one round. The run label is `vocab-comments`.

## Orchestrator agent

Run to the end without stopping to ask questions. File an issue only for a defect on main, as section 3 says. Until the final reply, send no chat output other than a one-line progress note, and send one only when the agent, the program that runs the session, asks for a status update, or when the turn ends to wait for a subagent's reply. Once every step has finished, send one final reply that holds only the lines steps 5, 8, and 9 name, with no preamble and no summary of the groups.

Write no memory, and keep no record of anything not done. A Group B finding reaches the product manager only through chat, and is lost on purpose when no one reads it, because a later pass may resolve it.

A run takes at most 10 files, its batch, to avoid the conversation getting compacted. Drop each generated file from the input before taking the batch: `js/round_dynamic.js`, `claude-code-plugin/hooks/library.js`, and `docs/code-reasons.md`. A build or a script rewrites each of them, so a cleanup in one is lost at the next rebuild. For a directory input, list the directory's tracked files recursively, in lexicographical path order, and leave the test files out of that list (each file under a folder named `tests`, and each file named `tests.js`, `*-test.js`, `*-tests.js`, `*-test.sh`, `*.test.tsx`, or `test_*.py`), unless the input directory is a folder named `tests`. Leaving the test files out changes only which files the batch holds: each find subagent still searches its file's tests, as section 1 says. When the input holds more than 10 files, take the first 10 in the input's order. Step 8 lists the rest for the next run, which the product manager starts in a new session.

Run the find subagent for every file in the batch, whatever the file's size or the findings you expect. Each subagent's section holds the checks, so a look by the orchestrator agent covers none of them, and the file's text stays in the conversation for every later turn. A file whose find subagent did not run has failed: the script that step 4 runs prints a `Failed:` line for it.

Start every subagent as the agent's general subagent type, on the session's own LLM at the session's effort: pass no model and no effort. Where the agent can start a subagent in the foreground, as Claude Code can, start it there. When a reply comes back in the background, as every reply does on opencode and a follow-up message's reply does on Claude Code, end the turn and act on the reply when it arrives. Wait for each subagent's reply before the next subagent or step starts, and never wait a fixed time, such as with a sleep command: a fixed wait ends before or after the reply, never at it, so the orchestrator agent sleeps again or the run takes longer. Give every subagent the description `find <input file>`, `action <input file>`, `review <input file>`, or `check`, and send each later review round to the same review subagent as a follow-up message, never to a new subagent. The script that step 4 runs reads both to sort each reply by agent, file, and pass.

1. Note the run's start time in UTC, as `date -u +%Y-%m-%dT%H:%M:%SZ` prints it. Create a branch from the latest main named `refactor/<run label>-<YYYYMMDD>`, with no upstream, so no push goes to the branch it started from. Use the run's start date here and in every findings file name. When a branch of that name exists, add `-2`, `-3`, and so on.
2. For each file in the batch, one at a time, run the find subagent. When it returns no Group A findings, skip the action and review subagents for that file. Otherwise run the action subagent, and when it returns the commit identifier `none`, skip the review subagent for that file. Otherwise run the review subagent with what section 3 says and the file's commit, and act on the review's findings as section 3 says before the next file starts. Tell find and action each to read `.agents/skills/refactor/SKILL.md` and follow its section, and give each its section name, the mode, the input file, and the findings file's path.
3. Run the check subagent on the whole branch, as section 4 says.
4. Once the check's findings are acted on, run `node scripts/refactor-cost.js --since <start time> --batch <file>,<file>,... --label "<branch>, mode <mode>" --findings docs/private/<run label>-<YYYYMMDD>-`, with every file of the batch, those whose action or review subagent did not run included. Keep its output, the cost report. Its figures are estimates. If it exits with an error, keep its output and its message as the cost report.
5. Before the findings files are deleted, write the report for the final reply, without sending it, in plain language for a product manager. For each file, give the Group B lines from its findings file, then one line with the Group A and Group B counts its find subagent returned and the count of Group A cleanups the run made, and each judgement call and reverted cleanup from its `## Judgement calls` section. Add each Group B finding a review or the check returned, and each Group A finding of a review or the check that you left unmade under section 3, with its reason. For a file with a `Failed:` line in the cost report, give that line in place of its counts. End with one line of totals.
6. Delete the findings files.
7. Push the branch to a remote branch of its own name, as `git push -u origin <branch>` does, and open a pull request. Put the cost report in the body under `## Cost`, in a `text` code block.
8. When the input held more files than the batch, write the remaining files after the report from step 5, as the input for the next run.
9. Send the final reply: the report from step 5, the remaining files from step 8, and the cost report.

## 1. Find subagent

Read the input file in full. Edit no files. Write findings to `docs/private/<run label>-<YYYYMMDD>-<input file path>.md`, with each `/` in the path written as `-`, and create no other file. Line wrap and whitespace alone are never a finding. Return the Group A and Group B counts, and nothing else.

Give each finding one line: where it is and what it is, ending in `[A]` or `[B]` (see Categorize). When a finding leads to another file, read only the part of that file you need. To find the file's tests, search the test files for names the file defines. Read only the matching test names and group headings, plus a test body when a finding depends on it.

### Vocabulary and Rules

Search the file, its tests, and the docs that describe it for:

- Terms that differ from the vocabulary (`docs/vocabulary.md`), including old terms in a term's "Not" column.
- A comment and its code that use different words for the same thing.
- Code, comments, test names, and living documents that break a rule in `AGENTS.md` or `docs/design.md`. See "Documents track behavior" in `AGENTS.md`.
- Test names or group headings that break the test-name rule under "Code style" in `AGENTS.md`.

### Comments

Read every comment in the file and search for:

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

Two cleanups meet the list's "Every caller works unchanged" condition. Each is Group A when it also meets the other three:

- A rename of a function that the same cleanup updates in every caller in the repository, a function in a shared library file included. The exception is a name a user types or imports: `ROUND_DYNAMIC`, and each name a README documents.
- A new shared function in the core folder that replaces code written the same way in two or more callers.

## 2. Action subagent

- Make each Group A cleanup in the findings file, one at a time.
- If a cleanup raises a question you did not expect, answer it yourself when the answer is trivial or one option is clearly better for a reason you can give in one sentence. Otherwise, revert that cleanup.
- After each cleanup, run `node scripts/build-sheets.js`, which rewrites the generated libraries when the cleanup changed one of their sources. Then run the test suites that cover the changed files. If the build or a suite fails, revert the cleanup.
- After each cleanup that passes, stage its changes, the files the build rewrote included. To revert a failed cleanup, discard its unstaged changes and delete each untracked file made for it.
- For every cleanup, also follow the two search rules under "Documents track behavior" in `AGENTS.md`.
- After a cleanup changes a comment, wrap the comment to the line width of the comments around it. After it changes a pointed comment, run `node scripts/comment-pointers.js` and stage the file it writes.
- When a cleanup changes text that another line points to, such as a test group heading a comment names, update the pointer in the same cleanup, in any file.
- If anything changed, make one `refactor:` commit for the file from the staged changes, naming the file and summing up the changes.
- Under a `## Judgement calls` heading at the end of the findings file, write in plain language each judgement call you made, and each cleanup you reverted with its reason. A reverted cleanup stays Group A. Write no `[A]` or `[B]` tag under this heading; the cleanup's line above it keeps its tag.
- Return the count of Group A cleanups you made, not counting reverted ones, the findings file's Group B count, and the commit's identifier, or `none` when nothing changed, and nothing else.

## 3. Review subagent

Give it the bullets below, word for word, and not the part that starts "The orchestrator agent then", which the reviewer does not act on. Give it, word for word, the first paragraph of Categorize, which defines Group A and Group B, and the "needs no decision" list from `AGENTS.md` with the two cleanups Categorize adds to it. Also give it the mode, the branch name, and the file's commit, or in a later round the newest follow-up commit. Give it nothing from a findings file or from another subagent's reply, so it reads the commit with no account of why a change was made; what it needs to run, such as the suite commands, is fine. Tell it not to read `docs/private/`.

- Review the file's commits, as `git show <commit>` prints each one, and test the claim that every change is Group A. In every mode, look for:
  - comments, test names, test group headings, or docs that are now false, or that break a rule under "Documents track behavior" in `AGENTS.md`
  - changed names, signatures, or return values whose callers were not all updated, including a caller outside the repository that the list's "Every caller works unchanged" condition names
- In `full` mode, also look for:
  - behavior changes on real page paths
  - removed guards that a real caller still reaches
- Run the test suites that cover the changed files.
- Line wrap and whitespace alone are never a finding.
- Edit no files. Return BLOCK when you find a defect in the branch's own changes, and APPROVE otherwise; a defect on main, a Group A finding, and a Group B finding do not force BLOCK. Return each finding with its location, its severity, and its kind: a defect in the branch's own changes, a defect on main (wrong behavior a user can hit today), Group A, or Group B. Mark each Group A finding whose lines can stay as they are.

The orchestrator agent then, whether the reviewer returned APPROVE or BLOCK:

- Fixes each defect in the branch's own changes or reverts the cleanup that caused it. A revert restores the cleanup's lines to their text on the branch the run started from.
- Makes every Group A finding, in any file, by the rules section 2 sets for a cleanup. A smaller change that removes the same problem counts as making it. It leaves unmade a finding that it can show false in one sentence, or that the reviewer marked as one that can stay, and holds each for the report in step 5 with that reason. In a later round, it gives the reviewer each finding left unmade with its reason, so the reviewer does not return it.
- Files a `[follow-up]` issue for each defect on main, as bucket 3 of "Review findings" in `AGENTS.md` says.
- Holds each Group B finding for the report in step 5, and acts on none of them.
- Runs `node scripts/build-sheets.js` as section 2 says, then the suites that cover the changed files, and reverts the cleanup behind any fix that fails a suite. It then commits the round's fixes, reverts, and Group A changes as one `refactor:` follow-up commit for the file, staging only the files they changed. When the branch then holds the same tree as the commit before the file's action commit, it resets the branch to that commit.
- In `full` mode, after a follow-up commit, sends it to the same reviewer. Each review runs at most three rounds, because each round of fixes outside the diff can surface new findings. After the third round, it reverts every cleanup that still has a defect, commits the reverts, and holds the Group A findings it did not make for the report in step 5.
- In `vocab-comments` mode, each review runs one round, because fixes to text alone rarely lead to new findings. The orchestrator agent reverts each cleanup that has a defect instead of fixing it. It makes the review's Group A findings with no second round; the check subagent in section 4 reads those edits.

## 4. Check subagent

A review reads one file's commits, so it does not see a defect that spans files, such as two files that now state one rule in different words. The check reads the branch once for that alone.

Give it the bullets below, word for word, with the kinds and the mark from the last of section 3's bullets written out in place of "as section 3 names the kinds and the mark". Leave out the line after the bullets, which the check does not act on. Also give it the "needs no decision" list and the first paragraph of Categorize, as section 3 gives them to a review, the mode, and the branch name, and nothing from a findings file or from another subagent's reply, as section 3 says for a review. Tell it not to read `docs/private/`.

- Read the branch's full diff against main. Look only for text that is now false or that disagrees with text in another changed file: comments, test names, test group headings, and the living documents "Documents track behavior" in `AGENTS.md` lists.
- Edit no files. Return each finding with its location, its kind, and its mark, as section 3 names the kinds and the mark.

The orchestrator agent acts on each finding as section 3 says, for one round, in every mode: it runs the Sheets build and the suites, then commits the changes as one `refactor:` commit.
