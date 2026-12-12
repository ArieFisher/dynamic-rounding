// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// Every detection call that checks the registry passes DR_MODEL.hasTable as
// isRegistered: detection stays decoupled from the model (see
// lib/dr-table/detect.js), and DR_MODEL.hasTable reads the registry.
const DETECT_OPTS = { isRegistered: DR_MODEL.hasTable };

let lastRightClickedElement = null;
// The table under the last right-click, or null: the capture's
// subject. Kept apart from the active table, because a right-click on a spot
// with no table leaves an older table active.
let lastRightClickSubject = null;

// The active table can be any element, of either table kind, so
// every reader of it accepts any Element. The lens choice runs here, once per
// registry entry, so the sidebar's redraw read on activation answers the
// starting lens. It skips a table with no registry entry, such as an unmarked
// grid that failed the data test: an entry created here would stop a later
// right-click from registering it (registerIfNew). writeTableSettings runs
// the lens choice for that table at its first write.
DR_BUS.subscribe('intent:activateTable', ({ table }) => {
  DR_MODEL.setActiveTable(table);
  if (DR_MODEL.hasTable(table) && !DR_MODEL.hasTableSettings(table)) chooseStartingLens(table);
});

// A press on a table that is not active and a shape change both make a table
// active this way: the table-switched topic carries the move to the sidebar.
function activateSwitchedTable(table) {
  DR_BUS.publish('intent:activateTable', { table });
  DR_BUS.publish('state:tableSwitched', {});
}

// The controller's one write of a table's settings: the sidebar's apply and
// the table pillbox press both write through it, each with the settings
// notice's source (see setTableSettings in app/model.js). The caller passes
// the table the shape check returns (see revalidateTableShape).
function writeTableSettings(table, settings, source) {
  if (!DR_MODEL.hasTableSettings(table)) chooseStartingLens(table);
  DR_MODEL.setTableSettings(table, settings, source);
  applyTableSettings(table);
}

// The log module (lib/dr-log/index.js) holds the error levels, with the reason
// for one list, the reason for a quiet row, and, in its header comment, the
// reason for the row listener.
DR_LOG.onRow((row) => {
  if (DR_LOG.ERROR_LEVELS.includes(row.level) && !row.quiet) DR_MODEL.recordError(row);
});

// The sidebar's settings apply, written to the table the shape check returns
// for the active table (see revalidateTableShape). The sidebar reads only
// whether an answer arrived (see applyNow in sidebar.js).
DR_BUS.respond('request:applySettings', ({ settings }) => {
  const active = DR_MODEL.getActiveTable();
  const target = active && revalidateTableShape(active).table;
  if (target) writeTableSettings(target, settings, 'sidebar');
  return { ok: true };
});

// table-pillbox-view.js's click handler publishes every table pillbox press
// as this one intent; the comment on that handler holds which clicks count
// as a press. The intent:menuClicked subscriber below publishes the same
// intent for the menu toggle and the menu toggle with sidebar.
DR_BUS.subscribe('intent:toggleTable', ({ table: pressedTable }) => {
  const revalidated = revalidateTableShape(pressedTable);
  if (!revalidated.table) return;
  const target = revalidated.table;

  // The flip direction comes from the table's on/off value, the one the
  // table pillbox shows, read BEFORE any write. A read afterward would
  // return the write's own value: for an off table the handler would write
  // on, then read on and write off, and the table would end where it
  // started.
  const nextEnabled = !DR_MODEL.isTableOn(target);

  // Activation precedes the write, so the sidebar receives the new active
  // table before the settings notice for it. A shape change already
  // activated the fresh table inside the shape check, so the handler
  // activates only a pressed table that is not active. It publishes the
  // activate intent rather than writing the model, so that intent stays the
  // single place a table becomes active.
  if (!revalidated.switched && target !== DR_MODEL.getActiveTable()) {
    activateSwitchedTable(target);
  }

  // Exactly one settings write per press: the flipped on/off value, onto the
  // pressed table's own settings. Every other setting keeps the table's
  // value, because each table holds its own.
  writeTableSettings(target, { enabled: nextEnabled }, 'page');
});

// Re-apply observer state, one entry per table that is on and at or under the
// cell cap, of either kind (see watchTable). Declared above the load-time scan,
// which runs synchronously once the document has been parsed.
// reapplyObservers: table → { observer, target }: the MutationObserver and
//                   the element it watches, a native table itself or a grid's
//                   scroll container.
// reapplyTimers:    table → its settle wait (see restartSettleWait).
const reapplyObservers = new WeakMap();
const reapplyTimers = new WeakMap();

// Pending table state, keyed by chain root.
// pendingRoots:        chainRootEl → { observer, retests }: the
//                      MutationObserver watching the whole subtree, and the
//                      failed re-tests so far, against
//                      DR_DETECTION_SETTINGS.pendingRetestCap.
// pendingRetestTimers: chainRootEl → its settle wait (see restartSettleWait).
const pendingRoots = new Map();
const pendingRetestTimers = new WeakMap();
// True once a table past DR_DETECTION_SETTINGS.pendingTableCap went unwatched
// on this page, so the content script writes one log row per page at the cap.
let pendingTableCapLogged = false;

