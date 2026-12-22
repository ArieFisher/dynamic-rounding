// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the capture state serializer.
 *
 * The dependencies arrive in one object with working defaults, the same
 * pattern as the table adapters' originals port, so tests hand in stand-ins.
 * content.js passes readTablePillboxPlacement (table-pillbox-view.js) as the
 * placement read, its own read of the subject's metrics record as the metrics
 * read, and an adapter that reads the application model's originals. Each cell's text goes through the table adapter and the
 * application model, and the marker read checks the marker class alone, so
 * this file reads no table kind's markup and no storage shape.
 */

// An estimate: enough cells to show a table's shape.
const CAPTURE_CELL_CAP = 2000;

function collectCaptureState(subject, deps = {}) {
  const model = deps.model || DR_MODEL;
  const adapterFor = deps.adapterFor || makeAdapter;
  const placementFor = deps.placementFor || (() => null);
  const metricsFor = deps.metricsFor || (() => null);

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
          // The record of a delimited block holds the whole block's text, and
          // the field's cell object reads its own part of it.
          original: originalText === undefined ? null
            : (cellObj.delimited ? cellObj.getText() : originalText),
          // The record holds a lost original as null and never rebuilds it.
          // The marker flag tells a lost original (marker, original: null)
          // from a cell that was never simplified (no marker, original: null).
          wearsMarker: !!(cellObj.el && cellObj.el.classList &&
            cellObj.el.classList.contains(SIMPLIFIED_CLASS)),
        });
      }
    }
    return {
      kind: adapter.getKind(),
      settings: model.getTableSettings(subject),
      maxMagnitude: model.getTableMaxMagnitude(subject),
      // A virtualized grid lists only the rows in the page at capture time.
      rowCount: rows.length,
      columnCount,
      cells,
      cellsCut,
    };
  }

  // A read of one part of the subject that stands alone: a failed read writes a
  // quiet row and leaves that part null, so the rest of the capture still goes.
  function readOrNull(step, read) {
    try {
      return read();
    } catch (e) {
      DR_LOG.warnErrorQuietly(step, e);
      return null;
    }
  }

  // The cell read, the metrics read, and the placement read each stand alone,
  // so a subject whose placement read throws keeps its cells, and a subject
  // whose cell read throws keeps its metrics record and its placement record.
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
    record.metricsRecord = readOrNull('capture metrics record', () => metricsFor(subject));
    record.placement = readOrNull('placement record', () => placementFor(subject));
    return record;
  }

  // The subject is read first, so the log buffer's copy holds the rows this
  // function wrote while it read the subject.
  return {
    subject: subject ? readSubject() : null,
    errorState: model.getErrorState(),
    log: DR_LOG.copyBuffer(),
  };
}
