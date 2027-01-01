// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Setup for the chrome-extension test suite.
 * Run: node tests.js
 *
 * Stubs out browser globals and loads the content scripts in manifest order,
 * so the test pieces run them in Node.
 */

const fs = require('fs');
const path = require('path');
const { repeats, sectionFiles, tokenize, topLevelNames } = require('../scripts/script-reader.js');

// The content script's one message listener, the bus's. The first
// registration is the content-script bundle's below; a later eval that
// leaves this stub in place registers a bus of its own, which stays out.
let contentMessageListener = null;
global.chrome = {
  runtime: {
    onMessage: { addListener: (fn) => { if (!contentMessageListener) contentMessageListener = fn; } },
    sendMessage: () => {}
  }
};

// Deliver one message to the content script the way Chrome hands the
// sidebar's request to it, and return the responder's answer. A request no
// responder answers returns undefined.
function askContentScript(message) {
  let answer;
  contentMessageListener(message, {}, (reply) => { answer = reply; });
  return answer;
}
global.document = {
  addEventListener: () => {},
  querySelectorAll: () => [],   // scanAndRegisterTables calls this; return empty list
  readyState: 'complete',       // prevents DOMContentLoaded deferral
  body: { appendChild: () => {}, observe: () => {} },
  head: { appendChild: () => {} },
  // The toast view draws on the page for every warn row the suite records
  // that is not quiet.
  createElement: () => ({ setAttribute: () => {}, addEventListener: () => {}, remove: () => {} }),
};
global.window = {
  addEventListener: () => {},
  // Default: table is visible (display=block, visibility=visible).
  // Tests that exercise the visibility gate override this temporarily.
  getComputedStyle: () => ({ display: 'block', visibility: 'visible' }),
};
global.NodeFilter = { SHOW_TEXT: 4 };

// DR_LOG (lib/dr-log) forwards every row to the real console; in this suite
// that forwarding would print a row for every instrumented call site straight
// into the test report. Mute the two forwarded levels the content scripts use.
// The dr-log forwarding test installs its own console.debug spy and puts this
// mute back. The report at the bottom prints through console.log, which stays
// untouched.
console.debug = () => {};
console.warn = () => {};

// Stub observer constructors BEFORE the content scripts run: content.js builds
// its table observer at load. The ResizeObserver stub is a no-op. The
// MutationObserver stub keeps its callback and its observe call, and
// DR_CONTROLLER holds the table observer, so a test drives it with the
// mutation records a page change produces.
global.MutationObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(target, options) { this.options = options; }
  disconnect() {}
};
global.ResizeObserver  = class { observe() {} unobserve() {} disconnect() {} };
global.Node = { ELEMENT_NODE: 1 };

// In a browser/extension the content scripts share a single top-level scope,
// loaded in the order manifest.json lists them under content_scripts.
// Read that list from the manifest, so the suite loads the files Chrome loads,
// in the same order. After the content scripts run below, one more script
// copies the top-level names the test pieces read, such as DR_DEFAULTS, onto
// globalThis.
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
const contentScriptFiles = manifest.content_scripts.flatMap(({ js = [] }) => js);
// Map from manifest filename to its individual source text, built FROM the
// manifest list. A few tests still need one file's text by name (a patched
// copy of a single constant, or a fragment check scoped to one file) — they
// look it up here instead of re-reading the file.
const contentScriptSources = new Map(
  contentScriptFiles.map((file) => [file, fs.readFileSync(path.join(__dirname, file), 'utf8')])
);
// Manifest-safe accessor for one file's source. If a file gets renamed in
// manifest.json but a test section below still looks it up by its old
// literal name, this returns null instead of undefined — callers guard on
// null explicitly instead of letting `undefined` reach a vm.runInContext()
// string build or a String.prototype call and crash the whole suite.
function sourceByName(name) {
  return contentScriptSources.get(name) ?? null;
}
const contentScriptBundle = contentScriptFiles
  .map((file) => contentScriptSources.get(file))
  .join('\n');
