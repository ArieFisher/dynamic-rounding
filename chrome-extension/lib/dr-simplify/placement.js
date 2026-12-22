// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The placement step. placeClassification and flatPatches read plain-value
 * data, so neither reads the page.
 */

function pieceHolding(spans, start, length) {
  const span = pieceAt(spans, start);
  return span && start + length <= span.start + span.text.length ? span : null;
}

// A range of the classified text, moved into the flat text where toFlat
// converts both its ends. Where it does not, converted is false and the range
// keeps its positions in the classified text.
function flatRange(layout, start, length) {
  if (!layout.toFlat) return { start, length, converted: false };
  // A patch that replaces nothing goes right after the character before it.
  if (length === 0 && layout.toFlat[start - 1] !== undefined) {
    return { start: layout.toFlat[start - 1] + 1, length, converted: true };
  }
  const first = layout.toFlat[start];
  const last = layout.toFlat[start + length - 1];
  if (first === undefined || last === undefined) return { start, length, converted: false };
  return { start: first, length: last + 1 - first, converted: true };
}

/**
 * The text piece that holds every character of a range of the classified
 * text, or null when none does.
 * @returns {{i: number, start: number, text: string}|null}
 */
function layoutPieceHolding(layout, start, length) {
  const range = flatRange(layout, start, length);
  return pieceHolding(pieceSpans(layout.original), range.start, range.length);
}

/**
 * Move patches measured in the classified text into the flat text of the
 * cell's original text pieces, the positions the patch writer counts in.
 * Where toFlat converts positions, numStr becomes the flat text of the
 * converted range, so a line break the browser collapsed inside a value still
 * matches. A patch whose range toFlat does not convert stays as it is. A
 * field's layout starts at flatStart, so its patches move to the field's place
 * in the delimited block.
 * @returns {{index: number, numStr: string, newNum: string}[]}
 */
function flatPatches(patches, layout) {
  return patches.map((patch) => {
    const range = flatRange(layout, patch.index, patch.numStr.length);
    if (!range.converted) return patch;
    const numStr = layout.original.join('').substring(range.start, range.start + range.length);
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
  const inOnePiece = stretches.filter((s) => layoutPieceHolding(layout, s.start, s.end - s.start));
  if (inOnePiece.length === stretches.length) return classification;
  return Object.assign({}, classification, { stretches: inOnePiece, split: true });
}