// The changes a pending table's subtree observer and the re-apply observer
// watch: rows arrive as added nodes, and a cell filled in place changes text
// alone.
const OBSERVED_CHANGES = { childList: true, characterData: true, subtree: true };

// Restart key's settle wait; action(key) runs when it ends. waits holds
// key → { id, burstStartMs }: the pending setTimeout id, and the time the
// current burst of page changes began. maxWaitMs bounds the wait from the
// burst's start, and a call without it sets no longest wait.
function restartSettleWait(key, waits, action, maxWaitMs) {
  const now = Date.now();
  const previous = waits.get(key);
  if (previous) clearTimeout(previous.id);
  const burstStartMs = previous ? previous.burstStartMs : now;
  const untilLongest = maxWaitMs === undefined ? Infinity : burstStartMs + maxWaitMs - now;
  const wait = Math.max(0, Math.min(DR_DETECTION_SETTINGS.settleDelayMs, untilLongest));
  const id = setTimeout(() => {
    waits.delete(key);
    action(key);
  }, wait);
  waits.set(key, { id, burstStartMs });
}

function cancelSettleWait(key, waits) {
  const previous = waits.get(key);
  if (previous) clearTimeout(previous.id);
  waits.delete(key);
}

// findTargetTable() only returns what it found and registers nothing. A table
// of either kind it finds for the first time (found.isNew) is registered here
// when it passes the data test.
function registerIfNew(found) {
  if (found.isNew) registerDataTable(found.handle);
  return found.handle;
}

// A right-click on a table pillbox stands for a right-click on its table, so
// every menu item reads the same table from it.
document.addEventListener('contextmenu', (event) => {
  lastRightClickedElement = tableOfTablePillbox(event.target) || event.target;
  lastRightClickSubject = null;
  const found = findTargetTable(lastRightClickedElement, DETECT_OPTS);
  if (found) {
    const table = registerIfNew(found);
    lastRightClickSubject = table;
    DR_BUS.publish('intent:activateTable', { table });
    DR_LOG.debug(DR_LOG.formatRow('activate'));
    flashActiveTable(table);
    DR_BUS.publish('state:tableActivated', {});
  }
}, true);

function publishRangeStatus(result) {
  if (result.rangeStatus === 'error') {
    DR_BUS.publish('state:rangeError', { error: result.error });
  } else {
    DR_BUS.publish('state:rangeOk', {});
  }
}

// The right-click that opened the menu already made the table active (the
// contextmenu handler's activate intent), so the subscriber below handles the
// menu toggle and the menu toggle with sidebar as a press on the active
// table: it flips the table's on/off value.
DR_BUS.subscribe('intent:menuClicked', () => {
  if (!lastRightClickedElement) return;
  const found = findTargetTable(lastRightClickedElement, DETECT_OPTS);
  if (!found) {
    DR_LOG.debug(DR_LOG.formatRow('no table found'));
    return;
  }
  DR_BUS.publish('intent:toggleTable', { table: registerIfNew(found) });
});

// The sidebar's read of the model, the redraw read. It answers from the tab's
// own copy — the sidebar holds none of its own, so a close and reopen loses
// nothing.
//
// The redraw read takes the settings, the lens preview, and the lens metrics
// from one active table in one call. With no table active, the responder
// answers the shipped defaults with null samples, a null max magnitude, and no
// figures: the sidebar reads a null samples field as the unbound state, and an
// unanswered request reaches it as that same unbound state by a different path.
DR_BUS.respond('request:activeTable', () => {
  // A table whose shape changed since the last read registers fresh, and the
  // check makes the fresh table active, before the responder reads it.
  const current = DR_MODEL.getActiveTable();
  const active = current && revalidateTableShape(current).table;
  const settings = DR_MODEL.getTableSettings(active);
  if (!active) return { settings, samples: null, maxMag: null, lensMetrics: null };
  const answer = Object.assign({ settings }, extractPreviewSamples(active));
  // The answer already carries the lens metrics, so the read stores them
  // without publishing the lens metrics notice.
  DR_MODEL.setActiveLensMetrics(answer.lensMetrics);
  return answer;
});

// The service worker's pull for a submit, whatever its trigger. The responder
// answers null past the cap, so a page that redraws in a loop cannot fill the
// inbox. The one debug row past the cap lands in this page's log buffer, so a
// person reading it can tell a capped submit from a broken one.
const CAPTURE_ANSWERS_PER_PAGE = 10;
let captureAnswers = 0;
DR_BUS.respond('request:capture', (request) => {
  if (captureAnswers === CAPTURE_ANSWERS_PER_PAGE) {
    DR_LOG.debug(DR_LOG.formatRow('capture cap', { answers: captureAnswers }));
    captureAnswers++;
  }
  if (captureAnswers > CAPTURE_ANSWERS_PER_PAGE) return null;
  const capture = buildCaptureResponse(request);
  captureAnswers++;
  return capture;
});

// An unrestorable cell keeps its simplified text through the reset (see
// restoreTable's KNOWN ACCEPTED COST).
function applyTableSettings(table) {
  const opts = DR_MODEL.getTableSettings(table);
  resetTable(table);
  if (DR_MODEL.isTableOn(table)) {
    const result = roundTable(table, opts);
    publishRangeStatus(result);
    DR_LOG.debug(DR_LOG.formatRow('settings change',
      { 'on/off': 'on', 'left as written': leftAsWrittenValue(result.leftAsWritten) }));
  } else {
    DR_LOG.debug(DR_LOG.formatRow('settings change', { 'on/off': 'off' }));
  }
  flashRangePulse(table, parseRangeExpr(opts.rangeExpr).ranges);
}

