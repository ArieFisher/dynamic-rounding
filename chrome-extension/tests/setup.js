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
// MutationObserver stub keeps its callback and its observe call, and the setup
// exposes the table observer below, so a test drives it with the mutation
// records a page change produces.
global.MutationObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(target, options) { this.options = options; }
  disconnect() {}
};
global.ResizeObserver  = class { observe() {} unobserve() {} disconnect() {} };
global.Node = { ELEMENT_NODE: 1 };

// In a browser/extension the content scripts share a single top-level scope,
// loaded in the order manifest.json lists them under content_scripts[0].js.
// Read that list from the manifest, so the suite loads the files Chrome loads,
// in the same order. After the content scripts run below, one more script
// copies DR_DEFAULTS and the per-table pillbox infrastructure, declared with
// const/let, onto globalThis for the test pieces that read them.
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
const contentScriptFiles = manifest.content_scripts[0].js;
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
// The core files from settings.js through write-back.js, in manifest
// order; null when the manifest lacks one of them.
const numberTextFiles = [
  'core/settings.js', 'core/numbers-in-text.js',
  'core/dates.js', 'core/write-back.js',
];
const numberTextCode = numberTextFiles.some((file) => sourceByName(file) === null)
  ? null : numberTextFiles.map(sourceByName).join('\n');
// The detection layer's source: the four lib/dr-table files and the placement
// step, in manifest order; null when the manifest lacks one of them.
const detectionFiles = [
  'lib/dr-table/cells.js', 'lib/dr-table/adapters.js', 'lib/dr-table/classify.js',
  'lib/dr-table/detect.js', 'lib/dr-simplify/placement.js',
];
const detectCode = detectionFiles.some((file) => sourceByName(file) === null)
  ? null : detectionFiles.map(sourceByName).join('\n');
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
  .map((file) => readSealedFile(file, contentScriptSources.get(file)))
  .filter((sealedFile) => sealedFile !== null && sealedFile.objectName !== null)
  .map((sealedFile) => vm.runInThisContext(sealedFile.objectName)));
