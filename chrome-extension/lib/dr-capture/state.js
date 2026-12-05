// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the capture state serializer.
 *
 * collectCaptureState() reads one table, the capture's subject, into the
 * plain-value capture state: the subject's kind, settings, max magnitude,
 * cells, and placement record, the application model's error state, and a
 * copy of this context's log buffer. The redaction function (redact.js)
 * reads the capture state, and nothing else does: a field goes to the inbox
 * only when the redaction shape lists it.
 *
 * Dependencies arrive in one deps object, with working defaults, the same
 * pattern as the table adapters' originals port: deps.model is the
 * application model, deps.adapterFor builds the table adapter for one table,
 * and deps.placementFor reads a table's placement record; content.js passes
 * readTablePillboxPlacement (table-pillbox-view.js). Tests hand in stand-ins.
 * Cell text reads go only through the adapter's displayed-text read and the
 * model's plain-original-text read, and the marker read goes only through a
 * check for the marker class, so this file holds no adapter-kind and no
 * storage-shape knowledge.
 *
 * The state records an absence as null: a cell carrying the marker class
 * with no stored original serializes as original: null, and the serializer
 * never reconstructs a value. A virtualized grid contributes only the rows
 * present in the DOM at capture time; the state carries the subject's frozen
 * max magnitude as part of the evidence.
 */

// An estimate: enough cells to show a table's shape. One capture reads the
// text of this many cells at most; the adapter still lists every row. Past
// it the row count still holds every row, and the column count holds the
// rightmost column among the cells read.
const CAPTURE_CELL_CAP = 2000;

function collectCaptureState(subject, deps) {
  const model = (deps && deps.model) || DR_MODEL;
  const adapterFor = (deps && deps.adapterFor) || makeAdapter;
  const placementFor = (deps && deps.placementFor) || (() => null);

  function readCells() {
    const adapter = adapterFor(subject);
    const rows = adapter.getRows();
    let columnCount = 0;
    let cellsCut = null;
    const cells = [];
    for (let r = 0; r < rows.length && cellsCut === null; r++) {
      for (const cellObj of rows[r].getCells()) {
        if (cells.length === CAPTURE_CELL_CAP) {
          cellsCut = 'cell-cap';
          break;
        }
        // The column count is the rightmost grid column any cell reaches,
        // not the widest row's cell count: a row whose cells are merged holds
        // fewer cells than the table has columns.
        columnCount = Math.max(columnCount, cellObj.columnIndex + cellObj.columnSpan);
        const originalText = model.getTableOriginalText(subject, cellObj.el);
        cells.push({
          row: r,
          col: cellObj.columnIndex,
          role: cellObj.isHeaderCell ? 'th' : 'td',
          text: cellObj.getDisplayedText(),
          original: originalText === undefined ? null : originalText,
          // Per cell, so a reader can tell a lost original (marker,
          // original: null) from a cell that was never simplified (no marker,
          // original: null).
          wearsMarker: !!(cellObj.el && cellObj.el.classList &&
            cellObj.el.classList.contains(SIMPLIFIED_CLASS)),
        });
      }
    }
    return {
      kind: adapter.isGrid() ? 'grid' : 'native',
      settings: model.getTableSettings(subject),
      maxMagnitude: model.getTableMaxMagnitude(subject),
      rowCount: rows.length,
      columnCount,
      cells,
      cellsCut,
    };
  }

  // The cell walk and the placement read each stand alone, so a subject
  // whose placement read throws keeps its cells, and a subject whose cell
  // walk throws keeps its placement record.
  function readSubject() {
    let record;
    try {
      record = readCells();
    } catch (e) {
      DR_LOG.warnErrorQuietly('capture cells', e);
      record = {
        kind: 'unknown',
        settings: null,
        maxMagnitude: null,
        rowCount: null,
        columnCount: null,
        cells: [],
        cellsCut: null,
      };
    }
    try {
      record.placement = placementFor(subject);
    } catch (e) {
      DR_LOG.warnErrorQuietly('placement record', e);
      record.placement = null;
    }
    return record;
  }

  // The subject is read first, so the error state and the log buffer hold
  // the rows this function wrote while it read the subject.
  return {
    subject: subject ? readSubject() : null,
    errorState: model.getErrorState(),
    log: DR_LOG.copyBuffer(),
  };
}
