#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * The sprint controller reads the active sprint's state from git and GitHub
 * and acts on it. It holds no model and stores no state: each pass reads the
 * whole state again, so a pass that GitHub drops from its queue loses nothing.
 * docs/sprint-plans/0929-autonomous-sprints.md holds the design; sprint-plan.js
 * defines the sprint folder format and the branch names.
 *
 * State, derived on each pass:
 *   sprint dashboard
 *                   the issue titled `Sprint: <slug>`, labeled
 *                   sprint-dashboard
 *   active sprint   a sprint folder on main whose sprint dashboard is not
 *                   closed with the sprint-complete label; active at a time
 *                   when it started before that time and its sprint
 *                   dashboard, if labeled sprint-complete, closed after it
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
 *   budget start    the sprint's start, or the last removal of the
 *                   sprint-halt label from its sprint dashboard, if later
 *   try             one session on a task, in run, retry, or conflict mode;
 *                   a task's tries count at its plan version since the
 *                   budget start, against CAPS.tries
 *   replan pending  an open plan-change issue; a replan starts unless one
 *                   runs or has an open pull request
 *   main moved      main on origin holds another commit than the pass's
 *                   checkout, so a merge landed during the pass; the pass
 *                   does nothing for the sprint, and the push that moved
 *                   main, or at the latest the hourly schedule, starts the
 *                   next one. "The sprint controller" in docs/design.md
 *                   holds the reason
 *   halted          the sprint dashboard holds the sprint-halt label; the
 *                   halt began at the label's last labeled event, and the
 *                   account that added it made the halt
 *   usage-limit halt
 *                   a halt the sprint App made whose comment, posted with
 *                   the label, holds Claude's usage limit message; when the
 *                   message starts with the 5-hour limit and holds a reset
 *                   time the pass can read, a pass after the reset removes
 *                   the label, unless any other account commented on the
 *                   issue after the halt began or the sprint App already
 *                   removed the label CAPS.resumes times this sprint
 *   published       a session run that concluded success; the comment on
 *                   the session workflow's last step holds when a run does
 *   stalled         the last CAPS.stalled finished sessions, of the sprint
 *                   or of one agent, since the budget start published
 *                   nothing; the pass halts instead of starting another
 *                   session, and a person removes the label once the cause,
 *                   such as an expired Claude sign-in or an empty DeepInfra
 *                   balance, is fixed
 *   agent           what runs a session, among the agents the agent table
 *                   lists for the session's kind of work: for a task, the
 *                   agent its task file holds; for a task that holds none,
 *                   each in turn, by the task's place in id order among the
 *                   sprint's tasks that hold none, so each of a task's
 *                   sessions runs on the same agent until a replan changes
 *                   that place or the agent in the task file
 *   agent table     AGENT_TABLE: for each agent and kind of work, the LLM,
 *                   provider, and effort of its sessions; the session
 *                   workflow and the dashboard both read it. A sprint's plan
 *                   can replace an effort; the header comment of
 *                   scripts/sprint-plan.js holds the key
 *
 * A halt adds the sprint-halt label to the sprint dashboard and posts its
 * cause as a comment there, since GitHub's notification documentation lists
 * comments, not label changes, among the events that notify a subscriber.
 * A halt before the sprint dashboard exists opens it. A person halts the
 * sprint by adding the label and resumes it by removing the label.
 *
 * Each pass also rewrites the sprint dashboard. At its top, a GitHub alert
 * holds the sprint's state: while it runs or once it completes, its tasks
 * done, its elapsed time (to the last task's end once it completes, else to
 * the pass) with the part spent halted, its tries and replans, and their
 * agent time; while it is halted, the halt's cause. Under the alert, until
 * the sprint completes, a line holds the time of the pass that wrote the text.
 * A change in that time alone writes nothing. The dependency
 * graph holds each task's name and its status after the pass (dashboardView
 * holds the statuses), filled by state; the Tasks table holds each task, its
 * name a link to its task file, and each replan, with its result, tries,
 * agent time, and agents, and a Total row; a caption holds each row of the
 * agent table. The tasks with a try since the sprint started and the replans
 * come first, by start, then the other tasks. Until the sprint completes, a
 * line links to the plan; once it completes, Manual tests holds the unchecked
 * manual tests of its task pull requests. Agent time is a session run's
 * length, from its start to its last update, or to the pass while it runs.
 * The row of a task that is not done, or of a replan, holds the start of its
 * running session in place of its agent time: hours can go by before the next
 * pass, so a length would go stale. For a session the pass itself starts, the
 * row holds the time of the pass. The first pass after the plan merges opens the
 * sprint dashboard, and the pass that completes the sprint closes it and adds
 * the sprint-complete label. A pass that halts, ends a halt, finds that main
 * moved, or finds a sprint folder that does not parse leaves its text as it
 * stands; the next pass that reads the sprint's state writes the halt's cause
 * into it.
 *
 * After it adds the sprint-complete label, the pass that completes the sprint
 * starts the retrospective session: a sprint session in retro mode, on the
 * agent table's planning row, that writes the sprint's log into its
 * sprint.md. Its run counts as no try and no replan. Its pull request opens
 * once no pass reads its sprint, so every pass, with or without an active
 * sprint, moves the open sprint log pull requests with no failed check toward
 * their merge, in the order advanceInOrder() gives.
 *
 * Usage, from a checkout of main with full history, with GH_TOKEN and
 * GITHUB_REPOSITORY set:
 *   sprint-controller.js
 *     One controller pass. SPRINT_APP_SLUG must hold the sprint App's slug,
 *     the account a no-change result, a usage-limit halt, or a sprint log
 *     pull request must come from.
 *   sprint-controller.js --active [TIME]
 *     Prints the slugs of the sprints active at TIME, an ISO 8601 time, or
 *     now, on one line.
 *   sprint-controller.js --new-sprint BASE HEAD
 *     The one-active-sprint check: fails when HEAD adds two sprint folders,
 *     or adds one while a sprint is active at BASE.
 *   sprint-controller.js --usage-limit SLUG OUT
 *     Halts sprint SLUG with Claude's usage limit message from
 *     usage-limit.txt in OUT, a sprint session's output folder, unless the
 *     sprint is halted. The halt comment says whether the sprint controller
 *     removes the label after the reset.
 *   sprint-controller.js --plan-change SLUG TASK SUMMARY BODY
 *     Opens a plan-change issue about TASK of sprint SLUG, titled with
 *     SUMMARY after the task, holding BODY.
 *   sprint-controller.js --no-change SLUG TASK PLAN_VERSION MODE OUT
 *     Posts the no-change result of TASK at PLAN_VERSION on the pull request
 *     of sprint SLUG's plan, with the text of no-change.md in OUT, a sprint
 *     session's output folder, below its first line, and prints one line
 *     when it posts. Posts and prints nothing unless MODE is run and OUT
 *     holds no-change.md, no work.bundle, and no plan-change.md.
 *   sprint-controller.js --session-line MODE OUT
 *     Prints the line the publish job posts on a session's pull request:
 *     the session's mode, its turns, its duration, and the models and
 *     effort it ran on, from session-stats.json in OUT.
 *     Prints nothing when that file holds no turn count and duration.
 *   sprint-controller.js --recent-tries SLUG [TASK]
 *     Prints the newest finished tries in run mode of TASK, or with no TASK
 *     of each task an open plan-change issue of sprint SLUG names, one
 *     `<task> <run id>` line each, at the task's plan version on HEAD:
 *     recentRunTries holds which tries.
 *   sprint-controller.js --dashboard SLUG
 *     Prints the number of sprint SLUG's sprint dashboard, or nothing when
 *     it has none.
 *   sprint-controller.js --retro-context SLUG OUT
 *     Writes what a retrospective session of sprint SLUG reads into OUT, its
 *     output folder, one JSON file each: retroContext holds which. Prints
 *     each session run's id and whether it published, one run a line. Fails
 *     when the sprint's sprint.md already holds a sprint log.
 *   sprint-controller.js --log-facts OUT
 *     Prints the facts of a sprint's log, which the session workflow appends
 *     to its sprint.md before a retrospective session starts, from OUT, the
 *     session's output folder after --retro-context and the download of
 *     each run's saved output folder into runs/<id>/. Needs no GH_TOKEN.
 *   sprint-controller.js --agent-table MODE AGENT SLUG
 *     Prints the LLM, provider, and effort of a session of sprint SLUG in
 *     MODE on AGENT, and the turn cap, one NAME=value line each, for the
 *     session workflow. Needs no GH_TOKEN.
 * Exits 0 on success, 1 when the one-active-sprint check fails, and 2 when
 * it cannot run.
 * Node standard library only.
 * Documents point to this comment.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const plan = require('./sprint-plan.js');

