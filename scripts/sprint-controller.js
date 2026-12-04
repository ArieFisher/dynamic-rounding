#!/usr/bin/env node
/**
 * The sprint controller reads the active sprint's state from git and GitHub
 * and acts on it. It holds no model and stores no state: each pass reads the
 * whole state again, so a pass that GitHub drops from its queue loses nothing.
 * docs/sprint-plans/autonomous-sprints.md holds the design; sprint-plan.js
 * defines the sprint folder format and the branch names.
 *
 * State, derived on each pass:
 *   active sprint   a sprint folder on main with no sprint-complete issue
 *   sprint start    the commit on main that added the folder's sprint.md
 *   task done       a pull request from one of the task's branches merged
 *   task running    a session run for the task that has not completed
 *   dead branch     a task branch with no open pull request and no running
 *                   session; the pass deletes it
 *   task ready      not done, no open pull request, not running, every
 *                   dependency done, no other task of its area running or
 *                   holding an open pull request
 *   attempts        run and retry sessions for the task at its plan version
 *   replan pending  an open plan-change issue
 *   halted          an open sprint-halt issue
 *
 * Usage, from a checkout of main with full history, with GH_TOKEN and
 * GITHUB_REPOSITORY set:
 *   sprint-controller.js
 *     One controller pass.
 *   sprint-controller.js --active
 *     Prints the slug of each active sprint, one per line.
 *   sprint-controller.js --new-sprint BASE HEAD
 *     The one-active-sprint check: fails when HEAD adds two sprint folders,
 *     or adds one while a sprint is active at BASE.
 * Exits 0 on success, 1 when the one-active-sprint check fails, and 2 when
 * it cannot run.
 * Node standard library only.
 */

'use strict';

const plan = require('./sprint-plan.js');

const LABELS = { halt: 'sprint-halt', planChange: 'plan-change', complete: 'sprint-complete' };
const SESSION_WORKFLOW = 'sprint-session.yml';
const BUMP_WORKFLOW = 'bump-version.yml';
const MODES = ['run', 'retry', 'conflict', 'replan'];

// The design document's guardrail table holds the reason for each value.
// The turn cap and the session wall time sit in the session workflow.
const CAPS = { perPass: 4, sessionsPerTask: 3, attempts: 3, replans: 3 };

// GitHub's largest page. A full page of open pull requests, issues, or
// session runs means the pass may not see the whole state, so it halts.
const PAGE = 100;

// Closed pull requests are read newest first until one closed before the
// sprint started. 10 pages holds 1,000 pull requests, far above the pull
// requests one sprint of a few dozen tasks closes (estimate). At the cap
// the pass halts.
const CLOSED_PAGES = 10;

class PageFull extends Error {}
class Halt extends Error {}

const completeTitle = (slug) => `Sprint complete: ${slug}`;
const haltTitle = (slug) => `Sprint halted: ${slug}`;

// Reads the run-name the session workflow gives each run. A replan run
// carries `-` for its task.
function parseRunTitle(title, slug) {
  const match = /^sprint (\S+) (\S+) (\S+) v([1-9][0-9]*)$/.exec(title);
  if (!match || match[1] !== slug || !MODES.includes(match[2])) return null;
  return { mode: match[2], task: match[3], planVersion: Number(match[4]) };
}

