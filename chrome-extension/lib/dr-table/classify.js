// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The classification layer of the lib/dr-table package: the read that turns a
 * cell object into a classified cell (classifyTableCell).
 * Page reads go to the page directly; only the vertical-align check of
 * getSuperscriptRanges reads opts.styleProbe.
 */

/**
 * The {start, end} half-open ranges of the classified text whose text pieces
 * pass isInside. With no layout, or a layout whose toFlat is null, the ranges
 * count in the flat text instead. Spans come from the layout's original text
 * pieces, so the ranges hold on a simplified cell, whose current text pieces
 * hold the written text. The layout's text pieces match the cell's current
 * text pieces one for one. With no layout, the cell's current text pieces
 * stand for the original. A field's layout holds its live text pieces, because
 * the cell element of a field is the whole delimited block.
 * @returns {{start: number, end: number}[]}
 */
function pieceRanges(cell, layout, isInside) {
  const live = (layout && layout.pieces) || collectTextPieces(cell);
  const spans = pieceSpans(layout ? layout.original : pieceTexts(live));
  const ranges = [];
  for (const span of spans) {
    if (span.text.length === 0) continue;
    if (isInside(live[span.i])) ranges.push({ start: span.start, end: span.start + span.text.length });
  }
  const toFlat = layout ? layout.toFlat : null;
  if (!toFlat) return ranges;
  const classified = [];
  for (const { start, end } of ranges) {
    const isInRange = (at) => at >= start && at < end;
    const first = toFlat.findIndex(isInRange);
    if (first !== -1) classified.push({ start: first, end: toFlat.findLastIndex(isInRange) + 1 });
  }
  return classified;
}

const SUPERSCRIPT_TAG = 'SUP';

/**
 * The ranges of the classified text that sit inside a <sup> element or an
 * element whose computed vertical-align is 'super'.
 * @returns {{start: number, end: number}[]}
 */
function getSuperscriptRanges(cell, opts = {}) {
  const styleProbe = opts.styleProbe || DEFAULT_STYLE_PROBE;
  if (!cell) return [];
  // No count cap: the walk ends at the cell, so the page's depth bounds it,
  // as the comment on WALK_TO_ROOT in detect.js states for a walk to the root.
  return pieceRanges(cell, opts.layout, (piece) =>
    walkUp(parentOf(piece), Infinity, (ancestor) => ancestor === cell, (ancestor) => {
      if (ancestor.tagName === SUPERSCRIPT_TAG) return true;
      const style = styleProbe.getComputedStyle(ancestor);
      return !!(style && style.verticalAlign === 'super');
    }) !== null);
}

const MARKUP_SELECTORS = ['a', 'code'];
// Pages commonly write a delimited block as <pre><code>, and some wrap each
// line in its own <code>, so in a delimited block a code element marks no
// field as code.
const FIELD_MARKUP_SELECTORS = ['a'];

/**
 * The markup ranges: the ranges of the classified text that sit inside an <a>
 * or a <code> element of the cell, or, for a field of a delimited block,
 * inside an <a> element of the block.
 * @returns {{start: number, end: number}[]}
 */
function getMarkupRanges(cell, layout, isField = false) {
  if (!cell || typeof cell.querySelectorAll !== 'function') return [];
  // The search of the element would read the whole delimited block once per
  // field, so a field goes straight to its own text pieces.
  const selectors = isField ? FIELD_MARKUP_SELECTORS
    : MARKUP_SELECTORS.filter((selector) => cell.querySelectorAll(selector).length > 0);
  if (selectors.length === 0) return [];
  return pieceRanges(cell, layout, (piece) => selectors.some((selector) => {
    const element = piece.parentElement.closest(selector);
    // closest() searches ancestors past the cell, so without this check every
    // cell inside a link or code element around the table would hold a
    // markup range.
    return !!element && cell.contains(element);
  }));
}

function classifyTableCell(cellObj, rowIndex, opts, ranges) {
  const cell = cellObj.el;
  const text = cellObj.getText();
  const layout = cellObj.getPieceLayout();
  const { columnIndex, delimited } = cellObj;
  const classifiedCell = (classification) =>
    ({ cellObj, text, classification, layout, rowIndex, columnIndex, delimited });
  // A null layout means the cell's piece count no longer matches its record,
  // or the cell holds a hidden text piece and no shown text piece holds its
  // value (see getPieceLayout in cells.js).
  if (!layout) return classifiedCell({ stretches: [] });
  const superscriptRanges = getSuperscriptRanges(cell, { layout });
  const markupRanges = getMarkupRanges(cell, layout, !!delimited);
  // A superscript elsewhere in a delimited block is not the field's.
  const hasSuperscript = superscriptRanges.length > 0
    || (!delimited && !!(cell.querySelector && cell.querySelector('sup')));
  // With digits in more than one text piece, matchIdentifierShape does not
  // count the cell's digit groups as one identifier.
  const digitsSpanPieces = layout.original.filter((piece) => /\d/.test(piece)).length > 1;
  const classified = classifyCell({
    text,
    rowIndex,
    columnIndex,
    ranges,
    markupRanges,
    hasSuperscript,
    superscriptRanges,
    digitsSpanPieces,
  }, opts);
  return classifiedCell(placeClassification(classified, layout));
}
