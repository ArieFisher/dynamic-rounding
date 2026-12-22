#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Plants known faults in one file before a benchmark session, and scores the
 * file after the session, so a benchmark compares its sessions against a
 * fixed answer and not against what the sessions happened to find.
 *
 * .github/benchmark/planted-faults.json holds the file, its planted faults,
 * and its correct passages. Each planted fault replaces its `find` lines, which
 * the file holds once, with its `put` lines, and leaves every test suite
 * passing. It counts as fixed when the file holds each of its `absent` texts,
 * in any case, at most `max` times, 0 when the fault names no `max`. A correct
 * passage is text the file is right to hold; it counts as kept while the file
 * holds its `present` text. The script compares text with comment marks and
 * line breaks left out, so a comment wrapped again reads the same.
 *
 * Three limits of the score hold for every session alike: a deleted comment
 * counts as a fixed one, a fault reworded past its `absent` texts counts as
 * fixed even when it is still wrong, and a correct passage a session reworded
 * counts as lost.
 *
 * Usage, from the root of a checkout made for one session:
 *   planted-faults.js --plant KEEP ORIGIN
 *     Plants the faults, removes the list from the checkout, and commits the
 *     result with no parent. main and origin/main then name that commit, and
 *     every other ref, tag, and reflog entry is gone, so no ref shows the
 *     session what changed. origin becomes ORIGIN, a new repository that
 *     holds that commit alone, so a fetch cannot bring the real main back.
 *     KEEP holds the list and the commit for --score, apart from ORIGIN,
 *     whose path a fetch prints. Nothing can read another branch from the
 *     checkout afterwards.
 *   planted-faults.js --score KEEP
 *     Prints the score as JSON: each fault with `fixed`, and each correct
 *     passage with `kept`. Fails when HEAD does not descend from the planted
 *     commit, since the file then never held the faults.
 * Exits 0 on success and 2 when it cannot run.
 * Node standard library only.
 * Documents point to this comment.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const path = require('path');
const { CannotRun } = require('./sprint-plan.js');

const LIST = '.github/benchmark/planted-faults.json';

const plain = (text) => text.replace(/^[ \t]*(?:\/\/|\/?\*+\/?)[ \t]?/gm, '').replace(/\s+/g, ' ');
const count = (text, part) => text.toLowerCase().split(part.toLowerCase()).length - 1;

function readList(file) {
  let list;
  try {
    list = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new CannotRun(`cannot read the planted faults in ${file}: ${e.message}`);
  }
  if (!list.file || !(list.faults || []).length || !(list.correct || []).length) throw new CannotRun(`${file} lacks a file, faults, or correct passages`);
  return list;
}

function score(list, fileText) {
  const shown = plain(fileText);
  return {
    faults: list.faults.map(({ id, kind, absent, max = 0 }) => ({ id, kind, fixed: absent.every((text) => count(shown, text) <= max) })),
    correct: list.correct.map(({ id, present }) => ({ id, kept: shown.includes(present) })),
  };
}

// The file's text with every fault planted. Fails, naming each stale entry,
// when a later change to the file moved the text an entry reads, so a
// benchmark never runs on part of the list.
function plantedText(list, original) {
  let text = original;
  const stale = [];
  for (const { id, find, put } of list.faults) {
    const parts = text.split(find.join('\n'));
    if (parts.length === 2) text = parts.join(put.join('\n'));
    else stale.push(id);
  }
  const before = score(list, original);
  const after = score(list, text);
  stale.push(...before.faults.filter((f) => !f.fixed).map((f) => f.id), ...after.faults.filter((f) => f.fixed).map((f) => f.id),
    ...after.correct.filter((c) => !c.kept).map((c) => c.id));
  if (stale.length) throw new CannotRun(`${LIST} no longer fits ${list.file}: ${[...new Set(stale)].join(', ')}`);
  return text;
}

function git(root, ...args) {
  const ran = childProcess.spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (ran.status !== 0) throw new CannotRun(`git ${args[0]} failed: ${ran.stderr}`);
  return ran.stdout.trim();
}

// Planting resets main and deletes every other ref, so it first refuses a
// checkout that holds work it would lose: an uncommitted change, a stash, a
// local branch beside main, or a commit no remote branch holds. A benchmark's checkout holds none of them.
function refuseWork(root) {
  const others = git(root, 'for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/stash').split('\n').filter((ref) => ref && ref !== 'refs/heads/main');
  const found = git(root, 'status', '--porcelain') ? 'uncommitted changes'
    : others.join(', ') || (git(root, 'rev-list', '-n', '1', 'HEAD', 'refs/heads/main', '--not', '--remotes') && 'unpushed commits');
  if (found) throw new CannotRun(`${root} holds work that planting would delete (${found}): run it in a benchmark's own checkout`);
}

function plant(keep, origin, root = process.cwd()) {
  refuseWork(root);
  const listFile = path.join(root, LIST);
  const list = readList(listFile);
  const target = path.join(root, list.file);
  const text = plantedText(list, fs.readFileSync(target, 'utf8'));
  fs.mkdirSync(keep, { recursive: true });
  fs.copyFileSync(listFile, path.join(keep, 'list.json'));
  fs.writeFileSync(target, text);
  git(root, 'rm', '-q', '--', LIST);
  git(root, 'add', '--', list.file);
  const commit = git(root, 'commit-tree', git(root, 'write-tree'), '-m', 'DynamicRounding');
  git(root, 'checkout', '-q', '-B', 'main', commit);
  git(root, 'init', '-q', '--bare', '--initial-branch=main', origin);
  git(root, 'push', '-q', origin, 'main');
  git(root, 'remote', 'set-url', 'origin', origin);
  git(root, 'update-ref', 'refs/remotes/origin/main', commit);
  const kept = ['refs/heads/main', 'refs/remotes/origin/main'];
  for (const ref of git(root, 'for-each-ref', '--format=%(refname)').split('\n')) {
    if (!kept.includes(ref)) git(root, 'update-ref', '--no-deref', '-d', ref);
  }
  for (const name of ['FETCH_HEAD', 'ORIG_HEAD']) fs.rmSync(path.resolve(root, git(root, 'rev-parse', '--git-path', name)), { force: true });
  git(root, 'reflog', 'expire', '--expire=now', '--all');
  fs.writeFileSync(path.join(keep, 'commit'), commit);
}

function scoreCheckout(keep, root = process.cwd()) {
  const list = readList(path.join(keep, 'list.json'));
  git(root, 'merge-base', '--is-ancestor', fs.readFileSync(path.join(keep, 'commit'), 'utf8'), 'HEAD');
  const file = path.join(root, list.file);
  if (!fs.existsSync(file)) throw new CannotRun(`the session left no ${list.file}`);
  return score(list, fs.readFileSync(file, 'utf8'));
}

if (require.main === module) {
  const [command, keep, origin] = process.argv.slice(2);
  try {
    if (command === '--plant' && keep && origin) plant(keep, origin);
    else if (command === '--score' && keep) process.stdout.write(`${JSON.stringify(scoreCheckout(keep))}\n`);
    else throw new CannotRun('usage: planted-faults.js --plant KEEP ORIGIN | --score KEEP');
  } catch (e) {
    if (!(e instanceof CannotRun)) throw e;
    process.stderr.write(`planted-faults.js: ${e.message}\n`);
    process.exit(2);
  }
}

module.exports = { LIST, readList, plantedText, score, plant, scoreCheckout };
