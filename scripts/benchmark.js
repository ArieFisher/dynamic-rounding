#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * The steps of the benchmark workflow that read no network: the sessions a
 * benchmark runs, the prompt of each session and of the comparison, and the
 * figures.
 *
 * A benchmark runs one skill on a list of files RUNS_EACH times for each of
 * its two runs inputs, every session on its own runner. A runs input holds
 * an agent, an LLM, and an optional effort: "agent, LLM[, effort]", and an
 * optional skill branch from the workflow input beside it. Each session runs
 * on its runs input's LLM, with the provider of its agent's coding row in the
 * agent table, under the turn cap, and at its runs input's effort, or at the
 * row's effort when the runs input holds none; an effort the runs input holds
 * also holds for the session's subagents. A session with a skill branch runs
 * that branch's copy of the skill in place of main's, so a benchmark can
 * compare two versions of one skill. The comparison runs on the compare
 * input, written and read as a runs input with no skill branch, so a person
 * chooses its agent, LLM, and effort at each start.
 *
 * With planted faults on, each session's checkout first gets the faults that
 * scripts/planted-faults.js plants, and the report holds each session's score.
 *
 * Usage, from the repository root:
 *   benchmark.js --plan
 *     Reads SKILL, FILES, RUNS_1, RUNS_2, SKILL_BRANCH_1, SKILL_BRANCH_2,
 *     COMPARE, and PLANTED_FAULTS, and prints the lines skill=, max_turns=,
 *     compare=<the comparison's agent, LLM, provider, and effort as JSON>,
 *     suites=<test suite commands as JSON>, and matrix=<sessions as JSON>,
 *     for GITHUB_OUTPUT. Fails on a skill with no SKILL.md or one that names
 *     a missing conventions file, a file outside the repository or missing, a
 *     runs input or compare input with an
 *     unknown agent, a missing LLM or one that is not one word, an unknown
 *     effort, or more than three parts, a skill branch that is not a plain
 *     branch name, and on a tests workflow with no node suite command. With
 *     PLANTED_FAULTS "true", also fails when FILES is not the planted fault
 *     list's one file, or when the list no longer fits that file.
 *   benchmark.js --prompt OUT
 *     Prints the session prompt for SKILL and FILES, with OUT as its output
 *     folder. With SKILL_BRANCH set, it first copies the skill's folder from
 *     that branch to BRANCH_SKILL_DIR, and the prompt names that copy; fails
 *     when the branch holds no SKILL.md for the skill.
 *   benchmark.js --salvage OUT
 *     For a session that stopped before its output file held a findings
 *     section: writes the findings lines the skill left in the files at the
 *     top of docs/private/ under that heading, at the top of OUT/output.md.
 *     Changes nothing when the output file holds the heading or no such file
 *     holds a findings line.
 *   benchmark.js --figures DIR
 *   benchmark.js --compare DIR
 *   benchmark.js --report DIR REPLY
 *     Print the figures: the cost table and the benefit table, one column for
 *     each combination of agent, LLM, provider, effort, and subagent effort,
 *     then one row for each session. Or print the comparison prompt: the
 *     instructions, SKILL's instructions, each conventions file they name, and
 *     each session's output and changes, each cut at PART_BYTES. Or print the
 *     benchmark report: the figures with the benefit table's findings rows, the findings
 *     by session, and the pool, all computed from the pool in the comparison
 *     reply REPLY; fails when REPLY holds no pool in the shape the comparison
 *     instructions ask for. DIR holds one folder
 *     per session that uploaded its files; MATRIX, the plan's sessions, adds
 *     a row for each session that did not.
 *   benchmark.js --diagnose DIR COMPARISON
 *   benchmark.js --explain DIR COMPARISON [REPLY]
 *     Print the prompt of the benchmark diagnosis: the instructions, the facts
 *     this script finds in the sessions of DIR and in the reply tries in
 *     COMPARISON, the report in COMPARISON, and the evidence. Or print the
 *     report's section on what went wrong, from the diagnosis in REPLY; fails
 *     when REPLY leaves out a fact or does not have the shape the instructions
 *     ask for. With no REPLY the section holds the facts alone.
 * Exits 0 on success and 2 when it cannot run.
 * Node standard library only.
 * Documents point to this comment.
 */

'use strict';

const fs = require('fs');
const childProcess = require('child_process');
const path = require('path');
const { CannotRun } = require('./sprint-plan.js');
const { UNREAD_LOG, REASONING } = require('./subagent-log.js');
const { EFFORTS, TURN_CAP, agentRow, agentsFor, readSessionStats, mainModel, capText } = require('./sprint-controller.js');
const { FAILED_LINE } = require('./refactor-cost.js');
const plantedFaults = require('./planted-faults.js');

const ROOT = path.join(__dirname, '..');
const TEMPLATES = path.join(ROOT, '.github', 'benchmark');

// 5 sessions for each runs input: one combination's results vary from run to run,
// and the repeats show how far, so a gap between the two runs inputs can be
// told from that variation. The two runs inputs make 10 sessions, the most one
// benchmark runs: each session of the refactor skill on one file took about
// 10 minutes and 8 million tokens on Claude Code in two local runs on
// 2026-12-15 (estimate). The sessions run at once, so each session adds
// tokens, not time: 10 puts one benchmark near 80 million tokens. Whether
// that fits a usage window is not measured: the count is the product
// manager's choice of repeats, and a benchmark is started by hand.
// Documents point to this comment.
const RUNS_EACH = 5;
const RUNS_INPUTS = ['RUNS_1', 'RUNS_2'];
// docs/private/ is git-ignored, so the copy stays out of the session's
// changes, and a branch the skill switches to keeps it.
const BRANCH_SKILL_DIR = 'docs/private/benchmark-skill';
// Claude Code takes no 'none' effort; its command-line help, read on
// 2026-12-15, lists the other five.
const BENCHMARK_EFFORTS = EFFORTS.filter((e) => e !== 'none');
// The most bytes of each session's output and of its changes the comparison
// prompt holds, so one long session cannot fill the prompt. At the cap, 10
// sessions of two parts each make 800,000 bytes, about 200,000 tokens
// (estimate: 4 bytes a token for prose, fewer for code), which is not checked
// against the comparison LLM's context; when the comparison step fails, the
// report's first section states why. The largest of the three benchmarks of
// 2026-12-15 held 188,000 bytes after the cut over 6 sessions, about 313,000
// bytes at 10 sessions.
const PART_BYTES = 40000;
// Below 5 counted findings in a group, one finding moves a share by 20 points
// or more, so a share says more about the pool's size than about the
// sessions: the benefit table shows the count alone. The benchmark of
// 2026-12-16 showed 1 counted Group B finding as "20%".
// Documents point to this comment.
const SMALL_POOL = 5;
const TESTS_WORKFLOW = path.join(ROOT, '.github', 'workflows', 'tests.yml');