// The settings change row's "left as written" value: each reason with a
// non-zero count, e.g. "split value 2, text mismatch 1". counts is absent
// when the pass did not run, and the value is empty when nothing was left as
// written.
function leftAsWrittenValue(counts = {}) {
  return [['split value', counts.splitValue], ['text mismatch', counts.textMismatch]]
    .filter(([, count]) => count > 0)
    .map(([reason, count]) => reason + ' ' + count.toLocaleString('en-US'))
    .join(', ');
}

function registerDataTable(table, hasPassedDataTest = false) {
  if (!hasPassedDataTest && !isDataTable(table)) return;
  DR_MODEL.registerTable(table);
  // A new registry entry holds no originals, so this read takes the cells as
  // they stand.
  DR_MODEL.setTableFingerprint(table, readFingerprintOverOriginals(table));
  createTablePillbox(table);
}

// The load-time scan, and the added-node pass for each added element.
function scanAndRegisterTables(root = document) {
  scanTables(root, DETECT_OPTS).forEach(consumeNomination);
}

// The one consumer of the nomination step's per-nest outcomes for the
// load-time scan, the added-node pass, and the re-test of a pending table, on
// both table kinds alike, so the pending record and its clearing sit behind
// the step's outcome and never in a scanner. nominateNest
// (lib/dr-table/detect.js) holds what each outcome means.
//
// A registration through another path (a right-click) leaves the pending
// record standing until the next re-test returns 'registered', which drops it
// here.
function consumeNomination({ chainRoot, selected, outcome }) {
  if (outcome === 'selected') {
    dropPendingTable(chainRoot);
    registerDataTable(selected, true);
    return;
  }
  if (outcome === 'empty') {
    holdPendingTable(chainRoot);
    return;
  }
  dropPendingTable(chainRoot);
}

// Hold a chain root as a pending table, or count a re-test that failed again.
// The re-test cap bounds the processing spent on a region that never holds
// data.
//
// One observer per chain root, whatever the number of qualifying elements
// under it: the nomination step keys its results by chain root, so a nest of
// three qualifying elements produces one outcome and one watch.
function holdPendingTable(chainRoot) {
  const record = pendingRoots.get(chainRoot);
  if (record) {
    record.retests++;
    if (record.retests >= DR_DETECTION_SETTINGS.pendingRetestCap) {
      dropPendingTable(chainRoot);
      DR_LOG.debug(DR_LOG.formatRow('pending table drop', { reason: 're-test cap' }));
    }
    return;
  }
  if (pendingRoots.size >= DR_DETECTION_SETTINGS.pendingTableCap) {
    if (!pendingTableCapLogged) {
      pendingTableCapLogged = true;
      DR_LOG.debug(DR_LOG.formatRow('pending table cap', { tables: DR_DETECTION_SETTINGS.pendingTableCap }));
    }
    return;
  }
  // No longest wait: a pending table under constant page changes waits for
  // the page to go quiet, and the re-test cap bounds only the failed re-tests.
  const observer = new MutationObserver(
    () => restartSettleWait(chainRoot, pendingRetestTimers, retestPendingTable));
  observer.observe(chainRoot, OBSERVED_CHANGES);
  pendingRoots.set(chainRoot, { observer, retests: 0 });
}

function retestPendingTable(chainRoot) {
  consumeNomination(nominateNest(chainRoot, DETECT_OPTS));
}

// Safe on a root that holds no record.
function dropPendingTable(chainRoot) {
  cancelSettleWait(chainRoot, pendingRetestTimers);
  const record = pendingRoots.get(chainRoot);
  if (record) record.observer.disconnect();
  pendingRoots.delete(chainRoot);
}

// Check a registered table's shape against the fingerprint the registry
// recorded, and recover when the two differ. The handler of every action on a
// registered table runs this first, and acts on the element it returns: the
// same table on a match, the fresh registration on a mismatch, or null when
// nothing registers. An action on a table the page refilled therefore lands on the
// fresh registration, never on an entry whose originals and settings belong
// to cells no longer on the screen.
//
// The nomination step re-runs from the nest's chain root, or from the table
// itself when it sits in no nest, as an unmarked grid does, because a new
// result set can change which element of the nest passes the data test, so
// the fresh registration can land on a different element. The content script
// publishes the table-switched topic even where the fresh registration lands
// on the same element: the entry is new either way, and the sidebar re-reads
// the active table's settings on that topic.
//
// A table with no recorded fingerprint returns as a match (see the
// fingerprint field in app/model.js): discarding an entry over a reading
// that never happened would throw away originals for no finding.
//
// opts.activates false leaves the active table where it stands: the
// re-apply observer passes it for a table that is not the active one, so a
// page change to a table the user is not working with never moves the
// sidebar's binding.
function revalidateTableShape(table, opts = {}) {
  const recorded = DR_MODEL.getTableFingerprint(table);
  if (!recorded) return { table, switched: false };
  if (sameTableFingerprint(recorded, readFingerprintOverOriginals(table))) {
    return { table, switched: false };
  }

  // The restore runs before the teardown, against the old entry while it
  // still holds the originals. A page that widens a table leaves the
  // extension's simplified text on the surviving cells; discarding the entry
  // first would leave the fresh registration reading that text as the cells'
  // own, with no route back to the originals. Restoring first lets the fresh
  // registration record its fingerprint over the original text.
  resetTable(table);
  teardownTableEntry(table);

  // The nomination step reads the root's own nest alone. A table inside one
  // of its cells is a nest of its own, and registers through the load-time
  // scan or the added-node pass.
  const root = table.tagName === 'TABLE' ? table : (chainRootOf(table) || table);
  const fresh = nominateNest(root, DETECT_OPTS).selected;
  if (fresh) registerDataTable(fresh, true);

  DR_LOG.debug(DR_LOG.formatRow('shape change', { result: fresh ? 'registered' : 'none registered' }));
  if (!fresh) return { table: null, switched: false };

  if (opts.activates !== false) activateSwitchedTable(fresh);
  return { table: fresh, switched: true };
}

