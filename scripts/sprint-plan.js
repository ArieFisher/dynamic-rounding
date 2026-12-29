#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Parser and validator for sprint folders, and the one definition of their
 * format. A session running the sprint-plan skill writes this format, and
 * the skill points here.
 *
 * A sprint folder is docs/sprint-plans/<slug>/ with a kebab-case slug. The
 * slug starts with the number of the pull request that adds the folder,
 * padded with zeros to four digits, as in `0945-capture-submit-rest`, so the
 * folders sort in the order their plans opened. The folder holds exactly
 * these files:
 *
 *   sprint.md       Front matter:
 *                     plan_version: <integer>
 *                     claude_effort: <the effort of the sprint's task
 *                             sessions on Claude Code>   (optional; when
 *                             absent, the agent table's)
 *                   A body holding a
 *                   `## Simplicity` section, which
 *                   docs/conventions/plans.md requires of every plan ("Test
 *                   a plan for simplicity before it is final"),
 *                   and a `## Dependency graph` section holding one
 *                   ```mermaid block: the text dependencyGraph() writes from
 *                   the task files. The check prints the block it expects.
 *                   A line `# Sprint Log` outside a fenced code block ends
 *                   the plan: the text below it is the sprint's log, written
 *                   when the sprint ends. Its headings are not sections.
 *   tasks/<id>.md   One file per task. Front matter:
 *                     id: <kebab-case, the file name without .md>
 *                     branch_prefix: <a prefix AGENTS.md lists under "Prefixes",
 *                                     other than plan>
 *                     depends_on: [<id>, ...]   (optional; none when absent)
 *                     agent: <an agent the agent table in sprint-controller.js
 *                             lists for coding>   (optional; when absent, the
 *                             sprint controller assigns one)
 *                     plan_version: <integer>
 *                   A body holding `## Goal` with text under it and
 *                   `## Acceptance tests` with at least one `- ` item.
 *                   A task whose body names `/simplify` holds `agent: claude`,
 *                   because that skill ships with Claude Code alone.
 *
 * Front matter sits between two `---` lines, one `key: value` per line; a
 * list is written `[a, b]`. It holds no other key and no key twice. A
 * heading inside a fenced code block is not a section.
 *
 * Dependencies name tasks of the same sprint and form no cycle.
 *
 * Plan versions, compared with the merge base: a new sprint and each of its
 * tasks start at 1. A change to any file of an existing sprint raises the
 * sprint's plan_version by exactly 1, and each added or changed task file
 * carries the new plan_version. No task carries a plan_version above the
 * sprint's. A change to line ends alone, to the blank lines and spaces at
 * the end of a file or above sprint.md's log line, or to sprint.md's log
 * is no change.
 *
 * Branch names: a task's branch is `<branch_prefix>/<slug>-<id>-v<plan_version>`,
 * with the task's own plan_version. A replan's branch is
 * `plan/<slug>-v<plan_version>`, with the sprint's new plan_version. A
 * retrospective session's branch is `docs/<slug>-sprint-log`.
 *
 * Usage:
 *   sprint-plan.js --range BASE HEAD [PULL]
 *     Checks every sprint folder that HEAD changes since its merge base with
 *     BASE. A sprint folder HEAD removes is not checked. With PULL, the pull
 *     request's number, also checks that the name of each folder HEAD adds
 *     starts with it.
 *   sprint-plan.js --branch NAME BASE HEAD
 *     The plan version check. When NAME is a task branch of a sprint folder
 *     at BASE, checks that the task file at BASE carries the plan_version
 *     the branch name holds. When NAME is a replan's branch of one, checks
 *     that the name and the sprint.md at HEAD both hold the plan_version one
 *     above the sprint.md at BASE. --range passes a branch that leaves the
 *     sprint folder alone, and the sprint controller reads a merged replan's
 *     name as proof that the plan_version rose.
 * Exits 0 when the check passes or has nothing to check, 1 when it fails,
 * and 2 when it cannot run.
 * Node standard library only.
 * Documents point to this comment.
 */

'use strict';

const childProcess = require('child_process');

const ROOT = 'docs/sprint-plans/';
const SPRINT_FILE = 'sprint.md';
const GRAPH_SECTION = 'Dependency graph';
const TASK_FILE = /^tasks\/([^/]+)\.md$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INTEGER = /^[1-9][0-9]*$/;
// A fence line: its marker, then its info string.
const FENCE = /^\s*(```|~~~)(.*)$/;
// A heading takes up to three spaces before its marker in CommonMark.
const LOG_LINE = /^ {0,3}# Sprint Log\s*$/;

class CannotRun extends Error {}

// Each file kind's front matter keys, with whether a key holds a list. A
// key outside its file kind's list is an error, so a misspelled key never
// reads as an absent one. Task files on main from before dependencies
// replaced areas still hold `area`, and still run: the controller parses
// the active sprint alone, the range check reads a folder only when a
// branch changes it, and the branch check reads only ids and versions.
const SPRINT_KEYS = { plan_version: false, claude_effort: false };
const TASK_KEYS = { id: false, branch_prefix: false, depends_on: true, agent: false, plan_version: false };

// The skill's name on its own: not `/simplify-data`, the plugin's toggle
// command, and not a part of a path.
const SIMPLIFY = /(?<![\w./-])\/simplify(?![\w/-])/;

// `plan/` is the prefix of a branch that changes a plan, so no task branch uses it.
const PLAN_PREFIX = 'plan';

function readFrontMatter(text, keys, where, errors) {
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
  if (!match) {
    errors.push(`${where}: no front matter between two --- lines`);
    return null;
  }
  const fields = {};
  const seen = new Set();
  for (const line of match[1].split('\n')) {
    if (!line.trim()) continue;
    const pair = /^([a-z_]+):[ \t]*(.*)$/.exec(line);
    if (!pair) {
      errors.push(`${where}: front matter line is not "key: value": ${line}`);
      continue;
    }
    const [, key, raw] = pair;
    const list = /^\[(.*)\]$/.exec(raw.trim());
    const repeated = seen.has(key);
    seen.add(key);
    if (!Object.hasOwn(keys, key)) errors.push(`${where}: unknown front matter key: ${key}`);
    else if (repeated) errors.push(`${where}: repeated front matter key: ${key}`);
    else if (Boolean(list) !== keys[key]) errors.push(`${where}: ${key} ${keys[key] ? 'is not' : 'is'} a list`);
    else fields[key] = list ? list[1].split(',').map((item) => item.trim()).filter(Boolean) : raw.trim();
  }
  return { fields, body: text.slice(match[0].length) };
}

// The lines of a text, each with whether it sits inside a fenced code
// block. A heading there is example text.
function fencedLines(text) {
  let fence = null;
  return text.split('\n').map((line) => {
    const marker = FENCE.exec(line);
    if (marker && !fence) fence = marker[1];
    else if (marker && marker[1] === fence) fence = null;
    return { line, fenced: Boolean(fence) };
  });
}

// The plan a sprint folder's file holds, as the plan-version rule compares
// it: line ends as LF, sprint.md cut at its log line, and the blank lines
// and spaces at the end left out.
const isLogLine = (l) => !l.fenced && LOG_LINE.test(l.line);

function planText(file, raw) {
  const text = raw.replace(/\r\n/g, '\n');
  const lines = file === SPRINT_FILE ? fencedLines(text) : [];
  const end = lines.findIndex(isLogLine);
  return (end < 0 ? text : lines.slice(0, end).map((l) => l.line).join('\n')).trimEnd();
}

// Whether a sprint.md text holds a sprint log.
const holdsLog = (raw) => fencedLines(raw.replace(/\r\n/g, '\n')).some(isLogLine);

function readSections(body) {
  const sections = {};
  let current = null;
  for (const { line, fenced } of fencedLines(body)) {
    const heading = !fenced && /^## (.+?)\s*$/.exec(line);
    if (heading) {
      current = heading[1];
      sections[current] = [];
    } else if (current) {
      sections[current].push(line);
    }
  }
  return sections;
}

function readVersion(fields, where, errors) {
  if (!INTEGER.test(fields.plan_version || '')) {
    errors.push(`${where}: plan_version is not a positive integer`);
    return null;
  }
  return Number(fields.plan_version);
}

// Read on each call, not at the top: sprint-controller.js requires this file
// when it loads.
const controller = () => require('./sprint-controller.js');

function checkOneOf(fields, key, allowed, where, errors) {
  if (!allowed.includes(fields[key])) errors.push(`${where}: ${key} is not one of ${allowed.join(', ')}`);
}

function readTask(id, text, prefixes, errors) {
  const where = `tasks/${id}.md`;
  const front = readFrontMatter(text, TASK_KEYS, where, errors);
  if (!front) return null;
  const f = front.fields;
  const taskPrefixes = prefixes.filter((p) => p !== PLAN_PREFIX);
  if (!ID.test(id)) errors.push(`${where}: the file name is not a kebab-case id`);
  if (f.id !== id) errors.push(`${where}: id does not match the file name`);
  checkOneOf(f, 'branch_prefix', taskPrefixes, where, errors);
  if (f.agent !== undefined) checkOneOf(f, 'agent', controller().agentsFor('coding'), where, errors);
  if (SIMPLIFY.test(front.body) && f.agent !== 'claude') {
    errors.push(`${where}: names /simplify, which runs on Claude Code alone, so agent must be claude`);
  }
  const sections = readSections(front.body);
  const goal = (sections.Goal || []).join('\n').trim();
  const tests = (sections['Acceptance tests'] || []).filter((line) => /^- \S/.test(line));
  if (!goal) errors.push(`${where}: no text under ## Goal`);
  if (!tests.length) errors.push(`${where}: no - item under ## Acceptance tests`);
  return {
    id,
    branchPrefix: f.branch_prefix,
    dependsOn: f.depends_on || [],
    agent: f.agent,
    planVersion: readVersion(f, where, errors),
    goal,
    acceptanceTests: tests.map((line) => line.slice(2).trim()),
  };
}

const mermaidFence = (lines) => ['```mermaid', ...lines, '```'].join('\n');

// The tasks' depends_on as a fenced Mermaid flowchart: an arrow runs from
// each dependency to the task that waits on it. fills, when given, maps a
// class name to its style, and classOf maps a task id to its class name.
// labels maps a task id to its node's text; a task with none shows its id.
// A node id carries a prefix, so a task id Mermaid reserves, such as `end`,
// still reads as a node.
function dependencyGraph(tasks, fills = {}, classOf = new Map(), labels = new Map()) {
  const node = (id) => `t_${id.replace(/-/g, '_')}`;
  const sorted = [...tasks].sort((a, b) => (a.id < b.id ? -1 : 1));
  return mermaidFence([
    'flowchart TD',
    ...sorted.map((t) => `  ${node(t.id)}["${labels.get(t.id) || t.id}"]`),
    ...sorted.flatMap((t) => [...t.dependsOn].sort().map((dep) => `  ${node(dep)} --> ${node(t.id)}`)),
    ...Object.entries(fills).flatMap(([name, style]) => {
      const ids = sorted.filter((t) => classOf.get(t.id) === name).map((t) => node(t.id));
      return [`  classDef ${name} ${style}`, ...(ids.length ? [`  class ${ids.join(',')} ${name}`] : [])];
    }),
  ]);
}

// The first Mermaid block in a section's lines, fenced as dependencyGraph
// fences it, or null.
function mermaidBlock(lines) {
  const fences = lines.map((line) => FENCE.exec(line));
  const start = fences.findIndex((f) => f && f[2].trim() === 'mermaid');
  if (start < 0) return null;
  const end = fences.findIndex((f, i) => i > start && f && f[1] === fences[start][1] && !f[2].trim());
  if (end < 0) return null;
  return mermaidFence(lines.slice(start + 1, end).map((line) => line.trimEnd()).join('\n').trim().split('\n'));
}

// The cycle walk visits each task once, so it is bounded by the task count.
function findCycle(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const state = new Map();
  function visit(id, trail) {
    if (state.get(id) === 'done') return null;
    if (state.get(id) === 'open') return [...trail.slice(trail.indexOf(id)), id];
    state.set(id, 'open');
    for (const next of byId.get(id).dependsOn) {
      if (!byId.has(next)) continue;
      const cycle = visit(next, [...trail, id]);
      if (cycle) return cycle;
    }
    state.set(id, 'done');
    return null;
  }
  for (const id of byId.keys()) {
    const cycle = visit(id, []);
    if (cycle) return cycle;
  }
  return null;
}

// files: a Map from a path inside the sprint folder to the file's text.
function parseSprint(files, prefixes) {
  const errors = [];
  const tasks = [];
  let planVersion = null;
  let claudeEffort;
  let graph = null;
  for (const [file, raw] of files) {
    const text = planText(file, raw);
    const task = TASK_FILE.exec(file);
    if (file === SPRINT_FILE) {
      const front = readFrontMatter(text, SPRINT_KEYS, SPRINT_FILE, errors);
      if (!front) continue;
      planVersion = readVersion(front.fields, SPRINT_FILE, errors);
      claudeEffort = front.fields.claude_effort;
      if (claudeEffort !== undefined) checkOneOf(front.fields, 'claude_effort', controller().SESSION_EFFORTS, SPRINT_FILE, errors);
      const sections = readSections(front.body);
      if (!('Simplicity' in sections)) errors.push(`${SPRINT_FILE}: no ## Simplicity section`);
      graph = mermaidBlock(sections[GRAPH_SECTION] || []);
    } else if (task) {
      const parsed = readTask(task[1], text, prefixes, errors);
      if (parsed) tasks.push(parsed);
    } else {
      errors.push(`${file}: not sprint.md or tasks/<id>.md`);
    }
  }
  if (!files.has(SPRINT_FILE)) errors.push(`no ${SPRINT_FILE}`);
  if (!tasks.length) errors.push('no task file');
  return { planVersion, claudeEffort, tasks, graph, errors };
}

function checkSprint(headFiles, baseFiles, prefixes) {
  const head = parseSprint(headFiles, prefixes);
  const errors = head.errors;
  const ids = new Set(head.tasks.map((t) => t.id));
  for (const task of head.tasks) {
    for (const dep of task.dependsOn) {
      if (!ids.has(dep)) errors.push(`tasks/${task.id}.md: depends_on names no task: ${dep}`);
    }
    if (head.planVersion && task.planVersion > head.planVersion) {
      errors.push(`tasks/${task.id}.md: plan_version is above the sprint's`);
    }
  }
  const cycle = findCycle(head.tasks);
  if (cycle) errors.push(`depends_on holds a cycle: ${cycle.join(' -> ')}`);
  // The graph check sits here, not in parseSprint, so the controller still
  // runs a sprint folder on main written before the graph section existed.
  const graph = dependencyGraph(head.tasks);
  if (headFiles.has(SPRINT_FILE) && head.graph !== graph) {
    errors.push(`${SPRINT_FILE}: the ## ${GRAPH_SECTION} section does not hold the task files' graph. Write this block under it:\n${graph}`);
  }
  if (head.planVersion === null) return errors;

  const plan = (files, f) => (files.has(f) ? planText(f, files.get(f)) : null);
  const changed = [...headFiles.keys()].filter((f) => !baseFiles || plan(baseFiles, f) !== plan(headFiles, f));
  const removed = baseFiles ? [...baseFiles.keys()].filter((f) => !headFiles.has(f)) : [];
  let expected;
  if (!baseFiles) {
    expected = 1;
  } else if (changed.length || removed.length) {
    const base = parseSprint(baseFiles, prefixes);
    if (base.planVersion === null) {
      errors.push('the merge base holds no readable sprint plan_version');
      return errors;
    }
    expected = base.planVersion + 1;
  } else {
    return errors;
  }
  if (head.planVersion !== expected) {
    errors.push(`${SPRINT_FILE}: plan_version is ${head.planVersion}, expected ${expected}`);
  }
  for (const task of head.tasks) {
    if (changed.includes(`tasks/${task.id}.md`) && task.planVersion !== expected) {
      errors.push(`tasks/${task.id}.md: added or changed, so plan_version must be ${expected}`);
    }
  }
  return errors;
}

function taskBranch(slug, task) {
  return `${task.branchPrefix}/${slug}-${task.id}-v${task.planVersion}`;
}

function replanBranch(slug, planVersion) {
  return `${PLAN_PREFIX}/${slug}-v${planVersion}`;
}

const retroBranch = (slug) => `docs/${slug}-sprint-log`;
const isRetroBranch = (name) => new RegExp(`^${retroBranch('.+')}$`).test(name);

// A sprint folder merged before the kebab-case check can hold any character.
function readReplanBranch(name, slug) {
  const literal = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`^${PLAN_PREFIX}/${literal}-v([1-9][0-9]*)$`).exec(name);
  return match ? Number(match[1]) : null;
}

// The regular expression takes the last `-v<digits>`, so an id that itself
// ends in `-v<digits>` still reads back whole.
function readTaskBranch(name, slug, ids) {
  const match = /^([a-z]+)\/(.+)-v([1-9][0-9]*)$/.exec(name);
  if (!match || match[1] === PLAN_PREFIX || !match[2].startsWith(`${slug}-`)) return null;
  const id = match[2].slice(slug.length + 1);
  return ids.has(id) ? { id, planVersion: Number(match[3]) } : null;
}

// The allowed prefixes are the ones AGENTS.md lists before its "Never" clause.
function branchPrefixes(agentsText) {
  const line = agentsText.split('\n').find((l) => l.includes('**Prefixes,**'));
  const listed = line ? line.split('Never')[0] : '';
  const prefixes = [...listed.matchAll(/`([a-z]+)\/`/g)].map((m) => m[1]);
  if (!prefixes.length) throw new CannotRun('AGENTS.md lists no branch prefixes on its **Prefixes,** line');
  return prefixes;
}

function runGit(args) {
  try {
    return childProcess.execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    throw new CannotRun(`git ${args.join(' ')} failed: ${(err.stderr || err.message).trim()}`);
  }
}

// Git reads pathspecs relative to the current folder, so every call runs
// from the repository root.
let topLevel = null;

function git(args) {
  topLevel = topLevel || runGit(['rev-parse', '--show-toplevel']).trim();
  return runGit(['-C', topLevel, ...args]);
}

// -z keeps a path with non-ASCII characters unquoted.
function gitPaths(args) {
  return git([...args.slice(0, 1), '-z', ...args.slice(1)]).split('\0').filter(Boolean);
}

function readFolder(rev, slug) {
  const prefix = `${ROOT}${slug}/`;
  const paths = gitPaths(['ls-tree', '-r', '--name-only', rev, '--', prefix]);
  if (!paths.length) return null;
  return new Map(paths.map((p) => [p.slice(prefix.length), git(['show', `${rev}:${p}`])]));
}

// Every sprint folder at rev: a folder under ROOT that holds sprint.md.
function readSprintFolders(rev) {
  const slugs = gitPaths(['ls-tree', '-r', '--name-only', rev, '--', ROOT])
    .map((p) => p.slice(ROOT.length).split('/'))
    .filter((parts) => parts.length === 2 && parts[1] === SPRINT_FILE)
    .map((parts) => parts[0]);
  return slugs.map((slug) => ({ slug, files: readFolder(rev, slug) }));
}

function prefixesAt(rev) {
  return branchPrefixes(git(['show', `${rev}:AGENTS.md`]));
}

function checkReplan(name, slug, named, basePlan, headPlan) {
  const expected = basePlan.planVersion + 1;
  if (named === expected && headPlan.planVersion === expected) return 0;
  console.error(`${name}: a replan raises plan_version to ${expected}, but the branch name holds ${named} and ${ROOT}${slug}/${SPRINT_FILE} holds ${headPlan.planVersion ?? 'none'}`);
  return 1;
}

function checkBranch(name, base, head) {
  const prefixes = prefixesAt(base);
  for (const { slug, files } of readSprintFolders(base)) {
    const basePlan = parseSprint(files, prefixes);
    const replanVersion = readReplanBranch(name, slug);
    if (replanVersion !== null) {
      return checkReplan(name, slug, replanVersion, basePlan, parseSprint(readFolder(head, slug) || new Map(), prefixes));
    }
    const { tasks } = basePlan;
    const branch = readTaskBranch(name, slug, new Set(tasks.map((t) => t.id)));
    if (!branch) continue;
    const task = tasks.find((t) => t.id === branch.id);
    if (task.planVersion === branch.planVersion) return 0;
    console.error(`${name}: built from plan_version ${branch.planVersion}, but ${ROOT}${slug}/tasks/${task.id}.md carries ${task.planVersion}`);
    return 1;
  }
  return 0;
}

function main(argv) {
  if (argv.length === 4 && argv[0] === '--branch') return checkBranch(argv[1], argv[2], argv[3]);
  const [mode, , head, pull] = argv;
  if (argv.length < 3 || argv.length > 4 || mode !== '--range' || (pull !== undefined && !INTEGER.test(pull))) {
    throw new CannotRun('usage: sprint-plan.js --range BASE HEAD [PULL] | --branch NAME BASE HEAD');
  }
  const base = git(['merge-base', argv[1], head]).trim();
  const slugs = new Set();
  for (const p of gitPaths(['diff', '--name-only', '--no-renames', base, head, '--', ROOT])) {
    const parts = p.slice(ROOT.length).split('/');
    if (parts.length > 1) slugs.add(parts[0]);
  }
  if (!slugs.size) return 0;
  const prefixes = prefixesAt(head);
  let failed = false;
  for (const slug of slugs) {
    const headFiles = readFolder(head, slug);
    if (!headFiles) continue;
    const baseFiles = readFolder(base, slug);
    const errors = checkSprint(headFiles, baseFiles, prefixes);
    const number = pull && `${pull.padStart(4, '0')}-`;
    if (number && !baseFiles && !slug.startsWith(number)) errors.push(`the folder name does not start with this pull request's number: ${number}`);
    if (!ID.test(slug)) errors.push('the folder name is not a kebab-case slug');
    for (const error of errors) console.error(`${ROOT}${slug}/ ${error}`);
    failed = failed || errors.length > 0;
  }
  return failed ? 1 : 0;
}

// Above the entry point: a run of this script loads sprint-controller.js,
// which requires this file.
module.exports = {
  ROOT, ID, CannotRun, git, parseSprint, checkSprint, dependencyGraph, branchPrefixes, prefixesAt,
  readFolder, readSprintFolders, taskBranch, replanBranch, retroBranch, isRetroBranch, readReplanBranch, readTaskBranch, holdsLog,
};

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    // Exit 1 means an invalid plan, so any other failure exits 2.
    console.error(err instanceof CannotRun ? err.message : err.stack);
    process.exitCode = 2;
  }
}
