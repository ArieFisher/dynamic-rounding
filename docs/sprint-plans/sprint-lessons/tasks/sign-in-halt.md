---
id: sign-in-halt
branch_prefix: fix
area: sprint
plan_version: 1
---

## Goal

A sprint session that cannot sign in to Claude halts the sprint at once, as a session stopped by the usage limit does, so no further session starts and no plan-change issue blames the plan. `sprint.md` holds the design under "Sign-in failure".

- The session workflow reads the sign-in failure from the session's result: in the cell-reading-defects sprint the result held `"api_error_status":401` and `"api_error_type":"authentication_error"`.
- The halt issue is titled `Sprint halted: <slug>` and its body reads: `A sprint session could not sign in to Claude: <the result's message>. Renew the sprint's Claude sign-in, then close this issue.` The sprint controller never closes it.

## Acceptance tests

- `node scripts/sprint-controller-test.js` passes, with a case that gives the halt body for a sign-in failure and a case that holds such a halt open at every pass.
- The session workflow's sign-in step, run on a copy of the cell-reading-defects result `{"is_error":true,"api_error_status":401,"api_error_type":"authentication_error","result":"Failed to authenticate. API Error: 401 OAuth access token is invalid."}`, writes the file the publish job reads to halt the sprint; run on a usage-limit result and on a successful result, it writes none.
- The comment above the usage-limit step and the controller's header comment state both halt kinds.
