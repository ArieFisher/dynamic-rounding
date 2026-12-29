// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The classification layer of the lib/dr-table package: the read that turns a
 * cell object into a classified cell (classifyTableCell).
 * The vertical-align check of getSuperscriptRanges is the layer's one read that
 * goes through the style probe.
 */

const DR_CLASSIFY = (() => {
  'use strict';

  /**
   * The {start, end} half-open ranges of the classified text whose text pieces
   * pass isInside. With no layout, or a layout whose toFlat is null, the ranges
   * count in the flat text instead. Spans come from the layout's originals,
   * because a simplified cell's live text pieces hold the written text. A
   * field's live text pieces come from its layout, because the cell element of a
   * field is the whole delimited block.
   * @returns {{start: number, end: number}[]}
   */
  function pieceRanges(cell, layout, isInside) {
    const live = layout?.pieces || DR_CELLS.collectTextPieces(cell);
    const ranges = DR_CELLS.pieceSpans(layout ? layout.original : DR_CELLS.pieceTexts(live))
      .filter((span) => span.text.length > 0 && isInside(live[span.i]))
      .map(({ start, end }) => ({ start, end }));
    const toFlat = layout?.toFlat;
    if (!toFlat) return ranges;
    const classifiedRanges = [];
    for (const { start, end } of ranges) {
      const isInRange = (at) => at >= start && at < end;
      const first = toFlat.findIndex(isInRange);
      if (first !== -1) classifiedRanges.push({ start: first, end: toFlat.findLastIndex(isInRange) + 1 });
    }
    return classifiedRanges;
  }

  const SUPERSCRIPT_TAG = 'SUP';

  /**
   * The ranges of the classified text that sit inside a <sup> element or an
   * element whose computed vertical-align is 'super'.
   * @returns {{start: number, end: number}[]}
   */
  function getSuperscriptRanges(cell, opts = {}) {
    const styleProbe = opts.styleProbe || DR_ADAPTERS.DEFAULT_STYLE_PROBE;
    if (!cell) return [];
    const isSuperscript = (ancestor) => ancestor.tagName === SUPERSCRIPT_TAG
      || styleProbe.getComputedStyle(ancestor)?.verticalAlign === 'super';
    // The walk ends at the cell and takes no count cap, for the reason the
    // comment on WALK_TO_ROOT in detect.js holds.
    return pieceRanges(cell, opts.layout, (piece) =>
      DR_ADAPTERS.walkUp(DR_ADAPTERS.parentOf(piece), Infinity, (ancestor) => ancestor === cell, isSuperscript) !== null);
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
      // closest() searches ancestors past the cell. Without this check, a link
      // around a delimited block would put every field in a markup range, and a
      // link or code element around a table would do the same to each cell that
      // holds an element of the same kind.
      return !!element && cell.contains(element);
    }));
  }

  function classifyTableCell(cellObj, rowIndex, opts, ranges) {
    const cell = cellObj.el;
    const text = cellObj.getText();
    const layout = cellObj.getPieceLayout(text);
    const { columnIndex, delimited } = cellObj;
    const classifiedCell = (classification) =>
      ({ cellObj, text, classification, layout, rowIndex, columnIndex, delimited });
    // The comments on getPieceLayout and makeFieldLayouts in cells.js state when
    // a layout is null.
    if (!layout) return classifiedCell({ stretches: [] });
    const superscriptRanges = getSuperscriptRanges(cell, { layout });
    const markupRanges = getMarkupRanges(cell, layout, !!delimited);
    // A superscript elsewhere in a delimited block is not the field's.
    const hasSuperscript = superscriptRanges.length > 0
      || (!delimited && !!cell.querySelector?.('sup'));
    // With digits in more than one text piece, matchIdentifierShape does not
    // count the cell's digit groups as one identifier.
    const digitsSpanPieces = layout.original.filter((piece) => /\d/.test(piece)).length > 1;
    const classification = DR_LADDER.classifyCell({
      text,
      rowIndex,
      columnIndex,
      ranges,
      markupRanges,
      hasSuperscript,
      superscriptRanges,
      digitsSpanPieces,
    }, opts);
    return classifiedCell(DR_PLACEMENT.placeClassification(classification, layout));
  }

  return {
    classifyTableCell,

    // Only the tests read these names.
    getSuperscriptRanges,
    getMarkupRanges,
  };
})();