// The unchecked boxes under a pull request body's `## Manual tests`.
function manualTests(body) {
  const tests = [];
  let inSection = false;
  for (const line of (body || '').replace(/\r\n/g, '\n').split('\n')) {
    if (/^## /.test(line)) inSection = /^## Manual tests\s*$/.test(line);
    else if (inSection && /^- \[ \] \S/.test(line)) tests.push(line);
  }
  return tests;
}

// ---------------------------------------------------------------------------
// Decisions. decide() reads a plain state object and returns the actions of
// one pass, in order; it reads no network and no file.

function decide(s, caps = CAPS) {
  const actions = [];
  try {
    planPass(s, caps, actions);
  } catch (err) {
    if (!(err instanceof Halt)) throw err;
    actions.push({ kind: 'halt', reason: err.message });
  }
  return actions;
}

function planPass(s, caps, actions) {
  if (s.haltOpen) return;
  if (s.errors.length) {
    throw new Halt(`The sprint folder on main does not parse:\n${s.errors.map((e) => `- ${e}`).join('\n')}`);
  }
  const ids = new Set(s.tasks.map((t) => t.id));
  const readBranch = (name) => plan.readTaskBranch(name, s.slug, ids);
  const taskOf = (id) => s.tasks.find((t) => t.id === id);
  const done = new Set(s.merged.map((p) => readBranch(p.head)).filter(Boolean).map((b) => b.id));
  const running = new Set(s.runs.filter((r) => r.active && r.mode !== 'replan').map((r) => r.task));
  const counted = s.runs.filter((r) => r.created >= s.budgetStart);
  let sessions = counted.filter((r) => r.mode !== 'replan').length;
  const replans = counted.filter((r) => r.mode === 'replan').length;
  const runsOf = (task, mode) => s.runs.filter((r) => r.task === task.id && r.planVersion === task.planVersion && r.mode === mode).length;
  const attempts = (task) => runsOf(task, 'run') + runsOf(task, 'retry');
  let dispatched = 0;
  let replanPending = s.planChangeOpen;

  function dispatch(mode, task, planVersion, branch) {
    if (dispatched >= caps.perPass) return false;
    if (mode !== 'replan' && sessions >= caps.sessionsPerTask * s.tasks.length) {
      throw new Halt(`Task sessions: ${sessions}, the cap for ${s.tasks.length} tasks. Close this issue to allow ${caps.sessionsPerTask * s.tasks.length} more.`);
    }
    actions.push({ kind: 'dispatch', mode, task: task ? task.id : '', planVersion, branch });
    dispatched += 1;
    if (mode !== 'replan') sessions += 1;
    return true;
  }

  function planChange(task, reason) {
    actions.push({ kind: 'plan-change', title: `Plan change: ${s.slug}/${task.id}`, body: reason });
    replanPending = true;
  }

  // 1. A replan answers every open plan-change issue at once.
  const replanHead = new RegExp(`^${plan.replanBranch(s.slug, '')}[1-9][0-9]*$`);
  const replanRunning = s.runs.some((r) => r.active && r.mode === 'replan');
  if (replanPending && !replanRunning && !s.open.some((p) => replanHead.test(p.head))) {
    if (replans >= caps.replans) {
      throw new Halt(`Replan sessions: ${replans}, the cap. Close this issue to allow ${caps.replans} more.`);
    }
    dispatch('replan', null, s.planVersion + 1, plan.replanBranch(s.slug, s.planVersion + 1));
  }

  // 2. Open task pull requests.
  const holding = new Set();
  for (const pull of s.open) {
    const branch = readBranch(pull.head);
    if (!branch || done.has(branch.id)) continue;
    const task = taskOf(branch.id);
    const close = (comment) => actions.push({ kind: 'close', number: pull.number, branch: pull.head, comment });
    if (branch.planVersion !== task.planVersion) {
      close(`Built from plan version ${branch.planVersion}; the task file now carries ${task.planVersion}, so the task runs again.`);
      continue;
    }
    holding.add(task.id);
    if (running.has(task.id)) continue;
    if (pull.mergeableState === 'dirty') {
      // A task closed here runs again in step 3, unless it reached its
      // attempt cap, where step 3 opens a plan-change issue.
      if (runsOf(task, 'conflict') === 0) {
        dispatch('conflict', task, task.planVersion, pull.head);
      } else {
        close('Conflicts with main after a conflict session, so the task runs again from main.');
        holding.delete(task.id);
      }
    } else if (pull.failed) {
      if (runsOf(task, 'retry') === 0) {
        dispatch('retry', task, task.planVersion, pull.head);
      } else {
        close('A check failed again after a retry session.');
        holding.delete(task.id);
        planChange(task, `A check on the pull request of task ${task.id} failed again after a retry session. Its pull request was #${pull.number}.`);
      }
    } else if (pull.mergeableState === 'behind') {
      actions.push({ kind: 'update', number: pull.number });
    } else if (!pull.autoMerge && !pull.draft) {
      actions.push({ kind: 'auto-merge', number: pull.number, nodeId: pull.nodeId });
    }
  }

  // 3. Dead branches, then ready tasks. A dispatch of a task whose branch
  // still exists replaces the branch, so the order is for tidiness only.
  for (const name of s.branches) {
    const branch = readBranch(name);
    if (branch && !s.open.some((p) => p.head === name) && !running.has(branch.id)) {
      actions.push({ kind: 'delete-branch', branch: name });
    }
  }
  if (!replanPending) {
    const busy = new Set([...holding, ...running].map((id) => taskOf(id)?.area).filter(Boolean));
    for (const task of s.tasks) {
      if (done.has(task.id) || holding.has(task.id) || running.has(task.id)) continue;
      if (!task.dependsOn.every((id) => done.has(id))) continue;
      if (task.area && busy.has(task.area)) continue;
      if (attempts(task) >= caps.attempts) {
        planChange(task, `Task ${task.id} ended without a merged pull request in ${attempts(task)} attempts at plan version ${task.planVersion}.`);
        break;
      }
      if (!dispatch('run', task, task.planVersion, plan.taskBranch(s.slug, task))) break;
      if (task.area) busy.add(task.area);
    }
  }

  // 4. The sprint ends when every task is done.
  if (s.tasks.every((t) => done.has(t.id))) {
    const tasks = s.merged.filter((p) => readBranch(p.head));
    actions.push({
      kind: 'complete',
      manualTests: tasks.flatMap((p) => manualTests(p.body).map((line) => `${line} (#${p.number})`)),
      minor: s.merged.some((p) => p.labels.includes('minor')),
      since: s.startSha,
    });
  }
}

// ---------------------------------------------------------------------------
// GitHub and git.

function github(token, repo) {
  async function call(method, path, body) {
    const url = path === 'graphql' ? 'https://api.github.com/graphql' : `https://api.github.com/repos/${repo}/${path}`;
    const res = await fetch(url, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'content-type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new plan.CannotRun(`${method} ${path} returned ${res.status}: ${text}`);
    const json = text ? JSON.parse(text) : null;
    if (json && json.errors) throw new plan.CannotRun(`${method} ${path}: ${JSON.stringify(json.errors)}`);
    return json;
  }
  return {
    get: (path) => call('GET', path),
    post: (path, body) => call('POST', path, body),
    patch: (path, body) => call('PATCH', path, body),
    put: (path, body) => call('PUT', path, body),
    delete: (path) => call('DELETE', path),
  };
}

function fullPage(items, what) {
  if (items.length >= PAGE) throw new PageFull(`${PAGE} or more ${what}: the pass may not see them all`);
  return items;
}

async function listIssues(gh, label, state) {
  const items = await gh.get(`issues?labels=${label}&state=${state}&per_page=${PAGE}`);
  return fullPage(items, `${state} issues labeled ${label}`).filter((i) => !i.pull_request);
}

async function activeSprints(gh, rev) {
  const folders = plan.readSprintFolders(rev);
  if (!folders.length) return [];
  const complete = new Set((await listIssues(gh, LABELS.complete, 'all')).map((i) => i.title));
  return folders.filter((f) => !complete.has(completeTitle(f.slug)));
}

async function mergedSince(gh, since) {
  const merged = [];
  for (let page = 1; page <= CLOSED_PAGES; page += 1) {
    const pulls = await gh.get(`pulls?state=closed&sort=updated&direction=desc&per_page=${PAGE}&page=${page}`);
    for (const p of pulls) {
      if (p.merged_at && Date.parse(p.merged_at) >= since) {
        merged.push({ number: p.number, head: p.head.ref, body: p.body, labels: p.labels.map((l) => l.name) });
      }
    }
    // A merge updates a pull request, so one updated before the start
    // merged before it, and so did every pull request after it.
    if (pulls.length < PAGE || Date.parse(pulls[pulls.length - 1].updated_at) < since) return merged;
  }
  throw new PageFull(`more than ${CLOSED_PAGES * PAGE} pull requests closed since the sprint started`);
}

async function readOpen(gh, slug, ids) {
  const open = [];
  for (const p of fullPage(await gh.get(`pulls?state=open&per_page=${PAGE}`), 'open pull requests')) {
    const head = p.head.ref;
    if (!plan.readTaskBranch(head, slug, ids)) {
      open.push({ number: p.number, head });
      continue;
    }
    const detail = await gh.get(`pulls/${p.number}`);
    const checks = await gh.get(`commits/${detail.head.sha}/check-runs?per_page=${PAGE}`);
    open.push({
      number: p.number,
      head,
      nodeId: detail.node_id,
      draft: detail.draft,
      autoMerge: Boolean(detail.auto_merge),
      mergeableState: detail.mergeable_state,
      failed: fullPage(checks.check_runs, 'check runs on one commit').some((c) => ['failure', 'timed_out'].includes(c.conclusion)),
    });
  }
  return open;
}

async function readState(gh, slug, files) {
  const parsed = plan.parseSprint(files, plan.prefixesAt('HEAD'));
  const [startSha, startDate] = plan.git(['log', '--diff-filter=A', '-1', '--format=%H %cI', 'HEAD', '--', `${plan.ROOT}${slug}/sprint.md`]).trim().split(' ');
  const startTime = Date.parse(startDate);
  const ids = new Set(parsed.tasks.map((t) => t.id));
  const halts = await listIssues(gh, LABELS.halt, 'all');
  const resumed = halts
    .filter((i) => i.state === 'closed' && i.title === haltTitle(slug))
    .map((i) => Date.parse(i.closed_at));
  const created = encodeURIComponent(`>=${new Date(startTime).toISOString()}`);
  const runs = await gh.get(`actions/workflows/${SESSION_WORKFLOW}/runs?created=${created}&per_page=${PAGE}`);
  return {
    slug,
    planVersion: parsed.planVersion,
    tasks: parsed.tasks,
    errors: parsed.errors,
    startSha,
    budgetStart: Math.max(startTime, ...resumed),
    haltOpen: halts.some((i) => i.state === 'open'),
    planChangeOpen: (await listIssues(gh, LABELS.planChange, 'open')).length > 0,
    merged: await mergedSince(gh, startTime),
    open: await readOpen(gh, slug, ids),
    runs: fullPage(runs.workflow_runs, 'session runs').flatMap((r) => {
      const run = parseRunTitle(r.display_title, slug);
      return run ? [{ ...run, active: r.status !== 'completed', created: Date.parse(r.created_at) }] : [];
    }),
    branches: plan.git(['ls-remote', '--heads', 'origin']).split('\n').filter(Boolean)
      .map((line) => line.split('\t')[1].replace(/^refs\/heads\//, '')),
  };
}

async function act(gh, s, actions) {
  for (const a of actions) {
    console.log(JSON.stringify(a));
    if (a.kind === 'halt') {
      await gh.post('issues', { title: haltTitle(s.slug), body: a.reason, labels: [LABELS.halt] });
    } else if (a.kind === 'dispatch') {
      await gh.post(`actions/workflows/${SESSION_WORKFLOW}/dispatches`, {
        ref: 'main',
        inputs: { sprint: s.slug, mode: a.mode, task: a.task, plan_version: String(a.planVersion), branch: a.branch },
      });
    } else if (a.kind === 'close') {
      await gh.post(`issues/${a.number}/comments`, { body: a.comment });
      await gh.patch(`pulls/${a.number}`, { state: 'closed' });
      await gh.delete(`git/refs/heads/${a.branch}`);
    } else if (a.kind === 'delete-branch') {
      await gh.delete(`git/refs/heads/${a.branch}`);
    } else if (a.kind === 'update') {
      await gh.put(`pulls/${a.number}/update-branch`, {});
    } else if (a.kind === 'auto-merge') {
      // REST has no call that turns on auto-merge.
      await gh.post('graphql', {
        query: 'mutation($id: ID!) { enablePullRequestAutoMerge(input: {pullRequestId: $id, mergeMethod: SQUASH}) { clientMutationId } }',
        variables: { id: a.nodeId },
      });
    } else if (a.kind === 'plan-change') {
      await gh.post('issues', { title: a.title, body: a.body, labels: [LABELS.planChange] });
    } else if (a.kind === 'complete') {
      const tests = a.manualTests.length ? a.manualTests.join('\n') : 'None.';
      await gh.post('issues', { title: completeTitle(s.slug), body: `## Manual tests\n\n${tests}\n`, labels: [LABELS.complete] });
      await gh.post(`actions/workflows/${BUMP_WORKFLOW}/dispatches`, {
        ref: 'main',
        inputs: { sprint: s.slug, since: a.since, minor: String(a.minor) },
      });
    }
  }
}

async function pass(gh) {
  const active = await activeSprints(gh, 'HEAD');
  if (!active.length) return 0;
  const slug = active[0].slug;
  let actions;
  try {
    if (active.length > 1) throw new Halt(`More than one sprint is active: ${active.map((f) => f.slug).join(', ')}.`);
    actions = decide(await readState(gh, slug, active[0].files));
  } catch (err) {
    if (!(err instanceof Halt || err instanceof PageFull)) throw err;
    const halts = await listIssues(gh, LABELS.halt, 'open');
    actions = halts.length ? [] : [{ kind: 'halt', reason: err.message }];
  }
  await act(gh, { slug }, actions);
  return 0;
}

async function checkNewSprint(gh, base, head) {
  const mergeBase = plan.git(['merge-base', base, head]).trim();
  const before = new Set(plan.readSprintFolders(mergeBase).map((f) => f.slug));
  const added = plan.readSprintFolders(head).map((f) => f.slug).filter((slug) => !before.has(slug));
  if (!added.length) return 0;
  if (added.length > 1) {
    console.error(`This pull request adds ${added.length} sprint folders: ${added.join(', ')}. One sprint runs at a time.`);
    return 1;
  }
  const active = await activeSprints(gh, base);
  if (!active.length) return 0;
  console.error(`This pull request adds sprint ${added[0]} while sprint ${active[0].slug} is active. One sprint runs at a time.`);
  return 1;
}

async function main(argv) {
  const { GH_TOKEN, GITHUB_REPOSITORY } = process.env;
  if (!GH_TOKEN || !GITHUB_REPOSITORY) throw new plan.CannotRun('GH_TOKEN and GITHUB_REPOSITORY must be set');
  const gh = github(GH_TOKEN, GITHUB_REPOSITORY);
  if (!argv.length) return pass(gh);
  if (argv.length === 1 && argv[0] === '--active') {
    for (const f of await activeSprints(gh, 'HEAD')) console.log(f.slug);
    return 0;
  }
  if (argv.length === 3 && argv[0] === '--new-sprint') return checkNewSprint(gh, argv[1], argv[2]);
  throw new plan.CannotRun('usage: sprint-controller.js [--active | --new-sprint BASE HEAD]');
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  }, (err) => {
    // Exit 1 means the one-active-sprint check failed, so any other failure exits 2.
    console.error(err instanceof plan.CannotRun ? err.message : err.stack);
    process.exitCode = 2;
  });
}

module.exports = { decide, act, checkNewSprint, manualTests, parseRunTitle, mergedSince, PageFull, CAPS };