const LABELS = { halt: 'sprint-halt', planChange: 'plan-change', complete: 'sprint-complete', dashboard: 'sprint-dashboard' };
const SESSION_WORKFLOW = 'sprint-session.yml';
const BUMP_WORKFLOW = 'bump-version.yml';
const MODES = ['run', 'retry', 'conflict', 'replan', 'retro'];

// The agent table: one row per agent and kind of work, planning for a replan
// and a retrospective session, and coding for every other mode. The session
// workflow reads a session's LLM, provider, and effort from its row, unless
// the sprint's plan holds the effort, and the sprint dashboard's caption shows
// each row. llm is the name the agent's
// command takes; for opencode, opencode.json defines it under the provider.
// providerName is the provider's own spelling of its name, which the
// benchmark report shows.
// Claude Code's command-line help, read on 2026-12-11, takes the alias opus
// for the newest Opus model and lists the effort values low, medium, high,
// xhigh, and max. DeepInfra's reasoning documentation lists high among its
// effort values.
// Documents point to this comment.
const AGENT_TABLE = [
  { agent: 'claude', name: 'Claude Code', work: 'coding', llm: 'opus', provider: 'anthropic', providerName: 'Anthropic', effort: 'medium' },
  { agent: 'claude', name: 'Claude Code', work: 'planning', llm: 'opus', provider: 'anthropic', providerName: 'Anthropic', effort: 'high' },
  { agent: 'opencode', name: 'opencode', work: 'coding', llm: 'deepseek-ai/DeepSeek-V4.1-Flash-1214', provider: 'deepinfra', providerName: 'DeepInfra', effort: 'high' },
];
const AGENTS = [...new Set(AGENT_TABLE.map((row) => row.agent))];
const workOf = (mode) => (['replan', 'retro'].includes(mode) ? 'planning' : 'coding');
const agentRow = (work, agent) => AGENT_TABLE.find((row) => row.agent === agent && row.work === work);
const sessionRow = (mode, agent) => agentRow(workOf(mode), agent);
// The effort a row's sessions run at in a sprint. claudeEffort is the sprint's
// claude_effort, undefined when its plan holds none.
const effortOf = (row, claudeEffort) => (claudeEffort && row === agentRow('coding', 'claude') ? claudeEffort : row.effort);

// The turn cap of every session leg. 120 turns: three opencode sessions on
// one task each ran out at 80 turns, the last one step before its commit; 120
// leaves room for the commit, the reviews, and the output files (estimate).
// An opencode session counts its model steps against the same cap, in each
// session leg.
const TURN_CAP = 120;

const agentsFor = (work) => AGENT_TABLE.filter((row) => row.work === work).map((row) => row.agent);

// taskId is empty for a replan and a retrospective session.
function agentOf(tasks, mode, taskId) {
  const own = tasks.find((t) => t.id === taskId)?.agent;
  if (own) return own;
  const agents = agentsFor(workOf(mode));
  const ids = tasks.filter((t) => !t.agent).map((t) => t.id).sort();
  return agents[Math.max(0, ids.indexOf(taskId)) % agents.length];
}

function agentTableLines(mode, agent, claudeEffort) {
  const row = MODES.includes(mode) ? sessionRow(mode, agent) : undefined;
  if (!row) throw new plan.CannotRun(`the agent table holds no row for a session in ${mode} mode on ${agent}`);
  return [`LLM=${row.llm}`, `PROVIDER=${row.provider}`, `EFFORT=${effortOf(row, claudeEffort)}`, `MAX_TURNS=${TURN_CAP}`];
}

// The guardrail table in `docs/sprint-plans/0929-autonomous-sprints.md` holds the
// reason for each value but tries, resumes, and stalled. TURN_CAP holds the
// turn cap, and the session workflow the session wall time.
// tries, 2: a task whose two sessions at one plan version leave it unmerged
// more often needs a new plan than a third session (estimate), and a run
// session stopped at the turn cap leaves the replan its diagnosis.
// resumes, the 5-hour usage-limit halts one sprint ends by itself
// (estimate): a sprint that hits the 5-hour limit three times has run for 15
// hours or more, so a person checks the spend; the cap also stops a loop when
// a reset time reads too early. And stalled, the finished sessions in a row,
// of the sprint or of one agent, that publish nothing before the pass halts
// (estimate): a session that cannot meet its task publishes a plan-change
// issue, so three that publish nothing point at a cause outside the plan;
// the halt costs two sessions more than a halt at the first such failure.
// Documents point to this comment.
const CAPS = { perPass: 4, sprintTriesPerTask: 3, tries: 2, replans: 3, resumes: 3, stalled: 3 };

// GitHub's largest page, and the most pages one list is read to. 10 pages
// holds 1,000 items, far above the pull requests, issues, or session runs
// one sprint of a few dozen tasks makes (estimate). At the cap the pass may
// not see the whole state, so it halts.
const PAGE = 100;
const MAX_PAGES = 10;

class PageFull extends Error {}
class Halt extends Error {}

const sprintTitle = (slug) => `Sprint: ${slug}`;
const planChangeTitle = (slug, task) => `Plan change: ${slug}/${task}`;

// The action that opens a plan-change issue about task, its title ending
// with summary when given.
const planChangeAction = (slug, task, summary, body) => ({
  kind: 'plan-change', title: summary ? `${planChangeTitle(slug, task)}: ${summary}` : planChangeTitle(slug, task), body,
});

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
// the halt began, so the reset is the first time at that clock time later
// than 5 hours before the halt began: a reset that passed while the publish
// job ran reads as passed, not as the next day.
function fiveHourReset(body, haltedAt) {
  const match = FIVE_HOUR_LIMIT.exec(body || '');
  if (!match) return null;
  const after = haltedAt - 5 * HOUR;
  const day = new Date(after);
  const hour = (Number(match[1]) % 12) + (match[3] === 'pm' ? 12 : 0);
  const reset = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, Number(match[2] || 0));
  return reset > after ? reset : reset + 24 * HOUR;
}

// The reset time of a usage-limit halt, read from the sprint App's comments
// since the halt began, or null for any other halt. A halt a person made, or
// one with a comment by any other account since it began, stays for a
// person: readHalts reads no comments for a person's halt.
function haltReset(halt) {
  if (halt.comments.some((c) => !c.app)) return null;
  return halt.comments.map((c) => fiveHourReset(c.body, halt.at)).find((reset) => reset !== null) ?? null;
}

// The message can end with its own period.
function usageLimitBody(message, caps = CAPS) {
  const body = `A sprint session stopped on the Claude usage limit: ${message.replace(/\.$/, '')}.`;
  if (!FIVE_HOUR_LIMIT.test(message)) return `${body} Remove the ${LABELS.halt} label after the limit lifts.`;
  return `${body} The sprint controller removes the ${LABELS.halt} label at its first pass after the reset, unless it already did so for ${caps.resumes} halts of this sprint or a person comments here; then remove the label after the reset.`;
}

