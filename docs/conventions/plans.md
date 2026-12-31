# Plans

## Test a plan for simplicity before it is final

A sprint plan, scope document, or chat plan is final only after the plan holds a section titled "Simplicity". Base each answer below on the code, not on the plan's description of the code.

1. **Altitude:** Does the planned fix sit at the root cause's depth, or at a symptom? A special case on shared code shows that the fix is too shallow. Give the simpler, more general change.
2. **Size:** Does the change shrink the code, keep the code the same size, or enlarge the code? When the code grows, map each addition to a requirement. Measure size; do not estimate it.
3. **Reuse and duplicates:** Which existing helper or test helper replaces code the plan would add? Search files beside each edited file. Which duplicated code does the change pass through? Each duplicate is a candidate to merge first, under [Collapse a path before opening a second one](../../AGENTS.md#collapse-a-path-before-opening-a-second-one), in its own behavior-preserving `refactor/` pull request ahead of the change, so the existing test suite confirms identical behavior.
4. **Removals:** Can you remove any added step, field, setting, branch, or state that other state determines without losing a requirement?
5. **Orphans:** Does the change leave any function, field, or code path with no reader? Remove each unused item in the same change, even outside the planned scope.
6. **Efficiency and bounds:** Name any repeated work the change adds with real cost at this project's size: repeated computation, repeated file or network reads and writes, calls to a rate-limited service, extra process starts, or repeated scans in loops. Cap every unbounded walk over page content, wait, retry, count, or queue. State the cap value, its reason, and the behavior at the cap. Judge speed on inputs inside the design limits under [What we design for](../design.md#what-we-design-for).
7. **Vocabulary:** Name the `docs/vocabulary.md` term for each concept the change touches, and list each new concept that needs a row under [Vocabulary](../../AGENTS.md#vocabulary).
8. **Current behavior:** Check every claim about current behavior against the code, not comments. Every defect in the plan must reproduce on `main`.

When an answer calls for a change, make it in the plan's steps. A change needs no decision from me only when all four conditions below hold. Put every other change to me with a question and a recommendation. Add a cleanup to a plan's "needs no decision" list only when it meets all four.

1. **Nothing visible changes:** Nothing changes that a user can see.
2. **No departure from `docs/design.md`:** A wording fix that keeps each rule the same is allowed. Where a design sentence and the code disagree, the difference goes to me.
3. **Every caller works unchanged:** Every caller, inside or outside the repository, calls each function as before, with the same inputs, and gets the same result. Two cleanups also pass this condition:
   - A rename that the same cleanup carries to every caller in the repository, a shared library file included. The exception is a name a user types or imports: `ROUND_DYNAMIC`, and each name a README documents.
   - A new shared function in the core folder that replaces code written the same way in two or more callers.
4. **The suites pass:** Every existing test suite that covers the changed files passes. The only test edits allowed are the ones that follow a rename under condition 3, and a correction to a false comment, test name, or test group heading, as bucket 1 of [Review findings](reviews-and-issues.md#review-findings) describes.
