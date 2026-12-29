#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Self-test for scripts/build-sheets.js, the Sheets build.
 *
 * The committed Sheets library and plugin library are the build's outputs, so
 * these cases check the build and its check from outside: each committed file
 * matches a build of the committed sources, the build lists exactly the core
 * folder's files, the check fails on every kind of stale file and prints the
 * build command, the Sheets library runs as one Apps Script file, and the
 * plugin library loads as one ES module.
 *
 * Cases that edit a source run in a scratch copy of the build script and its
 * sources, so the real tree never changes. The list of source files comes
 * from the section markers in the built files, which the build writes from
 * its own lists; a built file with no marker fails the run.
 *
 * Run with no arguments; exits 0 when the build behaves and 1 when any case
 * fails. Node standard library only.
 */

'use strict';

const childProcess = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { repeats, sectionFiles, tokenize, topLevelNames } = require('./script-reader.js');

const ROOT = path.join(__dirname, '..');
const BUILD = 'scripts/build-sheets.js';
const BUILD_COMMAND = 'node ' + BUILD;
const OUTPUT = 'js/round_dynamic.js';
const PLUGIN_OUTPUT = 'claude-code-plugin/hooks/library.js';
const OUTPUTS = [OUTPUT, PLUGIN_OUTPUT];
const HEADER = 'js/src/header.js';
const ENTRY = 'js/src/entry.js';
// Identifiers a file that Apps Script runs as one script may not reference:
// Node's module system, ES modules, and Node's process object.
const FORBIDDEN_IDENTIFIERS = ['require', 'import', 'export', 'module', 'exports', 'process'];

let passed = 0;
let failed = 0;
const scratchDirs = [];

function recordPass(name) {
  passed++;
  process.stdout.write('  pass  ' + name + '\n');
}

function recordFail(name, detail) {
  failed++;
  process.stdout.write('  FAIL  ' + name + '\n        ' + detail + '\n');
}

// Runs one case: the body returns nothing on a pass and a failure detail
// string, or throws, on a failure.
function check(name, body) {
  let detail;
  try {
    detail = body();
  } catch (err) {
    detail = 'threw: ' + err.message;
  }
  if (detail) recordFail(name, detail);
  else recordPass(name);
}

function readRoot(name) {
  return fs.readFileSync(path.join(ROOT, name), 'utf8');
}

// The shared library files the build includes, read from the section markers
// in the built Sheets library. Every marker but the entry source's holds one.
function libraryFiles(built) {
  const files = sectionFiles(built);
  if (files.length === 0 || files[files.length - 1] !== ENTRY) {
    throw new Error('the built file holds no section marker for ' + ENTRY);
  }
  const library = files.slice(0, -1);
  if (library.length === 0) {
    throw new Error('the built file holds no section marker for a shared library file');
  }
  return library;
}

// The plugin library's sources that the Sheets library does not hold, read from
// the plugin library's section markers.
function pluginOnlySources(read) {
  const library = libraryFiles(read(OUTPUT));
  const pluginSources = sectionFiles(read(PLUGIN_OUTPUT));
  if (pluginSources.length === 0) {
    throw new Error('the plugin library holds no section marker');
  }
  return pluginSources.filter((file) => !library.includes(file));
}

// Every file the build reads, with the build script. The reader returns a
// built file's text by name.
function sourceFiles(read) {
  return [BUILD, HEADER, ...libraryFiles(read(OUTPUT)), ENTRY, ...pluginOnlySources(read)];
}

// Writes a scratch tree with the given files, read through the reader, and
// returns its path.
function scratchTree(files, read) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-sheets-test.'));
  scratchDirs.push(dir);
  for (const name of files) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, read(name));
  }
  return dir;
}

// A scratch copy of the working tree's build script, sources, and committed
// built files.
function workingCopy() {
  return scratchTree([...sourceFiles(readRoot), ...OUTPUTS], readRoot);
}

// Each built file's bytes in a tree, or null for a missing one.
function readOutputs(dir) {
  return OUTPUTS.map((name) => {
    const file = path.join(dir, name);
    return fs.existsSync(file) ? fs.readFileSync(file) : null;
  });
}

function sameOutputs(before, after) {
  return before.every((bytes, k) =>
    (bytes === null || after[k] === null ? bytes === after[k] : bytes.equals(after[k])));
}