vm.runInThisContext(`
globalThis.DR_DEFAULTS = DR_DEFAULTS;
globalThis.DR_DETECTION_SETTINGS = DR_DETECTION_SETTINGS;
globalThis.DR_NUMBER = DR_NUMBER;
// Expose the log buffer (lib/dr-log) for the dr-log test suite.
globalThis.DR_LOG = DR_LOG;
// Expose the capture state serializer (lib/dr-capture) and content.js's
// read of the capture state for the capture test suites.
globalThis.collectCaptureState = collectCaptureState;
globalThis.readCaptureState = readCaptureState;
// Expose table pillbox infrastructure for tests
globalThis.tablePillboxViews = tablePillboxViews;
// tablePillboxStyleInjected is a let; expose a getter/setter so tests can reset it.
Object.defineProperty(globalThis, 'tablePillboxStyleInjected', {
  get() { return tablePillboxStyleInjected; },
  set(v) { tablePillboxStyleInjected = v; },
  configurable: true,
});
// highlightStyleInjected is a let as well: the range-pulse CSS test resets it
// to capture the injection, and an apply earlier in the suite sets it.
Object.defineProperty(globalThis, 'highlightStyleInjected', {
  get() { return highlightStyleInjected; },
  set(v) { highlightStyleInjected = v; },
  configurable: true,
});
globalThis.redrawTablePillbox = redrawTablePillbox;
globalThis.positionTablePillbox = positionTablePillbox;
globalThis.createTablePillbox = createTablePillbox;
globalThis.registerDataTable = registerDataTable;
globalThis.scanAndRegisterTables = scanAndRegisterTables;
// The table observer, so a test drives its callback with the mutation records
// a page change produces.
globalThis.tableObserver = tableObserver;
globalThis.isDataTable = isDataTable;
// The lens preview's sample pool for one table, built from the two steps
// extractPreviewSamples runs, so a test reads the pool without the bucketing.
globalThis.collectPreviewPool = (table, options) =>
  previewPool(readDataset(table, Object.assign({}, DR_DEFAULTS, options)).stretches);
globalThis.extractPreviewSamples = extractPreviewSamples;
// The one currency list and what it derives, so the currency suite reads the
// canon rather than restating any part of it.
globalThis.CURRENCIES = CURRENCIES;
globalThis.CURRENCY_SIGNS = CURRENCY_SIGNS;
globalThis.CLEAN_REGEX = CLEAN_REGEX;
globalThis.getEraYearMaskedRanges = getEraYearMaskedRanges;
globalThis.getMonthDayMaskedRanges = getMonthDayMaskedRanges;
// Expose the table pillbox geometry constants (all are const, so direct assignment works)
globalThis.TABLE_PILLBOX_DOT_PX = TABLE_PILLBOX_DOT_PX;
globalThis.TABLE_PILLBOX_EXPANDED_HEIGHT_PX = TABLE_PILLBOX_EXPANDED_HEIGHT_PX;
globalThis.TABLE_PILLBOX_KNOB_TRAVEL_PX = TABLE_PILLBOX_KNOB_TRAVEL_PX;
globalThis.TABLE_PILLBOX_HIT_PAD_PX = TABLE_PILLBOX_HIT_PAD_PX;
globalThis.TABLE_PILLBOX_DOT_OVERLAP_PX = TABLE_PILLBOX_DOT_OVERLAP_PX;
globalThis.TABLE_PILLBOX_DOT_OVERHANG_PX = TABLE_PILLBOX_DOT_OVERHANG_PX;
globalThis.TABLE_PILLBOX_COLOR_ON = TABLE_PILLBOX_COLOR_ON;
globalThis.TABLE_PILLBOX_AUTO_COLLAPSE_MS = TABLE_PILLBOX_AUTO_COLLAPSE_MS;
globalThis.TABLE_PILLBOX_CLIP_WALK_CAP = TABLE_PILLBOX_CLIP_WALK_CAP;
globalThis.addScrollResizeListeners = addScrollResizeListeners;
// globalTapCollapseAdded is a let; expose getter/setter so tests can reset it.
Object.defineProperty(globalThis, 'globalTapCollapseAdded', {
  get() { return globalTapCollapseAdded; },
  set(v) { globalTapCollapseAdded = v; },
  configurable: true,
});
// activeTable reads and writes the active table through DR_MODEL's getter and
// setter, as the tablePillboxStyleInjected and globalTapCollapseAdded shims
// above do for their own file-level lets.
Object.defineProperty(globalThis, 'activeTable', {
  get() { return DR_MODEL.getActiveTable(); },
  set(v) { DR_MODEL.setActiveTable(v); },
  configurable: true,
});
// Expose the application model and event bus directly for the application
// model and bus tests.
globalThis.DR_MODEL = DR_MODEL;
globalThis.DR_BUS = DR_BUS;
// Expose grid-detection helpers for the grid-detection test suite.
globalThis.looksLikeGrid = looksLikeGrid;
globalThis.findTargetTable = findTargetTable;
// The shape fingerprint: the detection layer's reader and comparison, and
// the controller's two users of them — the teardown a mismatch runs and the
// shape check every action on a registered table runs.
globalThis.readTableFingerprint = readTableFingerprint;
globalThis.sameTableFingerprint = sameTableFingerprint;
globalThis.teardownTableEntry = teardownTableEntry;
globalThis.revalidateTableShape = revalidateTableShape;
// For the adapter tests.
globalThis.makeAdapter = makeAdapter;
globalThis.NativeTableAdapter = NativeTableAdapter;
globalThis.GridAdapter = GridAdapter;
globalThis.GRID_CELL_SELECTOR = GRID_CELL_SELECTOR;
// Expose the lib/dr-table package object, mirroring DR_NUMBER above.
globalThis.DR_TABLE = DR_TABLE;
globalThis.classifyCell = classifyCell;
globalThis.pickDateFormatHint = pickDateFormatHint;
globalThis.resolveAmbiguousDates = resolveAmbiguousDates;
// Expose grid-virtualization internals for the grid-virtualization test suite.
globalThis.reapplyRounding = reapplyRounding;
globalThis.simplifyTableCells = simplifyTableCells;
globalThis.registryAdapter = registryAdapter;
globalThis.reapplyObservers = reapplyObservers;
globalThis.reapplyTimers = reapplyTimers;
// Expose the nomination step (lib/dr-table/detect.js) for the nesting and
// pending-table suites.
globalThis.chainRootOf = chainRootOf;
globalThis.nominateNest = nominateNest;
globalThis.scanTables = scanTables;
// Expose the controller's pending-table state and the functions that hold,
// drop, and re-test a pending table.
globalThis.holdPendingTable = holdPendingTable;
globalThis.dropPendingTable = dropPendingTable;
globalThis.retestPendingTable = retestPendingTable;
globalThis.pendingRoots = pendingRoots;
globalThis.pendingRetestTimers = pendingRetestTimers;
// pendingTableCapLogged is a let; expose a getter/setter so the pending table
// cap case can start from a page that has not yet written the cap row.
Object.defineProperty(globalThis, 'pendingTableCapLogged', {
  get() { return pendingTableCapLogged; },
  set(v) { pendingTableCapLogged = v; },
  configurable: true,
});
// Expose the accessibility artifact predicate and its threshold constant for tests
globalThis.isAccessibilityArtifact = isAccessibilityArtifact;
globalThis.OFFSCREEN_LEFT_PX_THRESHOLD = DR_DETECTION_SETTINGS.offscreenLeftPx;
// Expose content.js's registration of a table findTargetTable found for the
// first time, for direct unit testing.
globalThis.registerIfNew = registerIfNew;
// Expose the DR_MODEL-backed originals port so grid-adapter tests can build
// an adapter the way registryAdapter builds one for roundTable,
// extractPreviewSamples, and runReapplyPass — a plain
// makeAdapter(el) with no opts uses lib/dr-table's private default port
// instead, which is invisible to DR_MODEL and would make a test's setup
// silently diverge from what the real call sites do.
globalThis.registryOriginalsPort = registryOriginalsPort;
globalThis.restoreTable = restoreTable;
globalThis.resetTable = resetTable;
globalThis.applyTableSettings = applyTableSettings;
globalThis.writeTableSettings = writeTableSettings;
`);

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
