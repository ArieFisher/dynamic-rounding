// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The text table step. tables holds one list of cells per table, and each
// table is one dataset. A cell is { text, rowIndex, columnIndex, start,
// markupRanges, pieceBreaks, delimited }, where start is the position of the
// cell's text in the whole text, markupRanges holds the cell's markup ranges as
// positions in its text, and pieceBreaks holds each position in its text where
// one text piece ends and the next starts. A cell leaves out digitsSpanPieces,
// which the extension states: only a <br> tag divides text pieces here, and the
// ladder never groups digits across its line break. A field of
// delimited text alone carries delimited, in the form the table step's header
// states. The step holds no engine code and no markdown code, and a cell holds
// no field for its adapter, so a caller can add a second adapter's tables to
// the same list.

import { DR_LADDER, DR_TABLE_STEP } from './library.js';

function toClassifiedCell(cell, settings) {
  const { stretches } = DR_LADDER.classifyCell(cell, settings);
  // A stretch that spans two text pieces is a split value and stays as
  // written.
  const isInOnePiece = (s) => !cell.pieceBreaks.some((at) => at >= s.start && at < s.end);
  return { ...cell, classification: { stretches: stretches.filter(isInOnePiece) } };
}

// A table whose first row holds a first-row value simplifies that row too.
function classifyTable(cells, settings) {
  const withFirstRow = { ...settings, simplifyFirstRow: true };
  const firstRow = cells.filter((cell) => cell.rowIndex === 0).map((cell) => toClassifiedCell(cell, withFirstRow));
  const tableSettings = DR_TABLE_STEP.holdsFirstRowValue(firstRow) ? withFirstRow : settings;
  return cells.map((cell) => toClassifiedCell(cell, tableSettings));
}

export function simplifyTables(text, tables, settings) {
  return DR_TABLE_STEP.applyPatches(text, tables.flatMap((cells) => {
    const classifiedCells = classifyTable(cells, settings);
    return DR_TABLE_STEP.tablePatches(classifiedCells, settings).patchedCells.flatMap(
      ({ classifiedCell, patches }) =>
        // tablePatches positions each patch in the classified text. Moved
        // into the whole text, every table's patches go to one applyPatches
        // call.
        patches.map((patch) => ({ ...patch, index: patch.index + classifiedCell.start })));
  }));
}
