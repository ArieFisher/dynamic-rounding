// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the capture state serializer.
 *
 * collectCaptureState() turns the application model's registry into the
 * plain-value capture state: each registered table's kind, settings, max
 * magnitude, cells, and placement record, and the model's error state. The
 * redaction function (redact.js) reads the capture state, and nothing else
 * does: a field goes to the inbox only when the redaction shape lists it.
 *
 * Dependencies arrive in one deps object, with working defaults, the same
 * pattern as the table adapters' originals port: deps.model is the
 * application model, deps.adapterFor builds the table adapter for one table.
 * Tests hand in stand-ins. Cell text reads go only through the adapter's
 * displayed-text read and the model's plain-original-text read, and the
 * marker read goes only through a check for the marker class, so this file
 * holds no adapter-kind and no storage-shape knowledge.
 *
 * The state records an absence as null: a cell carrying the marker class
 * with no stored original serializes as original: null, and the serializer
 * never reconstructs a value. A virtualized grid contributes only the rows
 * present in the DOM at capture time; the state carries each table's frozen
 * max magnitude as part of the evidence.
 *
 * Each table entry carries placement, the placement record that
 * deps.placementFor returns; content.js passes readTablePillboxPlacement
 * (table-pillbox-view.js). A table whose placement read throws holds
 * placement: null and adds a warn row.
 */

function collectCaptureState(deps) {
  const model = (deps && deps.model) || DR_MODEL;
  const adapterFor = (deps && deps.adapterFor) || makeAdapter;
  // The content script passes the table pillbox view's placement read; with
  // none, every table records no placement.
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
          // Per cell, so a reader can tell a lost original (marker,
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

  const tables = model.getRegisteredTables().map(function (table) {
    let record;
    try {
      record = serializeTable(table);
    } catch (e) {
      // A capture is a bug report; one table whose walk throws must not stop
      // the other tables from serializing. The record's kind shows the
      // failure.
      DR_LOG.debug(DR_LOG.formatRow('error', { step: 'capture cells', error: DR_LOG.errorType(e) }));
      record = {
        kind: 'unknown',
        settings: null,
        maxMagnitude: null,
        rowCount: null,
        columnCount: null,
        cells: [],
      };
    }
    record.placement = readPlacement(table);
    return record;
  });

  return { tables, errorState: model.getErrorState() };
}
