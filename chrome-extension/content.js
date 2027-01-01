// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

const DR_CONTROLLER = (() => {
  'use strict';

  // Every detection call that checks the registry passes DR_MODEL.hasTable as
  // isRegistered, so detection stays decoupled from the model (see
  // lib/dr-table/detect.js).
  const DETECT_OPTS = { isRegistered: DR_MODEL.hasTable };

  let lastRightClickedElement = null;
  // The table under the last right-click, or null: the subject of a menu
  // submit's capture. Kept apart from the active table, because a right-click on
  // a spot with no table leaves an older table active.
  let lastRightClickSubject = null;

  // docs/design.md ("The lens choice runs once per registry entry, at the
  // table's first activation", and "A table whose first row holds an amount or a
  // percentage starts with its first-row switch on") holds when the content
  // script chooses the starting settings. The subscriber chooses them only for a
  // registered table, so an activation never creates a registry entry: a
  // right-click registers a data table before it activates it, and the activate
  // intent after a discard carries no table.
  //
  // The intent's change holds the kind of active-table notice the model
  // publishes (see setActiveTable in app/model.js).
  DR_BUS.subscribe('intent:activateTable', ({ table, change }) => {
    DR_MODEL.setActiveTable(table, change);
    if (DR_MODEL.hasTable(table) && !DR_MODEL.hasTableSettings(table)) chooseStartingSettings(table);
  });

  // The controller's one write of a table's settings: every apply, the table
  // pillbox press, and the shape check all write through it, each with the
  // settings notice's source (see setTableSettings in app/model.js). A caller
  // that acts on a registered table passes the table the shape check returns
  // (see revalidateTableShape).
  function writeTableSettings(table, settings, source) {
    DR_MODEL.setTableSettings(table, settings, source);
    applyTableSettings(table);
    // After the apply, because the lens labels show the max magnitude it freezes.
    DR_TABLE_PILLBOX_VIEW.redrawLensPopoverOf(table);
  }

  function writeInnerEnabled(innerTables, enabled, source) {
    for (const inner of innerTables) writeTableSettings(inner, { enabled }, source);
  }

  // The pulse answers a user's toggle or apply alone. The shape check's write
  // shows none, because a page that changes its columns on every sideways scroll
  // would otherwise flash the table each time.
  function pulseRangeExpression(table) {
    DR_TABLE_PILLBOX_VIEW.flashRangePulse(table,
      DR_SETTINGS.parseRangeExpr(DR_MODEL.getTableSettings(table).rangeExpr).ranges);
  }

  // The log module (lib/dr-log/index.js) holds the error levels, with the reason
  // for one list, the reason for a quiet row, and, in its header comment, the
  // reason for the row listener.
  DR_LOG.onRow((row) => {
    if (DR_LOG.ERROR_LEVELS.includes(row.level) && !row.quiet) DR_MODEL.recordError(row);
  });

  // An apply, from the sidebar or from the lens popover, written to the table the
  // shape check returns (see revalidateTableShape).
  //
  // settings holds every key, so a write that finds a shape change can hold the
  // range expression written for the replaced columns. This function blanks that
  // one and keeps a range expression the user just typed.
  function applySettings(table, settings, source) {
    const heldRangeExpr = DR_MODEL.getTableSettings(table).rangeExpr;
    const { table: target, switched, innerTables } = revalidateTableShape(table);
    const outdated = switched && settings.rangeExpr === heldRangeExpr;
    if (target) {
      writeTableSettings(target, outdated ? Object.assign({}, settings, { rangeExpr: '' }) : settings, source);
      pulseRangeExpression(target);
    }
    writeInnerEnabled(innerTables, settings.enabled, source);
  }

  // The sidebar reads only whether an answer arrived (see applyNow in
  // sidebar.js).
  DR_BUS.respond('request:applySettings', ({ settings }) => {
    const active = DR_MODEL.getActiveTable();
    if (active) applySettings(active, settings, 'sidebar');
    return { ok: true };
  });

  // The source is 'page', so an open sidebar moves its own thumbs too.
  DR_BUS.subscribe('intent:changeLens', ({ table, offsetTop, offsetOther }) => {
    applySettings(table, Object.assign(DR_MODEL.getTableSettings(table), { offsetTop, offsetOther }), 'page');
  });

  // table-pillbox-view.js's click handler publishes every table pillbox press
  // as this one intent; the comment on that handler holds which clicks count
  // as a press. The intent:menuClicked subscriber below publishes the same
  // intent for the menu toggle and the menu toggle with sidebar.
  DR_BUS.subscribe('intent:toggleTable', ({ table: pressedTable }) => {
    const { table: target, switched, innerTables } = revalidateTableShape(pressedTable);
    if (!target && innerTables.length === 0) return;

    const nextEnabled = !DR_MODEL.isTableOn(target || innerTables[0]);

    // The activation precedes the write, for the reason in the comment on
    // revalidateTableShape. A shape change already activated the fresh table
    // inside the shape check, so the handler activates only a pressed table that
    // is not active. It publishes the activate intent rather than writing the
    // model, so that intent stays the single place a table becomes active.
    if (!switched && target && target !== DR_MODEL.getActiveTable()) {
      DR_BUS.publish('intent:activateTable', { table: target, change: 'switched' });
    }

    if (target) {
      writeTableSettings(target, { enabled: nextEnabled }, 'page');
      pulseRangeExpression(target);
    }
    writeInnerEnabled(innerTables, nextEnabled, 'page');
  });

  // Re-apply observer state, for tables of any kind.
  // reapplyObservers: table → { observer, target }: the MutationObserver and
  //                   the element it watches. The re-apply observer section
  //                   below holds which tables have one.
  // reapplyTimers:    table → its settle wait (see restartSettleWait).
  const reapplyObservers = new WeakMap();
  const reapplyTimers = new WeakMap();

  // Pending table state, keyed by chain root. Declared above the load-time scan,
  // which reads it and runs synchronously once the document has been parsed.
  // pendingRoots:        chainRoot → { observer, retests }: the
  //                      MutationObserver watching the whole subtree, and the
  //                      failed re-tests so far, against
  //                      DR_DETECTION_SETTINGS.pendingRetestCap.
  // pendingRetestTimers: chainRoot → its settle wait (see restartSettleWait).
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
  // current burst of page changes began. The detection settings' longest wait
  // (settleMaxWaitMs) bounds the wait from the burst's start. Once the burst has
  // lasted that long, a change leaves the timer in place: on a page that never
  // pauses, the next change would cancel a restarted timer before it could run.
  function restartSettleWait(key, waits, action) {
    const now = Date.now();
    const previous = waits.get(key);
    const burstStartMs = previous ? previous.burstStartMs : now;
    const untilLongest = burstStartMs + DR_DETECTION_SETTINGS.settleMaxWaitMs - now;
    if (untilLongest <= 0) return;
    if (previous) clearTimeout(previous.id);
    const wait = Math.min(DR_DETECTION_SETTINGS.settleDelayMs, untilLongest);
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

  // End the watch on key: its settle wait, its observer, and its record in
  // records.
  function stopWatching(key, waits, records) {
    cancelSettleWait(key, waits);
    records.get(key)?.observer.disconnect();
    records.delete(key);
  }

  // findTargetTable() registers nothing, so a table of any kind it finds for the
  // first time (found.isNew) registers here.
  function registerIfNew(found) {
    if (found.isNew) registerDataTable(found.handle);
    return found.handle;
  }

  // A right-click on a table pillbox stands for a right-click on its table, so
  // every menu item reads the same table from it.
  document.addEventListener('contextmenu', (event) => {
    lastRightClickedElement = DR_TABLE_PILLBOX_VIEW.tableOfTablePillbox(event.target) || event.target;
    lastRightClickSubject = null;
    const found = DR_DETECTION.findTargetTable(lastRightClickedElement, DETECT_OPTS);
    if (found) {
      const table = registerIfNew(found);
      lastRightClickSubject = table;
      DR_BUS.publish('intent:activateTable', { table, change: 'activated' });
      DR_LOG.debug(DR_LOG.formatRow('activate'));
      DR_TABLE_PILLBOX_VIEW.flashActiveTable(table);
    }
  }, true);

  function publishRangeStatus(result) {
    if (result.rangeStatus === 'error') {
      DR_BUS.publish('state:rangeError', { error: result.error });
    } else {
      DR_BUS.publish('state:rangeOk', {});
    }
  }

  // A click on the menu toggle or the menu toggle with sidebar counts as a press
  // on the table under the last right-click.
  DR_BUS.subscribe('intent:menuClicked', () => {
    if (!lastRightClickedElement) return;
    const found = DR_DETECTION.findTargetTable(lastRightClickedElement, DETECT_OPTS);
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
  // answers the shipped defaults with null samples, a null max magnitude, and
  // null lens metrics: the sidebar reads a null samples field as the unbound
  // state, and an unanswered request reaches it as that same unbound state by a
  // different path.
  DR_BUS.respond('request:activeTable', () => {
    // A table whose shape changed since the last read registers fresh, and the
    // check makes the fresh table active, before the responder reads it.
    const current = DR_MODEL.getActiveTable();
    const active = current && revalidateTableShape(current).table;
    const settings = DR_MODEL.getTableSettings(active);
    if (!active) return { settings, samples: null, maxMag: null, lensMetrics: null };
    const answer = Object.assign({ settings }, extractPreviewSamples(active));
    // This write publishes no lens metrics notice; the comment on
    // activeLensMetrics in app/model.js holds the reason.
    DR_MODEL.setActiveLensMetrics(answer.lensMetrics);
    return answer;
  });

  // The service worker's pull for a submit, whatever its trigger. The responder
  // answers null past the cap, so a page that redraws in a loop cannot fill the
  // inbox. The one debug row past the cap lands in this page's log buffer, so a
  // person reading it can tell a capped submit from a broken one.
  // Documents point to this comment.
  const CAPTURE_ANSWERS_PER_PAGE = 10;
  let captureAnswers = 0;
  DR_BUS.respond('request:capture', (request) => {
    if (captureAnswers >= CAPTURE_ANSWERS_PER_PAGE) {
      if (captureAnswers === CAPTURE_ANSWERS_PER_PAGE) {
        DR_LOG.debug(DR_LOG.formatRow('capture cap', { answers: captureAnswers }));
        captureAnswers++;
      }
      return null;
    }
    const capture = buildCaptureResponse(request);
    captureAnswers++;
    return capture;
  });

  function applyTableSettings(table) {
    const opts = DR_MODEL.getTableSettings(table);
    resetTable(table);
    if (DR_MODEL.isTableOn(table)) {
      const result = roundTable(table, opts);
      // The sidebar shows the active table's range status alone.
      if (table === DR_MODEL.getActiveTable()) publishRangeStatus(result);
      DR_LOG.debug(DR_LOG.formatRow('settings change',
        { 'on/off': 'on', 'left as written': leftAsWrittenValue(result.leftAsWritten) }));
    } else {
      DR_LOG.debug(DR_LOG.formatRow('settings change', { 'on/off': 'off' }));
    }
  }

  // The settings change row's "left as written" value: each reason with a
  // non-zero count, e.g. "split value 2, text mismatch 1". counts is absent
  // when the pass read no cell, and the value is empty when nothing was left as
  // written.
  function leftAsWrittenValue(counts = {}) {
    return [['split value', counts.splitValue], ['text mismatch', counts.textMismatch]]
      .filter(([, count]) => count > 0)
      .map(([reason, count]) => reason + ' ' + count.toLocaleString('en-US'))
      .join(', ');
  }

  // Every caller passes an element that passed the data test: the nomination
  // step's selection, or a result findTargetTable() marks isNew.
  //
  // A stacked table and its inner tables never both hold a registry entry.
  // Registering a stacked table discards its inner tables' entries. Registering
  // a table inside a stacked table that the page has ended first discards the
  // stacked table's entry, and the shape check then registers each inner table,
  // this one included.
  //
  // The shape check alone passes originals: the records the new entry starts
  // with (see revalidateTableShape).
  function registerDataTable(table, originals) {
    const endedTable = registeredStackedTableAround(table);
    if (endedTable) {
      revalidateTableShape(endedTable, { activates: DR_MODEL.getActiveTable() === endedTable });
      if (DR_MODEL.hasTable(table)) return;
    }
    const replacedActive = discardInnerTables(table);
    DR_MODEL.registerTable(table, originals);
    // A new registry entry holds no original of a cell that stayed in the table,
    // so this read takes those cells as they stand.
    DR_MODEL.setTableFingerprint(table, readFingerprintOverOriginals(table));
    DR_TABLE_PILLBOX_VIEW.createTablePillbox(table, readMaxMagnitude);
    if (replacedActive) DR_BUS.publish('intent:activateTable', { table, change: 'switched' });
  }

  // The table around `table` when it registered as a stacked table, or null.
  function registeredStackedTableAround(table) {
    return DR_DETECTION.findInNestAround(table, (node) => DR_MODEL.getTableFingerprint(node)?.isStacked);
  }

  // Restore and discard every registered inner table of `table`, and drop every
  // pending one. Returns whether one of them was the active table.
  function discardInnerTables(table) {
    const innerTables = new Set(DR_DETECTION.innerTablesOf(table, DETECT_OPTS));
    if (innerTables.size === 0) return false;
    innerTables.forEach(dropPendingTable);
    const registered = DR_MODEL.getRegisteredTables()
      .filter((other) => innerTables.has(DR_DETECTION.nestRootOf(other, DETECT_OPTS)));
    const heldActive = registered.includes(DR_MODEL.getActiveTable());
    registered.forEach(restoreAndDiscardTable);
    if (registered.length > 0) DR_LOG.debug(DR_LOG.formatRow('unregister', { tables: registered.length }));
    return heldActive;
  }

  // The load-time scan, the added-node pass over a list of elements, and the
  // shape check's scan of a stacked table.
  function scanAndRegisterTables(roots = document) {
    return DR_DETECTION.scanTables(roots, DETECT_OPTS)
      .map(consumeNomination)
      .filter((table) => table !== null);
  }

  // The one consumer of the nomination step's per-nest outcomes for every scan
  // and for the re-test of a pending table, on native tables and grids alike, so
  // no scanner holds or drops a pending table itself. nominateNest
  // (lib/dr-table/detect.js) holds what each outcome means.
  //
  // A registration through another path (a right-click) leaves the pending
  // record standing until the next re-test returns 'registered', which drops it
  // here.
  function consumeNomination({ chainRoot, selected, outcome }) {
    if (outcome === 'empty') {
      holdPendingTable(chainRoot);
      return null;
    }
    dropPendingTable(chainRoot);
    // An earlier result of the same scan can register this one too, when it
    // discards the ended stacked table around both.
    if (selected && !DR_MODEL.hasTable(selected)) {
      registerDataTable(selected);
      return selected;
    }
    return null;
  }

  // Hold a chain root as a pending table, or count a re-test that failed again.
  // The re-test cap bounds the processing spent on a region that never holds
  // data.
  //
  // One observer per chain root, whatever the number of qualifying elements
  // under it, because the nomination step returns one outcome per chain root.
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
    const observer = new MutationObserver(
      () => restartSettleWait(chainRoot, pendingRetestTimers, retestPendingTable));
    observer.observe(chainRoot, OBSERVED_CHANGES);
    pendingRoots.set(chainRoot, { observer, retests: 0 });
  }

  // The step runs from the stacked table when the pending table became an inner
  // table since its last test, so the content script drops the pending table.
  function retestPendingTable(chainRoot) {
    const result = DR_DETECTION.nominateTable(chainRoot, DETECT_OPTS);
    if (result.chainRoot !== chainRoot) dropPendingTable(chainRoot);
    consumeNomination(result);
  }

  function dropPendingTable(chainRoot) {
    stopWatching(chainRoot, pendingRetestTimers, pendingRoots);
  }

  // Check a registered table's shape against the fingerprint the registry
  // recorded, and recover when the two differ. The handler of every action on a
  // registered table runs this first, and acts on the element it returns and the
  // inner tables it returns beside it: the same table on a match, the fresh
  // registration on a mismatch, or null when the nomination step selects no
  // element. An action on a table the page refilled therefore lands on the fresh
  // registration, never on an entry whose shape fingerprint describes the old
  // columns.
  //
  // The fresh registration takes over the table settings, with the range
  // expression blank; docs/design.md ("A table whose shape changes keeps its
  // settings") holds the reason. The write follows the activation, so the
  // sidebar receives the active table before the settings notice for it.
  //
  // A stacked table that ends registers each inner table that passes the data
  // test, and the result holds those inner tables beside the outer table. Each
  // inner table takes the stacked table's settings, with the range expression
  // blank, and each inner table below the first inner table turns the first-row
  // switch on: its first row was a row below the stacked table's first row. A
  // stacked table that was never active holds no settings, so a first-row value in
  // the first inner table turns that inner table's first-row switch on. A press or
  // an apply that ends the stacked table writes its on/off value to every inner
  // table too. docs/design.md ("A stacked table is one table") holds the reason.
  //
  // The fresh registration also takes over the record of each cell outside the
  // table. A cell the page has taken out keeps its simplified text, and its
  // record is the one route back to its original if the page puts the cell back.
  // The record of each cell still in the table goes with the old entry: the
  // restore has already put those originals back, and the fresh registration
  // reads the cells as they stand. docs/design.md holds the costs beside the
  // same rule.
  //
  // The nomination step re-runs from nominationRootOf (lib/dr-table/detect.js),
  // because a new result set can change which element of the nest passes the
  // data test, so the fresh registration can land on a different element. The
  // shape check activates the fresh registration as a switch even where it lands
  // on the same element; the comment above setActiveTable in app/model.js holds
  // the reason.
  //
  // A table with no recorded fingerprint returns as a match (see the
  // fingerprint field in app/model.js): discarding an entry over a reading
  // that never happened would throw away originals for no finding.
  //
  // activates false leaves the active table where it stands: a caller acting on a
  // page change passes it for a table that is not the active one, so a change to
  // a table the user is not working with never moves the sidebar's binding.
  function revalidateTableShape(table, { activates = true } = {}) {
    const recorded = DR_MODEL.getTableFingerprint(table);
    if (!recorded || DR_DETECTION.sameTableFingerprint(recorded, readFingerprintOverOriginals(table))) {
      return { table, switched: false, innerTables: [] };
    }

    const keptSettings = DR_MODEL.hasTableSettings(table)
      ? Object.assign(DR_MODEL.getTableSettings(table), { rangeExpr: '' }) : null;
    const originals = DR_MODEL.getTableOriginals(table);
    restoreAndDiscardTable(table);

    // The nomination step reads the root's own nest alone. A table inside one
    // of its cells is a nest of its own, and registers through the load-time
    // scan or the added-node pass. Both passed over the inner tables of a
    // stacked table, so the scan runs again for them.
    const fresh = DR_DETECTION.nominateTable(table, DETECT_OPTS).selected;
    if (fresh) registerDataTable(fresh, originals);
    const innerTables = recorded.isStacked ? scanAndRegisterTables(table) : [];

    DR_LOG.debug(DR_LOG.formatRow('shape change',
      { result: fresh || innerTables.length > 0 ? 'registered' : 'none registered' }));
    if (fresh && activates) {
      DR_BUS.publish('intent:activateTable', { table: fresh, change: 'switched' });
    }
    if (keptSettings && fresh) writeTableSettings(fresh, keptSettings, 'page');
    if (innerTables.length > 0) {
      const firstInner = DR_DETECTION.firstInnerTableOf(table, DETECT_OPTS);
      const settings = keptSettings ||
        { simplifyFirstRow: !!firstInner && readStartingDataset(firstInner).simplifyFirstRow };
      const belowSettings = Object.assign({}, settings, { simplifyFirstRow: true });
      for (const inner of innerTables) {
        writeTableSettings(inner, inner === firstInner ? settings : belowSettings, 'page');
      }
    }
    return { table: fresh, switched: !!fresh, innerTables };
  }

  // The restore runs before the teardown, while the entry still holds the
  // originals. A page that widens a table leaves the extension's simplified text
  // on the surviving cells; with the entry discarded first, the fresh
  // registration would read that text, its fingerprint included, as the cells'
  // own, with no route back to the originals.
  function restoreAndDiscardTable(table) {
    resetTable(table);
    teardownTableEntry(table);
  }

  // Discard one table's registration and every per-table resource the
  // extension holds beside it: the table pillbox and the view's observation of
  // the table, the re-apply observer and its settle wait, so no pass runs on a
  // discarded table, and the registry entry with the cell originals inside it, of
  // which the shape check keeps some (see revalidateTableShape). Each caller
  // writes its own row.
  //
  // A discarded active table stops being active, so the sidebar shows the
  // unbound state rather than describe an entry that is gone.
  function teardownTableEntry(table) {
    DR_TABLE_PILLBOX_VIEW.removeTablePillbox(table);
    unwatchTable(table);
    DR_MODEL.unregisterTable(table);
    if (DR_MODEL.getActiveTable() === table) {
      DR_BUS.publish('intent:activateTable', { table: null, change: 'discarded' });
    }
  }

  DR_TABLE_PILLBOX_VIEW.addScrollResizeListeners();

  // The table observer. It watches added nodes, removed nodes, and the
  // aria-hidden attribute.
  //
  // On a removal, the callback counts the tables it unregisters and the pending
  // tables it drops, and writes one row for each count, so a page that swaps its
  // view spends at most two rows of the log buffer.
  //
  // A page that hides its main content from screen readers while a modal is open
  // removes the attribute when the modal closes. That change runs the added-node
  // pass over the element, which re-tests every table under it, a pending table
  // whose re-test dropped its watch included. An element that keeps the
  // attribute stays an accessibility artifact.
  //
  // One scan covers every added element of the batch, so a page that adds a
  // stacked table row by row has that table read once, and a pending table counts
  // one re-test. An element the page removed again before the callback ran is
  // left out.
  const tableObserver = new MutationObserver((mutations) => {
    let unregistered = 0;
    let pendingDropped = 0;
    const scanRoots = [];
    for (const mutation of mutations) {
      if (mutation.type === 'attributes') {
        if (mutation.oldValue === 'true' && !DR_DETECTION.carriesHiddenMark(mutation.target)) {
          scanRoots.push(mutation.target);
        }
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        scanRoots.push(node);
      }
      for (const node of mutation.removedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        for (const table of DR_MODEL.getRegisteredTables()) {
          if (!node.contains(table)) continue;
          teardownTableEntry(table);
          unregistered++;
        }
        // The same sweep over the pending roots. A pending table holds no
        // registry entry, so the loop above passes over it; without this one
        // its subtree observer and settle wait would outlive the element.
        for (const chainRoot of pendingRoots.keys()) {
          if (!node.contains(chainRoot)) continue;
          dropPendingTable(chainRoot);
          pendingDropped++;
        }
      }
    }
    scanAndRegisterTables(scanRoots.filter((root) => root.isConnected !== false));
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
      tableObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-hidden'],
        attributeOldValue: true,
      });
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startLoadTimeScan);
  } else {
    startLoadTimeScan();
  }

  // The originals port every adapter expects (see lib/dr-table/adapters.js): the
  // one place a cell's record enters the application model. Every adapter and
  // cell object that reads or writes a cell's record gets it (registryAdapter
  // and releaseCell).
  function registryOriginalsPort(table) {
    return {
      get(cellEl) { return DR_MODEL.getTableOriginal(table, cellEl); },
      set(cellEl, record) { DR_MODEL.setTableOriginal(table, cellEl, record); },
    };
  }

  // Both the recorded and the compared fingerprint come from this read; the
  // comment on readTableFingerprint in lib/dr-table/detect.js holds why it reads
  // the originals.
  function readFingerprintOverOriginals(table) {
    return DR_DETECTION.readTableFingerprint(table,
      { originalText: (cellEl) => DR_MODEL.getTableOriginalText(table, cellEl) });
  }

  // Restore every cell whose original the registry entry holds, whatever marker
  // class the page left on the cell, or none: the table itself and every
  // element under it go through releaseCell, on every table kind. A delimited
  // block holds its one record on the block itself; a native table or a grid
  // holds none there, and an element with no record changes nothing.
  //
  // The content script can run a restore before a pass has processed a page
  // edit — within the wait for a pass, or on a table above the cell cap — so a
  // marked cell can be a rewritten cell. restoreTextPieces, or restoreBlockPieces
  // for a delimited block, holds the rules that keep the page's text there.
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
    const originals = DR_MODEL.getTableOriginals(table);
    if (!originals) return;
    if (originals.has(table)) releaseCell(table, table);
    for (const cell of table.querySelectorAll('*')) {
      if (originals.has(cell)) releaseCell(table, cell);
    }
  }

  // Put the originals back into the text pieces that still show written text,
  // and drop the cell's record.
  function releaseCell(table, cell) {
    DR_CELLS.makeCellObj(cell, registryOriginalsPort(table)).restore();
    DR_MODEL.deleteTableOriginal(table, cell);
  }

  function resetTable(table) {
    // The re-apply observer stops BEFORE the cell restore, so the restore's
    // own writes run no pass and a queued pass cannot fire after the reset.
    unwatchTable(table);
    // Also clear the frozen max magnitude, so the lens preview and the capture
    // state of a table that is off read no max magnitude from an earlier
    // simplification. The table's settings stay: a reset changes the cells,
    // never what the table is set to.
    DR_MODEL.setTableMaxMagnitude(table, null);

    restoreTable(table);
  }

  // --- Lens preview samples and lens metrics (read by the sidebar over
  // request:activeTable) ---

  // The dataset's number stretches, from a pass's cells: each number stretch the
  // extension rounds in the table, with its cell's trimmed text, zero included.
  // Dates and times stay out, because the lens changes numbers alone.
  function numberStretches(passCells) {
    const out = [];
    for (const { classifiedCell: { text, classification } } of passCells) {
      for (const { kind, num } of classification.stretches) {
        if (kind === 'number' && isFinite(num)) out.push({ text: text.trim(), num });
      }
    }
    return out;
  }

  // The lens preview's sample pool: the dataset's number stretches with the zeros
  // left out, because a zero has no order of magnitude.
  function previewPool(stretches) {
    return stretches.filter((stretch) => stretch.num !== 0);
  }

  // The metrics record of one pass: each number stretch's value beside the value
  // the shared set-aware rounding function returns under the table's offsets,
  // max magnitude, and num_top. null for an empty dataset.
  function lensMetricsForPass(stretches, maxMag, rounding) {
    const pairs = stretches.map(({ num }) => ({
      original: num,
      simplified: DR_ROUNDING.roundValueSetAware(num, maxMag,
        rounding.offsetTop, rounding.offsetOther, rounding.numTop),
    }));
    return pairs.length === 0 ? null : DR_LENS_METRICS.lensMetrics(pairs);
  }

  // The dataset's number stretches and its max magnitude under the table's own
  // settings, read through the one simplification pass with nothing written. The
  // pass reads each simplified cell's stored original (see getText in
  // makeCellObj, lib/dr-table/cells.js).
  function readDataset(table, settings) {
    const { cells, maxMag } = simplifyTableCells(table, registryAdapter(table), settings, {
      frozenMaxMag: DR_MODEL.getTableMaxMagnitude(table),
      writes: 'none',
    });
    return { stretches: numberStretches(cells), maxMag };
  }

  // The max magnitude a table that is on rounds under. The first pass freezes
  // none on a table that holds no number yet, and every later pass then reads it
  // from the dataset, as this function does.
  function readMaxMagnitude(table) {
    return DR_MODEL.getTableMaxMagnitude(table) ?? readDataset(table, DR_MODEL.getTableSettings(table)).maxMag;
  }

  // The table's dataset and its metrics record under the table's own settings,
  // not the shipped defaults: otherwise the lens preview and the table disagree
  // under a starting lens, a lens control change, or a switch. The lens preview
  // and the capture each read through this function.
  function readDatasetMetrics(table) {
    const settings = DR_MODEL.getTableSettings(table);
    const { stretches, maxMag } = readDataset(table, settings);
    const rounding = resolveRoundingSettings(settings);
    return { stretches, maxMag, rounding, lensMetrics: lensMetricsForPass(stretches, maxMag, rounding) };
  }

  // Whether the table starts with its first-row switch on, and the dataset's
  // number stretches and max magnitude under that switch value. One pass answers both: it reads the
  // table with the switch on, and the first row's cells leave the dataset when no
  // first-row value turns the switch on.
  function readStartingDataset(table) {
    const { cells } = simplifyTableCells(table, registryAdapter(table),
      Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true }), { writes: 'none' });
    const classifiedCellsOf = (passCells) => passCells.map(({ classifiedCell }) => classifiedCell);
    const simplifyFirstRow = DR_TABLE_STEP.holdsFirstRowValue(classifiedCellsOf(cells));
    const datasetCells = simplifyFirstRow ? cells
      : cells.filter(({ classifiedCell }) => classifiedCell.rowIndex !== 0);
    return {
      simplifyFirstRow,
      stretches: numberStretches(datasetCells),
      maxMag: DR_TABLE_STEP.datasetMaxMagnitude(classifiedCellsOf(datasetCells)),
    };
  }

  // The first-row switch's starting value, then the lens choice (docs/design.md
  // holds both rules): the metrics record with both offsets at -0.5 beside the
  // one with both at -0.25, compared by the rule in lib/dr-number/metrics.js. An
  // empty dataset keeps -0.5.
  function chooseStartingSettings(table) {
    const { simplifyFirstRow, stretches, maxMag } = readStartingDataset(table);
    const { numTop } = resolveRoundingSettings(DR_DEFAULTS);
    const metricsAt = (offset) =>
      lensMetricsForPass(stretches, maxMag, { offsetTop: offset, offsetOther: offset, numTop });
    const coarse = metricsAt(-0.5);
    const offset = coarse ? DR_LENS_METRICS.lensChoice(coarse, metricsAt(-0.25)) : -0.5;
    DR_MODEL.setTableStartingSettings(table, { simplifyFirstRow, offsetTop: offset, offsetOther: offset });
  }

  // Returns at most one top-band sample and one sample per other-band order of
  // magnitude for the lens preview. Bucketed by order of magnitude, so the lens
  // preview shows the offset_top and offset_other split that roundValueSetAware
  // applies to the table.
  function extractPreviewSamples(table) {
    const { stretches, maxMag, rounding: { offsetTop, offsetOther, numTop }, lensMetrics } = readDatasetMetrics(table);
    const pool = previewPool(stretches);
    if (pool.length === 0) {
      return { samples: { top: [], other: [] }, maxMag: null, lensMetrics };
    }

    const byMag = new Map();
    for (const c of pool) {
      const mag = DR_ROUNDING.magnitudeOf(c.num);
      if (!byMag.has(mag)) byMag.set(mag, []);
      byMag.get(mag).push(c);
    }

    // The sample is the first number stretch in page order whose value changes
    // under the band's offset, or else the first one. An already-round value
    // (e.g. 250,000,000 → 250,000,000) makes the lens preview line look like
    // rounding does nothing.
    const sampleAt = (mag, offset) => {
      const bucket = byMag.get(mag);
      const { text, num } = bucket.find((c) => DR_ROUNDING.roundWithOffset(c.num, offset) !== c.num) || bucket[0];
      return { original: text, num };
    };

    // Top band: the one sample comes from the largest order of magnitude
    // present, which a frozen maxMag can sit above or below.
    const largestMag = Math.max(...byMag.keys());
    const top = DR_ROUNDING.inTopBand(largestMag, maxMag, numTop) ? [sampleAt(largestMag, offsetTop)] : [];

    // Other band: one sample per order of magnitude in it, descending. e.g. a
    // dataset of 1234 / 123 / -12 yields a top-band 1k+ line plus other-band
    // 100+ and 10+ lines. A negative value buckets by its absolute value.
    const other = Array.from(byMag.keys())
      .filter((mag) => !DR_ROUNDING.inTopBand(mag, maxMag, numTop))
      .sort((a, b) => b - a)
      .map((mag) => sampleAt(mag, offsetOther));

    return { samples: { top, other }, maxMag, lensMetrics };
  }

  // --- Capture state (read by the service worker, redacted, over
  // request:capture) ---

  // The window's size and scroll offset, the frame the placement records'
  // window coordinates sit in.
  function readViewport() {
    const scroll = DR_TABLE_PILLBOX_VIEW.windowScrollOffset();
    return {
      width: typeof window.innerWidth === 'number' ? window.innerWidth : null,
      height: typeof window.innerHeight === 'number' ? window.innerHeight : null,
      scrollX: scroll.x,
      scrollY: scroll.y,
    };
  }

  // The capture state: the subject as the serializer reads it
  // (lib/dr-capture/state.js), plus the page's address and the window's size and
  // scroll offset.
  function readCaptureState(subject) {
    return Object.assign({
      page: {
        url: typeof location !== 'undefined' ? location.href : null,
        viewport: readViewport(),
      },
    }, DR_CAPTURE_STATE.collectCaptureState(subject, {
      adapterFor: registryAdapter,
      placementFor: DR_TABLE_PILLBOX_VIEW.readTablePillboxPlacement,
      metricsFor: (table) => readDatasetMetrics(table).lensMetrics,
    }));
  }

  // A capture's subject is a registered table. For a table the page removed,
  // or one that never passed the data test, the capture holds no subject, and
  // for a menu submit or a placement fault the elements above the spot.
  // docs/design.md (Feedback mode) holds each trigger's request and subject.
  //
  // The request from a placement fault holds the table's place. The registry
  // can change between the fault and the request, so the place can stand for
  // another table; the trigger shows the cause, and a recurring fault gets a
  // later capture. docs/design.md ("Every user action targets the active
  // table") holds why tables carry no identifier across contexts.
  // Documents point to this comment.
  function buildCaptureResponse(request) {
    const { trigger, place, version, mark, remarks, screenshot } = request || {};
    const fromSidebar = trigger === 'sidebar';
    const placed = Number.isInteger(place) ? DR_MODEL.getRegisteredTables()[place] : null;
    const subject = fromSidebar ? DR_MODEL.getActiveTable() : placed || lastRightClickSubject;
    const registered = DR_MODEL.hasTable(subject) ? subject : null;
    const spot = (registered || fromSidebar) ? null : lastRightClickedElement;
    const seedSubject = registered || DR_DETECTION.nearestTableFrom(spot);
    return DR_REDACTION.redactCapture(readCaptureState(registered), Object.assign(
      { trigger, version, mark, remarks, screenshot,
        seed: seedSubject && DR_REDACTION.readSeedNodes(seedSubject) },
      readElementChain(spot)));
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
        box: DR_TABLE_PILLBOX_VIEW.plainBox(el.getBoundingClientRect()),
      });
      return false;
    };
    visit(target);
    const elementChainCut = DR_TABLE_PILLBOX_VIEW.walkClipAncestors(target, visit);
    return { elementChain, elementChainCut };
  }

  // --- The one simplification pass ---
  //
  // Every simplification of a table runs simplifyTableCells below, on every
  // table kind: the first simplification (roundTable) and every pass the
  // re-apply observer runs (reapplyRounding). docs/design.md ("A native table
  // and a grid give the same result") holds the reason for one pass.
  //
  // The pass settings:
  //   frozenMaxMag  the max magnitude to use instead of computing it from the
  //                 cells; null or undefined computes it
  //   writes        'first' writes every changed cell and stores the max
  //                 magnitude as the table's frozen max magnitude. 'reapply'
  //                 writes every changed cell and nothing else. 'none' sorts
  //                 no cell, writes nothing, and returns each cell's patches
  //   cellCap       the most cells the pass reads; above it the pass writes
  //                 nothing and returns overCap
  //
  // The pass returns cells (every cell in page order with its patches; no
  // patches means the cell's target text is its original), maxMag, cellCount
  // (the cells it read), leftAsWritten (the count of cells it left as written,
  // by reason), and ms (its duration). An invalid range expression or a table
  // with no rows returns no cells and no left-as-written counts, and writes
  // nothing; so does a table above cellCap, with overCap true and cellCount
  // set. An invalid range expression also returns rangeError, the parser's
  // error text. The pass writes no log row: applyTableSettings writes the
  // counts in its one settings change row, and the re-apply observer writes the
  // duration when a pass runs over the pass target.
  //
  // The table step reads only what classification captured, never the page,
  // so a write to one cell leaves the patches of the cells after it unchanged.

  function resolveRoundingSettings(opts) {
    const offsetTop = DR_SETTINGS.resolveOffset(opts.offsetTop, DR_DEFAULTS.offsetTop);
    const offsetOther = DR_SETTINGS.resolveOffset(opts.offsetOther, offsetTop);
    return {
      offsetTop,
      offsetOther,
      numTop: DR_SETTINGS.resolveNumTop(opts.numTop, DR_DEFAULTS.numTop),
    };
  }

  // Every cell of every row, in page order, with its row index: header, body,
  // and total rows alike, on every table kind.
  function tableCells(adapterRows) {
    return adapterRows.flatMap((row, rowIndex) => row.getCells().map((cellObj) => ({ cellObj, rowIndex })));
  }

  // The pass's sort (sortCellByRecord in lib/dr-table/cells.js defines the three
  // results): release every rewritten cell, so it holds only the page's text
  // and classifies fresh. Returns whether it released one. Every field of a
  // delimited block carries the block's element, so the Set sorts the block once.
  function releaseRewrittenCells(table, allCells) {
    let released = false;
    for (const el of new Set(allCells.map(({ cellObj }) => cellObj.el))) {
      if (DR_CELLS.sortCellByRecord(el, DR_MODEL.getTableOriginal(table, el)) !== 'rewritten') continue;
      releaseCell(table, el);
      released = true;
    }
    return released;
  }

  function simplifyTableCells(table, adapter, opts, { frozenMaxMag, writes, cellCap = Infinity }) {
    const startedAt = Date.now();
    const rangeParse = DR_SETTINGS.parseRangeExpr(opts.rangeExpr);
    const none = { cells: [], maxMag: null, cellCount: 0, overCap: false, rangeError: rangeParse.error };
    if (rangeParse.error) return none;
    let allCells = tableCells(adapter.getRows());
    if (allCells.length === 0) return none;
    if (allCells.length > cellCap) {
      return Object.assign({}, none, { cellCount: allCells.length, overCap: true });
    }
    // A delimited block's fields come from its text, so the pass reads the rows
    // again once the release has changed that text. The cell cap read the rows
    // before the page's change, so the pass after this one is the first to stop
    // for a block that grew past the cap.
    if (writes !== 'none' && releaseRewrittenCells(table, allCells)) allCells = tableCells(adapter.getRows());
    const classified = allCells.map(({ cellObj, rowIndex }) =>
      DR_CLASSIFY.classifyTableCell(cellObj, rowIndex, opts, rangeParse.ranges));
    const settings = Object.assign(resolveRoundingSettings(opts),
      { dateGranularity: opts.dateGranularity, timeGranularity: opts.timeGranularity, tabWidth: adapter.getTabWidth() });
    const { maxMag, patchedCells } = DR_TABLE_STEP.tablePatches(classified, settings, frozenMaxMag);
    if (writes === 'first') DR_MODEL.setTableMaxMagnitude(table, maxMag);

    const { cells, textMismatchCells } = writeTableCells(table, patchedCells, writes);
    return {
      cells, maxMag, cellCount: allCells.length, overCap: false,
      leftAsWritten: {
        splitValue: classified.filter((classifiedCell) => classifiedCell.classification.split).length,
        textMismatch: textMismatchCells,
      },
      ms: Date.now() - startedAt,
    };
  }

  // The pass's write loop over the patched cells, cell by cell in page
  // order. The patch writer gives every piece whose live text differs from its
  // target the target, so an intact cell with nothing changed takes no write, a
  // piece redrawn to its original takes the patch again, and a piece written
  // under an old max magnitude takes the new rounding. The pass releases an
  // intact cell on which no patch lands: either it has no patch, so its target
  // is its original, or none of its patches matches the text its pieces hold
  // (a text mismatch). Its record, marker class, and hover text go.
  //
  // The loop writes once per element: a table's cell is its own element, and
  // every field of a delimited block carries the block's, so the block takes one
  // write with every field's patches and holds one record.
  function writeTableCells(table, patchedCells, writes) {
    const cells = patchedCells.map(({ classifiedCell, patches }) =>
      ({ classifiedCell, patches: DR_PLACEMENT.flatPatches(patches, classifiedCell.layout) }));
    let textMismatchCells = 0;
    if (writes === 'none') return { cells, textMismatchCells };
    const cellsByElement = new Map();
    for (const cell of cells) {
      const { el } = cell.classifiedCell.cellObj;
      if (!cellsByElement.has(el)) cellsByElement.set(el, []);
      cellsByElement.get(el).push(cell);
    }
    for (const [el, elementCells] of cellsByElement) {
      const { cellObj, text } = elementCells[0].classifiedCell;
      const patches = elementCells.flatMap((cell) => cell.patches);
      const intact = DR_MODEL.hasTableOriginal(table, el);
      const landed = patches.length > 0 ? cellObj.applyPatches(patches, { value: text }) : 0;
      if (landed > 0) continue;
      textMismatchCells += elementCells.filter((cell) => cell.patches.length > 0).length;
      if (intact) releaseCell(table, el);
    }
    return { cells, textMismatchCells };
  }

  function registryAdapter(table) {
    return DR_ADAPTERS.makeAdapter(table, { originalsPort: registryOriginalsPort(table) });
  }

  // --- The re-apply observer ---
  //
  // One watcher for every table that is on, apart from the two exceptions below:
  // a MutationObserver on the table's watched element (a native table or a
  // delimited block itself, a grid's scroll container), for the changes
  // OBSERVED_CHANGES lists. A grid redraws rows on scroll and cells on sort; a
  // page rewrites a cell's value in place or adds a row. After each, the observer
  // runs a pass.
  //
  // The observer is off during the extension's own writes: a pass disconnects
  // it before it writes and reconnects it after, and resetTable holds the rule
  // for the restore. A burst of page edits collapses into one pass under the
  // settle delay and the longest wait (settleDelayMs and settleMaxWaitMs in
  // the detection settings).
  //
  // A table whose range expression is invalid takes no observer. Neither does a
  // table above the cell cap (reapplyCellCap), and a pass that finds its table
  // above the cap stops the observer.

  // Start watching a table after its first simplification. The first
  // simplification's own writes are done by then, so they run no pass.
  function watchTable(table, adapter, cellCount) {
    unwatchTable(table);
    if (cellCount > DR_DETECTION_SETTINGS.reapplyCellCap) {
      logAboveCellCap(cellCount);
      return;
    }
    const observer = new MutationObserver(
      () => restartSettleWait(table, reapplyTimers, reapplyRounding));
    const target = adapter.getWatchedElement();
    reapplyObservers.set(table, { observer, target });
    observer.observe(target, OBSERVED_CHANGES);
  }

  function unwatchTable(table) {
    stopWatching(table, reapplyTimers, reapplyObservers);
  }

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
      if (reapplyObservers.get(table) === watcher) watcher.observer.observe(watcher.target, OBSERVED_CHANGES);
    }
  }

  // The pass itself. It runs while the table is on, whatever the first
  // simplification changed: only applyTableSettings, on a table that is on,
  // starts the observer, and the reset that turns a table off stops it. On a
  // table turned on with nothing to simplify, the observer therefore simplifies
  // a number the page adds later.
  // The shape check runs before any cell is sorted. On a shape change the pass
  // stops there, because the shape check has already simplified the fresh
  // registration.
  // Otherwise the pass runs the one simplification pass under the table's own
  // settings and its frozen max magnitude, if it holds one, so neither a grid's
  // scroll nor a value the page writes shifts the table's max magnitude.
  function runReapplyPass(table) {
    const wasActive = DR_MODEL.getActiveTable() === table;
    const { table: target, switched } = revalidateTableShape(table, { activates: wasActive });
    if (switched || !target) return;
    const opts = DR_MODEL.getTableSettings(table);
    const result = simplifyTableCells(table, registryAdapter(table), opts, {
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
    // This write publishes the lens metrics notice when the lens metrics changed;
    // the comment on activeLensMetrics in app/model.js holds the reason.
    if (wasActive) {
      const stretches = numberStretches(result.cells);
      DR_MODEL.setActiveLensMetrics(
        lensMetricsForPass(stretches, result.maxMag, resolveRoundingSettings(opts)), true);
    }
  }

  function roundTable(table, opts) {
    const adapter = registryAdapter(table);
    const { cellCount, leftAsWritten, rangeError } = simplifyTableCells(
      table, adapter, opts, { frozenMaxMag: null, writes: 'first' });
    if (rangeError) return { rangeStatus: 'error', error: rangeError };
    watchTable(table, adapter, cellCount);
    return { rangeStatus: 'ok', leftAsWritten };
  }

  // Only the tests read these names. A plain key would keep the value from the
  // load, so the one variable the tests reset has a getter and a setter.
  return {
    roundTable,
    resetTable,
    restoreTable,
    applyTableSettings,
    writeTableSettings,
    registerDataTable,
    registerIfNew,
    scanAndRegisterTables,
    consumeNomination,
    holdPendingTable,
    retestPendingTable,
    dropPendingTable,
    revalidateTableShape,
    teardownTableEntry,
    registryAdapter,
    simplifyTableCells,
    resolveRoundingSettings,
    reapplyRounding,
    readDataset,
    previewPool,
    extractPreviewSamples,
    readCaptureState,
    CAPTURE_ANSWERS_PER_PAGE,
    tableObserver,
    reapplyObservers,
    reapplyTimers,
    pendingRoots,
    pendingRetestTimers,
    get pendingTableCapLogged() { return pendingTableCapLogged; },
    set pendingTableCapLogged(value) { pendingTableCapLogged = value; },
  };
})();
