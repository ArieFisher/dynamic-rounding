---
id: seed-without-nulls
branch_prefix: fix
plan_version: 1
---

## Goal

A capture of a table of about 1,000 cells holds its redacted seed ([#946](https://github.com/ArieFisher/dynamic-rounding/issues/946), path a). Each node of the redacted seed holds only the fields that have a value: a field with no value is left out of the node, not written as null. The seed's element cap and the capture's character cap stay as they are. The redaction shape's version goes up by one, because a reader of an older capture finds a different node format, and the header comment's rule on absent values states the new rule for seed nodes. `sprint.md` holds the decision under "The capture".

The pull request closes #946.

## Acceptance tests

- A case in the redaction tests: a native table of 1,000 cells, 100 rows of 10, gives a capture whose redacted seed is present and holds every cell's element.
- A case in the redaction tests: a seed element node with no role, no span, no scope, and no text holds none of those keys, and a text node holds only its parent and its text.
- The redaction shape's version is one above `main`'s, and the redaction tests' digest row matches the new shape.
- Every other field of the capture, outside the redacted seed, still writes null for an absent value, as on `main`.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
