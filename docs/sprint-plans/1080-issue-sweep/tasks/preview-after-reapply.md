---
id: preview-after-reapply
branch_prefix: fix
depends_on: [test-helper-fold]
plan_version: 1
---

## Goal

After a re-apply pass changes the active table's lens metrics, the sidebar redraws the lens preview and the Lens metrics section together from one redraw read, so the preview's samples and max magnitude always come from the same data as the figures ([#1061](https://github.com/ArieFisher/dynamic-rounding/issues/1061), option 1). The lens metrics notice stays the topic that tells the sidebar; the sidebar answers it with a redraw read and draws nothing from the notice alone. The redraw read's responder stores the figures without publishing, so the read starts no second notice. `sprint.md` holds the decision under "The preview follows a re-apply pass".

Every living-document sentence that states the sidebar draws the figures from the notice without a redraw read changes: the lens metrics notice and redraw read rows in `docs/vocabulary.md`, the lens metrics rule in `docs/design.md`, and the Lens metrics section of `chrome-extension/README.md`.

The pull request closes #1061.

## Acceptance tests

- The sidebar test that asserts the lens metrics notice sends no redraw read asserts instead that one notice sends one redraw read, and that the lens preview and the Lens metrics section both draw from its answer.
- A case in the extension suite: a re-apply pass that changes the active table's values, while the sidebar is open, leads to one redraw read and no second lens metrics notice.
- `node scripts/check-test-page.js 45` passes; when the session cannot run a headless browser, the pull request's `## Manual tests` names the section.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