// Discard one table's registration and every per-table resource the
// extension holds beside it: the table pillbox and the resize observer that
// positions it, the re-apply observer and its settle wait, so a removed
// table cannot re-apply rounding, and the registry entry with the cell
// originals inside it. Each caller writes its own row.
//
// A discarded active table stops being active, so the sidebar shows the
// unbound state rather than describe an entry that is gone.
function teardownTableEntry(table) {
  removeTablePillbox(table);
  unwatchTable(table);
  DR_MODEL.unregisterTable(table);
  if (DR_MODEL.getActiveTable() === table) {
    DR_BUS.publish('intent:activateTable', { table: null });
    DR_BUS.publish('state:activeTableDiscarded', {});
  }
}

addScrollResizeListeners();

const subtreeHolds = (node, el) => el === node ||
  (typeof node.contains === 'function' && node.contains(el));

// The table observer. On a removal, the callback counts the tables it
// unregisters and the pending tables it drops, and writes one row for each
// count, so a page that swaps its view spends at most two rows of the log
// buffer.
const tableObserver = new MutationObserver((mutations) => {
  let unregistered = 0;
  let pendingDropped = 0;
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      scanAndRegisterTables(node);
    }
    for (const node of mutation.removedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      for (const table of DR_MODEL.getRegisteredTables()) {
        if (!subtreeHolds(node, table)) continue;
        teardownTableEntry(table);
        unregistered++;
      }
      // The same sweep over the pending roots. A pending table holds no
      // registry entry, so the loop above passes over it; without this one
      // its subtree observer and settle wait would outlive the element.
      for (const chainRoot of pendingRoots.keys()) {
        if (!subtreeHolds(node, chainRoot)) continue;
        dropPendingTable(chainRoot);
        pendingDropped++;
      }
    }
  }
  if (unregistered > 0) {
    DR_LOG.debug(DR_LOG.formatRow('unregister', { tables: unregistered }));
  }
  if (pendingDropped > 0) {
    DR_LOG.debug(DR_LOG.formatRow('pending table drop', { reason: 'removed', tables: pendingDropped }));
  }
});

const startLoadTimeScan = () => {
  scanAndRegisterTables();
  if (document.body) {
    tableObserver.observe(document.body, { childList: true, subtree: true });
  }
};
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startLoadTimeScan);
} else {
  startLoadTimeScan();
}

// The OriginalsPort both adapters expect (see lib/dr-table/adapters.js): the
// one place a cell's record enters the application model. Every adapter and
// cell object that reads or writes a cell's record gets it (registryAdapter
// and releaseCell).
function registryOriginalsPort(table) {
  return {
    get(cellEl) { return DR_MODEL.getTableOriginal(table, cellEl); },
    set(cellEl, record) { DR_MODEL.setTableOriginal(table, cellEl, record); },
  };
}

// The recorded and the compared fingerprint both read the stored originals, so
// the extension's own writes never read as a page change.
function readFingerprintOverOriginals(table) {
  return readTableFingerprint(table,
    { originalText: (cellEl) => DR_MODEL.getTableOriginalText(table, cellEl) });
}

// Restore a table's simplified cells to their originals: every marked cell
// goes through releaseCell, on both table kinds.
//
// The content script can run a restore before a pass has processed a page
// edit — within the wait for a pass, or on a table above the cell cap — so a
// marked cell can be a rewritten cell. restoreTextPieces holds the rules that
// keep the page's text in such a cell.
//
// KNOWN ACCEPTED COST: registry-held originals do not survive Chrome
// re-injecting the content script. A re-injected content script starts a
// fresh DR_MODEL, so re-detection rebuilds the registry from the current
// DOM. A cell simplified before the re-injection is then unrestorable: it
// keeps its simplified text through a reset, and the next simplification
// reads that text as the cell's own, simplifies it again, and records it as
// the original. A page reload clears it. The cost is accepted in exchange for
// a single restore path.
function restoreTable(table) {
  for (const cell of table.querySelectorAll(`.${SIMPLIFIED_CLASS}`)) {
    releaseCell(table, cell);
  }
}

