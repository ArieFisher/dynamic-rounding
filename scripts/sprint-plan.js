#!/usr/bin/env node
/**
 * Parser and validator for sprint folders, and the one definition of their
 * format. A session running the sprint-plan skill writes this format, and
 * the skill points here.
 *
 * A sprint folder, docs/sprint-plans/<slug>/, holds exactly these files:
 *
 *   sprint.md       Front matter `plan_version: <integer>`. A body holding a
 *                   `## Simplicity` section, which AGENTS.md requires of every
 *                   plan ("Test a plan for simplicity before it is final").
 *   tasks/<id>.md   One file per task. Front matter:
 *                     id: <kebab-case, the file name without .md>
 *                     branch_prefix: <a prefix AGENTS.md lists under "Prefixes",
 *                                     other than plan>
 *                     depends_on: [<id>, ...]   (optional; none when absent)
 *                     area: <name>              (optional)
 *                     plan_version: <integer>
 *                   A body holding `## Goal` with text under it and
 *                   `## Acceptance tests` with at least one `- ` item.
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
 * sprint's.
 *
 * Usage: sprint-plan.js --range BASE HEAD
 *
 * Checks every sprint folder that HEAD changes since its merge base with
 * BASE. A sprint folder HEAD removes is not checked. Exits 0 when every
 * changed sprint folder is valid or none changed, 1 when one is not, and 2
 * when it cannot run the check.
 * Node standard library only.
 */

'use strict';

const childProcess = require('child_process');

const ROOT = 'docs/sprint-plans/';
const SPRINT_FILE = 'sprint.md';
const TASK_FILE = /^tasks\/([^/]+)\.md$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const INTEGER = /^[1-9][0-9]*$/;

class CannotRun extends Error {}

// Each file kind's front matter keys, with whether a key holds a list. A
// key outside its file kind's list is an error, so a misspelled key never
// reads as an absent one.
const SPRINT_KEYS = { plan_version: false };
const TASK_KEYS = { id: false, branch_prefix: false, depends_on: true, area: false, plan_version: false };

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

// A heading inside a fenced code block is example text, not a section.
function readSections(body) {
  const sections = {};
  let current = null;
  let fence = null;
  for (const line of body.split('\n')) {
    const marker = /^\s*(```|~~~)/.exec(line);
    if (marker && !fence) fence = marker[1];
    else if (marker && marker[1] === fence) fence = null;
    const heading = !fence && /^## (.+?)\s*$/.exec(line);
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

function readTask(id, text, prefixes, errors) {
  const where = `tasks/${id}.md`;
  const front = readFrontMatter(text, TASK_KEYS, where, errors);
  if (!front) return null;
  const f = front.fields;
  const taskPrefixes = prefixes.filter((p) => p !== PLAN_PREFIX);
  if (!ID.test(id)) errors.push(`${where}: the file name is not a kebab-case id`);
  if (f.id !== id) errors.push(`${where}: id does not match the file name`);
  if (!taskPrefixes.includes(f.branch_prefix)) {
    errors.push(`${where}: branch_prefix is not one of ${taskPrefixes.join(', ')}`);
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
    area: f.area || null,
    planVersion: readVersion(f, where, errors),
    goal,
    acceptanceTests: tests.map((line) => line.slice(2).trim()),
  };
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
  for (const [file, raw] of files) {
    const text = raw.replace(/\r\n/g, '\n');
    const task = TASK_FILE.exec(file);
    if (file === SPRINT_FILE) {
      const front = readFrontMatter(text, SPRINT_KEYS, SPRINT_FILE, errors);
      if (!front) continue;
      planVersion = readVersion(front.fields, SPRINT_FILE, errors);
      if (!('Simplicity' in readSections(front.body))) {
        errors.push(`${SPRINT_FILE}: no ## Simplicity section`);
      }
    } else if (task) {
      const parsed = readTask(task[1], text, prefixes, errors);
      if (parsed) tasks.push(parsed);
    } else {
      errors.push(`${file}: not sprint.md or tasks/<id>.md`);
    }
  }
  if (!files.has(SPRINT_FILE)) errors.push(`no ${SPRINT_FILE}`);
  if (!tasks.length) errors.push('no task file');
  return { planVersion, tasks, errors };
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
  if (head.planVersion === null) return errors;

  const changed = [...headFiles.keys()].filter((f) => !baseFiles || baseFiles.get(f) !== headFiles.get(f));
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

// The allowed prefixes are the ones AGENTS.md lists before its "Never" clause.
function branchPrefixes(agentsText) {
  const line = agentsText.split('\n').find((l) => l.includes('**Prefixes,**'));
  const listed = line ? line.split('Never')[0] : '';
  const prefixes = [...listed.matchAll(/`([a-z]+)\/`/g)].map((m) => m[1]);
  if (!prefixes.length) throw new CannotRun('AGENTS.md lists no branch prefixes on its **Prefixes,** line');
  return prefixes;
}

// Git reads pathspecs relative to the current folder, so every call runs
// from the repository root.
let topLevel = null;

function git(args) {
  const prefix = topLevel ? ['-C', topLevel] : [];
  try {
    return childProcess.execFileSync('git', [...prefix, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    throw new CannotRun(`git ${args.join(' ')} failed: ${(err.stderr || err.message).trim()}`);
  }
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

function main(argv) {
  if (argv.length !== 3 || argv[0] !== '--range') {
    throw new CannotRun('usage: sprint-plan.js --range BASE HEAD');
  }
  topLevel = git(['rev-parse', '--show-toplevel']).trim();
  const head = argv[2];
  const base = git(['merge-base', argv[1], head]).trim();
  const slugs = new Set();
  for (const p of gitPaths(['diff', '--name-only', '--no-renames', base, head, '--', ROOT])) {
    const parts = p.slice(ROOT.length).split('/');
    if (p.startsWith(ROOT) && parts.length > 1) slugs.add(parts[0]);
  }
  if (!slugs.size) return 0;
  const prefixes = branchPrefixes(git(['show', `${head}:AGENTS.md`]));
  let failed = false;
  for (const slug of slugs) {
    const headFiles = readFolder(head, slug);
    if (!headFiles) continue;
    const errors = checkSprint(headFiles, readFolder(base, slug), prefixes);
    for (const error of errors) console.error(`${ROOT}${slug}/ ${error}`);
    failed = failed || errors.length > 0;
  }
  return failed ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    // Exit 1 means an invalid plan, so any other failure exits 2.
    console.error(err instanceof CannotRun ? err.message : err.stack);
    process.exitCode = 2;
  }
}

module.exports = { parseSprint, checkSprint, branchPrefixes };
