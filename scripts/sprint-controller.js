#!/usr/bin/env node
/**
 * The sprint controller reads the active sprint's state from git and GitHub
 * and acts on it. It holds no model and stores no state: each pass reads the
 * whole state again, so a pass that GitHub drops from its queue loses nothing.
 * docs/sprint-plans/autonomous-sprints.md holds the design; sprint-plan.js
 * defines the sprint folder format and the branch names.
 *
 * State, derived on each pass:
 *   active sprint   a sprint folder on main with no sprint-complete issue;
 *                   active at a time when it started before that time and
 *                   its sprint-complete issue, if any, opened after it
 *   sprint start    the commit on main that added the folder's sprint.md
 *   task done       a pull request from one of the task's branches in this
 *                   repository merged, or the task has a no-change result at
 *                   its plan version; a pull request from a fork never
 *                   counts
 *   no-change result
 *                   a comment on the plan's pull request, by the sprint
 *                   App's account, whose first line is
 *                   `No change: <task> v<plan version>`; the publish job
 *                   posts it for a run session that found the task's goal
 *                   already met on main and made no commit
 *   task running    a session run for the task that has not completed
 *   dead branch     a task branch with no open pull request and no running
 *                   session; the pass deletes it
 *   task ready      not done, no open pull request, not running, every
 *                   dependency done
 *   attempts        run and retry sessions for the task at its plan version
 *                   since the sprint started or its `Sprint halted: <slug>`
 *                   issue last closed
 *   replan pending  an open plan-change issue; a replan starts unless one
 *                   runs, has an open pull request, or merged for the next
 *                   plan version
 *   halted          an open sprint-halt issue
 *   usage-limit halt
 *                   a `Sprint halted: <slug>` issue the sprint App opened
 *                   holding Claude's usage limit message; when the message
 *                   starts with the 5-hour limit and holds a reset time the
 *                   pass can read, a pass after the reset closes it, unless
 *                   the issue holds a comment or CAPS.resumes such halts of
 *                   the sprint already closed
 *   published       a session run that concluded success; the comment on
 *                   the session workflow's last step holds when a run does
 *   stalled         the last CAPS.stalled finished sessions, of the sprint
 *                   or of one agent, since the last `Sprint halted: <slug>`
 *                   issue closed published nothing; the pass halts instead
 *                   of starting another session, and a person closes that
 *                   halt once the cause, such as an expired Claude sign-in
 *                   or an empty DeepInfra balance, is fixed
 *   dashboard       the issue titled `Sprint dashboard: <slug>`, if any
 *   agent           what runs a session, among the agents the agent table
 *                   lists for the session's kind of work: for a task, each
 *                   in turn, by the task's place in the sprint's tasks in
 *                   id order, so each of a task's sessions runs on the same
 *                   agent until a replan adds or removes a task before it
 *   agent table     AGENT_TABLE: for each agent and kind of work, the LLM,
 *                   provider, and effort of its sessions; the session
 *                   workflow and the dashboard both read it
 *
 * Each pass also rewrites the sprint dashboard: an issue titled
 * `Sprint dashboard: <slug>`, labeled `sprint-dashboard`, that holds the
 * sprint's dependency graph with each task's state after the pass, each task's
 * name as a link to its task file, and under each started task's name the
 * whole minutes from its first session to its end (its pull request's merge,
 * or its no-change result) or, while it is not done, to the pass, its
 * sessions since the last `Sprint halted: <slug>` issue closed with each
 * one's outcome and the letter of its row of the agent table, and "no
 * change" for a task done by a no-change result. A replan shows on each task
 * whose plan-change issue was open when the replan started; every
 * plan-change issue names its task in its title. Under the graph, a legend
 * holds each row of the agent table beside its letter. The last lines hold
 * the task pull
 * requests, the sprint's session, replan, and resume counts against their
 * caps, the sprint's total elapsed time (to the last task's end once the
 * sprint completes, else to the pass), and the plan's pull request. The
 * first pass after the plan merges opens it, and the pass that completes
 * the sprint closes it. A pass while a halt issue is open, or one that
 * halts, leaves it as it stands.
 *
 * Usage, from a checkout of main with full history, with GH_TOKEN and
 * GITHUB_REPOSITORY set:
 *   sprint-controller.js
 *     One controller pass. SPRINT_APP_SLUG must hold the sprint App's slug,
 *     the account a no-change result or a usage-limit halt must come from.
 *   sprint-controller.js --active [TIME]
 *     Prints the slugs of the sprints active at TIME, an ISO 8601 time, or
 *     now, on one line.
 *   sprint-controller.js --new-sprint BASE HEAD
 *     The one-active-sprint check: fails when HEAD adds two sprint folders,
 *     or adds one while a sprint is active at BASE.
 *   sprint-controller.js --usage-limit SLUG OUT
 *     Opens a halt issue for sprint SLUG holding Claude's usage limit
 *     message from usage-limit.txt in OUT, a sprint session's output
 *     folder, unless a halt issue is open. The issue's text says whether
 *     the sprint controller closes it after the reset.
 *   sprint-controller.js --plan-change SLUG TASK SUMMARY BODY
 *     Opens a plan-change issue about TASK of sprint SLUG, titled with
 *     SUMMARY after the task, holding BODY.
 *   sprint-controller.js --no-change SLUG TASK PLAN_VERSION MODE OUT
 *     Posts the no-change result of TASK at PLAN_VERSION on the pull request
 *     of sprint SLUG's plan, with the text of no-change.md in OUT, a sprint
 *     session's output folder, below its first line, and prints one line
 *     when it posts. Posts and prints nothing unless MODE is run and OUT
 *     holds no-change.md, no work.bundle, and no plan-change.md.
 *   sprint-controller.js --session-line MODE MAX_TURNS OUT
 *     Prints the line the publish job posts on a session's pull request:
 *     the session's mode, its turns against MAX_TURNS, its duration, and
 *     the models and effort it ran on, from session-stats.json in OUT.
 *     Prints nothing when that file holds no turn count and duration.
 *   sprint-controller.js --agent-table MODE AGENT
 *     Prints the LLM, provider, and effort the agent table holds for a
 *     session in MODE on AGENT, one NAME=value line each, for the session
 *     workflow. Needs no GH_TOKEN.
 * Exits 0 on success, 1 when the one-active-sprint check fails, and 2 when
 * it cannot run.
 * Node standard library only.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const plan = require('./sprint-plan.js');

const LABELS = { halt: 'sprint-halt', planChange: 'plan-change', complete: 'sprint-complete', dashboard: 'sprint-dashboard' };
const SESSION_WORKFLOW = 'sprint-session.yml';
const BUMP_WORKFLOW = 'bump-version.yml';
const MODES = ['run', 'retry', 'conflict', 'replan'];

// The agent table: one row per agent and kind of work, planning for a replan
// and coding for every other mode. The session workflow reads a session's
// LLM, provider, and effort from its row, and the sprint dashboard shows each
// row under the letter of its place here, so a new row goes last. llm is the
// name the agent's command takes; for opencode, opencode.json defines it
// under the provider. Claude Code's command-line help, read on 2026-12-11,
// takes the alias opus for the newest Opus model and lists the effort values
// low, medium, high, xhigh, and max. DeepInfra's reasoning documentation
// lists high among its effort values.
const AGENT_TABLE = [
  { agent: 'claude', name: 'Claude Code', work: 'coding', llm: 'opus', provider: 'anthropic', effort: 'medium' },
  { agent: 'claude', name: 'Claude Code', work: 'planning', llm: 'opus', provider: 'anthropic', effort: 'high' },
  { agent: 'opencode', name: 'opencode', work: 'coding', llm: 'deepseek-ai/DeepSeek-V4.1-Flash-1017', provider: 'deepinfra', effort: 'high' },
];
const AGENTS = [...new Set(AGENT_TABLE.map((row) => row.agent))];
const workOf = (mode) => (mode === 'replan' ? 'planning' : 'coding');
const rowIndex = (mode, agent) => AGENT_TABLE.findIndex((row) => row.agent === agent && row.work === workOf(mode));
const rowLetter = (index) => String.fromCharCode(65 + index);

function agentOf(tasks, mode, taskId) {
  const agents = AGENT_TABLE.filter((row) => row.work === workOf(mode)).map((row) => row.agent);
  const ids = tasks.map((t) => t.id).sort();
  return agents[Math.max(0, ids.indexOf(taskId)) % agents.length];
}

function agentTableLines(mode, agent) {
  const row = MODES.includes(mode) ? AGENT_TABLE[rowIndex(mode, agent)] : undefined;
  if (!row) throw new plan.CannotRun(`the agent table holds no row for a session in ${mode} mode on ${agent}`);
  return [`LLM=${row.llm}`, `PROVIDER=${row.provider}`, `EFFORT=${row.effort}`];
}

// The design document's guardrail table holds the reason for each value but
// resumes and stalled. The turn cap and the session wall time sit in the
// session workflow.
// resumes, the 5-hour usage-limit halts one sprint closes by itself
// (estimate): a sprint that hits the 5-hour limit three times has run for 15
// hours or more, so a person checks the spend; the cap also stops a loop when
// a reset time reads too early. And stalled, the finished sessions in a row,
// of the sprint or of one agent, that publish nothing before the pass halts
// (estimate): a session that cannot meet its task publishes a plan-change
// issue, so three that publish nothing point at a cause outside the plan;
// the halt costs two sessions more than a halt at the first such failure.
const CAPS = { perPass: 4, sessionsPerTask: 3, attempts: 3, replans: 3, resumes: 3, stalled: 3 };

// GitHub's largest page, and the most pages one list is read to. 10 pages
// holds 1,000 items, far above the pull requests, issues, or session runs
// one sprint of a few dozen tasks makes (estimate). At the cap the pass may
// not see the whole state, so it halts.
const PAGE = 100;
const MAX_PAGES = 10;

class PageFull extends Error {}
class Halt extends Error {}

const completeTitle = (slug) => `Sprint complete: ${slug}`;
const haltTitle = (slug) => `Sprint halted: ${slug}`;
const dashboardTitle = (slug) => `Sprint dashboard: ${slug}`;
const planChangeTitle = (slug, task) => `Plan change: ${slug}/${task}`;

// The action that opens a plan-change issue about task, its title ending
// with summary when given.
const planChangeAction = (slug, task, summary, body) => ({
  kind: 'plan-change', title: summary ? `${planChangeTitle(slug, task)}: ${summary}` : planChangeTitle(slug, task), body,
});

// The task a plan-change issue's title names for sprint slug, or null.
function planChangeTask(title, slug) {
  const lead = planChangeTitle(slug, '');
  if (!(title || '').startsWith(lead)) return null;
  const id = title.slice(lead.length).split(/[: ]/)[0];
  return plan.ID.test(id) ? id : null;
}

// Whether the sprint App's account wrote a comment or an issue. The publish
// job and the sprint controller write with the App's token, and anyone who
// can comment could write the same text.
const byApp = (user, appSlug) => Boolean(user) && user.login === `${appSlug}[bot]`;

// The first line of a no-change result, written and read here alone.
const noChangeLine = (task, planVersion) => `No change: ${task} v${planVersion}`;
function parseNoChange(body) {
  const match = /^No change: (\S+) v([1-9][0-9]*)$/.exec((body || '').split(/\r?\n/)[0]);
  return match ? { task: match[1], planVersion: Number(match[2]) } : null;
}

const HOUR = 60 * 60000;

// Claude Code's 5-hour usage limit message, which writes the reset as a clock
// time. A monthly spend limit's message also names a 5-hour reset, but that
// reset does not lift the monthly limit, so the message must start with the
// 5-hour limit.
const FIVE_HOUR_LIMIT = /(?:^|: )You.ve hit your 5-hour limit · resets (1[0-2]|[1-9])(?::([0-5][0-9]))?([ap]m) \(UTC\)/;

// The reset time in a 5-hour usage limit message, or null. The reset falls
// within 5 hours after the session stopped, and the session stopped before
// the issue opened, so the reset is the first time at that clock time later
// than 5 hours before the issue opened: a reset that passed while the publish
// job ran reads as passed, not as the next day.
function fiveHourReset(body, openedAt) {
  const match = FIVE_HOUR_LIMIT.exec(body || '');
  if (!match) return null;
  const after = openedAt - 5 * HOUR;
  const day = new Date(after);
  const hour = (Number(match[1]) % 12) + (match[3] === 'pm' ? 12 : 0);
  const reset = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, Number(match[2] || 0));
  return reset > after ? reset : reset + 24 * HOUR;
}

// The reset time of a usage-limit halt, or null for any other halt issue. A
// person's halt issue stays open for a person, whatever its text.
const haltReset = (issue, slug) => (issue.app && issue.title === haltTitle(slug) ? fiveHourReset(issue.body, issue.created) : null);

// The message can end with its own period.
function usageLimitBody(message, caps = CAPS) {
  const body = `A sprint session stopped on the Claude usage limit: ${message.replace(/\.$/, '')}.`;
  if (!FIVE_HOUR_LIMIT.test(message)) return `${body} Close this issue after the limit lifts.`;
  return `${body} The sprint controller closes this issue at its first pass after the reset, unless ${caps.resumes} halts of this sprint for the 5-hour limit already closed or this issue holds a comment; then close it after the reset.`;
}

// The halt body for the usage-limit.txt that the detection step of the
// session workflow writes to OUT, a session's output folder. The message is
// cut at 200 characters, so a session's output cannot fill the halt issue
// (estimate: a limit message fits in one line).
const readUsageLimit = (out) => usageLimitBody(fs.readFileSync(path.join(out, 'usage-limit.txt'), 'utf8').slice(0, 200).trim());

// Each task state's fill on the sprint dashboard. A task waiting on a
// dependency keeps Mermaid's own fill. GitHub draws a node's link in its
// own link blue, #0969da, whatever color the label's style sets, so each
// fill is pale enough for that blue to read on it.
const DASHBOARD_FILLS = {
  done: 'fill:#dafbe1,stroke:#1a7f37,color:#1f2328',
  progress: 'fill:#fff8c5,stroke:#9a6700,color:#1f2328',
  ready: 'fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328',
};

function elapsedText(ms) {
  const minutes = Math.floor(ms / 60000);
  const unit = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return minutes >= 60 ? `${unit(Math.floor(minutes / 60), 'hour')} ${unit(minutes % 60, 'minute')}` : unit(minutes, 'minute');
}

// The sprint session workflow writes session-stats.json from the session's
// runner, which runs any command, so only a known mode, an integer turn
// count, a duration, one subtype value, model names in MODEL_NAME that do
// not read as a web address, and one EFFORTS value reach the line. Each name
// sits in a code span, where GitHub links no issue reference such as GH-7.
// At most MAX_MODELS names show: a session runs on its main model and on few
// others for subagents (estimate), and the cap bounds the line. A session
// under a minute shows 1 minute. Null when the stats hold no turn count and
// duration.
const MODEL_NAME = /^(?![Ww][Ww][Ww]\.)(?!.*:\/\/)[A-Za-z0-9._/:-]{1,100}$/;
const MAX_MODELS = 5;
const EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
function sessionLine(stats, mode, maxTurns) {
  const valid = stats && Number.isInteger(stats.num_turns) && Number.isFinite(stats.duration_ms) && stats.duration_ms >= 0;
  if (!valid || !MODES.includes(mode)) return null;
  const models = (Array.isArray(stats.models) ? stats.models : [])
    .filter((m) => typeof m === 'string' && MODEL_NAME.test(m)).slice(0, MAX_MODELS).map((m) => `\`${m}\``);
  const effort = EFFORTS.includes(stats.effort) ? ` at ${stats.effort} effort` : '';
  const ran = models.length ? `, on ${models.join(', ')}${effort}` : '';
  const capped = stats.subtype === 'error_max_turns' ? ', stopped at the turn cap' : '';
  return `Sprint session in ${mode} mode: ${stats.num_turns} of ${maxTurns} turns, ${elapsedText(Math.max(stats.duration_ms, 60000))}${ran}${capped}.`;
}

function readSessionStats(out) {
  try {
    return JSON.parse(fs.readFileSync(path.join(out, 'session-stats.json'), 'utf8'));
  } catch {
    return null;
  }
}

const OUTCOME_MARKS = { published: '✅', none: '❌', running: '…' };

// facts.tasks maps a task id to { elapsedMs, sessions, pull, noChange }, the
// facts the header comment lists under each task's name, with sessions in
// start order, each a mode, an OUTCOME_MARKS key, and the letter of its row
// of the agent table. Each is null, empty, or
// false when the task has none. facts.limits holds [count, cap] pairs for sessions, replans, and
// resumes. facts.planPull is the plan's pull request number or null, and
// facts.elapsedMs the sprint's time so far.
// A label sits inside double quotes in the Mermaid text, so its HTML
// attributes take single quotes. An issue sits outside the repository's
// files, so a link holds the full address. GitHub draws the link in its own
// blue; the comment on DASHBOARD_FILLS holds what that asks of the fills.
function dashboardBody(repo, slug, tasks, states, facts) {
  const ofCap = ([count, cap]) => `${count} of ${cap}`;
  const sessionsText = (sessions) => {
    const groups = [];
    for (const r of sessions) {
      const text = `${r.mode} ${OUTCOME_MARKS[r.outcome]}`;
      const last = groups[groups.length - 1];
      if (last && last.text === text && last.letter === r.letter) last.count += 1;
      else groups.push({ text, letter: r.letter, count: 1 });
    }
    return groups.map((g) => `${g.text}${g.count > 1 ? ` x ${g.count}` : ''} (${g.letter})`).join(', ');
  };
  const labels = new Map(tasks.map((t) => {
    const f = facts.tasks.get(t.id);
    const name = `<a style='text-decoration:underline' href='https://github.com/${repo}/blob/main/${plan.ROOT}${slug}/tasks/${t.id}.md'>${t.id}</a>`;
    if (f.elapsedMs === null) return [t.id, name];
    const lines = [
      `${elapsedText(f.elapsedMs)}${states.get(t.id) === 'done' ? '.' : ' ...'}`,
      ...(f.sessions.length ? [`sessions: ${sessionsText(f.sessions)}`] : []),
      ...(f.noChange ? ['no change'] : []),
    ];
    return [t.id, `<div style='text-align:center'>${name}</div><div style='text-align:left;font-size:10px'>${lines.join('<br/>')}</div>`];
  }));
  const pulls = tasks.filter((t) => facts.tasks.get(t.id).pull !== null).map((t) => `- ${t.id}: #${facts.tasks.get(t.id).pull}`);
  return [
    `The sprint controller rewrites this issue after each pass. The plan is in \`${plan.ROOT}${slug}/\`.`,
    '',
    plan.dependencyGraph(tasks, DASHBOARD_FILLS, states, labels),
    '',
    '- Green: merged, or done with no change.',
    '- Amber: a sprint session is running, or a pull request is open.',
    '- Blue border: every dependency done; the task has not started.',
    '- No fill: waiting on a dependency.',
    '',
    `A task shows the whole minutes from its first session to the merge of its pull request or its no-change result, or to this pass, marked "...", while it is not done. Under it, each session since the last "${haltTitle(slug)}" issue closed, in start order: its mode, then ✅ when it published a commit, a no-change result, or a plan change, ❌ when it published none of these, or … while it runs, then the letter of what ran it. Sessions in a row that match show once, with their count. A replan shows on each task whose plan-change issue was open when the replan started. Session counts start again when a "${haltTitle(slug)}" issue closes; the count of closed usage-limit halts runs from the sprint start.`,
    '',
    'What ran a session, by its letter:',
    ...AGENT_TABLE.map((row, i) => `- ${rowLetter(i)}: ${row.name}, ${row.llm} (${row.provider}), ${row.effort} effort`),
    '',
    ...(pulls.length ? ['Task pull requests:', ...pulls, ''] : []),
    `Sprint sessions: ${ofCap(facts.limits.sessions)} in run, retry, or conflict mode; ${ofCap(facts.limits.replans)} in replan mode. Halts for the 5-hour usage limit closed: ${ofCap(facts.limits.resumes)}.`,
    `Total elapsed: ${elapsedText(facts.elapsedMs)}.`,
    ...(facts.planPull === null ? [] : [`Plan pull request: #${facts.planPull}.`]),
    '',
  ].join('\n');
}

// Reads the run-name the session workflow gives each run. A replan run
// carries `-` for its task. A run-name with no agent comes from a run started
// before the workflow took an agent, when every session ran on Claude Code.
// The agent is read from the run, not from agentOf: a replan that adds or
// removes a task changes agentOf's answer for the tasks after it. A run whose
// mode and agent have no row in the agent table is no session: the workflow
// stops it before it starts one.
function parseRunTitle(title, slug) {
  const match = /^sprint (\S+) (\S+) (\S+) v([1-9][0-9]*)(?: (\S+))?$/.exec(title);
  const agent = match && (match[5] || AGENTS[0]);
  if (!match || match[1] !== slug || !MODES.includes(match[2]) || rowIndex(match[2], agent) < 0) return null;
  return { mode: match[2], task: match[3], planVersion: Number(match[4]), agent };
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
  if (s.halts.length) {
    // A comment on the issue stands for a person: a person who comments, or
    // who reopens a halt the controller closed with its comment, keeps it.
    let resumes = s.resumes;
    for (const issue of s.halts) {
      const reset = haltReset(issue, s.slug);
      if (reset === null || issue.comments > 0 || s.now < reset || resumes >= caps.resumes) continue;
      resumes += 1;
      const at = new Date(reset).toISOString().slice(0, 16).replace('T', ' ');
      actions.push({ kind: 'resume', number: issue.number, comment: `The 5-hour usage limit reset at ${at} UTC, so the sprint controller closes this issue and the sprint resumes.` });
    }
    return;
  }
  if (s.errors.length) {
    throw new Halt(`The sprint folder on main does not parse:\n${s.errors.map((e) => `- ${e}`).join('\n')}`);
  }
  const ids = new Set(s.tasks.map((t) => t.id));
  const readBranch = (name) => plan.readTaskBranch(name, s.slug, ids);
  const taskOf = (id) => s.tasks.find((t) => t.id === id);
  // How each done task ended: its latest merged pull request, else its first
  // no-change result at its plan version. A result at an older plan version
  // does not count: a replan changed the task after it.
  const ended = new Map();
  for (const p of [...s.merged].sort((a, b) => a.mergedAt - b.mergedAt)) {
    const branch = readBranch(p.head);
    if (branch) ended.set(branch.id, { at: p.mergedAt, pull: p.number, noChange: false });
  }
  for (const c of s.noChange) {
    if (taskOf(c.task)?.planVersion === c.planVersion && !ended.has(c.task)) ended.set(c.task, { at: c.created, pull: null, noChange: true });
  }
  const done = new Set(ended.keys());
  const running = new Set(s.runs.filter((r) => r.active && r.mode !== 'replan').map((r) => r.task));
  const counted = s.runs.filter((r) => r.created >= s.budgetStart);
  const sessionsListed = counted.filter((r) => r.mode !== 'replan').length;
  let sessions = sessionsListed;
  const sessionCap = caps.sessionsPerTask * s.tasks.length;
  const replans = counted.filter((r) => r.mode === 'replan').length;
  const runsOf = (task, mode, runs = s.runs) => runs.filter((r) => r.task === task.id && r.planVersion === task.planVersion && r.mode === mode).length;
  const dependenciesDone = (task) => task.dependsOn.every((id) => done.has(id));
  const attempts = (task) => runsOf(task, 'run', counted) + runsOf(task, 'retry', counted);
  let dispatched = 0;
  let replanPending = s.planChanges.some((i) => i.closed === null);
  const outcome = (r) => (r.active ? 'running' : (r.published ? 'published' : 'none'));
  const byStart = (a, b) => a.created - b.created;
  // Per agent as well as for the sprint: sessions on the other agent that
  // publish would otherwise hide a cause that stops one agent alone, such as
  // an empty DeepInfra balance.
  const finished = counted.filter((r) => outcome(r) !== 'running').sort(byStart);
  const lastFinished = [...AGENTS.map((agent) => finished.filter((r) => r.agent === agent)), finished]
    .map((runs) => runs.slice(-caps.stalled))
    .find((runs) => runs.length === caps.stalled && runs.every((r) => outcome(r) === 'none'));

  function dispatch(mode, task, planVersion, branch) {
    if (dispatched >= caps.perPass) return false;
    haltIfStalled();
    if (mode !== 'replan' && sessions >= sessionCap) {
      throw new Halt(`Sprint sessions in run, retry, or conflict mode: ${sessions}, the cap for ${s.tasks.length} tasks. Close this issue to allow ${sessionCap} more.`);
    }
    const id = task ? task.id : '';
    actions.push({ kind: 'dispatch', mode, task: id, agent: agentOf(s.tasks, mode, id), planVersion, branch });
    dispatched += 1;
    if (mode !== 'replan') sessions += 1;
    return true;
  }

  // Runs before a session starts, before a plan-change issue opens, and
  // before a pull request closes for a failure: sessions that published
  // nothing say nothing about the plan or the pull request.
  function haltIfStalled() {
    if (!lastFinished) return;
    const list = lastFinished.map((r) => `- ${r.mode === 'replan' ? 'replan' : `${r.mode} ${r.task}`}: ${r.url}`).join('\n');
    const [on, onThat] = lastFinished.every((r) => r.agent === lastFinished[0].agent) ? [` on ${lastFinished[0].agent}`, ' on that agent'] : ['', ''];
    throw new Halt(`The last ${caps.stalled} sprint sessions${on} published nothing, so a cause outside the plan, such as an expired Claude sign-in or an empty DeepInfra balance, may stop every session${onThat}:\n${list}\n\nClose this issue once the cause is fixed.`);
  }

  function planChange(task, reason) {
    haltIfStalled();
    actions.push(planChangeAction(s.slug, task.id, null, reason));
    replanPending = true;
  }

  const close = (pull, comment) => actions.push({ kind: 'close', number: pull.number, branch: pull.head, comment });
  const closeFailed = (pull, comment) => {
    haltIfStalled();
    close(pull, comment);
  };

  // Moves a pull request with nothing wrong toward its merge. Auto-merge
  // does not update a branch that falls behind main, and GitHub's
  // documentation offers auto-merge only on a pull request that cannot merge
  // yet, so one that can merge now merges directly.
  function advance(pull) {
    if (pull.draft) return;
    if (pull.mergeableState === 'behind') actions.push({ kind: 'update', number: pull.number });
    else if (pull.autoMerge) return;
    else if (['clean', 'unstable'].includes(pull.mergeableState)) actions.push({ kind: 'merge', number: pull.number });
    else if (pull.mergeableState === 'blocked') actions.push({ kind: 'auto-merge', number: pull.number, nodeId: pull.nodeId });
  }

  // 1. A replan answers every open plan-change issue at once. A replan pull
  // request that fails or conflicts closes, and a new replan runs. GitHub
  // closes the issues a replan answers about a second after it merges, so a
  // pass that reads main before the merge can still see them open; a merged
  // replan for the next plan version then holds the answer, and the pass
  // starts no task either.
  const replanBranch = plan.replanBranch(s.slug, s.planVersion + 1);
  const replanMerged = s.merged.some((p) => p.head === replanBranch);
  const replanRunning = s.runs.some((r) => r.active && r.mode === 'replan');
  let replanOpen = false;
  for (const pull of s.open.filter((p) => plan.readReplanBranch(p.head, s.slug) !== null)) {
    if (pull.head !== replanBranch) close(pull, `Built from an older sprint plan version than ${s.planVersion}.`);
    else if (replanRunning) replanOpen = true;
    else if (pull.failed || pull.mergeableState === 'dirty') closeFailed(pull, 'A check failed or the replan conflicts with main, so a new replan runs.');
    else {
      replanOpen = true;
      advance(pull);
    }
  }
  if (replanPending && !replanRunning && !replanOpen && !replanMerged) {
    haltIfStalled();
    if (replans >= caps.replans) {
      throw new Halt(`Sprint sessions in replan mode: ${replans}, the cap. Close this issue to allow ${caps.replans} more.`);
    }
    dispatch('replan', null, s.planVersion + 1, replanBranch);
  }

  // 2. Open task pull requests. A conflict or retry session that published
  // nothing did not work on the pull request, so it runs again; the stalled
  // test bounds the repeats.
  const publishedRuns = s.runs.filter((r) => r.published);
  const holding = new Set();
  for (const pull of s.open) {
    const branch = readBranch(pull.head);
    if (!branch || done.has(branch.id)) continue;
    const task = taskOf(branch.id);
    if (branch.planVersion !== task.planVersion) {
      close(pull, `Built from plan version ${branch.planVersion}; the task file now carries ${task.planVersion}, so the task runs again.`);
      continue;
    }
    holding.add(task.id);
    if (running.has(task.id)) continue;
    if (pull.mergeableState === 'dirty') {
      // A task closed here runs again in step 3, unless it reached its
      // attempt cap, where step 3 opens a plan-change issue.
      if (runsOf(task, 'conflict', publishedRuns) === 0) {
        dispatch('conflict', task, task.planVersion, pull.head);
      } else {
        closeFailed(pull, 'Conflicts with main after a conflict session, so the task runs again from main.');
        holding.delete(task.id);
      }
    } else if (pull.failed) {
      const retried = publishedRuns.some((r) => r.task === task.id && r.mode === 'retry' && r.created >= pull.created);
      if (!retried) {
        dispatch('retry', task, task.planVersion, pull.head);
      } else {
        closeFailed(pull, 'A check failed again after a retry session.');
        holding.delete(task.id);
        planChange(task, `A check on the pull request of task ${task.id} failed again after a retry session. Its pull request was #${pull.number}.`);
      }
    } else {
      advance(pull);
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
    for (const task of s.tasks) {
      if (done.has(task.id) || holding.has(task.id) || running.has(task.id)) continue;
      if (!dependenciesDone(task)) continue;
      if (attempts(task) >= caps.attempts) {
        planChange(task, `Task ${task.id} ended without a merged pull request or a no-change result in ${attempts(task)} attempts at plan version ${task.planVersion}.`);
        break;
      }
      if (!dispatch('run', task, task.planVersion, plan.taskBranch(s.slug, task))) break;
    }
  }

  // 4. The sprint dashboard shows each task's state after this pass, and
  // closes when every task is done. GitHub may store an issue body with CRLF
  // line ends, so the comparison ignores them.
  const started = actions.filter((a) => a.kind === 'dispatch').map((a) => a.task);
  const inProgress = new Set([...holding, ...running, ...started]);
  const stateOf = (t) => {
    if (done.has(t.id)) return 'done';
    if (inProgress.has(t.id)) return 'progress';
    return dependenciesDone(t) ? 'ready' : 'waiting';
  };
  const complete = s.tasks.every((t) => done.has(t.id));
  // A replan answers the plan-change issues open when it starts.
  const answered = (replan, task) => s.planChanges.some((i) => i.task === task.id && i.created <= replan.created && (i.closed === null || i.closed >= replan.created));
  const facts = {
    tasks: new Map(s.tasks.map((t) => {
      const firstStart = Math.min(...s.runs.filter((r) => r.task === t.id).map((r) => r.created));
      const shown = s.runs.filter((r) => r.created >= s.budgetStart && (r.task === t.id || (r.mode === 'replan' && answered(r, t)))).sort(byStart);
      const end = ended.get(t.id);
      const open = s.open.find((p) => readBranch(p.head) && readBranch(p.head).id === t.id);
      return [t.id, {
        elapsedMs: Number.isFinite(firstStart) ? Math.max(0, (end ? end.at : s.now) - firstStart) : null,
        sessions: shown.map((r) => ({ mode: r.mode, outcome: outcome(r), letter: rowLetter(rowIndex(r.mode, r.agent)) })),
        pull: end?.pull ?? open?.number ?? null,
        noChange: Boolean(end?.noChange),
      }];
    })),
    // Counts as of the runs GitHub lists at this pass, like each task's
    // sessions, so a session this pass starts shows at the next pass.
    limits: {
      sessions: [sessionsListed, sessionCap],
      replans: [replans, caps.replans],
      resumes: [s.resumes, caps.resumes],
    },
    planPull: s.planPull,
    elapsedMs: Math.max(0, (complete ? Math.max(...[...ended.values()].map((e) => e.at)) : s.now) - s.startTime),
  };
  const body = dashboardBody(s.repo, s.slug, s.tasks, new Map(s.tasks.map((t) => [t.id, stateOf(t)])), facts);
  const state = complete ? 'closed' : 'open';
  if (!s.dashboard) {
    actions.push({ kind: 'open-dashboard', body, closed: complete });
  } else if ((s.dashboard.body || '').replace(/\r\n/g, '\n') !== body || s.dashboard.state !== state) {
    actions.push({ kind: 'patch-dashboard', number: s.dashboard.number, body, state });
  }

  // 5. The sprint ends when every task is done.
  if (complete) {
    actions.push({
      kind: 'complete',
      manualTests: s.merged.filter((p) => readBranch(p.head)).flatMap((p) => manualTests(p.body).map((line) => `${line} (#${p.number})`)),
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
    repo,
    get: (path) => call('GET', path),
    post: (path, body) => call('POST', path, body),
    patch: (path, body) => call('PATCH', path, body),
    put: (path, body) => call('PUT', path, body),
    delete: (path) => call('DELETE', path),
  };
}

// Reads a list page by page. stop(items) ends the read early once a page
// holds what the caller needs.
async function readPages(gh, path, what, key = null, stop = () => false) {
  const items = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const body = await gh.get(`${path}${path.includes('?') ? '&' : '?'}per_page=${PAGE}&page=${page}`);
    const got = key ? body[key] : body;
    items.push(...got);
    if (got.length < PAGE || stop(got)) return items;
  }
  throw new PageFull(`more than ${MAX_PAGES * PAGE} ${what}: the pass may not see them all`);
}

async function listIssues(gh, label, state, since = null) {
  const after = since === null ? '' : `&since=${new Date(since).toISOString()}`;
  const items = await readPages(gh, `issues?labels=${label}&state=${state}${after}`, `issues labeled ${label}`);
  return items.filter((i) => !i.pull_request);
}

// The number GitHub's squash merge ends a commit's subject with, or null.
function pullOf(subject) {
  const match = /\(#([0-9]+)\)$/.exec(subject);
  return match ? Number(match[1]) : null;
}

function startOf(rev, slug) {
  const [sha, date, ...subject] = plan.git(['log', '--diff-filter=A', '-1', '--format=%H %cI %s', rev, '--', `${plan.ROOT}${slug}/sprint.md`]).trim().split(' ');
  const time = Date.parse(date);
  if (Number.isNaN(time)) throw new plan.CannotRun(`no commit on ${rev} adds ${plan.ROOT}${slug}/sprint.md`);
  return { sha, time, pull: pullOf(subject.join(' ')) };
}

async function activeSprints(gh, rev, at = Date.now()) {
  const folders = plan.readSprintFolders(rev);
  if (!folders.length) return [];
  const completed = new Map((await listIssues(gh, LABELS.complete, 'all')).map((i) => [i.title, Date.parse(i.created_at)]));
  return folders.filter((f) => startOf(rev, f.slug).time <= at && !(completed.get(completeTitle(f.slug)) <= at));
}

// Only a pull request whose head branch is in this repository belongs to a
// sprint: anyone can open a fork pull request from a branch with a task's name.
const ownHead = (gh, p) => Boolean(p.head.repo) && p.head.repo.full_name === gh.repo;

async function mergedSince(gh, since) {
  // A merge updates a pull request, so one updated before the start merged
  // before it, and so did every pull request after it.
  const pulls = await readPages(gh, 'pulls?state=closed&sort=updated&direction=desc', 'pull requests closed since the sprint started', null,
    (page) => Date.parse(page[page.length - 1].updated_at) < since);
  return pulls
    .filter((p) => p.merged_at && Date.parse(p.merged_at) >= since && ownHead(gh, p))
    .map((p) => ({ number: p.number, head: p.head.ref, body: p.body, labels: p.labels.map((l) => l.name), mergedAt: Date.parse(p.merged_at) }));
}

async function readOpen(gh, slug, ids) {
  const open = [];
  for (const p of await readPages(gh, 'pulls?state=open', 'open pull requests')) {
    const head = p.head.ref;
    if (!ownHead(gh, p)) continue;
    if (!plan.readTaskBranch(head, slug, ids) && plan.readReplanBranch(head, slug) === null) {
      open.push({ number: p.number, head });
      continue;
    }
    const detail = await gh.get(`pulls/${p.number}`);
    const checks = await readPages(gh, `commits/${detail.head.sha}/check-runs`, 'check runs on one commit', 'check_runs');
    open.push({
      number: p.number,
      head,
      created: Date.parse(detail.created_at),
      nodeId: detail.node_id,
      draft: detail.draft,
      autoMerge: Boolean(detail.auto_merge),
      mergeableState: detail.mergeable_state,
      failed: checks.some((c) => ['failure', 'timed_out'].includes(c.conclusion)),
    });
  }
  return open;
}

// The no-change results on the plan's pull request.
async function readNoChange(gh, planPull, appSlug) {
  if (planPull === null) return [];
  const comments = await readPages(gh, `issues/${planPull}/comments`, 'comments on the plan pull request');
  return comments.filter((c) => byApp(c.user, appSlug)).flatMap((c) => {
    const result = parseNoChange(c.body);
    return result ? [{ ...result, created: Date.parse(c.created_at) }] : [];
  });
}

// Posts the no-change result of a run session that made no commit and wrote
// no plan-change issue; from any other session no-change.md counts for
// nothing. With no plan pull request number the result has nowhere to go, so
// the command fails and the run counts as a failed attempt.
async function postNoChange(gh, slug, task, planVersion, mode, out) {
  const has = (name) => fs.existsSync(path.join(out, name));
  if (mode !== 'run' || !has('no-change.md') || has('work.bundle') || has('plan-change.md')) return false;
  const line = noChangeLine(task, planVersion);
  if (!parseNoChange(line)) throw new plan.CannotRun(`not a task and plan version: ${task} ${planVersion}`);
  const { pull } = startOf('HEAD', slug);
  if (pull === null) throw new plan.CannotRun(`the commit that adds ${plan.ROOT}${slug}/sprint.md names no pull request`);
  await gh.post(`issues/${pull}/comments`, { body: `${line}\n\n${fs.readFileSync(path.join(out, 'no-change.md'), 'utf8')}` });
  return true;
}

// The sprint's session runs since startTime, each published when it
// concluded success.
async function sessionRuns(gh, slug, startTime) {
  const created = encodeURIComponent(`>=${new Date(startTime).toISOString()}`);
  const listed = await readPages(gh, `actions/workflows/${SESSION_WORKFLOW}/runs?created=${created}`, 'session runs', 'workflow_runs');
  return listed.flatMap((r) => {
    const run = parseRunTitle(r.display_title, slug);
    if (!run) return [];
    return [{ ...run, active: r.status !== 'completed', created: Date.parse(r.created_at), published: r.conclusion === 'success', url: r.html_url }];
  });
}

async function readState(gh, slug, files, appSlug) {
  const parsed = plan.parseSprint(files, plan.prefixesAt('HEAD'));
  const { sha: startSha, time: startTime, pull: planPull } = startOf('HEAD', slug);
  const ids = new Set(parsed.tasks.map((t) => t.id));
  // An open halt issue counts however old it is; GitHub's since reads the
  // update time, so only the closed list takes it.
  const haltOf = (i) => ({ number: i.number, title: i.title, body: i.body, created: Date.parse(i.created_at), closed: Date.parse(i.closed_at), app: byApp(i.user, appSlug), comments: i.comments });
  const halts = (await listIssues(gh, LABELS.halt, 'open')).map(haltOf);
  const closedHalts = (await listIssues(gh, LABELS.halt, 'closed', startTime)).map(haltOf).filter((i) => i.title === haltTitle(slug));
  const budgetStart = Math.max(startTime, ...closedHalts.map((i) => i.closed));
  // An open plan-change issue counts however old it is, as an open halt
  // issue does.
  const planChangeOf = (i) => ({ task: planChangeTask(i.title, slug), created: Date.parse(i.created_at), closed: i.closed_at ? Date.parse(i.closed_at) : null });
  const planChanges = [...await listIssues(gh, LABELS.planChange, 'open'), ...await listIssues(gh, LABELS.planChange, 'closed', startTime)].map(planChangeOf);
  return {
    repo: gh.repo,
    slug,
    planVersion: parsed.planVersion,
    tasks: parsed.tasks,
    errors: parsed.errors,
    startSha,
    startTime,
    planPull,
    now: Date.now(),
    budgetStart,
    halts,
    resumes: closedHalts.filter((i) => i.closed >= startTime && haltReset(i, slug) !== null).length,
    // A dashboard is updated after the sprint started, and every closed
    // dashboard of an earlier sprint before it, so since bounds the read.
    dashboard: (await listIssues(gh, LABELS.dashboard, 'all', startTime))
      .filter((i) => i.title === dashboardTitle(slug))
      .map((i) => ({ number: i.number, body: i.body, state: i.state }))[0] || null,
    planChanges,
    noChange: await readNoChange(gh, planPull, appSlug),
    merged: await mergedSince(gh, startTime),
    open: await readOpen(gh, slug, ids),
    runs: await sessionRuns(gh, slug, startTime),
    branches: plan.git(['ls-remote', '--heads', 'origin']).split('\n').filter(Boolean)
      .map((line) => line.split('\t')[1].replace(/^refs\/heads\//, '')),
  };
}

// An action GitHub rejects does not stop the actions after it, except the
// ones on the same target. A dispatch onto a branch whose close failed would
// push onto the open pull request. The sprint-complete issue ends the passes
// for its sprint, so after a failed dashboard write the pass skips it, and
// the next pass writes the dashboard and opens it. The pass still exits 2, so the failed run shows in
// the Actions tab.
async function act(gh, s, actions) {
  let failed = 0;
  const blocked = new Set();
  const sprintEnd = (a) => a.kind === 'complete' || a.kind.endsWith('-dashboard');
  const targets = (a) => [a.branch, a.number && `#${a.number}`, sprintEnd(a) && 'sprint end'].filter(Boolean);
  for (const a of actions) {
    console.log(JSON.stringify(a));
    if (targets(a).some((t) => blocked.has(t))) {
      failed += 1;
      console.error(`${a.kind} skipped: an earlier action on the same branch or pull request failed`);
      continue;
    }
    try {
      await actOne(gh, s, a);
    } catch (err) {
      failed += 1;
      targets(a).forEach((t) => blocked.add(t));
      console.error(`${a.kind} failed: ${err.message}`);
    }
  }
  return failed;
}

async function actOne(gh, s, a) {
  if (a.kind === 'halt') {
    await gh.post('issues', { title: haltTitle(s.slug), body: a.reason, labels: [LABELS.halt] });
  } else if (a.kind === 'resume') {
    // The close comes first: a comment left on an issue whose close failed
    // would keep the issue open for a person.
    await gh.patch(`issues/${a.number}`, { state: 'closed' });
    await gh.post(`issues/${a.number}/comments`, { body: a.comment });
  } else if (a.kind === 'dispatch') {
    await gh.post(`actions/workflows/${SESSION_WORKFLOW}/dispatches`, {
      ref: 'main',
      inputs: { sprint: s.slug, mode: a.mode, task: a.task, agent: a.agent, plan_version: String(a.planVersion), branch: a.branch },
    });
  } else if (a.kind === 'close') {
    await gh.post(`issues/${a.number}/comments`, { body: a.comment });
    await gh.patch(`pulls/${a.number}`, { state: 'closed' });
    await gh.delete(`git/refs/heads/${a.branch}`);
  } else if (a.kind === 'delete-branch') {
    await gh.delete(`git/refs/heads/${a.branch}`);
  } else if (a.kind === 'update') {
    await gh.put(`pulls/${a.number}/update-branch`, {});
  } else if (a.kind === 'merge') {
    await gh.put(`pulls/${a.number}/merge`, { merge_method: 'squash' });
  } else if (a.kind === 'auto-merge') {
    // REST has no call that turns on auto-merge.
    await gh.post('graphql', {
      query: 'mutation($id: ID!) { enablePullRequestAutoMerge(input: {pullRequestId: $id, mergeMethod: SQUASH}) { clientMutationId } }',
      variables: { id: a.nodeId },
    });
  } else if (a.kind === 'plan-change') {
    await gh.post('issues', { title: a.title, body: a.body, labels: [LABELS.planChange] });
  } else if (a.kind === 'open-dashboard') {
    // The label check comes first: an issue opened without the label would
    // not be found by the next pass, which would then open another.
    try {
      await gh.get(`labels/${LABELS.dashboard}`);
    } catch (err) {
      throw new plan.CannotRun(`the ${LABELS.dashboard} label does not exist, so no dashboard opens: ${err.message}`);
    }
    const opened = await gh.post('issues', { title: dashboardTitle(s.slug), body: a.body, labels: [LABELS.dashboard] });
    if (a.closed) await gh.patch(`issues/${opened.number}`, { state: 'closed' });
  } else if (a.kind === 'patch-dashboard') {
    await gh.patch(`issues/${a.number}`, { body: a.body, state: a.state });
  } else if (a.kind === 'complete') {
    // The issue ends the sprint, so it opens after the bump starts: a pass
    // after a failed dispatch still sees the sprint and tries again.
    await gh.post(`actions/workflows/${BUMP_WORKFLOW}/dispatches`, {
      ref: 'main',
      inputs: { sprint: s.slug, since: a.since, minor: String(a.minor) },
    });
    const tests = a.manualTests.length ? a.manualTests.join('\n') : 'None.';
    await gh.post('issues', { title: completeTitle(s.slug), body: `## Manual tests\n\n${tests}\n`, labels: [LABELS.complete] });
  }
}

async function pass(gh, appSlug) {
  if (!appSlug) throw new plan.CannotRun('SPRINT_APP_SLUG must be set');
  const active = await activeSprints(gh, 'HEAD');
  if (!active.length) return 0;
  const slug = active[0].slug;
  let actions;
  try {
    if (active.length > 1) throw new Halt(`More than one sprint is active: ${active.map((f) => f.slug).join(', ')}.`);
    actions = decide(await readState(gh, slug, active[0].files, appSlug));
  } catch (err) {
    if (!(err instanceof Halt || err instanceof PageFull)) throw err;
    return halt(gh, slug, err.message);
  }
  return actExit(gh, slug, actions);
}

async function halt(gh, slug, reason) {
  if ((await listIssues(gh, LABELS.halt, 'open')).length) return 0;
  return actExit(gh, slug, [{ kind: 'halt', reason }]);
}

// Exit 2 when GitHub rejected an action.
const actExit = async (gh, slug, actions) => ((await act(gh, { slug }, actions)) ? 2 : 0);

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
  if (argv.length === 3 && argv[0] === '--agent-table') {
    console.log(agentTableLines(argv[1], argv[2]).join('\n'));
    return 0;
  }
  const { GH_TOKEN, GITHUB_REPOSITORY } = process.env;
  if (!GH_TOKEN || !GITHUB_REPOSITORY) throw new plan.CannotRun('GH_TOKEN and GITHUB_REPOSITORY must be set');
  const gh = github(GH_TOKEN, GITHUB_REPOSITORY);
  if (!argv.length) return pass(gh, process.env.SPRINT_APP_SLUG);
  if (argv[0] === '--active' && argv.length <= 2) {
    const at = argv.length === 2 ? Date.parse(argv[1]) : Date.now();
    if (Number.isNaN(at)) throw new plan.CannotRun(`not a time: ${argv[1]}`);
    console.log((await activeSprints(gh, 'HEAD', at)).map((f) => f.slug).join(' '));
    return 0;
  }
  if (argv.length === 3 && argv[0] === '--new-sprint') return checkNewSprint(gh, argv[1], argv[2]);
  if (argv.length === 3 && argv[0] === '--usage-limit') return halt(gh, argv[1], readUsageLimit(argv[2]));
  if (argv.length === 5 && argv[0] === '--plan-change') {
    return actExit(gh, argv[1], [planChangeAction(...argv.slice(1))]);
  }
  if (argv.length === 6 && argv[0] === '--no-change') {
    if (await postNoChange(gh, ...argv.slice(1))) console.log(`Posted the no-change result of ${argv[2]} at plan version ${argv[3]}.`);
    return 0;
  }
  if (argv.length === 4 && argv[0] === '--session-line') {
    const line = sessionLine(readSessionStats(argv[3]), argv[1], argv[2]);
    if (line) console.log(line);
    return 0;
  }
  throw new plan.CannotRun('usage: sprint-controller.js [--active [TIME] | --new-sprint BASE HEAD | --usage-limit SLUG OUT | --plan-change SLUG TASK SUMMARY BODY | --no-change SLUG TASK PLAN_VERSION MODE OUT | --session-line MODE MAX_TURNS OUT | --agent-table MODE AGENT]');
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

module.exports = { decide, act, dashboardBody, DASHBOARD_FILLS, elapsedText, pullOf, halt, activeSprints, checkNewSprint, manualTests, parseRunTitle, mergedSince, readOpen, noChangeLine, parseNoChange, readNoChange, postNoChange, planChangeTask, planChangeAction, sessionRuns, fiveHourReset, usageLimitBody, readUsageLimit, sessionLine, PageFull, CAPS, AGENTS, AGENT_TABLE };