// Put the originals back into the text pieces that still show written text,
// and drop the cell's record.
function releaseCell(table, cell) {
  makeCellObj(cell, registryOriginalsPort(table)).restore();
  DR_MODEL.deleteTableOriginal(table, cell);
}

function resetTable(table) {
  // The re-apply observer stops BEFORE the cell restore, so the restore's
  // own writes run no pass and a queued pass cannot fire after the reset.
  unwatchTable(table);
  // Also clear the magnitude freeze, so the lens preview and the capture
  // state of a table that is off read no max magnitude from an earlier
  // simplification. The table's settings stay: a reset changes the cells,
  // never what the table is set to.
  DR_MODEL.setTableMaxMagnitude(table, null);

  restoreTable(table);
}

// --- Lens preview samples and lens metrics (read by the sidebar over
// request:activeTable) ---

// The dataset's number cells: each number stretch the extension rounds in the
// table, with its cell's trimmed text, zero included. Number stretches alone
// count: dates and times stay out even though the ladder classifies them.
function numericCells(classifiedCells) {
  const out = [];
  for (const { text, classification } of classifiedCells) {
    for (const { kind, num } of classification.stretches) {
      if (kind === 'number' && isFinite(num)) out.push({ text: text.trim(), num });
    }
  }
  return out;
}

// The lens preview's sample pool: the dataset's number cells with the zeros
// left out, because a zero has no order of magnitude.
function previewPool(cells) {
  return cells.filter((cell) => cell.num !== 0);
}

// The lens metrics of one pass: each number cell's value beside the value the
// shared set-aware rounding function returns under the table's offsets, max
// magnitude, and num_top. null for an empty dataset.
function lensMetricsForPass(cells, maxMag, rounding) {
  const pairs = cells.map(({ num }) => ({
    original: num,
    simplified: roundValueSetAware(num, maxMag,
      rounding.offsetTop, rounding.offsetOther, rounding.numTop),
  }));
  return pairs.length === 0 ? null : lensMetrics(pairs);
}

// The dataset's number cells and its max magnitude under the table's own
// settings, read through the one simplification pass with nothing written. The
// pass reads each simplified cell's stored original (see getText in
// makeCellObj, lib/dr-table/cells.js).
function readDataset(table, settings) {
  const planned = simplifyTableCells(table, registryAdapter(table).getRows(), settings, {
    frozenMaxMag: DR_MODEL.getTableMaxMagnitude(table),
    writes: 'none',
  });
  return {
    cells: numericCells(planned.cells.map(({ classifiedCell }) => classifiedCell)),
    maxMag: planned.maxMag,
  };
}

// The lens choice (docs/sprint-plans/lens-metrics-foundation/sprint.md holds
// the rule): the lens metrics with both offsets at -0.5 and with both at
// -0.25, compared by the rule in lib/dr-number/metrics.js. An empty dataset
// keeps -0.5.
function chooseStartingLens(table) {
  const settings = DR_MODEL.getTableSettings(table);
  const { cells, maxMag } = readDataset(table, settings);
  const { numTop } = resolveRoundingSettings(settings);
  const metricsAt = (offset) =>
    lensMetricsForPass(cells, maxMag, { offsetTop: offset, offsetOther: offset, numTop });
  const coarse = metricsAt(-0.5);
  const offset = coarse ? lensChoice(coarse, metricsAt(-0.25)) : -0.5;
  DR_MODEL.setTableStartingLens(table, { offsetTop: offset, offsetOther: offset });
}

// Returns at most one top-band sample and one sample per other-band order of
// magnitude for the lens preview. Bucketed by order of magnitude, so the lens
// preview shows the offset_top and offset_other split that roundValueSetAware
// applies to the table.
function extractPreviewSamples(table) {
  // The table's own settings, not the shipped defaults: otherwise the lens
  // preview and the table disagree under a starting lens, a lens control
  // change, or a switch.
  const liveSettings = DR_MODEL.getTableSettings(table);
  const { cells, maxMag } = readDataset(table, liveSettings);
  const rounding = resolveRoundingSettings(liveSettings);
  const metrics = lensMetricsForPass(cells, maxMag, rounding);
  const previewCells = previewPool(cells);
  if (previewCells.length === 0) {
    return { samples: { top: [], other: [] }, maxMag: null, lensMetrics: metrics };
  }
  const { offsetTop, offsetOther, numTop } = rounding;

  // Cells whose value changes under the band's offset come first, each group
  // in document order. Picking the raw document-order cell can land on an
  // already-round value (e.g. 250,000,000 → 250,000,000), making the lens
  // preview line look like rounding does nothing.
  const demoFirst = (bucket, offset) => {
    const changes = (c) => roundWithOffset(c.num, offset) !== c.num;
    return bucket.filter(changes).concat(bucket.filter((c) => !changes(c)));
  };

  const byMag = new Map();
  for (const c of previewCells) {
    const mag = magnitudeOf(c.num);
    if (!byMag.has(mag)) byMag.set(mag, []);
    byMag.get(mag).push(c);
  }

  // Top band (see inTopBand in lib/dr-number/rounding.js): the one sample
  // comes from the largest order of magnitude present, which a frozen maxMag
  // can sit above or below.
  const largestMag = Math.max(...byMag.keys());
  const top = inTopBand(largestMag, maxMag, numTop)
    ? [demoFirst(byMag.get(largestMag), offsetTop)[0]] : [];

  // Other band: one sample per remaining order of magnitude, descending.
  // Every other-band order of magnitude present gets its own sample, with no
  // cap, so e.g. a dataset of 1234 / 123 / -12 yields a top-band 1k+ line
  // plus other-band 100+ and 10+ lines. A negative value buckets by its
  // absolute value.
  const otherMags = Array.from(byMag.keys())
    .filter((m) => !inTopBand(m, maxMag, numTop))
    .sort((a, b) => b - a);
  const other = otherMags.map((m) => demoFirst(byMag.get(m), offsetOther)[0]);

  const toRow = c => ({ original: c.text, num: c.num });
  return {
    samples: { top: top.map(toRow), other: other.map(toRow) },
    maxMag,
    lensMetrics: metrics,
  };
}