function runBuild(dir, args, cwd) {
  return childProcess.spawnSync(process.execPath, [path.join(dir, BUILD), ...args], {
    cwd: cwd || dir,
    encoding: 'utf8',
  });
}

function appendLine(file, line) {
  fs.appendFileSync(file, line + '\n');
}

// ---- Cases -----------------------------------------------------------------

function cleanCheckoutCases() {
  check('a build of the committed sources is byte-identical to each committed built file', () => {
    const show = (name) => childProcess.execFileSync('git', ['-C', ROOT, 'show', 'HEAD:' + name],
      { stdio: ['ignore', 'pipe', 'pipe'] });
    const committed = OUTPUTS.map(show);
    const dir = scratchTree(sourceFiles((name) => show(name).toString('utf8')), show);
    const result = runBuild(dir, []);
    if (result.status !== 0) return 'the build exited ' + result.status + ': ' + result.stderr;
    if (!sameOutputs(committed, readOutputs(dir))) {
      return 'a built file differs from the committed one';
    }
    const again = runBuild(dir, ['--check']);
    if (again.status !== 0) return 'the check exited ' + again.status + ' after a build';
    return null;
  });

  check('the build lists every file of the core folder, and no file outside it', () => {
    const coreFolder = 'chrome-extension/core';
    const folderFiles = fs.readdirSync(path.join(ROOT, coreFolder))
      .filter((name) => name.endsWith('.js')).map((name) => coreFolder + '/' + name).sort();
    if (folderFiles.length === 0) return 'the core folder holds no file';
    const listed = [...libraryFiles(readRoot(OUTPUT))].sort();
    return JSON.stringify(listed) === JSON.stringify(folderFiles)
      ? null : 'the build lists ' + listed.join(', ') + '; the folder holds ' + folderFiles.join(', ');
  });

  check('the check exits zero on the working tree', () => {
    const result = runBuild(ROOT, ['--check']);
    return result.status === 0 ? null : 'the check exited ' + result.status + ': ' + result.stderr;
  });

  check('the build writes the same files from any directory, and prints each one', () => {
    const dir = workingCopy();
    const before = readOutputs(dir);
    const result = runBuild(dir, [], os.tmpdir());
    if (result.status !== 0) return 'the build exited ' + result.status + ': ' + result.stderr;
    if (result.stdout !== OUTPUTS.join('\n') + '\n') return 'the build printed ' + JSON.stringify(result.stdout);
    return sameOutputs(before, readOutputs(dir)) ? null : 'a built file changed';
  });
}

// Requires the check to fail on a scratch tree, to print the build command,
// and to leave each built file as it found it.
function expectStale(name, edit) {
  check(name, () => {
    const dir = workingCopy();
    edit(dir);
    const before = readOutputs(dir);
    const result = runBuild(dir, ['--check']);
    if (result.status === 0) return 'the check exited 0';
    if (!(result.stdout + result.stderr).includes(BUILD_COMMAND)) {
      return 'the message does not hold `' + BUILD_COMMAND + '`: ' + result.stderr;
    }
    if (!sameOutputs(before, readOutputs(dir))) return 'the check wrote a built file';
    return null;
  });
}

