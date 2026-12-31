# Reviews and issues

## Review findings

Route every review finding to one place. Never leave an actionable item as a note for me to remember and re-instruct.

1. **Trivial and in-scope: fix now.** Trivial means no behavior change, confirmed by the passing existing test suite. Four kinds qualify: an edit to lines already in the diff; the removal, in any file, of an item the change leaves with no reader, as the "Orphans" question under [Test a plan for simplicity](plans.md#test-a-plan-for-simplicity-before-it-is-final) requires; a correction to a false comment, test name, or test group heading in any file, checked against the code (delete the item only when the code no longer needs it); and a documentation-only fix as a `docs:` commit on the nearest open pull request. Apply the fix, re-run the tests, and report the fix in one line in chat, never in the pull request body.
2. **In-scope behavior bug: fix now,** with a test that fails without the fix. Deferring an in-scope bug ships that bug.
3. **Actionable and out-of-scope: open a GitHub issue.** An unattended run opens the issue. An attended session drafts the issue and asks me first. Neither opens an issue for a weakness under [Security disclosure](../../AGENTS.md#security-disclosure). This bucket covers behavior changes outside the diff, untouched files (except a bucket 1 fix), judgment calls, and diff growth. Search open issues first and comment on a match instead of refiling. Use the title prefix `[follow-up]`, label `follow-up`, and `tech-debt` if apt. Link the pull request, quote the finding, and add the issue to the pull request's `Follow-ups:` line.
4. **FYI, no action:** Put the finding nowhere. A finding that needs an input past the design limits under [What we design for](../design.md#what-we-design-for) belongs here, and so does a proposal that the [skills design document](../../.agents/skills/design.md#decisions) rejects.

Run an independent code-reviewer pass before opening any behavior-changing pull request: commit, review, fix, re-review through the same reviewer, then push and open the pull request with the review line from [Text on GitHub](github.md#text-on-github) in the body. Put product choices to me. A sprint session runs the same pass inside the session; the sprint-session skill holds where its findings go.

## Issues

Explain any issue, defect, or review finding in this order:

1. **TL;DR:** Defect or clutter, user impact, and the decision to make.
2. **Vocabulary:** Each term of art in one plain line before its first use.
3. **The problem:** What exists and why it is wrong. Describe code by its role, with no file paths or symbol names.
4. **The change requested:** The fix, framed as options to choose.
5. **The consequence of doing nothing:** Who pays the cost and how.
6. **Priority:** A plain call with its reason.

Put those six sections at the top of a GitHub issue, above an "Original finding" divider that holds the engineering finding. When merging one issue into another, write the finding into the target's sections as native text with no merge history. Post only "Merged into #N." on the closed issue.