// --- Capture state (read by the service worker, redacted, over
// request:capture) ---

// The window's size and scroll offset, the frame the placement records'
// window coordinates sit in.
function readViewport() {
  const scroll = windowScrollOffset();
  return {
    width: typeof window.innerWidth === 'number' ? window.innerWidth : null,
    height: typeof window.innerHeight === 'number' ? window.innerHeight : null,
    scrollX: scroll.x,
    scrollY: scroll.y,
  };
}

// The subject as the serializer reads it (lib/dr-capture/state.js), plus what
// only this context holds: the page's own address and the window's size and
// scroll offset.
function readCaptureState(subject) {
  return Object.assign({
    page: {
      url: typeof location !== 'undefined' ? location.href : null,
      viewport: readViewport(),
    },
  }, DR_CAPTURE.collectCaptureState(subject, { placementFor: readTablePillboxPlacement }));
}

// A capture's subject is a registered table. For a table the page removed,
// or one that never passed the data test, the capture holds no subject and
// the elements above the spot instead.
//
// Every request holds its trigger and the extension's version, which the
// service worker reads from the manifest.
//
// The request from a sidebar submit holds the mark, the remarks, and the
// screenshot record; its subject is the active table, and with no active
// table the capture holds no subject, no element chain, and no seed, because
// the last right-click is not what the person submits. The request from a
// menu submit reads the last right-click. The request from a placement fault
// holds the table's place. The registry can change between the fault and the
// request, so the place can stand for another table; the trigger shows the
// cause, and a recurring fault gets a later capture. A table identifier
// stable across contexts would remove the mismatch, and no other topic needs
// one.
function buildCaptureResponse(request) {
  const { trigger, place, version, mark, remarks, screenshot } = request || {};
  const fromSidebar = trigger === 'sidebar';
  const placed = Number.isInteger(place) ? DR_MODEL.getRegisteredTables()[place] : null;
  const subject = fromSidebar ? DR_MODEL.getActiveTable() : placed || lastRightClickSubject;
  const spot = fromSidebar ? null : lastRightClickedElement;
  const fromRequest = { trigger, version, mark, remarks, screenshot };
  if (DR_MODEL.hasTable(subject)) {
    return DR_CAPTURE.redactCapture(readCaptureState(subject), Object.assign(fromRequest, {
      elementChain: null, elementChainCut: null, seed: DR_CAPTURE.readSeedNodes(subject),
    }));
  }
  const seedSubject = nearestTableElementAround(spot);
  return DR_CAPTURE.redactCapture(readCaptureState(null), Object.assign(fromRequest,
    { seed: seedSubject && DR_CAPTURE.readSeedNodes(seedSubject) },
    readElementChain(spot)));
}

// The seed's subject for a spot with no registered table: the element itself
// or the nearest element above it that is a native table or carries a grid or
// table role, within the clip walk's cap. Null when none.
function nearestTableElementAround(target) {
  if (!target) return null;
  const isTable = (el) => String(el.tagName).toLowerCase() === 'table' || carriesGridRole(el);
  if (isTable(target)) return target;
  let found = null;
  walkClipAncestors(target, (el) => {
    if (isTable(el)) found = el;
    return !!found;
  });
  return found;
}

function readElementChain(target) {
  if (!target) return { elementChain: null, elementChainCut: null };
  const elementChain = [];
  const visit = (el) => {
    elementChain.push({
      tag: String(el.tagName).toLowerCase(),
      role: el.getAttribute('role'),
      childCount: el.children.length,
      display: window.getComputedStyle(el).display,
      box: plainBox(el.getBoundingClientRect()),
    });
    return false;
  };
  visit(target);
  const elementChainCut = walkClipAncestors(target, visit);
  return { elementChain, elementChainCut };
}