// The halt body for the usage-limit.txt that the detection step of the
// session workflow writes to OUT, a session's output folder. The message is
// cut at 200 characters, so a session's output cannot fill the halt comment
// (estimate: a limit message fits in one line).
const readUsageLimit = (out) => usageLimitBody(fs.readFileSync(path.join(out, 'usage-limit.txt'), 'utf8').slice(0, 200).trim());

// Each task state's fill on the sprint dashboard. A task waiting on a
// dependency keeps Mermaid's own fill.
const DASHBOARD_FILLS = {
  done: 'fill:#dafbe1,stroke:#1a7f37,color:#1f2328',
  progress: 'fill:#fff8c5,stroke:#9a6700,color:#1f2328',
  ready: 'fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328',
  failed: 'fill:#ffebe9,stroke:#cf222e,color:#1f2328',
};

function elapsedText(ms) {
  const minutes = Math.floor(ms / 60000);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

// The sprint dashboard is plain text, so every reader sees its clock times in
// one time zone: the maintainer's.
const DASHBOARD_TIME_ZONE = 'America/Toronto';
function clockText(time, fields = {}) {
  return new Intl.DateTimeFormat('en-US', { timeZone: DASHBOARD_TIME_ZONE, hour: 'numeric', minute: '2-digit', ...fields })
    .format(time).replace(/\s([AP]M)/, (_, half) => ` ${half.toLowerCase()}`);
}

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The sprint session workflow writes session-stats.json from the session's
// runner, which runs any command, so only a known mode, an integer turn
// count, a duration, one subtype value, model names in MODEL_NAME that do
// not read as a web address, and one EFFORTS value reach the line. Each name
// sits in a code span, where GitHub links no issue reference such as GH-7.
// At most MAX_MODELS names show: a session runs on its main model and on few
// others for subagents (estimate), and the cap bounds the line. A session
// under a minute shows 1m. The turns count every session leg and show no
// cap: the cap holds for each leg, so the flag for a stop at the cap is the
// one figure the cap bounds. Null when the stats hold no turn count and
// duration.
// Documents point to this comment.
const MODEL_NAME = /^(?![Ww][Ww][Ww]\.)(?!.*:\/\/)[A-Za-z0-9._/:-]{1,100}$/;
const MAX_MODELS = 5;
const EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
// The efforts a person can ask a session for: Claude Code takes no 'none'. The
// comment on AGENT_TABLE holds the source.
const SESSION_EFFORTS = EFFORTS.filter((e) => e !== 'none');
const isModelName = (m) => typeof m === 'string' && MODEL_NAME.test(m);
// The model names in session stats that MODEL_NAME admits.
const reportedModels = (stats) => (stats && Array.isArray(stats.models) ? stats.models : []).filter(isModelName);
const mainModel = (stats) => (stats && isModelName(stats.model) ? stats.model : null);
function sessionLine(stats, mode) {
  const valid = stats && Number.isInteger(stats.num_turns) && Number.isFinite(stats.duration_ms) && stats.duration_ms >= 0;
  if (!valid || !MODES.includes(mode)) return null;
  const models = reportedModels(stats).slice(0, MAX_MODELS).map((m) => `\`${m}\``);
  const effort = EFFORTS.includes(stats.effort) ? ` at ${stats.effort} effort` : '';
  const ran = models.length ? `, on ${models.join(', ')}${effort}` : '';
  return `Sprint session in ${mode} mode: ${count(stats.num_turns, 'turn')}, ${durationText(stats.duration_ms)}${ran}${capText(stats)}.`;
}
const durationText = (ms) => elapsedText(Math.max(ms, 60000));
const capText = (stats) => (stats.subtype === 'error_max_turns' ? ', stopped at the turn cap' : '');

// The facts of a sprint's log: its final sprint dashboard, then one line for
// each session, in start order, with the session line of the numbers its run
// saved.
function logFacts(dashboardBody, runs, statsOf) {
  const lines = [...runs].sort(byStart).map((r) => {
    const name = r.mode === 'replan' ? replanName(r) : `${r.mode} ${r.task} v${r.planVersion}`;
    const line = sessionLine(statsOf(r.id), r.mode) || 'The run saved no numbers.';
    return `- [${name}](${r.url}), ${outcomeOf(r)}: ${line}`;
  });
  return ['', '# Sprint Log', '', '## Sprint dashboard', '', (dashboardBody || '').replace(/\r\n/g, '\n').trim(), '', '## Session lines', '', ...lines, ''].join('\n');
}

function readSessionStats(out) {
  try {
    return JSON.parse(fs.readFileSync(path.join(out, 'session-stats.json'), 'utf8'));
  } catch {
    return null;
  }
}

// The most characters of a halt's cause the sprint dashboard's alert holds,
// with a link to the whole comment past it: the stalled halt, the longest
// cause today, lists its runs in about 400 characters (estimate), and the
// alert stays a few lines. The cut falls at a space, so no link is cut.
const HALT_CAUSE_CHARS = 300;

// The first characters of a text, up to a limit, cut at its last space before
// the limit, or at the limit when the text holds no space before it.
function cutAtSpace(text, limit) {
  const space = text.lastIndexOf(' ', limit);
  return text.slice(0, space > 0 ? space : limit).trimEnd();
}

// The text of a halt's cause: the sprint App's comment, cut with a link to
// the whole comment, or how to resume a halt a person made.
function haltCause(comment) {
  if (!comment) return `The ${LABELS.halt} label is on this issue. Remove it to resume.`;
  if (comment.body.length <= HALT_CAUSE_CHARS) return comment.body;
  return `${cutAtSpace(comment.body, HALT_CAUSE_CHARS)} … [Read the whole comment](${comment.url})`;
}

// The GitHub alert at the top of the sprint dashboard. GitHub's formatting
// documentation lists the NOTE, TIP, and CAUTION alerts.
function alertLines(status, totals) {
  if (status.kind === 'halted') {
    return ['> [!CAUTION]', '> **Halted**', '>', ...haltCause(status.cause).replace(/\r\n/g, '\n').split('\n').map((line) => (line ? `> ${line}` : '>'))];
  }
  const [alert, title] = status.kind === 'complete' ? ['TIP', 'Complete'] : ['NOTE', 'Running'];
  const halted = status.haltedMs >= 60000 ? `, ${elapsedText(status.haltedMs)} of it halted` : '';
  const replans = totals.replans ? ` and ${count(totals.replans, 'replan')}` : '';
  return [
    `> [!${alert}]`, `> **${title}**`, '>',
    `> - ${totals.done} of ${count(status.total, 'task')} done`,
    `> - ${elapsedText(status.elapsedMs)} elapsed${halted}`,
    `> - ${count(totals.tries, 'try', 'tries')}${replans} · ${elapsedText(totals.agentMs)} agent time`,
  ];
}

function tasksTable({ rows, totals, claudeEffort }, complete) {
  const total = { ...totals, task: '**Total**', result: `${totals.done} done`, ranOn: '' };
  const triesText = (r) => (r.tries === null ? '' : `${r.tries}${r.failed ? ` (${r.failed} failed)` : ''}`);
  const timeText = (r) => {
    if (r.runningSince) return `started ${clockText(r.runningSince)}`;
    return r.agentMs === null ? '' : elapsedText(r.agentMs);
  };
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [
    '### Tasks',
    '',
    line(['Task', 'Result', 'Tries', 'Agent time', 'Ran on']),
    '| --- | --- | ---: | ---: | --- |',
    ...[...rows, total].map((r) => line([r.task, r.result, triesText(r), timeText(r), r.ranOn])),
    '',
    'Agent time: the total length of the sessions\' workflow runs.',
    ...(complete ? [] : ['While a session runs, its row shows when the session started, and the Total counts the session up to the last update.']),
    '',
    `${AGENT_TABLE.map((row) => `${row.name} runs \`${row.llm}\` at ${effortOf(row, claudeEffort)} effort for ${row.work === 'planning' ? 'replans and the retrospective session' : 'tasks'}`).join('; ')}.`,
    '',
  ];
}

// An issue sits outside the repository's files, so a link holds the full
// address.
const planFolder = (repo, slug) => `https://github.com/${repo}/blob/main/${plan.ROOT}${slug}`;

// GitHub's iOS app shows an HTML link in a node's label as its raw markup, so
// a label holds no link and the Tasks table holds each task's. Mermaid reads
// # followed by a word and a semicolon as an entity code, so a status never
// ends a pull request number with a semicolon.
function dashboardBody(repo, slug, tasks, view) {
  const labels = new Map(tasks.map((t) => [t.id, `${t.id}<br/>${view.nodes.get(t.id).text}`]));
  const states = new Map(tasks.map((t) => [t.id, view.nodes.get(t.id).state]));
  const complete = view.status.kind === 'complete';
  return [
    ...alertLines(view.status, view.totals),
    '',
    ...(complete ? [] : [`Last updated ${clockText(view.updated, { month: 'short', day: 'numeric', timeZoneName: 'short' })}`, '']),
    plan.dependencyGraph(tasks, DASHBOARD_FILLS, states, labels),
    '',
    ...tasksTable(view, complete),
    ...(complete ? [] : [`Plan: [sprint.md](${planFolder(repo, slug)}/sprint.md)`, '']),
    ...(view.manualTests.length ? ['### Manual tests', '', ...view.manualTests, ''] : []),
  ].join('\n');
}

// Reads the run-name the session workflow gives each run. A replan run
// carries `-` for its task. A run-name with no agent comes from a run started
// before the workflow took an agent, when every session ran on Claude Code.
// The agent is read from the run, not from agentOf: a replan can change
// agentOf's answer for a task. A run whose mode and agent have no row in the
// agent table is no session: the workflow stops it before it starts one.
function parseRunTitle(title, slug) {
  const match = /^sprint (\S+) (\S+) (\S+) v([1-9][0-9]*)(?: (\S+))?$/.exec(title);
  const agent = match && (match[5] || AGENTS[0]);
  if (!match || match[1] !== slug || !MODES.includes(match[2]) || !sessionRow(match[2], agent)) return null;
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

// The actions that move a pull request with nothing wrong toward its merge.
// Auto-merge does not update a branch that falls behind main, and GitHub's
// documentation offers auto-merge only on a pull request that cannot merge
// yet, so one that can merge now merges directly.
function advance(pull) {
  if (pull.draft) return [];
  if (pull.mergeableState === 'behind') return [{ kind: 'update', number: pull.number }];
  if (pull.autoMerge) return [];
  if (['clean', 'unstable'].includes(pull.mergeableState)) return [{ kind: 'merge', number: pull.number }];
  if (pull.mergeableState === 'blocked') return [{ kind: 'auto-merge', number: pull.number, nodeId: pull.nodeId }];
  return [];
}

// How many unfinished tasks wait on the task, directly or through others.
function waitingOn(tasks, done, id) {
  const reached = new Set([id]);
  // The loop also visits each id added while it runs.
  for (const from of reached) {
    for (const t of tasks) if (t.dependsOn.includes(from)) reached.add(t.id);
  }
  return [...reached].filter((other) => other !== id && !done.has(other)).length;
}

// The actions that move the pull requests with nothing wrong toward their
// merge, in the order act() tries them: the ones behind main last, then
// the most waited on first, then the oldest first. None is updated while the
// checks run on one that is not behind, because it merges next. Only running
// checks hold the updates back, since checks end: a pull request that waits on
// anything else could hold them forever.
function advanceInOrder(waiting) {
  const behind = (pull) => pull.mergeableState === 'behind';
  const hold = waiting.some(({ pull }) => !behind(pull) && !pull.draft && pull.checking);
  return waiting
    .filter(({ pull }) => !(hold && behind(pull)))
    .sort((a, b) => behind(a.pull) - behind(b.pull) || b.tasks - a.tasks || a.pull.number - b.pull.number)
    .flatMap(({ pull }) => advance(pull));
}

// A halted pass ends no halt but a usage-limit halt past its reset. The
// header comment holds when a pass writes the sprint dashboard. The sprint
// ends when every task is done.
function decide(s, caps = CAPS) {
  if (s.mainMoved) return [];
  const actions = [];
  const d = derive(s);
  let resumed = false;
  try {
    if (s.errors.length && !s.halt) throw new Halt(`The sprint folder on main does not parse:\n${s.errors.map((e) => `- ${e}`).join('\n')}`);
    if (s.halt) resumed = planResume(s, caps, actions);
    else planPass(s, caps, d, actions);
  } catch (err) {
    if (!(err instanceof Halt)) throw err;
    actions.push({ kind: 'halt', reason: err.message });
    return actions;
  }
  if (s.errors.length || resumed) return actions;
  const body = dashboardBody(s.repo, s.slug, s.tasks, dashboardView(s, caps, d, actions));
  const { complete } = d;
  const state = complete ? 'closed' : 'open';
  // GitHub may store an issue body with CRLF line ends, so the comparison
  // ignores them. It also leaves out the time of the last update: a halted
  // sprint's text can hold no other change for days, and each write starts
  // the dashboard history workflow.
  const compared = (text) => (text || '').replace(/\r\n/g, '\n').replace(/\nLast updated .*\n/, '\n');
  if (!s.dashboard) {
    actions.push({ kind: 'open-dashboard', body, closed: complete });
  } else if (compared(s.dashboard.body) !== compared(body) || s.dashboard.state !== state) {
    actions.push({ kind: 'patch-dashboard', body, state });
  }
  // The retrospective session starts after the sprint-complete label, so a
  // failed start never starts a second end bump; a person starts it again.
  if (complete) {
    actions.push(
      { kind: 'complete', minor: s.merged.some((p) => p.labels.includes('minor')), since: s.startSha },
      { kind: 'dispatch', mode: 'retro', task: '', agent: agentOf(s.tasks, 'retro', ''), planVersion: s.planVersion, branch: plan.retroBranch(s.slug) },
    );
  }
  return actions;
}

// Whether the pass ends the halt.
function planResume(s, caps, actions) {
  const reset = haltReset(s.halt);
  if (reset === null || s.now < reset || s.resumes >= caps.resumes) return false;
  const at = new Date(reset).toISOString().slice(0, 16).replace('T', ' ');
  actions.push({ kind: 'resume', comment: `The 5-hour usage limit reset at ${at} UTC, so the sprint controller removes the ${LABELS.halt} label and the sprint resumes.` });
  return true;
}

const byStart = (a, b) => a.created - b.created;
const replanName = (r) => `replan to v${r.planVersion}`;
const outcomeOf = (r) => (r.active ? 'running' : (r.published ? 'published' : 'published nothing'));

// What the actions and the sprint dashboard both read from the state.
function derive(s) {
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
  const counted = s.runs.filter((r) => r.created >= s.budgetStart);
  const activeRun = new Map(s.runs.filter((r) => r.active && r.mode !== 'replan').map((r) => [r.task, r]));
  // Each task's open pull request at its plan version.
  const openPull = new Map();
  for (const p of s.open) {
    const branch = readBranch(p.head);
    if (branch && taskOf(branch.id).planVersion === branch.planVersion) openPull.set(branch.id, p);
  }
  return {
    readBranch,
    taskOf,
    ended,
    done,
    complete: !s.halt && s.tasks.every((t) => done.has(t.id)),
    counted,
    activeRun,
    openPull,
    running: new Set(activeRun.keys()),
    dependenciesDone: (task) => task.dependsOn.every((id) => done.has(id)),
    tries: (task, planVersion = task.planVersion) => counted.filter((r) => r.task === task.id && r.planVersion === planVersion).length,
  };
}

function planPass(s, caps, d, actions) {
  const { readBranch, taskOf, done, running, counted, dependenciesDone, tries } = d;
  let sprintTries = counted.filter((r) => r.mode !== 'replan').length;
  const sprintTryCap = caps.sprintTriesPerTask * s.tasks.length;
  const replans = counted.filter((r) => r.mode === 'replan').length;
  const runsOf = (task, mode, runs) => runs.filter((r) => r.task === task.id && r.planVersion === task.planVersion && r.mode === mode).length;
  let dispatched = 0;
  let replanPending = s.planChangeOpen;
  // Per agent as well as for the sprint: sessions on the other agent that
  // publish would otherwise hide a cause that stops one agent alone, such as
  // an empty DeepInfra balance.
  const finished = counted.filter((r) => outcomeOf(r) !== 'running').sort(byStart);
  const lastFinished = [...AGENTS.map((agent) => finished.filter((r) => r.agent === agent)), finished]
    .map((runs) => runs.slice(-caps.stalled))
    .find((runs) => runs.length === caps.stalled && runs.every((r) => outcomeOf(r) === 'published nothing'));

  function dispatch(mode, task, planVersion, branch) {
    if (dispatched >= caps.perPass) return false;
    haltIfStalled();
    if (mode !== 'replan' && sprintTries >= sprintTryCap) {
      throw new Halt(`All ${sprintTries} tries used, the cap for ${count(s.tasks.length, 'task')}. Remove the ${LABELS.halt} label to allow ${sprintTryCap} more.`);
    }
    const id = task ? task.id : '';
    actions.push({ kind: 'dispatch', mode, task: id, agent: agentOf(s.tasks, mode, id), planVersion, branch });
    dispatched += 1;
    if (mode !== 'replan') sprintTries += 1;
    return true;
  }

  // Runs before a session starts, before a plan-change issue opens, and
  // before a pull request closes for a failure: sessions that published
  // nothing say nothing about the plan or the pull request.
  function haltIfStalled() {
    if (!lastFinished) return;
    const list = lastFinished.map((r) => `- ${r.mode === 'replan' ? 'replan' : `${r.mode} ${r.task}`}: ${r.url}`).join('\n');
    const [on, onThat] = lastFinished.every((r) => r.agent === lastFinished[0].agent) ? [` on ${lastFinished[0].agent}`, ' on that agent'] : ['', ''];
    throw new Halt(`The last ${caps.stalled} sprint sessions${on} published nothing, so a cause outside the plan, such as an expired Claude sign-in or an empty DeepInfra balance, may stop every session${onThat}:\n${list}\n\nRemove the ${LABELS.halt} label once the cause is fixed.`);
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

  // 1. A replan answers every open plan-change issue at once. A replan pull
  // request that fails or conflicts closes, and a new replan runs.
  const replanBranch = plan.replanBranch(s.slug, s.planVersion + 1);
  const replanRunning = s.runs.some((r) => r.active && r.mode === 'replan');
  let replanOpen = false;
  // The pull requests with nothing wrong, each with the count of tasks that
  // wait on it. Every task waits on a replan.
  const waiting = [];
  for (const pull of s.open.filter((p) => plan.readReplanBranch(p.head, s.slug) !== null)) {
    if (pull.head !== replanBranch) close(pull, `Built from an older sprint plan version than ${s.planVersion}.`);
    else if (replanRunning) continue;
    else if (pull.failed || pull.mergeableState === 'dirty') closeFailed(pull, 'A check failed or the replan conflicts with main, so a new replan runs.');
    else {
      replanOpen = true;
      waiting.push({ pull, tasks: s.tasks.length });
    }
  }
  if (replanPending && !replanRunning && !replanOpen) {
    haltIfStalled();
    if (replans >= caps.replans) {
      throw new Halt(`All ${replans} replans used, the cap. Remove the ${LABELS.halt} label to allow ${caps.replans} more.`);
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
      // try cap, where step 3 opens a plan-change issue.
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
      waiting.push({ pull, tasks: waitingOn(s.tasks, done, task.id) });
    }
  }
  actions.push(...advanceInOrder(waiting));

  // 3. Dead branches, then ready tasks. A dispatch of a task whose branch
  // still exists replaces the branch, so the order is for tidiness only.
  for (const name of s.branches) {
    const branch = readBranch(name);
    if (branch && !s.open.some((p) => p.head === name) && !running.has(branch.id)) {
      actions.push({ kind: 'delete-branch', branch: name });
    }
  }
  if (!replanPending) {
    // The most waited on first, so that the cap on one pass's sessions holds
    // back a task that fewer wait on. A tie keeps the order of the tasks.
    const ready = s.tasks
      .filter((task) => !done.has(task.id) && !holding.has(task.id) && !running.has(task.id) && dependenciesDone(task))
      .sort((a, b) => waitingOn(s.tasks, done, b.id) - waitingOn(s.tasks, done, a.id));
    for (const task of ready) {
      if (tries(task) >= caps.tries) {
        planChange(task, `Task ${task.id} ended without a merged pull request or a no-change result in ${count(tries(task), 'try', 'tries')} at plan version ${task.planVersion}.`);
        break;
      }
      if (!dispatch('run', task, task.planVersion, plan.taskBranch(s.slug, task))) break;
    }
  }
}

const FIXING = { retry: 'fixing a failed check', conflict: 'fixing a conflict' };

// What an open task pull request with no session waits on.
function pullStatus(pull) {
  if (pull.draft) return 'draft';
  if (pull.failed) return 'check failed';
  if (pull.mergeableState === 'dirty') return 'conflict';
  return 'merging';
}

// The facts the sprint dashboard shows after the pass's actions; the header
// comment holds what it shows. A session started by this pass counts in its
// task's status, and a running try counts at its own plan version.
function dashboardView(s, caps, d, actions) {
  const closed = new Set(actions.filter((a) => a.kind === 'close').map((a) => a.branch));
  const onPull = (p) => (p ? ` · #${p.number}` : '');
  const dispatchOf = (t) => actions.find((a) => a.kind === 'dispatch' && a.task === t.id);
  const node = (t) => {
    const end = d.ended.get(t.id);
    if (end) return { state: 'done', text: end.noChange ? 'no change' : `merged · #${end.pull}` };
    const started = dispatchOf(t);
    const run = d.activeRun.get(t.id);
    const mode = started ? started.mode : run?.mode;
    const pull = closed.has(d.openPull.get(t.id)?.head) ? undefined : d.openPull.get(t.id);
    if (mode === 'run') return { state: 'progress', text: `running · try ${started ? d.tries(t) + 1 : d.tries(t, run.planVersion)} of ${caps.tries}` };
    if (mode) return { state: 'progress', text: `${FIXING[mode]}${onPull(pull)}` };
    if (pull) return { state: 'progress', text: `${pullStatus(pull)}${onPull(pull)}` };
    if (!d.dependenciesDone(t)) return { state: 'waiting', text: 'waiting' };
    if (d.tries(t) >= caps.tries) return { state: 'failed', text: `${count(d.tries(t), 'try', 'tries')} failed` };
    return { state: 'ready', text: 'ready' };
  };
  const nodes = new Map(s.tasks.map((t) => [t.id, node(t)]));
  const agentMs = (runs) => runs.reduce((total, r) => total + Math.max(0, (r.active ? s.now : r.ended) - r.started), 0);
  const runningSince = (t) => {
    if (d.done.has(t.id)) return undefined;
    return dispatchOf(t) ? s.now : d.activeRun.get(t.id)?.started;
  };
  const ranOn = (runs) => [...new Set(runs.map((r) => sessionRow(r.mode, r.agent).name))].join(', ');
  const taskRows = s.tasks
    .map((t) => ({ t, runs: s.runs.filter((r) => r.task === t.id && r.mode !== 'replan').sort(byStart) }))
    .map(({ t, runs }) => ({ created: runs[0]?.created, task: `[${t.id}](${planFolder(s.repo, s.slug)}/tasks/${t.id}.md)`, result: nodes.get(t.id).text, tries: runs.length, failed: runs.filter((r) => outcomeOf(r) === 'published nothing').length, agentMs: runs.length ? agentMs(runs) : null, runningSince: runningSince(t), ranOn: ranOn(runs) }));
  const replanRows = s.runs.filter((r) => r.mode === 'replan')
    .map((r) => ({ created: r.created, task: replanName(r), result: outcomeOf(r), tries: null, failed: 0, agentMs: agentMs([r]), runningSince: r.active ? r.started : undefined, ranOn: ranOn([r]) }));
  const rows = [...[...taskRows.filter((r) => r.tries), ...replanRows].sort(byStart), ...taskRows.filter((r) => !r.tries)];
  const sum = (key) => rows.reduce((total, r) => total + (r[key] || 0), 0);
  const totals = { done: d.done.size, tries: sum('tries'), failed: sum('failed'), agentMs: sum('agentMs'), replans: replanRows.length };
  const end = d.complete ? Math.max(...[...d.ended.values()].map((e) => e.at)) : s.now;
  const status = s.halt ? { kind: 'halted', cause: s.halt.comments.find((c) => c.app) } : {
    kind: d.complete ? 'complete' : 'running',
    total: s.tasks.length,
    elapsedMs: Math.max(0, end - s.startTime),
    haltedMs: s.haltSpans.reduce((total, [from, to]) => total + Math.max(0, Math.min(to ?? s.now, end) - from), 0),
  };
  return {
    updated: s.now,
    status,
    totals,
    nodes,
    rows,
    claudeEffort: s.claudeEffort,
    manualTests: d.complete ? s.merged.filter((p) => d.readBranch(p.head)).flatMap((p) => manualTests(p.body).map((line) => `${line} (#${p.number})`)) : [],
  };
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
  // A person can reopen a completed sprint dashboard, to discuss a manual
  // test; the sprint-complete label keeps its sprint ended, and an issue
  // with no close time reads as ended from the start.
  const completed = new Map((await listIssues(gh, LABELS.complete, 'all')).map((i) => [i.title, i.closed_at ? Date.parse(i.closed_at) : 0]));
  return folders.filter((f) => startOf(rev, f.slug).time <= at && !(completed.get(sprintTitle(f.slug)) <= at));
}

// The sprint dashboard of sprint slug, or null. since, when given, bounds the
// read: the dashboard is updated after its sprint started, and every closed
// dashboard of an earlier sprint before it.
async function sprintIssue(gh, slug, since = null) {
  const issue = (await listIssues(gh, LABELS.dashboard, 'all', since)).find((i) => i.title === sprintTitle(slug));
  return issue ? { number: issue.number, url: issue.html_url, body: issue.body, state: issue.state, labels: issue.labels.map((l) => l.name) } : null;
}

// The halts of a sprint, read from the sprint-halt label's events on its
// sprint dashboard: the budget start, the count of halts the sprint App
// ended, each halt's start and end, or null for one in force, and the halt
// in force, if any: when the sprint App made it, the time it began and the
// comments since; when a person made it, a null time and no comments. A
// label whose last labeled event read comes before the last removal, or that
// has none, counts as a person's halt, so an older halt's comments never end
// it.
async function readHalts(gh, issue, startTime, appSlug) {
  if (!issue) return { halt: null, budgetStart: startTime, resumes: 0, haltSpans: [] };
  const events = (await readPages(gh, `issues/${issue.number}/events`, 'events on the sprint dashboard'))
    .filter((e) => ['labeled', 'unlabeled'].includes(e.event) && e.label && e.label.name === LABELS.halt)
    .map((e) => ({ event: e.event, at: Date.parse(e.created_at), app: byApp(e.actor, appSlug) }))
    .filter((e) => e.at >= startTime)
    .sort((a, b) => a.at - b.at);
  const ends = events.filter((e) => e.event === 'unlabeled');
  const haltSpans = [];
  for (const e of events) {
    const last = haltSpans[haltSpans.length - 1];
    if (e.event === 'labeled' && (!last || last[1] !== null)) haltSpans.push([e.at, null]);
    else if (e.event === 'unlabeled' && last && last[1] === null) last[1] = e.at;
  }
  const halts = { halt: null, budgetStart: Math.max(startTime, ...ends.map((e) => e.at)), resumes: ends.filter((e) => e.app).length, haltSpans };
  if (!issue.labels.includes(LABELS.halt)) return halts;
  const last = events.filter((e) => e.event === 'labeled').pop();
  const at = last && last.at >= halts.budgetStart && last.app ? last.at : null;
  const comments = at === null ? [] : (await readComments(gh, issue.number, 'comments on the sprint dashboard', appSlug)).filter((c) => c.created >= at);
  return { ...halts, halt: { at, comments } };
}

const readComments = async (gh, number, what, appSlug) => (await readPages(gh, `issues/${number}/comments`, what))
  .map((c) => ({ app: byApp(c.user, appSlug), body: c.body, created: Date.parse(c.created_at), url: c.html_url }));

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

const listOpen = async (gh) => (await readPages(gh, 'pulls?state=open', 'open pull requests')).filter((p) => ownHead(gh, p));

// One open pull request, with its merge state, whether a check still runs,
// and whether one failed.
async function readPull(gh, number) {
  const detail = await gh.get(`pulls/${number}`);
  const checks = await readPages(gh, `commits/${detail.head.sha}/check-runs`, 'check runs on one commit', 'check_runs');
  return {
    number,
    head: detail.head.ref,
    created: Date.parse(detail.created_at),
    nodeId: detail.node_id,
    draft: detail.draft,
    autoMerge: Boolean(detail.auto_merge),
    mergeableState: detail.mergeable_state,
    checking: checks.some((c) => c.status !== 'completed'),
    failed: checks.some((c) => ['failure', 'timed_out'].includes(c.conclusion)),
  };
}

// GitHub works out a merge state in the background, after the first read that
// needs it, and its documentation says to read again. The pauses total 6
// seconds at most for the sprint's pull requests and 6 for the sprint log ones
// (estimate of what GitHub needs), and each adds one request for each unknown
// pull request. One still unknown waits for the next pass.
const STATE_REREADS = 3;
const STATE_PAUSE_MS = 2000;
const statePause = () => new Promise((resolve) => { setTimeout(resolve, STATE_PAUSE_MS); });

async function rereadUnknown(gh, pulls, pause) {
  for (let i = 0; i < STATE_REREADS; i += 1) {
    const unknown = pulls.filter((p) => p.mergeableState === 'unknown');
    if (!unknown.length) break;
    await pause();
    await Promise.all(unknown.map(async (p) => { p.mergeableState = (await gh.get(`pulls/${p.number}`)).mergeable_state; }));
  }
  return pulls;
}

async function readOpen(gh, slug, ids, pause = statePause) {
  const open = [];
  for (const p of await listOpen(gh)) {
    const head = p.head.ref;
    if (!plan.readTaskBranch(head, slug, ids) && plan.readReplanBranch(head, slug) === null) {
      open.push({ number: p.number, head });
      continue;
    }
    open.push(await readPull(gh, p.number));
  }
  return rereadUnknown(gh, open, pause);
}

// The no-change results on the plan's pull request.
async function readNoChange(gh, planPull, appSlug) {
  if (planPull === null) return [];
  const comments = await readComments(gh, planPull, 'comments on the plan pull request', appSlug);
  return comments.filter((c) => c.app).flatMap((c) => {
    const result = parseNoChange(c.body);
    return result ? [{ ...result, created: c.created }] : [];
  });
}

// Posts the no-change result of a run session that made no commit and wrote
// no plan-change issue; from any other session no-change.md counts for
// nothing. With no plan pull request number the result has nowhere to go, so
// the command fails and the run counts as a failed try.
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
// concluded success, with its start and its last update. A retrospective
// session runs once its sprint has ended, so it counts toward nothing.
async function sessionRuns(gh, slug, startTime) {
  const created = encodeURIComponent(`>=${new Date(startTime).toISOString()}`);
  const listed = await readPages(gh, `actions/workflows/${SESSION_WORKFLOW}/runs?created=${created}`, 'session runs', 'workflow_runs');
  return listed.flatMap((r) => {
    const run = parseRunTitle(r.display_title, slug);
    if (!run || run.mode === 'retro') return [];
    return [{
      ...run, active: r.status !== 'completed', created: Date.parse(r.created_at), started: Date.parse(r.run_started_at || r.created_at), ended: Date.parse(r.updated_at),
      id: r.id, published: r.conclusion === 'success', url: r.html_url,
    }];
  });
}

// The run ids of the task's finished tries in run mode at planVersion, newest
// first, at most CAPS.tries of them. The session workflow reads the diagnosis
// each saved when it stopped at the turn cap. A try with a replan verdict
// published its plan change, so the list does not stop at a try that
// published.
// Documents point to this comment.
function recentRunTries(runs, task, planVersion) {
  return runs.filter((r) => !r.active && r.mode === 'run' && r.task === task && r.planVersion === planVersion)
    .sort(byStart).reverse().slice(0, CAPS.tries).map((r) => r.id);
}

const isPlanChangeOf = (title, slug) => title.startsWith(planChangeTitle(slug, ''));

// The tasks of ids, a set or a map's keys, that the titles of plan-change
// issues of sprint slug name, in title order, each once.
function planChangeTasks(titles, slug, ids) {
  const prefixLength = planChangeTitle(slug, '').length;
  return [...new Set(titles.filter((title) => isPlanChangeOf(title, slug)).map((title) => title.slice(prefixLength).split(':')[0]))].filter((id) => ids.has(id));
}

// What a retrospective session reads of its sprint, by output file, from the
// readers a pass uses: the sprint dashboard; the session runs; the task and
// replan pull requests and the plan-change issues since the sprint started;
// and each of those issues and pull requests with its comments. The sprint
// start bounds each read.
async function retroContext(gh, slug, startTime, ids) {
  const dashboard = await sprintIssue(gh, slug, startTime);
  if (!dashboard) throw new plan.CannotRun(`sprint ${slug} has no sprint dashboard`);
  const comments = async (number) => (await readComments(gh, number, `comments on #${number}`, null))
    .map((c) => ({ body: c.body, created: new Date(c.created).toISOString(), url: c.url }));
  const withComments = (items, fields) => Promise.all(items.map(async (item) => ({ ...fields(item), comments: await comments(item.number) })));
  const ofSprint = (head) => Boolean(plan.readTaskBranch(head, slug, ids)) || plan.readReplanBranch(head, slug) !== null;
  const pulls = (await readPages(gh, 'pulls?state=all&sort=created&direction=desc', 'pull requests opened since the sprint started', null,
    (page) => Date.parse(page[page.length - 1].created_at) < startTime))
    .filter((p) => Date.parse(p.created_at) >= startTime && ownHead(gh, p) && ofSprint(p.head.ref));
  const planChanges = (await listIssues(gh, LABELS.planChange, 'all', startTime)).filter((i) => isPlanChangeOf(i.title, slug));
  return {
    'dashboard.json': (await withComments([dashboard], ({ number, url, body }) => ({ number, url, body })))[0],
    'runs.json': await sessionRuns(gh, slug, startTime),
    'pull-requests.json': await withComments(pulls, (p) => ({ number: p.number, title: p.title, head: p.head.ref, state: p.state, merged: Boolean(p.merged_at), body: p.body })),
    'plan-change-issues.json': await withComments(planChanges, (i) => ({ number: i.number, title: i.title, state: i.state, body: i.body })),
  };
}

// GitHub changes while a pass reads it, so the reads follow the order a task
// moves in: its session, what a session leaves behind (a halt, a plan-change
// issue, an open pull request), then what ends a task (a merge, a no-change
// result). A task that moves on during the pass then shows in at least one
// read; in another order it can show in none, and its session starts again. A
// task in two reads is safe: a merge or a no-change result counts over an open
// pull request, and a running session keeps its task from starting again.
async function readState(gh, slug, files, appSlug) {
  const parsed = plan.parseSprint(files, plan.prefixesAt('HEAD'));
  const { sha: startSha, time: startTime, pull: planPull } = startOf('HEAD', slug);
  const ids = new Set(parsed.tasks.map((t) => t.id));
  const runs = await sessionRuns(gh, slug, startTime);
  const dashboard = await sprintIssue(gh, slug, startTime);
  return {
    repo: gh.repo,
    slug,
    planVersion: parsed.planVersion,
    tasks: parsed.tasks,
    claudeEffort: parsed.claudeEffort,
    errors: parsed.errors,
    startSha,
    startTime,
    now: Date.now(),
    ...await readHalts(gh, dashboard, startTime, appSlug),
    dashboard,
    planChangeOpen: (await listIssues(gh, LABELS.planChange, 'open')).length > 0,
    runs,
    open: await readOpen(gh, slug, ids),
    merged: await mergedSince(gh, startTime),
    noChange: await readNoChange(gh, planPull, appSlug),
    ...readHeads(),
  };
}

// The branches on origin, and whether main moved since this checkout. Read
// last, so that a merge any earlier read shows has already moved main.
function readHeads() {
  const heads = new Map(plan.git(['ls-remote', '--heads', 'origin']).split('\n').filter(Boolean)
    .map((line) => line.split('\t')).map(([sha, ref]) => [ref.replace(/^refs\/heads\//, ''), sha]));
  return { branches: [...heads.keys()], mainMoved: heads.get('main') !== plan.git(['rev-parse', 'HEAD']).trim() };
}

// An action GitHub rejects does not stop the actions after it, except the
// ones on the same target. A dispatch onto a branch whose close failed would
// push onto the open pull request. The sprint-complete label ends the passes
// for its sprint, so after a failed dashboard write the pass skips it and
// the retrospective session's start, and the next pass writes the dashboard,
// adds the label, and starts the session. The pass still exits 2, so the
// failed run shows in the Actions tab. s.issue holds the sprint dashboard's
// number, or null until an action opens it.
// main accepts only an up-to-date branch, so a merge puts every other open
// pull request behind, and an update to a second one is wasted. After one
// merge or update GitHub accepts, this call skips the rest. A rejected one
// does not count, so it never holds the others back.
async function act(gh, s, actions) {
  let failed = 0;
  let moved = false;
  const blocked = new Set();
  const sprintEnd = (a) => a.kind === 'complete' || a.kind.endsWith('-dashboard') || a.mode === 'retro';
  const targets = (a) => [a.branch, a.number && `#${a.number}`, sprintEnd(a) && 'sprint end'].filter(Boolean);
  for (const a of actions) {
    const moves = ['merge', 'update'].includes(a.kind);
    if (moves && moved) continue;
    console.log(JSON.stringify(a));
    if (targets(a).some((t) => blocked.has(t))) {
      failed += 1;
      console.error(`${a.kind} skipped: an earlier action on the same branch or pull request failed`);
      continue;
    }
    try {
      await actOne(gh, s, a);
      if (moves) moved = true;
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
    if (s.issue === null) s.issue = await openSprintIssue(gh, s.slug, HALT_BODY, [LABELS.dashboard, LABELS.halt]);
    else await gh.post(`issues/${s.issue}/labels`, { labels: [LABELS.halt] });
    await gh.post(`issues/${s.issue}/comments`, { body: a.reason });
  } else if (a.kind === 'resume') {
    await gh.delete(`issues/${s.issue}/labels/${LABELS.halt}`);
    await gh.post(`issues/${s.issue}/comments`, { body: a.comment });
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
    s.issue = await openSprintIssue(gh, s.slug, a.body, [LABELS.dashboard]);
    if (a.closed) await gh.patch(`issues/${s.issue}`, { state: 'closed' });
  } else if (a.kind === 'patch-dashboard') {
    await gh.patch(`issues/${s.issue}`, { body: a.body, state: a.state });
  } else if (a.kind === 'complete') {
    // The label ends the sprint, so it comes after the bump starts: a pass
    // after a failed dispatch still sees the sprint and tries again.
    await gh.post(`actions/workflows/${BUMP_WORKFLOW}/dispatches`, {
      ref: 'main',
      inputs: { sprint: s.slug, since: a.since, minor: String(a.minor) },
    });
    await gh.post(`issues/${s.issue}/labels`, { labels: [LABELS.complete] });
  }
}

// The text of a sprint dashboard a halt opens, until a pass writes it.
const HALT_BODY = 'The sprint halted before the sprint controller wrote this dashboard. The comments below hold the cause.';

// Opens the sprint dashboard and returns its number. The label check comes
// first: an issue opened without the sprint-dashboard label would not be
// found by the next pass, which would then open another.
async function openSprintIssue(gh, slug, body, labels) {
  try {
    await gh.get(`labels/${LABELS.dashboard}`);
  } catch (err) {
    throw new plan.CannotRun(`the ${LABELS.dashboard} label does not exist, so no dashboard opens: ${err.message}`);
  }
  return (await gh.post('issues', { title: sprintTitle(slug), body, labels })).number;
}

async function pass(gh, appSlug) {
  if (!appSlug) throw new plan.CannotRun('SPRINT_APP_SLUG must be set');
  const active = await activeSprints(gh, 'HEAD');
  const code = active.length ? await sprintPass(gh, active, appSlug) : 0;
  return Math.max(code, await advanceLogs(gh, appSlug));
}

// Only a sprint log pull request the sprint App opened counts: a person can
// give a branch the same form of name. No task waits on a sprint log.
async function advanceLogs(gh, appSlug, pause = statePause) {
  const logs = [];
  for (const p of await listOpen(gh)) {
    if (!plan.isRetroBranch(p.head.ref) || !byApp(p.user, appSlug)) continue;
    const pull = await readPull(gh, p.number);
    if (!pull.failed) logs.push(pull);
  }
  const waiting = (await rereadUnknown(gh, logs, pause)).map((pull) => ({ pull, tasks: 0 }));
  return actExit(gh, {}, advanceInOrder(waiting));
}

async function sprintPass(gh, active, appSlug) {
  const slug = active[0].slug;
  let state;
  try {
    if (active.length > 1) throw new Halt(`More than one sprint is active: ${active.map((f) => f.slug).join(', ')}.`);
    state = await readState(gh, slug, active[0].files, appSlug);
  } catch (err) {
    if (!(err instanceof Halt || err instanceof PageFull)) throw err;
    return halt(gh, slug, err.message);
  }
  return actExit(gh, { slug, issue: state.dashboard ? state.dashboard.number : null }, decide(state));
}

async function halt(gh, slug, reason) {
  const issue = await sprintIssue(gh, slug);
  if (issue && issue.labels.includes(LABELS.halt)) return 0;
  return actExit(gh, { slug, issue: issue ? issue.number : null }, [{ kind: 'halt', reason }]);
}

// Exit 2 when GitHub rejected an action.
const actExit = async (gh, s, actions) => ((await act(gh, s, actions)) ? 2 : 0);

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

// The files of sprint slug's folder on HEAD, and its parsed plan.
function readSprint(slug) {
  const files = plan.readFolder('HEAD', slug);
  if (!files?.has('sprint.md')) throw new plan.CannotRun(`no sprint folder ${slug} on HEAD`);
  return { files, ...plan.parseSprint(files, plan.prefixesAt('HEAD')) };
}

async function main(argv) {
  if (argv.length === 4 && argv[0] === '--agent-table') {
    console.log(agentTableLines(argv[1], argv[2], readSprint(argv[3]).claudeEffort).join('\n'));
    return 0;
  }
  if (argv.length === 2 && argv[0] === '--log-facts') {
    const read = (file) => JSON.parse(fs.readFileSync(path.join(argv[1], file), 'utf8'));
    const statsOf = (id) => readSessionStats(path.join(argv[1], 'runs', String(id)));
    process.stdout.write(logFacts(read('dashboard.json').body, read('runs.json'), statsOf));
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
    return actExit(gh, { slug: argv[1], issue: null }, [planChangeAction(...argv.slice(1))]);
  }
  if (argv.length === 6 && argv[0] === '--no-change') {
    if (await postNoChange(gh, ...argv.slice(1))) console.log(`Posted the no-change result of ${argv[2]} at plan version ${argv[3]}.`);
    return 0;
  }
  if (argv.length === 2 && argv[0] === '--dashboard') {
    const issue = await sprintIssue(gh, argv[1]);
    if (issue) console.log(issue.number);
    return 0;
  }
  if (argv.length === 3 && argv[0] === '--retro-context') {
    const { files, tasks } = readSprint(argv[1]);
    if (plan.holdsLog(files.get('sprint.md'))) throw new plan.CannotRun(`the sprint.md of ${argv[1]} already holds a sprint log`);
    const ids = new Set(tasks.map((t) => t.id));
    const context = await retroContext(gh, argv[1], startOf('HEAD', argv[1]).time, ids);
    for (const [file, value] of Object.entries(context)) fs.writeFileSync(path.join(argv[2], file), JSON.stringify(value, null, 2));
    for (const r of context['runs.json']) console.log(`${r.id} ${r.published}`);
    return 0;
  }
  if ((argv.length === 2 || argv.length === 3) && argv[0] === '--recent-tries') {
    const [slug, only] = argv.slice(1);
    const versions = new Map(readSprint(slug).tasks.map((t) => [t.id, t.planVersion]));
    const [issues, runs] = await Promise.all([only ? [] : listIssues(gh, LABELS.planChange, 'open'), sessionRuns(gh, slug, startOf('HEAD', slug).time)]);
    const named = only ? [only].filter((id) => versions.has(id)) : planChangeTasks(issues.map((i) => i.title), slug, versions);
    for (const id of named) {
      for (const runId of recentRunTries(runs, id, versions.get(id))) console.log(`${id} ${runId}`);
    }
    return 0;
  }
  if (argv.length === 3 && argv[0] === '--session-line') {
    const line = sessionLine(readSessionStats(argv[2]), argv[1]);
    if (line) console.log(line);
    return 0;
  }
  throw new plan.CannotRun('usage: sprint-controller.js [--active [TIME] | --new-sprint BASE HEAD | --usage-limit SLUG OUT | --plan-change SLUG TASK SUMMARY BODY | --no-change SLUG TASK PLAN_VERSION MODE OUT | --session-line MODE OUT | --recent-tries SLUG [TASK] | --dashboard SLUG | --retro-context SLUG OUT | --log-facts OUT | --agent-table MODE AGENT SLUG]');
}

// Above the entry point: a run of this script has sprint-plan.js read the
// agents of the agent table from this file.
module.exports = { decide, act, DASHBOARD_FILLS, elapsedText, clockText, capText, readSessionStats, mainModel, agentRow, agentsFor, agentTableLines, TURN_CAP, SESSION_EFFORTS, pullOf, halt, activeSprints, sprintIssue, readHalts, checkNewSprint, manualTests, parseRunTitle, mergedSince, readOpen, pass, advanceLogs, noChangeLine, parseNoChange, readNoChange, postNoChange, planChangeAction, sessionRuns, recentRunTries, planChangeTasks, fiveHourReset, usageLimitBody, readUsageLimit, sessionLine, retroContext, PageFull, CAPS, AGENTS, AGENT_TABLE };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  }, (err) => {
    // Exit 1 means the one-active-sprint check failed, so any other failure exits 2.
    console.error(err instanceof plan.CannotRun ? err.message : err.stack);
    process.exitCode = 2;
  });
}