function staleCases() {
  const library = libraryFiles(readRoot(OUTPUT));
  const pluginOnly = pluginOnlySources(readRoot);
  for (const file of library) {
    expectStale('an edit to the shared library file ' + file + ' without a rebuild fails the check',
      (dir) => appendLine(path.join(dir, file), '// an edit with no rebuild'));
  }
  // Only the plugin library holds these sources, so these cases fail when the
  // check skips the plugin library.
  for (const file of pluginOnly) {
    expectStale('an edit to the plugin library source ' + file + ' without a rebuild fails the check',
      (dir) => appendLine(path.join(dir, file), '// an edit with no rebuild'));
  }
  expectStale('a hand edit to the plugin library fails the check',
    (dir) => appendLine(path.join(dir, PLUGIN_OUTPUT), '// a hand edit'));
  expectStale('a missing plugin library fails the check',
    (dir) => fs.rmSync(path.join(dir, PLUGIN_OUTPUT)));
  expectStale('an edit to the Sheets entry source without a rebuild fails the check',
    (dir) => appendLine(path.join(dir, ENTRY), '// an edit with no rebuild'));
  expectStale('an edit to the license header without a rebuild fails the check',
    (dir) => appendLine(path.join(dir, HEADER), '// an edit with no rebuild'));
  expectStale('a hand edit to the Sheets library fails the check',
    (dir) => appendLine(path.join(dir, OUTPUT), '// a hand edit'));
  expectStale('a version change in the Sheets entry source without a rebuild fails the check', (dir) => {
    const file = path.join(dir, ENTRY);
    const text = fs.readFileSync(file, 'utf8');
    const changed = text.replace(/^ \* \[VERSION\] .*$/m, ' * [VERSION] 9.9.9');
    if (changed === text) throw new Error('the Sheets entry source holds no [VERSION] line');
    fs.writeFileSync(file, changed);
  });
  expectStale('a missing Sheets library fails the check',
    (dir) => fs.rmSync(path.join(dir, OUTPUT)));

  check('a rebuild after a source edit passes the check again', () => {
    const dir = workingCopy();
    appendLine(path.join(dir, library[0]), '// an edit with a rebuild');
    const build = runBuild(dir, []);
    if (build.status !== 0) return 'the build exited ' + build.status + ': ' + build.stderr;
    for (const output of OUTPUTS) {
      if (!fs.readFileSync(path.join(dir, output), 'utf8').includes('// an edit with a rebuild')) {
        return output + ' does not carry the edit';
      }
    }
    const result = runBuild(dir, ['--check']);
    return result.status === 0 ? null : 'the check exited ' + result.status;
  });

  for (const file of [HEADER, ENTRY, library[0], ...pluginOnly]) {
    check('a missing source ' + file + ' fails the build and the check', () => {
      const dir = workingCopy();
      fs.rmSync(path.join(dir, file));
      // The check runs while each built file matches the build, so it can
      // exit non-zero only on the missing source.
      const committed = readOutputs(dir);
      const result = runBuild(dir, ['--check']);
      if (result.status === 0) return 'the check exited 0';
      if (!sameOutputs(committed, readOutputs(dir))) return 'the check wrote a built file';
      // The build runs on stale built files: a build that writes either file
      // before it reaches the missing source leaves that file with other bytes.
      for (const output of OUTPUTS) appendLine(path.join(dir, output), '// a stale built file');
      const stale = readOutputs(dir);
      const build = runBuild(dir, []);
      if (build.status === 0) return 'the build exited 0';
      if (!sameOutputs(stale, readOutputs(dir))) return 'the build wrote a built file';
      return null;
    });
  }

  check('an unknown argument fails', () => {
    const result = runBuild(workingCopy(), ['--chek']);
    return result.status === 0 ? 'the build exited 0' : null;
  });
}

// The declaration read must catch what the built-file cases use it for,
// or a broken read would pass every built file.
function declarationReadCases() {
  const fixture = [
    'const A = 1, B = { c: 2 }, C = [3, 4];',
    'let D = /\\d{1,3}(?:,\\d{3})+/g;',
    'var E = "function NotTopLevel() {}";',
    '// const NotTopLevelEither = 1;',
    '/* function InComment() {} */',
    'const F = `text ${ { g: 1 }.g } more`;',
    'function G(x) { const H = 1; function I() {} return x / 2 / H; }',
    'class J { k() { let L = 1; return L; } }',
    'function* M() {}',
    'function G() {}',
    'const A2 = 1;',
    'const A = 3;',
  ].join('\n');
  check('the declaration read lists top-level names and skips nested, quoted, and commented ones', () => {
    const names = topLevelNames(fixture);
    const expected = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'J', 'M', 'G', 'A2', 'A'];
    return JSON.stringify(names) === JSON.stringify(expected)
      ? null : 'read ' + JSON.stringify(names);
  });
  check('the declaration read reports a repeated function and a repeated constant', () => {
    const found = repeats(topLevelNames(fixture)).sort();
    return JSON.stringify(found) === '["A","G"]' ? null : 'reported ' + JSON.stringify(found);
  });
  check('the declaration read fails on a destructuring declaration', () => {
    try {
      topLevelNames('const { a, b } = c;');
    } catch (err) {
      return null;
    }
    return 'read it without an error';
  });
  check('the identifier read skips words in comments, strings, and regular expressions', () => {
    const words = tokenize('// require\n"module" + /process/ + exports')
      .filter((t) => t.type === 'word').map((t) => t.value);
    return JSON.stringify(words) === '["exports"]' ? null : 'read ' + JSON.stringify(words);
  });
}