// The test suites each session's changes run after the session ends: every
// step of the tests workflow that runs one node command, so the list has one
// copy. The plan reads it from main, so a session cannot change which suites
// judge it. A step that needs an install or a key, such as the plugin
// validation, is no node call and stays out.
function suiteCommands(workflow = TESTS_WORKFLOW) {
  const commands = [...(readText(workflow) || '').matchAll(/^\s+(?:- )?run: (node [^\n]*?)\s*$/gm)].map((m) => m[1]);
  if (!commands.length) throw new CannotRun(`no node suite command in ${path.relative(ROOT, workflow)}`);
  return commands;
}

const words = (text) => (text || '').trim().split(/\s+/).filter(Boolean);

// The agent matches its key or its name in the agent table, in any case and
// with spaces, hyphens, and underscores left out, so "Claude Code", "claude",
// "claude-code", and "OpenCode" each match; the effort matches in any case.
// The LLM stays as typed, since it must match the provider's own name, and is
// not checked against a list: a session on an LLM its agent's provider does
// not serve fails at its first request. It must be one word of letters,
// digits, and . _ / : [ ] -, so it cannot break the figures' markdown tables.
// Documents point to this comment.
const squeeze = (text) => text.replace(/[\s_-]+/g, '').toLowerCase();
function runsInput(name, text, branchText) {
  const parts = (text || '').split(',').map((part) => part.trim());
  const [agentText, llm = ''] = parts;
  const effort = (parts[2] || '').toLowerCase();
  const said = squeeze(agentText);
  const row = agentsFor('coding').map((key) => agentRow('coding', key)).find((r) => [r.agent, r.name].some((n) => squeeze(n) === said));
  const usage = `${name} is ${JSON.stringify(text || '')}; write "agent, model [, effort]"`;
  if (!row) throw new CannotRun(`${usage}, with the agent one of ${agentsFor('coding').join(', ')}`);
  if (parts.length > 3 || !/^[\w./:[\]-]+$/.test(llm)) throw new CannotRun(usage);
  if (effort && !BENCHMARK_EFFORTS.includes(effort)) throw new CannotRun(`${usage}, with the effort one of ${BENCHMARK_EFFORTS.join(', ')}`);
  const branch = (branchText || '').trim();
  if (branch && (!/^[\w./-]+$/.test(branch) || branch.startsWith('-') || branch.includes('..'))) {
    throw new CannotRun(`the skill branch of ${name} is ${JSON.stringify(branch)}; write a branch name, or nothing for main`);
  }
  return { agent: row.agent, llm, provider: row.provider, effort: effort || row.effort, subagent_effort: effort, skill_branch: branch };
}

// The SKILL.md of one folder under .agents/skills/.
function skillFile(name) {
  const skill = (name || '').trim();
  const file = path.join(ROOT, '.agents', 'skills', skill, 'SKILL.md');
  if (!/^[a-z0-9-]+$/.test(skill) || !fs.existsSync(file)) throw new CannotRun(`no skill named ${JSON.stringify(skill)} under .agents/skills/`);
  return file;
}

// The conventions files a skill's text names, each once.
function conventionsFiles(skillText) {
  const files = [...new Set(skillText.match(/docs\/conventions\/[\w-]+\.md/g))];
  for (const file of files) {
    if (!fs.existsSync(path.join(ROOT, file))) throw new CannotRun(`the skill names ${file}, which does not exist`);
  }
  return files;
}

function plan(env) {
  const skill = (env.SKILL || '').trim();
  conventionsFiles(fs.readFileSync(skillFile(skill), 'utf8'));
  const files = words(env.FILES);
  if (!files.length) throw new CannotRun('no files');
  for (const file of files) {
    const full = path.resolve(ROOT, file);
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full)) throw new CannotRun(`no file ${JSON.stringify(file)} in the repository`);
  }
  if (env.PLANTED_FAULTS === 'true') {
    const list = plantedFaults.readList(path.join(ROOT, plantedFaults.LIST));
    if (files.length !== 1 || files[0] !== list.file) throw new CannotRun(`planted faults run on ${list.file} alone`);
    plantedFaults.plantedText(list, fs.readFileSync(path.join(ROOT, list.file), 'utf8'));
  }
  const runs = RUNS_INPUTS.map((name) => runsInput(name, env[name], env[name.replace('RUNS', 'SKILL_BRANCH')]));
  const sessions = runs.flatMap((run) => Array(RUNS_EACH).fill(run)).map((run, i) => ({ index: i + 1, ...run }));
  const { agent, llm, provider, effort } = runsInput('COMPARE', env.COMPARE);
  return { skill, max_turns: TURN_CAP, compare: { agent, llm, provider, effort }, suites: suiteCommands(), matrix: sessions };
}

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new CannotRun(`no value for {{${key}}}`);
    return values[key];
  });
}

// Copies the skill's folder on the branch, as the checkout fetched it, to
// BRANCH_SKILL_DIR. The checkout fetches every branch, so the script reads
// the branch's remote-tracking ref; a fetch of the branch alone at depth 1
// would make the checkout shallow and cut main's history at a merged branch.
function copyBranchSkill(skill, branch, root = ROOT) {
  const git = (...args) => childProcess.spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const ref = `refs/remotes/origin/${branch}`;
  const folder = `.agents/skills/${skill}/`;
  const listed = git('ls-tree', '-r', '-z', '--name-only', ref, '--', folder);
  const files = listed.status === 0 ? listed.stdout.split('\0').filter(Boolean) : [];
  if (!files.includes(`${folder}SKILL.md`)) throw new CannotRun(`the skill branch ${branch} holds no ${folder}SKILL.md`);
  fs.rmSync(path.join(root, BRANCH_SKILL_DIR), { recursive: true, force: true });
  for (const file of files) {
    const shown = git('show', `${ref}:${file}`);
    if (shown.status !== 0) throw new CannotRun(`cannot read ${file} from the skill branch ${branch}`);
    const target = path.join(root, BRANCH_SKILL_DIR, file.slice(folder.length));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, shown.stdout);
  }
}

