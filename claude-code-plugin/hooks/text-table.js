// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

// The text table step. tables holds one list of cells per table, and each
// table is one dataset. A cell is { text, rowIndex, columnIndex, start,
// markupRanges, digitsSpanPieces }, where start is the position of the cell's
// text in the whole text, markupRanges holds the cell's markup ranges as
// positions in its text, and digitsSpanPieces states whether the cell's digits
// sit in more than one text piece. A line break in a cell's text separates two
// text pieces. The step holds no engine code and no markdown code, and a cell holds
// no field for its adapter, so a caller can add a second adapter's tables to
// the same list.

import { classifyCell, tablePatches, applyPatches } from './library.js';

export function simplifyTables(text, tables, settings) {
  return applyPatches(text, tables.flatMap((cells) => {
    const classifiedCells = cells.map((cell) => {
      const { stretches, ...rest } = classifyCell(cell, settings);
      // A line break in the cell's text separates two text pieces, so a
      // stretch that spans one is a split value and stays as written.
      return {
        ...cell,
        classification: { ...rest, stretches: stretches.filter((s) => !cell.text.slice(s.start, s.end).includes('\n')) },
      };
    });
    return tablePatches(classifiedCells, settings).patchedCells.flatMap(
      ({ classifiedCell, patches }) =>
        // tablePatches positions each patch in the classified text. Moved
        // into the whole text, every table's patches go to one applyPatches
        // call.
        patches.map((patch) => ({ ...patch, index: patch.index + classifiedCell.start })));
  }));
}