// --- The one simplification pass ---
//
// Every simplification of a table runs simplifyTableCells below, on both
// table kinds: the first simplification (roundTable) and every pass the
// re-apply observer runs (reapplyRounding). docs/design.md ("A native table
// and a grid give the same result") holds the reason for one pass.
//
// The pass settings:
//   frozenMaxMag  the max magnitude to use instead of computing it from the
//                 cells; null or undefined computes it. A re-apply pass,
//                 on either table kind, passes the table's magnitude
//                 freeze.
//   writes        'first' writes every changed cell and stores the max
//                 magnitude as the table's magnitude freeze. 'reapply'
//                 writes every changed cell and nothing else. 'none' sorts
//                 no cell, writes nothing, and returns each cell's patches;
//                 readDataset passes it, to read the table's cells with the
//                 page left unchanged.
//   cellCap       the most cells the pass reads; above it the pass writes
//                 nothing and returns overCap. The re-apply observer passes
//                 the detection settings' reapplyCellCap; the first
//                 simplification passes none.
//
// The pass returns cells (every cell in page order with its patches; no
// patches means the cell's target text is its original), maxMag, cellCount
// (the cells it read), leftAsWritten (the count of cells it left as written,
// by reason), and ms (its duration). An invalid range expression or a table
// with no rows returns no cells and no left-as-written counts, and writes
// nothing; so does a table above cellCap, with overCap true and cellCount
// set. The pass writes no log row: applyTableSettings writes the counts in
// its one settings change row, and the re-apply observer writes the duration
// when a pass runs over the pass target.
//
// The table step reads only what classification captured, never the page,
// so a write to one cell leaves the patches of the cells after it unchanged.

// The offsets and num_top, resolved once for the whole table.
function resolveRoundingSettings(opts) {
  const offsetTop = resolveOffset(opts.offsetTop, DR_DEFAULTS.offsetTop);
  const offsetOther = resolveOffset(opts.offsetOther, offsetTop);
  return {
    offsetTop,
    offsetOther,
    numTop: resolveNumTop(opts.numTop, DR_DEFAULTS.numTop),
  };
}

// Every cell of every row, in page order, with its row index: header, body,
// and total rows alike, on both table kinds. The pass compares the count of
// these cells with the cell cap.
function tableCells(adapterRows) {
  const cells = [];
  for (let r = 0; r < adapterRows.length; r++) {
    for (const cellObj of adapterRows[r].getCells()) {
      cells.push({ cellObj, rowIndex: r });
    }
  }
  return cells;
}

// The pass's sort (sortCellByRecord in lib/dr-table defines the three
// results): release every rewritten cell, so it holds only the page's text
// and classifies fresh.
function releaseRewrittenCells(table, dataCells) {
  for (const { cellObj } of dataCells) {
    const record = DR_MODEL.getTableOriginal(table, cellObj.el);
    if (sortCellByRecord(cellObj.el, record) === 'rewritten') releaseCell(table, cellObj.el);
  }
}

// The one simplification pass (see the section header above).
function simplifyTableCells(table, adapterRows, opts, pass) {
  const startedAt = Date.now();
  const { writes } = pass;
  const rangeParse = parseRangeExpr(opts.rangeExpr);
  const none = { cells: [], maxMag: null, cellCount: 0, overCap: false };
  if (rangeParse.error || adapterRows.length === 0) return none;
  const dataCells = tableCells(adapterRows);
  if (pass.cellCap !== undefined && dataCells.length > pass.cellCap) {
    return Object.assign({}, none, { cellCount: dataCells.length, overCap: true });
  }
  if (writes !== 'none') releaseRewrittenCells(table, dataCells);
  const classified = dataCells.map(({ cellObj, rowIndex }) =>
    classifyTableCell(cellObj, rowIndex, opts, rangeParse.ranges));
  const settings = Object.assign(resolveRoundingSettings(opts),
    { dateGranularity: opts.dateGranularity, timeGranularity: opts.timeGranularity });
  const { maxMag, patchedCells } = tablePatches(classified, settings, pass.frozenMaxMag);
  if (writes === 'first') DR_MODEL.setTableMaxMagnitude(table, maxMag);

  const { cells, textMismatchCells } = writeTableCells(table, patchedCells, writes);
  return {
    cells, maxMag, cellCount: dataCells.length, overCap: false,
    leftAsWritten: {
      splitValue: classified.filter((classifiedCell) => classifiedCell.classification.split).length,
      textMismatch: textMismatchCells,
    },
    ms: Date.now() - startedAt,
  };
}

// The pass's write loop over the patched cells, cell by cell in page
// order. The patch writer gives every piece whose live text differs from its
// target the target, so a held cell with nothing changed takes no write, a
// piece redrawn to its original takes the patch again, and a piece written
// under an old max magnitude takes the new rounding. The pass releases a
// held cell on which no patch lands: either it has no patch, so its target
// is its original, or none of its patches matches the text its pieces hold
// (a text mismatch). Its record, marker class, and hover text go.
function writeTableCells(table, patchedCells, writes) {
  const cells = [];
  let textMismatchCells = 0;
  for (const { classifiedCell, patches } of patchedCells) {
    const flat = flatPatches(patches, classifiedCell.layout);
    cells.push({ classifiedCell, patches: flat });
    if (writes === 'none') continue;
    const held = DR_MODEL.hasTableOriginal(table, classifiedCell.cellObj.el);
    const landed = flat.length > 0
      ? classifiedCell.cellObj.applyPatches(flat, { value: classifiedCell.text }) : 0;
    if (flat.length > 0 && landed === 0) textMismatchCells++;
    if (landed === 0 && held) releaseCell(table, classifiedCell.cellObj.el);
  }
  return { cells, textMismatchCells };
}

function registryAdapter(table) {
  return makeAdapter(table, { originalsPort: registryOriginalsPort(table) });
}