// A findings line ends in its group, as the comparison instructions read it.
const FINDINGS_LINE = /\[[AB]\]\s*$/;
const FINDINGS_HEADING = /^## Findings[ \t]*$/m;

function salvageFindings(out, root = ROOT) {
  const outputFile = path.join(out, 'output.md');
  const output = readText(outputFile) || '';
  if (FINDINGS_HEADING.test(output)) return;
  const dir = path.join(root, 'docs', 'private');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.md')).map((e) => e.name).sort() : [];
  const lines = files.flatMap((name) => fs.readFileSync(path.join(dir, name), 'utf8').split('\n').filter((line) => FINDINGS_LINE.test(line)));
  if (!lines.length) return;
  fs.writeFileSync(outputFile, ['## Findings', '', ...lines, '', output].join('\n'));
}

function sessionPrompt(env, out, root = ROOT) {
  const skill = (env.SKILL || '').trim();
  const files = words(env.FILES).map((f) => `\`${f}\``).join(', ');
  const branch = (env.SKILL_BRANCH || '').trim();
  if (branch) copyBranchSkill(skill, branch, root);
  const skillDir = branch ? BRANCH_SKILL_DIR : `.agents/skills/${skill}`;
  return fill(fs.readFileSync(path.join(TEMPLATES, 'session.md'), 'utf8'), { skill, skill_dir: skillDir, files, out });
}

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

// Each session the plan ran, with the folder of the files it uploaded, or no
// folder when it uploaded none.
function sessionsIn(dir, matrix) {
  const uploaded = fs.readdirSync(dir)
    .map((name) => ({ path: path.join(dir, name), meta: readJson(path.join(dir, name, 'meta.json')) }))
    .filter((s) => s.meta && Number.isInteger(s.meta.index));
  const byIndex = new Map(uploaded.map((s) => [s.meta.index, s]));
  for (const meta of matrix || []) if (!byIndex.has(meta.index)) byIndex.set(meta.index, { path: null, meta });
  const sessions = [...byIndex.values()].sort((a, b) => a.meta.index - b.meta.index);
  if (!sessions.length) throw new CannotRun(`no sessions in ${dir}`);
  return sessions;
}

// The last counts line the session prompt asks for, as counts. The failed
// line the refactor skill's cost script prints for a file with no find
// subagent leaves the counts unread: they do not cover every file.
function findingsOf(output) {
  const text = output || '';
  if (FAILED_LINE.test(text)) return { a: null, b: null };
  const lines = [...text.matchAll(/^Findings: A (\d+), B (\d+)[ \t]*$/gm)];
  if (!lines.length) return { a: null, b: null };
  const [, a, b] = lines.at(-1);
  return { a: Number(a), b: Number(b) };
}

// The rounding of the cost and benefit tables: a time under a minute to the
// second and a longer one to a tenth of a minute, a cost to the cent, a count
// of findings to a tenth. The average rounds to the nearest step, and a value
// halfway between two steps rounds down. The steps are this fine so that a gap
// between two combinations keeps its size: under steps of 30 seconds and 50
// cents, the benchmark of 2026-12-16 showed average costs of $1.43 and $2.17,
// a gap of 52%, as $1.50 and $2.00, a gap of 33%.
// Documents point to this comment.
const minutesText = (seconds) => `${Math.round((seconds / 60) * 100) / 100} min`;
const MEASURES = {
  time: { step: (s) => (s < 60 ? 1 : 6), text: (s, mean) => (mean < 60 ? `${Math.round(s)} s` : minutesText(s)) },
  cost: { step: () => 0.01, text: (d) => `$${d.toFixed(2)}` },
  count: { step: () => 0.1, text: (n) => String(Math.round(n * 10) / 10) },
};

// The note on a combination's cell when some of its sessions went unread.
const readNote = (read, values) => (read.length < values.length ? ` (${read.length} of ${values.length} sessions read)` : '');

function averageText(values, measureName) {
  const measure = MEASURES[measureName];
  const read = values.filter(Number.isFinite);
  if (!read.length) return 'unread';
  const mean = read.reduce((total, v) => total + v, 0) / read.length;
  const step = measure.step(mean);
  const shown = measure.text(Math.ceil(mean / step - 0.5 - 1e-9) * step, mean);
  return `${shown}${readNote(read, values)}`;
}

