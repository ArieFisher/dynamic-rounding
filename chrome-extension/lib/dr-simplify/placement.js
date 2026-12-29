// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The placement step (placeClassification), and the move of each patch into
 * the flat text (flatPatches). Neither reads the page: a PieceLayout also holds
 * live text pieces, and both functions leave those alone.
 */

const DR_PLACEMENT = (() => {
  'use strict';

  // The range of the flat text that a range of the classified text stands for,
  // or null where toFlat does not convert both its ends.
  function flatRange(toFlat, start, end) {
    if (!toFlat) return null;
    // A patch that replaces nothing goes right after the character before it.
    if (start === end && toFlat[start - 1] !== undefined) {
      const at = toFlat[start - 1] + 1;
      return { start: at, end: at };
    }
    const first = toFlat[start];
    const last = toFlat[end - 1];
    return first === undefined || last === undefined ? null : { start: first, end: last + 1 };
  }

  /**
   * Move patches measured in the classified text into the flat text of the
   * cell's originals, the positions the patch writer counts in. Where toFlat
   * converts positions, numStr becomes the flat text of the converted range, so a
   * line break the browser collapsed inside a value still matches. A patch whose
   * range toFlat does not convert stays as it is. A field's PieceLayout starts at
   * flatStart, so its patches move to the field's place in the delimited block.
   * @returns {{index: number, numStr: string, newNum: string}[]}
   */
  function flatPatches(patches, layout) {
    return patches.map((patch) => {
      const range = flatRange(layout.toFlat, patch.index, patch.index + patch.numStr.length);
      if (!range) return patch;
      const numStr = layout.original.join('').slice(range.start, range.end);
      return Object.assign({}, patch, { index: (layout.flatStart || 0) + range.start, numStr });
    });
  }

  /**
   * The patch writer edits one text piece per patch, so a stretch stands only
   * when its characters sit in one text piece. The step drops a split value
   * from the classification, and the cell's other values change. The pass reads
   * split: true to count the cell once under split value, however many split
   * values it holds. This step runs before the table step, so a split number
   * stays out of the max magnitude and a split all-numeric date takes no part
   * in its column's format hint.
   * @returns {object} the classification, or a copy without its split values
   *   and with split: true
   * Documents point to this comment.
   */
  function placeClassification(classification, layout) {
    const { stretches } = classification;
    const spans = DR_CELLS.pieceSpans(layout.original);
    const inOnePiece = stretches.filter((stretch) => {
      const { start, end } = flatRange(layout.toFlat, stretch.start, stretch.end) || stretch;
      const span = DR_CELLS.pieceAt(spans, start);
      return span && end <= span.end;
    });
    if (inOnePiece.length === stretches.length) return classification;
    return Object.assign({}, classification, { stretches: inOnePiece, split: true });
  }

  return {
    flatPatches,
    placeClassification,
  };
})();
