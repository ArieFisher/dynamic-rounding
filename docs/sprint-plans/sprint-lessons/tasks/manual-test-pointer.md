---
id: manual-test-pointer
branch_prefix: docs
depends_on: [session-summary]
plan_version: 1
---

## Goal

The sprint-session skill points a session to the rule in `AGENTS.md` that lists a manual test only for a check no suite or headless run can make, where the skill describes `pull-request.md`. The skill holds a pointer to the rule, not a copy of it.

## Acceptance tests

- The skill's line on `pull-request.md` links to "The manual test page" in `AGENTS.md`.
- No sentence of the skill restates the rule's text.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