const readerCode = sourceByName('core/reader.js');
// The sources of the files, joined; null when the manifest lacks one of them.
function joinedSources(files) {
  return files.some((file) => sourceByName(file) === null) ? null : files.map(sourceByName).join('\n');
}
// The core files from settings.js through write-back.js, in manifest order.
const numberTextFiles = [
  'core/settings.js', 'core/numbers-in-text.js',
  'core/dates.js', 'core/write-back.js',
];
const numberTextCode = joinedSources(numberTextFiles);
// The files sidebar.html loads, in its order, and the source of the core files
// among them.
const sidebarPageFiles = [...fs.readFileSync(path.join(__dirname, 'sidebar.html'), 'utf8')
  .matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((match) => match[1]);
const sidebarCoreCode = joinedSources(sidebarPageFiles.filter((file) => file.startsWith('core/')));
const lensControlCode = fs.readFileSync(path.join(__dirname, 'lens-control.js'), 'utf8');
// The detection layer's source: the four lib/dr-table files and the placement
// step, in manifest order.
const detectCode = joinedSources([
  'lib/dr-table/cells.js', 'lib/dr-table/adapters.js', 'lib/dr-table/classify.js',
  'lib/dr-table/detect.js', 'lib/dr-simplify/placement.js',
]);
const ladderCode = sourceByName('core/ladder.js');
const constantsCode = sourceByName('constants.js');
// background.js pulls its files in with importScripts, which Node has no
// equivalent for, and several sections below eval a whole context file on its
// own. Stub the loader so those sites load.
global.importScripts = () => {};
const busCode = sourceByName('app/bus.js');
const modelCode = sourceByName('app/model.js');
const tablePillboxViewCode = sourceByName('table-pillbox-view.js');
// Combined source for "source-includes" assertions that do not care which
// content-script file holds a symbol.
const allContentSrc = contentScriptBundle;
// Each content script runs as its own script under its real path, so the
// coverage report attributes its lines to that file.
const vm = require('vm');
for (const file of contentScriptFiles) {
  vm.runInThisContext(contentScriptSources.get(file), { filename: path.join(__dirname, file) });
}
// A test calls a sealed content script's function by its bare name.
bindPackageObjectNames(SUITE_SCOPE, contentScriptFiles
  .map((file) => readSealedFile(file, contentScriptSources.get(file))?.objectName)
  .filter(Boolean)
  .map((objectName) => vm.runInThisContext(objectName)));
vm.runInThisContext(`
globalThis.DR_DEFAULTS = DR_DEFAULTS;
globalThis.DR_DETECTION_SETTINGS = DR_DETECTION_SETTINGS;
// Expose the log buffer (lib/dr-log) for the dr-log test suite.
globalThis.DR_LOG = DR_LOG;
// activeTable reads and writes the active table through DR_MODEL's getter and
// setter.
Object.defineProperty(globalThis, 'activeTable', {
  get() { return DR_MODEL.getActiveTable(); },
  set(v) { DR_MODEL.setActiveTable(v); },
  configurable: true,
});
// Expose the application model and event bus directly for the application
// model and bus tests.
globalThis.DR_MODEL = DR_MODEL;
globalThis.DR_BUS = DR_BUS;
`);
// The lens preview's sample pool for one table, built from the two steps
// extractPreviewSamples runs, so a test reads the pool without the bucketing.
function collectPreviewPool(table, options) {
  return previewPool(readDataset(table, Object.assign({}, DR_DEFAULTS, options)).stretches);
}

let passed = 0;
let failed = 0;
const failures = [];

function eq(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  recordAssertion(name, ok);
  if (ok) {
    passed++;
  } else {
    failed++;
    failures.push({ name, actual, expected });
  }
}

// The tab every sidebar harness below binds to. The sidebar records the tab
// it was opened for and acts only on messages from that tab, so a
// harness's tab-query stub and the sender it dispatches messages from have
// to name one number. Both read it here so they cannot drift.
const SIDEBAR_HARNESS_TAB = 42;
const FROM_SIDEBAR_TAB = { tab: { id: SIDEBAR_HARNESS_TAB } };

// The same observer stubs as above, installed again after the eval. Every
// test that calls createTablePillbox, which constructs a ResizeObserver,
// reads these.
global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
global.MutationObserver = class { observe() {} disconnect() {} };
global.Node = { ELEMENT_NODE: 1 };
