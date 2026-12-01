// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The text table step. tables holds one list of cells per table, and each
// table is one dataset. A cell is { text, rowIndex, columnIndex, start,
// markupRanges }, where start is the position of the cell's text in the whole
// text, and markupRanges holds the cell's markup ranges as positions in its
// text. The step holds no engine code and no markdown code, and a cell holds
// no field for its adapter, so a caller can add a second adapter's tables to
// the same list.

import { classifyCell, tablePatches, applyPatches } from './library.js';

export function simplifyTables(text, tables, settings) {
  return applyPatches(text, tables.flatMap((cells) => {
    const classifiedCells = cells.map((cell) =>
      ({ ...cell, classification: classifyCell(cell, settings) }));
    return tablePatches(classifiedCells, settings).patchedCells.flatMap(
      ({ classifiedCell, patches }) =>
        // tablePatches positions each patch in the classified text. Moved
        // into the whole text, every table's patches go to one applyPatches
        // call.
        patches.map((patch) => ({ ...patch, index: patch.index + classifiedCell.start })));
  }));
}
