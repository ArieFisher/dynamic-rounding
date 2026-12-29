// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the capture state serializer.
 *
 * The dependencies arrive in one object, so tests hand in stand-ins. Each has
 * a working default but the adapter, which a call with a subject must pass.
 * That adapter must read the application model's originals. Each cell's text
 * goes through it, and the marker read checks the marker class alone, so this
 * file reads no table kind's markup and no storage shape.
 */

const DR_CAPTURE_STATE = (() => {
  'use strict';

  // An estimate: enough cells to show a table's shape.
  const CAPTURE_CELL_CAP = 2000;

  function collectCaptureState(subject, deps = {}) {
    const {
      model = DR_MODEL,
      adapterFor,
      placementFor = () => null,
      metricsFor = () => null,
    } = deps;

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
          // The column count is the rightmost grid column among the cells read,
          // not the widest row's cell count: a row whose cells are merged holds
          // fewer cells than the table has columns.
          columnCount = Math.max(columnCount, cellObj.columnIndex + cellObj.columnSpan);
          cells.push({
            row: r,
            col: cellObj.columnIndex,
            role: cellObj.isHeaderCell ? 'th' : 'td',
            text: cellObj.getDisplayedText(),
            // getText returns the original of a cell that has one stored, and a
            // field's own part of a delimited block's original.
            original: model.hasTableOriginal(subject, cellObj.el) ? cellObj.getText() : null,
            // A lost original stays null, never rebuilt. The marker class tells
            // it from the null of a cell that was never simplified, which wears
            // no marker class.
            wearsMarker: cellObj.el.classList.contains(DR_CELLS.SIMPLIFIED_CLASS),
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

    // Each read of the subject stands alone: a failed read writes a quiet row and
    // returns null, so the capture state keeps what the other reads return.
    function readOrNull(step, read) {
      try {
        return read();
      } catch (e) {
        DR_LOG.warnErrorQuietly(step, e);
        return null;
      }
    }

    function readSubject() {
      const record = readOrNull('capture cells', readCells) || {
        kind: 'unknown',
        settings: null,
        maxMagnitude: null,
        rowCount: null,
        columnCount: null,
        cells: [],
        cellsCut: null,
      };
      record.metricsRecord = readOrNull('capture metrics record', () => metricsFor(subject));
      record.placement = readOrNull('placement record', () => placementFor(subject));
      return record;
    }

    // The subject is read first, so the log buffer's copy holds the quiet row of
    // each failed read.
    return {
      subject: subject ? readSubject() : null,
      errorState: model.getErrorState(),
      log: DR_LOG.copyBuffer(),
    };
  }

  return {
    collectCaptureState,

    // Only the tests read this name.
    CAPTURE_CELL_CAP,
  };
})();