function builtFileCases() {
  const built = readRoot(OUTPUT);

  // Every name here is one a user's own script in the same Apps Script project
  // can call or collide with.
  check('the Sheets library declares ROUND_DYNAMIC and the package objects, each once, and no other top-level name', () => {
    const expected = [
      'DR_ROUNDING', 'DR_READER', 'DR_SETTINGS', 'DR_NUMBERS_IN_TEXT', 'DR_DATES', 'DR_WRITE_BACK',
      'DR_IDENTIFIERS', 'DR_LADDER', 'DR_TABLE_STEP', 'DR_DELIMITED', 'DR_SHEETS_ENTRY', 'ROUND_DYNAMIC',
    ];
    const names = topLevelNames(built);
    return names.join() === expected.join() ? null : 'declares ' + names.join(', ');
  });

  check('every line that opens a top-level declaration is one the declaration read lists', () => {
    const lines = built.match(/^(?:async\s+)?(?:function\*?|class|const|let|var)\s+[\w$]+/gm) || [];
    const names = topLevelNames(built);
    return lines.length === names.length
      ? null : lines.length + ' declaration lines, ' + names.length + ' names read';
  });

  check('the Sheets library references no require, import, export, module, or process', () => {
    const found = tokenize(built)
      .filter((t) => t.type === 'word' && FORBIDDEN_IDENTIFIERS.includes(t.value))
      .map((t) => t.value);
    return found.length === 0 ? null : 'references ' + [...new Set(found)].join(', ');
  });

  check('the Sheets library compiles as one classic script', () => {
    new vm.Script(built, { filename: OUTPUT });
    return null;
  });

  check('the Sheets library runs by eval with no Node globals and ROUND_DYNAMIC returns a value', () => {
    const context = vm.createContext({});
    vm.runInContext(built, context, { filename: OUTPUT });
    const single = vm.runInContext('ROUND_DYNAMIC(1234)', context);
    const dataset = vm.runInContext('JSON.stringify(ROUND_DYNAMIC([[1234, 56], ["text", ""]]))', context);
    if (typeof single !== 'number') return 'single mode returned ' + single;
    if (!dataset.startsWith('[[')) return 'dataset mode returned ' + dataset;
    return null;
  });

  check('the help card JSDoc with the [VERSION] line sits directly above ROUND_DYNAMIC', () => {
    const match = built.match(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*function ROUND_DYNAMIC\(/);
    if (!match) return 'no JSDoc block directly above ROUND_DYNAMIC';
    if (!/^ \* \[VERSION\] \d+(?:\.\d+)*$/m.test(match[1])) return 'the block holds no [VERSION] line';
    if (!match[1].includes('@customfunction')) return 'the block holds no @customfunction tag';
    return null;
  });

  check('the Sheets library carries the version line of the Sheets entry source', () => {
    const line = /^ \* \[VERSION\] .*$/m;
    const entry = readRoot(ENTRY).match(line);
    const output = built.match(line);
    if (!entry) return 'the Sheets entry source holds no [VERSION] line';
    if (!output || output[0] !== entry[0]) return 'the Sheets library holds ' + (output && output[0]);
    return null;
  });

  // Node reads a .mjs file as an ES module whatever its text holds, as the
  // engine reads every plugin file.
  check('the plugin library loads as one ES module that exports each top-level name', () => {
    const dir = scratchTree(['library.mjs'], () => readRoot(PLUGIN_OUTPUT));
    const result = childProcess.spawnSync(process.execPath, ['--input-type=module', '--eval',
      'import * as library from "./library.mjs"; process.stdout.write(Object.keys(library).join());'],
    { cwd: dir, encoding: 'utf8' });
    if (result.status !== 0) return 'the load exited ' + result.status + ': ' + result.stderr;
    const names = topLevelNames(readRoot(PLUGIN_OUTPUT)).sort().join();
    return names && result.stdout === names ? null : 'it declares ' + names + ' and exports ' + result.stdout;
  });
}

function main() {
  process.stdout.write('build-sheets self-test\n');
  try {
    cleanCheckoutCases();
    staleCases();
    declarationReadCases();
    builtFileCases();
  } catch (err) {
    recordFail('the self-test could not run', err.message);
  } finally {
    for (const dir of scratchDirs) fs.rmSync(dir, { recursive: true, force: true });
  }
  process.stdout.write(passed + ' passed, ' + failed + ' failed\n');
  process.exit(failed === 0 ? 0 : 1);
}

main();
