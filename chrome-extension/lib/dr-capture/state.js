// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the capture state serializer.
 *
 * collectCaptureState() turns the application model's registry into the
 * plain-value capture state: each registered table's kind, settings, and
 * cells. The bound table also contributes its markup as it stood at
 * capture time, verbatim — the fixture seed, the one piece of markup a
 * capture carries.
 *
 * Dependencies arrive in one deps object, with working defaults, the same
 * pattern as the table adapters' originals port: deps.model is the
 * application model, deps.adapterFor builds the table adapter for one table.
 * Tests hand in stand-ins; the production call site (content.js) passes
 * nothing. Cell text reads go only through the adapter's displayed-text
 * read and the model's plain-original-text read, and the marker read goes
 * only through a check for the marker class, so this file holds no
 * adapter-kind and no storage-shape knowledge.
 *
 * The state records an absence as null: a cell carrying the marker class
 * with no stored original serializes as original: null, and the serializer
 * never reconstructs a value. A virtualized grid contributes only the rows
 * present in the DOM at capture time; the state carries each table's frozen
 * max magnitude as part of the evidence.
 *
 * The state also carries detectionSettings, a copy of the detection
 * settings in force at capture time, so a looks-wrong capture shows the
 * values detection ran under.
 *
 * Each table entry also carries placement, the placement record that
 * deps.placementFor returns; content.js passes readTablePillboxPlacement
 * (table-pillbox-view.js): where the view
 * computes the table pillbox goes, the box the browser drew it in, the
 * table's box, and the boxes around the table that can cut it off. A table
 * whose placement read throws holds placement: null and adds a warn row.
 *
 * The state also carries errorState, the model's error state at capture
 * time: whether an extension error was recorded on this page, how many, and
 * the last rows with their stack traces.
 *
 * captureFormat is the state's format version, one integer, so a future
 * tool that parses capture files can tell old formats apart. Format 2 adds
 * the tuning field. Format 3 adds the errorState field and the stack field
 * on each log row. Format 4 renames the free-text key to remarks and the mark
 * tokens to looks-right, not-sure, and looks-wrong. Format 5 adds the
 * screenshot field: the take's record (taken, format, chars), never the image.
 * Format 6 renames the tuning field to detectionSettings and drops the
 * table pillbox auto-collapse delay from it; the table pillbox view holds that delay.
 * Format 7 drops the page-wide settings field and renames each table's
 * lastRoundOptions to settings: each table carries its own settings.
 * Format 8 drops each cell's isOutside field: every row joins the dataset,
 * so no reader of the field remains.
 * Format 9 drops each table's locked field and the sidebar snapshot's locked
 * field: the extension no longer locks a table.
 * Format 10 drops each table's appliedFlag field: a table shows simplified
 * values when one of its cells carries the marker class, and each cell records that.
 * Format 11 renames the sidebarView field to sidebarSnapshot.
 * Format 12 renames the sidebar snapshot's botVal to otherVal and its
 * lensPreview.bottom to lensPreview.other, replaces its noTable with bound
 * (the opposite value), renames the lens preview samples' bottom to other,
 * and holds one top-band sample in place of up to two.
 * Format 13 adds each table's placement field, the placement record, and the
 * page field's viewport: the window's size and scroll offset.
 * Format 14 adds the placement record's lastSpot: the spot of the view's last
 * reposition, or null.
 */

const CAPTURE_FORMAT = 14;

// The page half of a capture state with captureFormat set and every other
// field empty: the base the content script's state pull answer fills, and
// what the capture holds when the state pull fails. Its key order is the key
// order of the capture state's JSON.
function emptyPageHalf() {
  return {
    captureFormat: CAPTURE_FORMAT,
    page: null,
    detectionSettings: null,
    activeTableIndex: null,
    tables: [],
    lensPreview: null,
    fixtureSeed: null,
    errorState: null,
    log: null,
  };
}

function collectCaptureState(deps) {
  const model = (deps && deps.model) || DR_MODEL;
  const adapterFor = (deps && deps.adapterFor) || makeAdapter;
  // The placement read lives in the table pillbox view, which the sidebar
  // does not load, so the content script passes it in; with none, every
  // table records no placement.
  const placementFor = (deps && deps.placementFor) || (() => null);

  // Read apart from the cell walk, so a table whose placement read throws
  // keeps its cells, and a table whose cell walk throws keeps its placement.
  function readPlacement(table) {
    try {
      return placementFor(table);
    } catch (e) {
      DR_LOG.warnError('placement record', e);
      return null;
    }
  }

  const registered = model.getRegisteredTables();
  const active = model.getActiveTable();
  const activeIndex = registered.indexOf(active);
  const activeTableIndex = activeIndex === -1 ? null : activeIndex;

  function serializeTable(table) {
    const adapter = adapterFor(table);
    const rows = adapter.getRows();
    let columnCount = 0;
    const cells = [];
    for (let r = 0; r < rows.length; r++) {
      const rowCells = rows[r].getCells();
      for (let c = 0; c < rowCells.length; c++) {
        const cellObj = rowCells[c];
        // The column count is the rightmost grid column any cell reaches,
        // not the widest row's cell count: a row whose cells are merged holds
        // fewer cells than the table has columns.
        const rightEdge = cellObj.columnIndex + cellObj.columnSpan;
        if (rightEdge > columnCount) columnCount = rightEdge;
        const originalText = model.getTableOriginalText(table, cellObj.el);
        const original = originalText === undefined ? null : originalText;
        const wearsMarker = !!(cellObj.el && cellObj.el.classList &&
          cellObj.el.classList.contains(SIMPLIFIED_CLASS));
        cells.push({
          row: r,
          col: cellObj.columnIndex,
          role: cellObj.isHeaderCell ? 'th' : 'td',
          text: cellObj.getDisplayedText(),
          original,
          // Per cell, so the renderer can tell a lost original (marker,
          // original: null) from a cell that was never simplified (no marker,
          // original: null).
          wearsMarker,
        });
      }
    }
    return {
      kind: adapter.isGrid() ? 'grid' : 'native',
      settings: model.getTableSettings(table),
      maxMagnitude: model.getTableMaxMagnitude(table),
      rowCount: rows.length,
      columnCount,
      cells,
    };
  }

  const tables = registered.map(function (table) {
    let record;
    try {
      record = serializeTable(table);
    } catch (e) {
      // A capture is a bug report; one table whose walk throws must not stop
      // the other tables from serializing. The failure itself is evidence —
      // record it.
      record = {
        kind: 'unknown',
        settings: null,
        maxMagnitude: null,
        rowCount: null,
        columnCount: null,
        cells: [],
        error: String(e && e.message ? e.message : e),
      };
    }
    record.placement = readPlacement(table);
    return record;
  });

  return {
    captureFormat: CAPTURE_FORMAT,
    // A plain copy, not the live object: a later edit to
    // DR_DETECTION_SETTINGS must not reach a state already captured. Read
    // as a bare global (constants.js), so a missing object fails at the call
    // rather than serializing a silent gap.
    detectionSettings: JSON.parse(JSON.stringify(DR_DETECTION_SETTINGS)),
    activeTableIndex,
    tables,
    fixtureSeed: active && typeof active.outerHTML === 'string' ? active.outerHTML : null,
    errorState: model.getErrorState(),
  };
}