// --- The re-apply observer ---
//
// One watcher for every table that is on, native or grid: a MutationObserver
// on the table's watched element (a native table itself, a grid's scroll
// container), for added and removed nodes and for text changes anywhere
// under it. A grid redraws rows on scroll and cells on sort; a page rewrites
// a cell's value in place or adds a row. After each, the observer runs a
// pass.
//
// The observer is off during the extension's own writes: a pass disconnects
// it before it writes and reconnects it after, and resetTable holds the rule
// for the restore. A burst of page edits collapses into one pass under the
// settle delay and the longest wait (settleDelayMs and reapplyMaxWaitMs in
// the detection settings). A table above the cell cap (reapplyCellCap) takes
// no observer, and a pass that finds its table above the cap stops the
// observer.

// Start watching a table after its first simplification. The first
// simplification's own writes are done by then, so they run no pass.
function watchTable(table, adapter, cellCount) {
  unwatchTable(table);
  if (cellCount > DR_DETECTION_SETTINGS.reapplyCellCap) {
    logAboveCellCap(cellCount);
    return;
  }
  const observer = new MutationObserver(() => restartSettleWait(
    table, reapplyTimers, reapplyRounding, DR_DETECTION_SETTINGS.reapplyMaxWaitMs));
  reapplyObservers.set(table, { observer, target: adapter.getWatchedElement() });
  observeTable(table);
}

function observeTable(table) {
  const watcher = reapplyObservers.get(table);
  if (watcher) watcher.observer.observe(watcher.target, OBSERVED_CHANGES);
}

// Stop watching a table: its settle wait and its observer.
// Safe on a table that holds none.
function unwatchTable(table) {
  cancelSettleWait(table, reapplyTimers);
  const watcher = reapplyObservers.get(table);
  if (watcher) {
    watcher.observer.disconnect();
    reapplyObservers.delete(table);
  }
}

// A debug row raises no toast.
function logAboveCellCap(cellCount) {
  DR_LOG.debug(DR_LOG.formatRow('above cell cap', { cells: cellCount }));
}

// One pass of the re-apply observer. The observer stays disconnected after a
// pass that stopped it or replaced the table's registration.
function reapplyRounding(table) {
  const watcher = reapplyObservers.get(table);
  if (!watcher) return;
  watcher.observer.disconnect();
  try {
    runReapplyPass(table);
  } finally {
    if (reapplyObservers.get(table) === watcher) observeTable(table);
  }
}

// The pass itself. It runs while the table is on, whatever the first
// simplification changed: only applyTableSettings, on a table that is on,
// starts the observer, and the reset that turns a table off stops it. On a
// table turned on with nothing to simplify, the observer therefore simplifies
// a number the page adds later.
// The shape check runs before any cell is sorted: a table the page refilled
// with a different shape registers fresh, and the pass stops there.
// Otherwise the pass runs the one simplification pass under the table's own
// settings and its magnitude freeze, if it holds one, so neither a grid's
// scroll nor a value the page writes shifts the table's max magnitude.
function runReapplyPass(table) {
  const wasActive = DR_MODEL.getActiveTable() === table;
  const revalidated = revalidateTableShape(table, { activates: wasActive });
  if (revalidated.switched || !revalidated.table) return;
  const opts = DR_MODEL.getTableSettings(table);
  const adapter = registryAdapter(table);
  const result = simplifyTableCells(table, adapter.getRows(), opts, {
    frozenMaxMag: DR_MODEL.getTableMaxMagnitude(table),
    writes: 'reapply',
    cellCap: DR_DETECTION_SETTINGS.reapplyCellCap,
  });
  if (result.overCap) {
    unwatchTable(table);
    logAboveCellCap(result.cellCount);
    return;
  }
  if (result.ms > DR_DETECTION_SETTINGS.passTargetMs) {
    DR_LOG.debug(DR_LOG.formatRow('re-apply pass', { ms: result.ms }));
  }
  // A re-apply pass sends no settings notice, so the active table's lens
  // metrics reach the sidebar on a lens metrics notice. The model publishes
  // only when they changed, and the observer collapses a burst into this one
  // pass.
  if (wasActive) {
    const cells = numericCells(result.cells.map(({ classifiedCell }) => classifiedCell));
    DR_MODEL.setActiveLensMetrics(
      lensMetricsForPass(cells, result.maxMag, resolveRoundingSettings(opts)), true);
  }
}

// roundTable publishes nothing itself: it returns { rangeStatus: 'ok'|'error',
// error, leftAsWritten }, and its call site publishes the range status
// through publishRangeStatus.
function roundTable(table, options) {
  const opts = Object.assign({}, DR_DEFAULTS, options || {});
  const rangeParse = parseRangeExpr(opts.rangeExpr);
  if (rangeParse.error) {
    return { rangeStatus: 'error', error: rangeParse.error };
  }
  const adapter = registryAdapter(table);
  const adapterRows = adapter.getRows();
  if (adapterRows.length === 0) return { rangeStatus: 'ok' };
  const { cellCount, leftAsWritten } = simplifyTableCells(table, adapterRows, opts, {
    frozenMaxMag: null,
    writes: 'first',
  });
  watchTable(table, adapter, cellCount);
  return { rangeStatus: 'ok', leftAsWritten };
}