// The display name of a model ID's last path part: a Claude ID as its family
// and version without a date, any other ID with spaces for hyphens, and the
// first letter in capitals.
// Documents point to this comment.
function modelName(id) {
  const last = id.split('/').pop();
  const claude = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(last);
  const name = claude ? `${claude[1]} ${claude[2]}${claude[3] ? `.${claude[3]}` : ''}` : last.replace(/[-_]+/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// The display name of the session's main model, as the session recorded it,
// or of the runs input's LLM when the session recorded none.
// Documents point to this comment.
const sessionModel = (stats, meta) => modelName(mainModel(stats) || meta.llm);

// Whether the comparison reads a session's findings lines: its output file
// holds the findings heading, and the cut the comparison prompt makes falls
// after the findings section. The script treats a session with the failed
// line as unread, as it treats that session's own counts. The comparison
// prompt marks each session read or unread from this one rule.
function findingsReadable(output) {
  if (output === null || FAILED_LINE.test(output)) return false;
  const shown = cut(output);
  const heading = FINDINGS_HEADING.exec(shown);
  if (!heading) return false;
  return Buffer.byteLength(output, 'utf8') <= PART_BYTES || /^## /m.test(shown.slice(heading.index + heading[0].length));
}

// Whether the output file's findings section holds a finding.
function holdsFinding(output) {
  const heading = FINDINGS_HEADING.exec(output || '');
  if (!heading) return false;
  return output.slice(heading.index + heading[0].length).split(/^## /m)[0].split('\n').some((line) => FINDINGS_LINE.test(line));
}

// The lines of the session's steps-not-followed section, as the session
// prompt asks for them: an empty list for one line "None", and null for no
// section or an empty one, which leaves the session unread. The section ends
// at the next heading. Models vary the form the prompt asks for, so the
// heading reads in any case and with words after it ("as written"), a "None"
// line may carry a list marker and no period, and a line of rule marks
// ("---") is no step.
function stepsNotFollowed(output) {
  const heading = /^## steps not followed\b.*$/im.exec(output || '');
  if (!heading) return null;
  const rest = output.slice(heading.index + heading[0].length);
  const next = rest.search(/^## /m);
  const lines = (next === -1 ? rest : rest.slice(0, next)).split('\n')
    .filter((line) => !/^\s*[-*_]{3,}\s*$/.test(line))
    .map((line) => line.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean);
  if (lines.length === 1 && /^none\.?$/i.test(lines[0])) return [];
  return lines.length ? lines : null;
}

// The suites that failed on the session's changes, from the record the
// session job writes after the session ends: one entry per suite command with
// its exit status, 124 when the command reached its time limit. Null for no
// record, an empty one, or one of the wrong shape.
function failingSuites(record) {
  const fits = Array.isArray(record) && record.length && record.every((r) => r && nonEmpty(r.suite) && Number.isInteger(r.exit));
  if (!fits) return null;
  return record.filter((r) => r.exit !== 0).map((r) => (r.exit === 124 ? `${r.suite} (timed out)` : r.suite));
}

function sessionFigures({ meta, path: p }) {
  const stats = (p && readSessionStats(p)) || {};
  const output = p ? readText(path.join(p, 'output.md')) : null;
  const steps = stepsNotFollowed(output);
  const failing = failingSuites(p ? readJson(path.join(p, 'suites.json')) : null);
  return {
    meta, stats, ...findingsOf(output), readable: findingsReadable(output),
    // The session prompt has the session write its output file before the
    // skill's first step, so a session with none most likely never ran, and
    // an untouched file is no score.
    planted: output === null ? null : readJson(path.join(p, 'planted.json')),
    steps, failing, followed: steps && !steps.length, passing: failing && !failing.length,
    holdsFinding: holdsFinding(output), model: sessionModel(stats, meta), tableRow: agentRow('coding', meta.agent),
  };
}

const GROUPS = ['A', 'B'];
// One line of text for a markdown table cell.
const cellText = (text) => text.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
const nonEmpty = (text) => typeof text === 'string' && text.trim() !== '';

// The JSON in a reply. The message holds the start of a reply with none, which
// often shows the cause.
function replyJson(reply, name) {
  const fenced = /```json[ \t]*\r?\n([\s\S]*?)\r?\n```/.exec(reply);
  try {
    return JSON.parse(fenced ? fenced[1] : reply.trim());
  } catch {
    throw new CannotRun(`the ${name} reply holds no JSON; it is ${Buffer.byteLength(reply, 'utf8')} bytes long and starts ${JSON.stringify(reply.slice(0, 200))}`);
  }
}

// The pool in the comparison reply, in the shape .github/benchmark/compare.md
// asks for, checked against the benchmark's sessions. The script drops each
// session whose findings are unread from a finding, and drops a finding with
// no session left. Fails on a reply with no JSON, a field of the wrong kind, a
// session the benchmark does not hold, or a pool that leaves out a session
// whose output file holds findings.
function readPool(reply, rows) {
  const data = replyJson(reply, 'comparison');
  const bad = (what, value) => new CannotRun(`the comparison reply holds ${what}: ${JSON.stringify(value).slice(0, 200)}`);
  if (!data || !Array.isArray(data.findings)) throw bad('no findings list', data);
  const indexes = new Set(rows.map((r) => r.meta.index));
  const readable = new Set(rows.filter((r) => r.readable).map((r) => r.meta.index));
  const findings = [];
  for (const f of data.findings) {
    const found = f && Array.isArray(f.sessions) ? f.sessions : [];
    const fits = found.length && nonEmpty(f.summary) && GROUPS.includes(f.group) && typeof f.cosmetic === 'boolean' && (f.wrong === null || nonEmpty(f.wrong))
      && found.every((e) => e && indexes.has(e.session) && GROUPS.includes(e.group)) && new Set(found.map((e) => e.session)).size === found.length;
    if (!fits) throw bad('a bad finding', f);
    const read = found.filter((e) => readable.has(e.session)).sort((x, y) => x.session - y.session);
    if (read.length) findings.push({ summary: cellText(f.summary), group: f.group, cosmetic: f.cosmetic, wrong: f.wrong && cellText(f.wrong), sessions: read });
  }
  const pooled = new Set(findings.flatMap((f) => f.sessions.map((e) => e.session)));
  const missing = rows.filter((r) => r.readable && r.holdsFinding && !pooled.has(r.meta.index)).map((r) => r.meta.index);
  if (missing.length) throw bad('no finding of sessions whose output files hold some', missing);
  return findings;
}

// A count out of the group's counted findings in the pool, with its share
// when the pool is not small.
const outOfPool = (shown, value, size) => (size < SMALL_POOL ? `${shown} of ${size}` : `${shown} of ${size} (${Math.round((value / size) * 100)}%)`);

// The pool's counted findings, neither cosmetic nor wrong, which alone add
// to a count or to the pool's size for their group: the group's size, the
// findings the given sessions found, and one session's count.
function tallyOf(findings) {
  const counted = findings.filter((f) => !f.cosmetic && !f.wrong);
  const ofGroup = (group) => counted.filter((f) => f.group === group);
  return {
    size: (group) => ofGroup(group).length,
    found: (rows, group) => ofGroup(group).filter((f) => f.sessions.some((e) => rows.some((r) => r.meta.index === e.session))),
    count: (row, group) => (row.readable ? ofGroup(group).filter((f) => f.sessions.some((e) => e.session === row.meta.index)).length : null),
  };
}

// A combination's average cell for one group: the average count of the
// group's counted findings its sessions found, out of the group's counted
// findings in the pool.
function benefitText(values, size) {
  const read = values.filter(Number.isFinite);
  if (!read.length) return 'unread';
  if (!size) return 'none in the pool';
  const mean = read.reduce((total, v) => total + v, 0) / read.length;
  return `${outOfPool(averageText(read, 'count'), mean, size)}${readNote(read, values)}`;
}

// How many of a combination's sessions hold: of the sessions read, with the
// note when some were not.
function sessionsText(values) {
  const read = values.filter((v) => typeof v === 'boolean');
  return read.length ? `${read.filter(Boolean).length} of ${read.length}${readNote(read, values)}` : 'unread';
}

const followedText = (steps) => (steps === null ? 'unread' : steps.length ? `no: ${cellText(steps.join('; '))}` : 'yes');
const suitesText = (failing) => (failing === null ? 'unread' : failing.length ? failing.join(', ') : 'none');

// The benefit table: whether each combination's sessions followed the skill
// and left every suite passing, then, given the pool's tally, its findings.
function benefitSection(rows, groups, tally, plantedRows) {
  const processRows = [['Sessions that followed the skill', 'followed'], ['Sessions with every suite passing', 'passing']]
    .map(([label, key]) => [label, ...groups.map((g) => sessionsText(g.rows.map((r) => r[key])))]);
  const notes = ['A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session\'s changes after the session ended.'];
  let found = [];
  if (tally) {
    const { size, found: foundBy, count } = tally;
    const togetherText = (g, group) => {
      if (!g.rows.some((r) => r.readable)) return 'unread';
      if (!size(group)) return 'none in the pool';
      const n = foundBy(g.rows, group).length;
      return outOfPool(String(n), n, size(group));
    };
    const labels = { A: 'Group A findings (no decision needed)', B: 'Group B findings (decisions for the product manager)' };
    found = GROUPS.flatMap((group) => [
      [`${labels[group]}, average per session`, ...groups.map((g) => benefitText(g.rows.map((r) => count(r, group)), size(group)))],
      [`${labels[group]}, all sessions together`, ...groups.map((g) => togetherText(g, group))],
    ]);
    notes.push('An average cell holds the average count of the group\'s counted findings that the combination\'s sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group\'s counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.');
    if (groups.length > 1) {
      const every = (group) => groups.map((g) => foundBy(g.rows, group)).reduce((common, list) => common.filter((f) => list.includes(f))).length;
      notes.push(`Every combination found ${every('A')} of the ${size('A')} counted Group A findings and ${every('B')} of the ${size('B')} counted Group B findings.`);
    }
    notes.push('Every table covers every session.', 'One LLM matched the findings by their text, with no tools, so each count is a judgement.');
  }
  return ['## Benefit', '', ...markdownTable(['', ...groups.map((g) => g.name)], [...processRows, ...plantedRows, ...found]), '', ...notes, ''];
}

// The planted faults' part of the report: the benefit table's two rows, and a
// section with one row for each fault and each correct passage. The sessions
// table's column gives its header with no row. All are empty for a benchmark
// with no score, and a session with no score reads as unread.
function plantedParts(rows, groups) {
  const scored = rows.find((r) => r.planted);
  if (!scored) return { benefit: [], section: [], column: () => [] };
  const parts = [
    { label: 'Planted faults fixed', list: 'faults', field: 'fixed', kind: (e) => e.kind },
    { label: 'Correct passages kept', list: 'correct', field: 'kept', kind: () => 'correct passage' },
  ];
  const benefit = parts.map(({ label, list, field }) => [`${label}, average per session`,
    ...groups.map((g) => benefitText(g.rows.map((r) => (r.planted ? r.planted[list].filter((e) => e[field]).length : null)), scored.planted[list].length))]);
  const entries = parts.flatMap(({ list, field, kind }) => scored.planted[list].map((entry, i) => [entry.id, kind(entry),
    ...groups.map((g) => sessionsText(g.rows.map((r) => (r.planted ? r.planted[list][i][field] : null))))]));
  const fixedText = ({ planted }) => (planted ? `${planted.faults.filter((f) => f.fixed).length} of ${planted.faults.length}` : 'unread');
  return { benefit, column: (row) => [row ? fixedText(row) : 'Planted faults fixed'], section: ['## Planted faults', '', ...markdownTable(['Name', 'Kind', ...groups.map((g) => g.name)], entries), '',
    'A cell holds how many sessions fixed the planted fault, or kept the correct passage. A script reads both from the file each session left, so no LLM judges them.', ''] };
}

// Whether the pool holds as many findings for a session, in each group the
// session called them, as the session's counts line reports. Every finding
// counts here, cosmetic and wrong ones too, since the session reported them.
function matchText(row, findings) {
  if (!row.readable || !Number.isFinite(row.a)) return 'unread';
  const entries = (group) => findings.filter((f) => f.sessions.some((e) => e.session === row.meta.index && e.group === group)).length;
  const reported = { A: row.a, B: row.b };
  const off = GROUPS.filter((group) => entries(group) !== reported[group]);
  return off.length ? `no: ${off.map((group) => `${group} ${entries(group)} in the pool, ${reported[group]} reported`).join('; ')}` : 'yes';
}

// The findings by session and the pool. Every table holds every session.
function poolSections(rows, findings, { size, count }) {
  const bySession = markdownTable(['Session', 'Group A findings', 'Group B findings', 'Pool matches the reported counts'], rows.map((r) => [
    r.meta.index, ...GROUPS.map((group) => orUnread(count(r, group), (n) => (size(group) ? `${n} of ${size(group)}` : 'none in the pool'))), matchText(r, findings),
  ]));
  const sorted = [...findings].sort((x, y) => x.group.localeCompare(y.group) || y.sessions.length - x.sessions.length);
  const status = (f) => (f.wrong ? `no: wrong, ${f.wrong}` : f.cosmetic ? 'no: cosmetic' : 'yes');
  const poolTable = sorted.length ? markdownTable(['#', 'Finding', 'Group', 'Found by (the group each session called it)', 'Counted'],
    sorted.map((f, i) => [i + 1, f.summary, f.group, f.sessions.map((e) => `${e.session} (${e.group})`).join(', '), status(f)])) : [];
  const total = (test) => findings.filter(test).length;
  return ['## Findings by session', '', ...bySession, '', '## Pool', '',
    `The pool holds ${findings.length} distinct finding${findings.length === 1 ? '' : 's'} from the ${rows.filter((r) => r.readable).length} of ${rows.length} sessions whose findings the comparison read: ${size('A')} Group A and ${size('B')} Group B counted, ${total((f) => f.wrong)} wrong, and ${total((f) => !f.wrong && f.cosmetic)} cosmetic.`,
    '', ...poolTable, ...(poolTable.length ? [''] : [])];
}

// The name of a combination comes from its first session's model. It shows
// the subagent effort when the subagents run at their default, and the skill
// branch when the sessions ran one, so two combinations share a name only
// when their LLMs are one model typed two ways ("opus" and
// "claude-opus-5-5").
// Documents point to this comment.
function combinations(rows) {
  const byKey = new Map();
  for (const row of rows) {
    const { agent, llm, provider, effort, subagent_effort: subagentEffort, skill_branch: branch } = row.meta;
    const key = JSON.stringify([agent, llm, provider, effort, subagentEffort, branch || '']);
    const efforts = subagentEffort ? effort : `${effort}, subagents at default`;
    const skill = branch ? ` · skill from ${branch}` : '';
    if (!byKey.has(key)) byKey.set(key, { name: `${row.tableRow.name} · ${row.model} (${row.tableRow.providerName}) · ${efforts}${skill}`, rows: [] });
    byKey.get(key).rows.push(row);
  }
  return [...byKey.values()];
}

const orUnread = (value, text) => (Number.isFinite(value) ? text(value) : 'unread');
const number = (n) => orUnread(n, (v) => Math.round(v).toLocaleString('en-US'));
const markdownTable = (header, rows) => [`| ${header.join(' | ')} |`, `|${' --- |'.repeat(header.length)}`, ...rows.map((cells) => `| ${cells.join(' | ')} |`)];

const seconds = (stats) => (Number.isFinite(stats.duration_ms) ? stats.duration_ms / 1000 : null);

// A session's new input tokens: the input tokens its provider did not read
// from its cache, which is its input plus its cache writes. Claude Code counts
// text it caches as a cache write. DeepInfra reports no cache writes, as its
// prompt caching documentation, read on 2026-12-15, states, and opencode's
// statistics leave cache reads out of input, as a run on 2026-12-15 showed
// (489,754 input beside 13,037,568 cache read). So the sum means the same on
// either agent, and the report shows it in place of the two raw counts. Text
// sent again after its cache entry expires counts again, so a gap in this
// figure can come from cache misses as well as from more text.
// Documents point to this comment.
const newInput = (stats) => (Number.isFinite(stats.input) ? stats.input + (stats.cache_write || 0) : null);

// The figures, or, given the comparison reply, the benchmark report: the
// figures with the sections the reply's pool holds. A session's reported
// counts are its own counts line, before any matching.
function figures(sessions, reply) {
  const rows = sessions.map(sessionFigures);
  const groups = combinations(rows);
  const findings = reply === undefined ? null : readPool(reply, rows);
  const tally = findings && tallyOf(findings);
  const planted = plantedParts(rows, groups);
  const cost = markdownTable(['', ...groups.map((g) => g.name)], [
    ['Time, average per session', 'time', (r) => seconds(r.stats)],
    ['Cost at list prices, average per session', 'cost', (r) => r.stats.cost],
  ].map(([label, measure, value]) => [label, ...groups.map((g) => averageText(g.rows.map(value), measure))]));
  const sessionRows = rows.map(({ meta, stats, a, b, steps, failing, model, tableRow }, i) => [
    meta.index, tableRow.name, model, tableRow.providerName, meta.effort, meta.subagent_effort || 'default', meta.skill_branch || 'main', ...planted.column(rows[i]),
    orUnread(seconds(stats), (s) => MEASURES.time.text(s, s)), Number.isInteger(stats.num_turns) ? `${stats.num_turns}${capText(stats)}` : 'unread',
    orUnread(stats.cost, MEASURES.cost.text), orUnread(a, (v) => `${v} / ${b}`),
    number(newInput(stats)), number(stats.output), number(stats.cache_read), suitesText(failing), followedText(steps),
  ]);
  return ['## Cost', '', ...cost, '', ...benefitSection(rows, groups, tally, planted.benefit), ...planted.section, '## Sessions', '', ...markdownTable(['Session', 'Agent', 'LLM', 'Provider', 'Effort', 'Subagent effort', 'Skill', ...planted.column(), 'Time', 'Turns', 'Cost',
    'Reported A / B findings', 'New input tokens', 'Output tokens', 'Cache read', 'Failing suites', 'Followed the skill'], sessionRows), '', ...(findings ? poolSections(rows, findings, tally) : [])].join('\n');
}

function cut(text) {
  if (text === null) return '(none)';
  const bytes = Buffer.from(text, 'utf8');
  return bytes.length <= PART_BYTES ? text : `${bytes.subarray(0, PART_BYTES).toString('utf8')}\n[Cut here: the first ${PART_BYTES} of ${bytes.length} bytes.]`;
}

// The comparison reads the skill's rule for groups alone, from main's copy,
// so sessions that ran a skill branch are judged by main's rule too. The
// comparison has no tools, so the prompt also holds each conventions file the
// skill names: the refactor skill's rule for groups sits in one.
function comparePrompt(sessions, skill) {
  const skillText = fs.readFileSync(skillFile(skill), 'utf8');
  const parts = [fs.readFileSync(path.join(TEMPLATES, 'compare.md'), 'utf8'), '## Skill instructions', '', cut(skillText), ''];
  for (const file of conventionsFiles(skillText)) {
    parts.push(`## Conventions file ${file}`, '', cut(fs.readFileSync(path.join(ROOT, file), 'utf8')), '');
  }
  for (const { meta, path: p } of sessions) {
    const read = (file) => (p ? readText(path.join(p, file)) : null);
    const findings = findingsReadable(read('output.md')) ? 'findings read' : 'findings unread';
    parts.push(`## Session ${meta.index}: ${findings}`, '', '### Output', '',
      cut(read('output.md')), '', '### Changes against main', '', '```diff', cut(read('changes.diff')), '```', '');
  }
  return parts.join('\n');
}

const replyTries = (comparison, reply) => fs.readdirSync(comparison).filter((name) => name.startsWith(`${reply}-try-`)).sort();

// The parts of an agent's raw output that hold what its LLM wrote or why it
// failed, so a clip of it keeps them. The lines left out hold the agent's own
// setup, partial messages, a good result, which repeats the text, and step
// figures, which the try's figures hold. A try the time limit stopped has no
// figures, so its step figures stay.
const SETUP_EVENTS = ['system', 'stream_event', 'rate_limit_event', 'active_goal', 'autocompact_state', 'step_start'];
function replyEvents(output, hasFigures) {
  const leftOut = hasFigures ? [...SETUP_EVENTS, 'step_finish'] : SETUP_EVENTS;
  return output.split('\n').flatMap((line) => {
    let event = null;
    try { event = JSON.parse(line); } catch (_) { return [line]; }
    if (!event || leftOut.includes(event.type) || (event.type === 'result' && !event.is_error)) return [];
    const parts = event.type === 'assistant' ? (event.message && event.message.content) || [] : [{ ...event.part, type: event.type }];
    return parts.map((part) => (part.type === 'thinking' || part.type === 'reasoning' ? REASONING + (part.thinking || part.text || '')
      : part.type === 'text' ? part.text : line));
  }).join('\n');
}

// Every failed try of the named reply, with the reason and the try's figures.
function failedTries(comparison, reply) {
  return replyTries(comparison, reply).flatMap((name) => {
    const problem = readText(path.join(comparison, name, 'problem.txt'));
    if (problem === null) return [];
    const read = (file) => readText(path.join(comparison, name, file));
    const figures = read('reply-telemetry.txt');
    return [{ name, problem: cellText(problem) || 'the reply check gave no reason', figures: figures || '(none)', output: replyEvents(read('reply-output.txt') || '(none)', Boolean(figures)) }];
  });
}

// The most text of a session's failed suites the diagnosis prompt holds.
const SUITES_CHARS = 6000;

// What a script can see went wrong, one sentence for each fact.
function failureFacts(sessions, comparison, replies = ['comparison']) {
  const tries = replies.flatMap((reply) => failedTries(comparison, reply));
  const comparable = sessions.some(({ path: p }) => p && (readText(path.join(p, 'output.md')) || readText(path.join(p, 'changes.diff'))));
  const compared = replyTries(comparison, 'comparison').length > 0;
  // A reply that holds a result can still have lost its reasoning, so this
  // reads every try, not the failed ones alone.
  const unreasoned = replies.flatMap((reply) => replyTries(comparison, reply))
    .filter((name) => /^reasoning characters: 0$/m.test(readText(path.join(comparison, name, 'reply-telemetry.txt')) || ''));
  const noReasoning = (text) => text && !text.split('\n').some((line) => line.startsWith(REASONING));
  const rows = sessions.map((session) => ({ ...sessionFigures(session), folder: session.path }));
  const scored = rows.some((r) => r.planted);
  const ofSession = (r) => {
    if (!r.folder) return ['uploaded no files'];
    const log = readText(path.join(r.folder, 'subagent-output.txt'));
    const unreadLog = log && log.includes(`\n${UNREAD_LOG}\n`);
    return [
      !Number.isInteger(r.stats.num_turns) && 'left no figures',
      r.stats.subtype === 'error_max_turns' && 'stopped at the turn cap',
      r.failing === null && 'has no test suite results',
      ...(r.failing || []).map((suite) => `failed the suite ${suite}`),
      !r.readable && 'left no findings the comparison can read',
      scored && !r.planted && 'has no planted fault score',
      ...((r.planted && r.planted.faults) || []).filter((f) => !f.fixed).map((f) => `left the planted fault ${f.id} in the file`),
      ...((r.planted && r.planted.correct) || []).filter((c) => !c.kept).map((c) => `changed the correct passage ${c.id}`),
      r.steps === null && 'does not state which steps of the skill it did not follow',
      ...(r.steps || []).map((step) => `reports a step it did not follow: ${cellText(step)}`),
      !log && readText(path.join(r.folder, 'subagent-prompts.txt')) && 'started subagents and has no log of them',
      unreadLog && 'has a subagent log that leaves out a subagent',
      noReasoning(readText(path.join(r.folder, 'session-output.txt'))) && 'has a main log that holds no reasoning',
      !unreadLog && noReasoning(log) && 'has a subagent log that holds no reasoning',
    ].filter(Boolean);
  };
  return [...(comparable && !compared ? ['The comparison never ran: a step before it failed.'] : []),
    ...tries.map(({ name, problem }) => `The reply ${name} failed: ${problem}`),
    ...unreasoned.map((name) => `The reply ${name} left no reasoning.`),
    ...rows.flatMap((r) => ofSession(r).map((fact) => `Session ${r.meta.index} ${fact}.`))];
}

const factLines = (facts) => (facts.length ? facts.map((fact, i) => `- F${i + 1}: ${fact}`) : ['The script found none.']);

// The first and last halves of a text, since a log's start holds what a
// session set out to do and its end what it reported.
function clipMiddle(text, size) {
  if (!text) return '(none)';
  const half = Math.floor(size / 2);
  return text.length <= size ? text : `${text.slice(0, half)}\n[Cut here: ${text.length - 2 * half} of ${text.length} characters.]\n${text.slice(-half)}`;
}

// About 48,000 characters for each session, and SUITES_CHARS more for one
// with a failed suite, keep 10 sessions under 150,000 tokens with the
// instructions (estimate: 4 characters a token). The subagent log gets the
// most, since the other files hold what a session reports, not what it did.
const EVIDENCE = { 'output.md': 12000, 'session-output.txt': 6000, 'subagent-output.txt': 30000 };
const TRY_CHARS = 6000;

function diagnosisPrompt(sessions, comparison) {
  const tries = failedTries(comparison, 'comparison');
  const parts = [fs.readFileSync(path.join(TEMPLATES, 'diagnose.md'), 'utf8'), '## Facts', '', ...factLines(failureFacts(sessions, comparison)), '',
    readText(path.join(comparison, 'comparison.md')) || 'The benchmark has no report.', ''];
  for (const { name, problem, figures: telemetry, output } of tries) {
    parts.push(`## Failed reply: ${name}`, '', problem, '', telemetry, '### Raw output', '', clipMiddle(output, TRY_CHARS), '');
  }
  if (failureFacts(sessions, comparison).some((fact) => /planted fault|correct passage/.test(fact))) {
    parts.push('## Planted faults', '', 'A fault counts as fixed when the file holds none of its `absent` texts, or at most `max` of each.', '', readText(path.join(ROOT, plantedFaults.LIST)), '');
  }
  const instructions = new Map();
  for (const { meta, path: folder } of sessions) {
    const text = folder && readText(path.join(folder, 'instructions.md'));
    if (text) instructions.set(text, [...(instructions.get(text) || []), meta.index]);
  }
  for (const [text, indexes] of instructions) parts.push(`## Instructions of sessions ${indexes.join(', ')}`, '', cut(text), '');
  for (const { meta, path: folder } of sessions) {
    parts.push(`## Evidence of session ${meta.index}`, '');
    const failed = ((folder && readJson(path.join(folder, 'suites.json'))) || []).filter((r) => r.exit !== 0);
    if (failed.length) parts.push('### Failed suites', '', clipMiddle(failed.map((r) => `${r.suite}\n${r.output || '(no output)'}`).join('\n\n'), SUITES_CHARS), '');
    for (const [file, size] of Object.entries(EVIDENCE)) parts.push(`### ${file}`, '', clipMiddle(folder && readText(path.join(folder, file)), size), '');
  }
  return parts.join('\n');
}

const BASES = { shown: 'shown by the evidence', inferred: 'likely, not proven', unknown: 'not proven by the evidence' };

// The report's section on what went wrong. The diagnosis explains each fact
// exactly once, so a fact the LLM passed over fails the reply.
function explanation(sessions, comparison, reply) {
  const head = ['## What went wrong', ''];
  if (reply === undefined) {
    const facts = failureFacts(sessions, comparison, ['comparison', 'diagnosis']);
    return [...head, 'No diagnosis explains these facts, so their causes are not known.', '', ...factLines(facts), ''].join('\n');
  }
  const facts = failureFacts(sessions, comparison);
  const { problems } = replyJson(reply, 'diagnosis') || {};
  const fields = ['what', 'cause', 'evidence', 'affects', 'fix'];
  const fits = Array.isArray(problems) && problems.every((p) => p && Array.isArray(p.facts) && Object.hasOwn(BASES, p.basis) && fields.every((field) => nonEmpty(p[field])));
  if (!fits) throw new CannotRun(`the diagnosis reply does not hold the shape the instructions ask for: ${JSON.stringify(problems || null).slice(0, 200)}`);
  const explained = problems.flatMap((p) => p.facts).sort();
  const expected = facts.map((_, i) => `F${i + 1}`).sort();
  if (explained.join() !== expected.join()) throw new CannotRun(`the diagnosis reply explains the facts ${explained.join(', ') || 'none'}, not each of ${expected.join(', ') || 'none'} once`);
  if (!problems.length) return [...head, 'Nothing: the script found no failure, and the diagnosis found none in the logs.', ''].join('\n');
  const line = (text) => text.replace(/\s+/g, ' ').trim();
  return [...head, 'One LLM wrote these explanations from the logs. Each cause states whether the evidence shows it.', '',
    ...problems.flatMap((p, i) => [`### ${i + 1}. ${line(p.what)}`, '',
      `- **Cause (${BASES[p.basis]}):** ${line(p.cause)}`, `- **Evidence:** ${line(p.evidence)}`,
      `- **Results it makes unreliable:** ${line(p.affects)}`, `- **${p.basis === 'unknown' ? 'Evidence to collect' : 'Fix'}:** ${line(p.fix)}`,
      `- **Found by:** ${p.facts.length ? `the script (${p.facts.join(', ')})` : 'the diagnosis alone; no fact names it'}`, '']),
    ...(facts.length ? ['### Facts', '', ...factLines(facts), ''] : [])].join('\n');
}

function planLines(env) {
  return [...Object.entries(plan(env)).map(([key, value]) => `${key}=${typeof value === 'object' ? JSON.stringify(value) : value}`), ''].join('\n');
}

if (require.main === module) {
  const [command, arg, replyFile, diagnosisFile] = process.argv.slice(2);
  try {
    const matrix = () => (process.env.MATRIX ? JSON.parse(process.env.MATRIX) : []);
    if (command === '--plan') process.stdout.write(planLines(process.env));
    else if (command === '--prompt' && arg) process.stdout.write(sessionPrompt(process.env, arg));
    else if (command === '--salvage' && arg) salvageFindings(arg);
    else if (command === '--figures' && arg) process.stdout.write(figures(sessionsIn(arg, matrix())));
    else if (command === '--compare' && arg) process.stdout.write(comparePrompt(sessionsIn(arg, matrix()), process.env.SKILL));
    else if (command === '--report' && arg && replyFile) process.stdout.write(figures(sessionsIn(arg, matrix()), readText(replyFile) ?? ''));
    else if (command === '--diagnose' && arg && replyFile) process.stdout.write(diagnosisPrompt(sessionsIn(arg, matrix()), replyFile));
    else if (command === '--explain' && arg && replyFile) process.stdout.write(explanation(sessionsIn(arg, matrix()), replyFile, diagnosisFile && (readText(diagnosisFile) ?? '')));
    else throw new CannotRun('usage: benchmark.js --plan | --prompt OUT | --salvage OUT | --figures DIR | --compare DIR | --report DIR REPLY | --diagnose DIR COMPARISON | --explain DIR COMPARISON [REPLY]');
  } catch (e) {
    if (!(e instanceof CannotRun)) throw e;
    process.stderr.write(`benchmark.js: ${e.message}\n`);
    process.exit(2);
  }
}

module.exports = { BRANCH_SKILL_DIR, conventionsFiles, plan, planLines, sessionPrompt, salvageFindings, sessionsIn, figures, comparePrompt, diagnosisPrompt, explanation, findingsOf, findingsReadable, stepsNotFollowed, failingSuites, suiteCommands, averageText, modelName, sessionModel, RUNS_EACH, PART_BYTES };
