// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The cell layer of the lib/dr-table package: the cell object, and the
 * text-piece reads and writes under it. The native-table and grid adapters
 * build a cell object for every cell, the delimited block adapter builds one
 * for the whole block, and the controller builds one for a cell it releases.
 * Every cell write goes through the cell object. Text is written in place,
 * through nodeValue, so <sup>, <a>, and every other node keep their identity.
 */

const DR_CELLS = (() => {
  'use strict';

  const SIMPLIFIED_CLASS = 'dr-ext-rounded';

  /**
   * A simplified cell's record, stored through the originals port. applyPatches
   * replaces it after each write that lands a patch, so the written text never
   * goes stale.
   *
   * @typedef {object} CellRecord
   * @property {string} value - the cell's classified text (see applyPatches)
   * @property {{text: string, written: string}[]} pieces - one entry per text
   *   piece, in page order: text, its original; written, its text after this
   *   write. In a delimited block's record, each piece also holds node, its
   *   text node (see restoreBlockPieces)
   * @property {string} pageTitle - the cell's hover text as the page set it; ''
   *   when the page set none
   */

  /**
   * The layout of a cell's text pieces, from the cell object's getPieceLayout().
   *
   * @typedef {object} PieceLayout
   * @property {string[]} original - each piece's original text: the record's
   *   stored text for a cell with a record, else the live text
   * @property {number[]|null} toFlat - for each position of the classified text,
   *   its position in the flat text that original joins to. A position with no
   *   known counterpart has no entry. Null when every text piece is shown, the
   *   classified text differs from the pieces in more than whitespace, and no
   *   single piece holds the value.
   * @property {Text[]} pieces - the live text pieces, one for each entry of
   *   original
   *
   * The layout of one field of a delimited block (makeFieldLayouts) covers the
   * field's own characters and the text pieces that hold them alone, and adds:
   * @property {number} [flatStart] - where the field starts in the block's flat text
   * @property {number} [pieceOffset] - where the field starts in the first piece
   */

  function originalHoverText(value) {
    return `Original: ${value}`;
  }

  /**
   * The page's hover text for a cell about to take a write (see
   * CellRecord.pageTitle).
   * @returns {string}
   */
  function pageHoverText(cellEl, record) {
    const live = cellEl.title || '';
    if (!record) return live;
    return live === originalHoverText(record.value) ? record.pageTitle : live;
  }

  function isHeaderCellEl(cellEl) {
    if (cellEl.tagName === 'TH') return true;
    const role = typeof cellEl.getAttribute === 'function' ? cellEl.getAttribute('role') : null;
    return role === 'rowheader' || role === 'columnheader';
  }

  /**
   * The cell object for a cell of a native table or a grid, or for a whole
   * delimited block. getDisplayedText reads the rendered text alone, so in a
   * cell the browser lays out, text the browser does not show never counts
   * toward the data test and never takes a patch: a shadow tree's fallback text,
   * a cell under visibility: hidden. A cell the browser does not lay out (a
   * display: none row) returns all of its text as rendered text. An undrawn cell
   * (isUndrawn) returns all of its text too: the browser gives it an empty
   * innerText, and drawing it later changes no text or element, so neither the
   * re-apply observer nor a pending table's re-test runs. The flat text also
   * stands in where the cell holds no innerText at all, as in the test suite.
   * getText returns the classified text: the record's value for a cell with a
   * record, else the same read.
   * @returns {{getText(): string, getPieceLayout(text?: string): PieceLayout|null,
   *            applyPatches(patches: object[], opts: {value: string}): number,
   *            restore(): void,
   *            getDisplayedText(): string, getRect(): DOMRect,
   *            el: Element, isHeaderCell: boolean}}
   *
   * isBlock marks a delimited block, whose one cell object holds the record of
   * every field. The block shows no hover text, because its value is the whole
   * block's text, and its record holds the text nodes its restore pairs by. The
   * restore reads the record alone, so a caller that releases a cell passes no
   * isBlock.
   */
  function makeCellObj(cellEl, port, isBlock = false) {
    const shownText = () => {
      const rendered = cellEl.innerText;
      const readsFlat = typeof rendered !== 'string'
        || (rendered === '' && DR_ADAPTERS.DEFAULT_STYLE_PROBE.isUndrawn(cellEl));
      return readsFlat ? cellEl.textContent || '' : rendered;
    };
    const getText = () => {
      const record = port.get(cellEl);
      return record ? record.value : shownText();
    };
    const originalTexts = (record, pieces) => (record
      ? record.pieces.map((piece) => piece.text)
      : pieceTexts(pieces));
    return {
      el: cellEl,
      isHeaderCell: isHeaderCellEl(cellEl),
      getText,
      getDisplayedText: shownText,
      getRect: () => cellEl.getBoundingClientRect(),
      // Null when the cell no longer holds as many pieces as its record. A
      // caller that runs no sort first, such as the lens preview's sample read,
      // can get null; a pass that writes releases such a cell before it reads a
      // layout. Null too when the cell holds a text piece the browser does not
      // show and no map onto the shown pieces exists: a null toFlat reads each
      // position as the same position in the flat text, which can sit in the
      // hidden piece, so the cell takes no patch.
      // A caller that already holds getText()'s result passes it, because each
      // read of a delimited block's rendered text reads the whole block.
      getPieceLayout(text = getText()) {
        const pieces = collectTextPieces(cellEl);
        const record = port.get(cellEl);
        if (record && record.pieces.length !== pieces.length) return null;
        const original = originalTexts(record, pieces);
        const wholeMap = mapRenderedToFlat(text, original.join(''));
        if (wholeMap) return { original, toFlat: wholeMap, pieces };
        const shown = shownPieces(cellEl, pieces);
        if (!shown.includes(false)) return { original, toFlat: mapValueToPiece(text, original), pieces };
        const toFlat = mapOntoShownPieces(text, original, shown);
        return toFlat ? { original, toFlat, pieces } : null;
      },
      // Returns how many patches landed. A write that lands no patch stores no
      // record, marker class, or hover text: the cell's text stays as it was,
      // and each would stand for a simplification that never happened.
      // The caller passes the text it classified as value, because the browser
      // lays out the whole table again when a cell's rendered text is read after
      // another cell's write: once per cell, a 10,000-cell table takes most of a
      // minute.
      applyPatches(patches, { value }) {
        const record = port.get(cellEl);
        const pieces = collectTextPieces(cellEl);
        const original = originalTexts(record, pieces);
        const { landed, texts } = writePatches(cellEl, patches, original, pieces);
        if (landed === 0) return 0;
        port.set(cellEl, {
          value,
          pieces: original.map((text, i) => ({ text, written: texts[i], ...(isBlock && { node: pieces[i] }) })),
          pageTitle: pageHoverText(cellEl, record),
        });
        if (cellEl.classList) cellEl.classList.add(SIMPLIFIED_CLASS);
        if (!isBlock) cellEl.title = originalHoverText(value);
        return landed;
      },
      // A cell whose page set no hover text ends with no title attribute: the
      // record holds no difference between an absent attribute and an empty
      // one. The caller drops the record.
      restore() {
        const record = port.get(cellEl);
        // A cell with no record keeps its marker class, hover text, and text:
        // clearing them would stand for a restore that did not happen, and would
        // drop the original the hover text may still hold.
        if (!record) return;
        (record.pieces[0].node ? restoreBlockPieces : restoreTextPieces)(cellEl, record.pieces);
        if (cellEl.classList) cellEl.classList.remove(SIMPLIFIED_CLASS);
        if (cellEl.title !== originalHoverText(record.value)) return;
        if (record.pageTitle) cellEl.title = record.pageTitle;
        else cellEl.removeAttribute('title');
      },
    };
  }

  /**
   * The cell's text pieces in page order: every Text node under the cell,
   * whitespace-only and empty ones included. collectTextPieces walks the child
   * nodes where no tree walker exists, as under Node.js with no document.
   * @returns {Text[]}
   */
  function collectTextPieces(cell) {
    const pieces = [];
    const walker = typeof document !== 'undefined'
      ? document.createTreeWalker?.(cell, NodeFilter.SHOW_TEXT) : null;
    if (walker) {
      let node;
      while ((node = walker.nextNode())) pieces.push(node);
      return pieces;
    }
    (function visit(node) {
      const kids = node.childNodes || [];
      for (let k = 0; k < kids.length; k++) {
        if (kids[k].nodeType === 3) pieces.push(kids[k]);
        else visit(kids[k]);
      }
    })(cell);
    return pieces;
  }

  function pieceTexts(pieces) {
    return pieces.map((piece) => piece.nodeValue);
  }

  function pieceSpans(texts) {
    let at = 0;
    return texts.map((text, i) => {
      const start = at;
      at += text.length;
      return { i, start, end: at, text };
    });
  }

  // A binary search: a delimited block can hold tens of thousands of text
  // pieces, and each field and each patch looks up its own.
  function pieceAt(spans, at) {
    let low = 0;
    let high = spans.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (spans[middle].start <= at) low = middle + 1;
      else high = middle;
    }
    const span = spans[low - 1];
    return span && at < span.end ? span : null;
  }

  /**
   * The layouts of a delimited block's fields: a function that takes a field's
   * start and end in the block's classified text and returns its PieceLayout,
   * or null when the block has no layout or its layout maps no positions. Each
   * layout holds the field's own characters alone, so a read of one field never
   * walks the whole block.
   * @returns {function(number, number): PieceLayout|null}
   */
  function makeFieldLayouts(blockLayout) {
    if (!blockLayout || !blockLayout.toFlat) return () => null;
    const { original, toFlat, pieces } = blockLayout;
    const spans = pieceSpans(original);
    const flatLength = original.join('').length;
    return (start, end) => {
      const positions = toFlat.slice(start, end);
      const mapped = positions.filter((at) => at < flatLength);
      if (mapped.length === 0) return { original: [], toFlat: positions.fill(undefined), pieces: [] };
      const flatStart = mapped[0];
      const flatEnd = mapped[mapped.length - 1] + 1;
      const first = pieceAt(spans, flatStart);
      const held = spans.slice(first.i, pieceAt(spans, flatEnd - 1).i + 1);
      return {
        original: held.map((span) => span.text.slice(Math.max(flatStart - span.start, 0), flatEnd - span.start)),
        toFlat: positions.map((at) => (at === undefined ? undefined : at - flatStart)),
        flatStart,
        pieces: held.map((span) => pieces[span.i]),
        pieceOffset: flatStart - first.start,
      };
    };
  }

  /**
   * The box the browser draws a field in, or null for an empty field. The
   * layout comes from the live text, not from a record, because the box is read
   * at the field's place in the live text pieces.
   * @returns {DOMRect|null}
   */
  function fieldRect({ original, pieces, pieceOffset }) {
    if (pieces.length === 0) return null;
    const last = pieces.length - 1;
    const range = document.createRange();
    range.setStart(pieces[0], pieceOffset);
    range.setEnd(pieces[last], (last === 0 ? pieceOffset : 0) + original[last].length);
    return range.getBoundingClientRect();
  }

  /**
   * Where each character of a cell's rendered text sits in its flat text. The
   * browser collapses whitespace runs and adds line breaks at a <br> or block
   * boundary, so a pretty-printed cell's rendered text is shorter than its flat
   * text. Returns null when the texts differ in more than whitespace (hidden
   * text, a CSS text transform).
   * @returns {number[]|null}
   */
  function mapRenderedToFlat(rendered, flat) {
    const isSpace = (ch) => /\s/.test(ch);
    const toFlat = [];
    let j = 0;
    for (let i = 0; i < rendered.length;) {
      if (rendered[i] === flat[j]) {
        toFlat.push(j++);
        i++;
      } else if (isSpace(rendered[i])) {
        toFlat.push(j < flat.length && isSpace(flat[j]) ? j++ : j);
        i++;
      } else if (j < flat.length && isSpace(flat[j])) {
        j++;
      } else {
        return null;
      }
    }
    return flat.substring(j).trim() === '' ? toFlat : null;
  }

  /**
   * Where a cell's trimmed rendered text sits in its flat text, for a cell with
   * a hidden sort key ahead of the value ("000000007002300" hidden, then
   * "7,002,300"). The value sits in the one piece whose trimmed text equals it,
   * else in the one piece that holds it exactly once; null when no single piece
   * qualifies.
   * @returns {number[]|null}
   */
  function mapValueToPiece(rendered, texts) {
    const value = rendered.trim();
    if (value === '') return null;
    const indexes = texts.map((_, i) => i);
    let candidates = indexes.filter((i) => texts[i].trim() === value);
    if (candidates.length !== 1) {
      candidates = indexes.filter((i) => {
        const at = texts[i].indexOf(value);
        return at >= 0 && texts[i].indexOf(value, at + 1) < 0;
      });
    }
    if (candidates.length !== 1) return null;
    const i = candidates[0];
    const flatStart = pieceSpans(texts)[i].start + texts[i].indexOf(value);
    const lead = rendered.indexOf(value);
    const toFlat = [];
    for (let k = 0; k < value.length; k++) toFlat[lead + k] = flatStart + k;
    return toFlat;
  }

  /**
   * Whether the browser shows each text piece, read on the piece's parent
   * element through the style probe. Every piece counts as shown in a cell the
   * browser does not show: one it does not lay out, whose rendered text holds
   * all of its text, or one under visibility: hidden, whose rendered text is
   * empty.
   * @returns {boolean[]}
   */
  function shownPieces(cellEl, pieces) {
    if (!DR_ADAPTERS.DEFAULT_STYLE_PROBE.isShown(cellEl)) return pieces.map(() => true);
    return pieces.map((piece) => DR_ADAPTERS.DEFAULT_STYLE_PROBE.isShown(piece.parentElement));
  }

  /**
   * Where a cell's rendered text sits in its flat text, read from the text
   * pieces the browser shows alone: each hidden piece counts as spaces of its
   * length, which hold no character of a value. Null when neither
   * mapRenderedToFlat nor mapValueToPiece finds a map.
   * @returns {number[]|null}
   */
  function mapOntoShownPieces(rendered, texts, shown) {
    const blanked = texts.map((text, i) => (shown[i] ? text : ' '.repeat(text.length)));
    return mapRenderedToFlat(rendered, blanked.join('')) || mapValueToPiece(rendered, blanked);
  }

  /**
   * The patch writer: applies patches {index, numStr, newNum} to the text pieces
   * of a cell. `original` lists each piece's original text, and each index is a
   * position in the flat text they join to. `pieces` lists the cell's live text
   * pieces, for a caller that already holds them. A patch is skipped when no piece
   * holds its position, numStr is not at that position, or it overlaps a patch
   * that landed before it. With no patch landed, or with a piece count that
   * differs from `original`, nothing is written.
   * @returns {{landed: number, texts: string[]}} the landed count, and each
   *   piece's text after the call
   */
  function writePatches(cell, patches, original, pieces = collectTextPieces(cell)) {
    const live = pieceTexts(pieces);
    if (original.length !== live.length) return { landed: 0, texts: live };
    const { texts, landed } = patchPieceTexts(original, patches);
    if (landed === 0) return { landed: 0, texts: live };
    texts.forEach((after, i) => {
      if (live[i] !== after) pieces[i].nodeValue = after;
    });
    return { landed, texts };
  }

  /**
   * Each piece's text with its patches applied, and how many patches landed.
   * Each piece is cut at its patches and joined once, so a delimited block, one
   * piece with a patch for each field, is not copied once per patch.
   * @returns {{texts: string[], landed: number}}
   */
  function patchPieceTexts(texts, patches) {
    const spans = pieceSpans(texts);
    const cuts = texts.map(() => ({ parts: [], end: 0 }));
    let landed = 0;
    for (const { index, numStr, newNum } of patches.slice().sort((x, y) => x.index - y.index)) {
      const span = pieceAt(spans, index);
      if (!span) continue;
      const cut = cuts[span.i];
      const at = index - span.start;
      if (at < cut.end || !span.text.startsWith(numStr, at)) continue;
      cut.parts.push(span.text.slice(cut.end, at), newNum);
      cut.end = at + numStr.length;
      landed++;
    }
    return { texts: texts.map((text, i) => cuts[i].parts.join('') + text.slice(cuts[i].end)), landed };
  }

  /**
   * Sort a cell by its record, the first step of every pass that writes:
   *   'fresh'      the cell holds no record.
   *   'intact'     the cell holds as many text pieces as its record, and each
   *                piece shows its original or its written text.
   *   'rewritten'  anything else: a piece holds text that is neither, or the
   *                piece count changed.
   * @returns {'fresh'|'intact'|'rewritten'}
   */
  function sortCellByRecord(cell, record) {
    if (!record) return 'fresh';
    const live = pieceTexts(collectTextPieces(cell));
    if (live.length !== record.pieces.length) return 'rewritten';
    return record.pieces.every((piece, i) => live[i] === piece.text || live[i] === piece.written)
      ? 'intact'
      : 'rewritten';
  }

  /**
   * Put a cell's original text back into every text piece that still shows the
   * extension's written text. A piece the page rewrote keeps the page's text.
   * With the piece count changed, restoreTextPieces pairs each live piece with a
   * stored piece whose written text differs from its original and equals the
   * live piece's text, in page order and at most once per stored piece.
   */
  function restoreTextPieces(cell, storedPieces) {
    const pieces = collectTextPieces(cell);
    if (pieces.length === storedPieces.length) {
      storedPieces.forEach((piece, i) => {
        if (piece.text !== piece.written && pieces[i].nodeValue === piece.written) pieces[i].nodeValue = piece.text;
      });
      return;
    }
    const written = storedPieces.filter((piece) => piece.text !== piece.written);
    let next = 0;
    for (const live of pieces) {
      const at = written.findIndex((piece, k) => k >= next && piece.written === live.nodeValue);
      if (at < 0) continue;
      live.nodeValue = written[at].text;
      next = at + 1;
    }
  }

  /**
   * The delimited block's form of restoreTextPieces, for a cell that holds a
   * whole table: a value the page wrote as "1000" often equals another value's
   * written text, and a pairing by text would put that value's original in its
   * place. So each live piece pairs with the stored piece of the same text node.
   * Text nodes the page made after the write pair by position, and only when no
   * text node the extension wrote is left and the block starts with every stored
   * piece's written text, in order: the page then copied the text the extension
   * wrote, as innerHTML += does.
   * Documents point to this comment.
   */
  function restoreBlockPieces(blockEl, storedPieces) {
    const pieces = collectTextPieces(blockEl);
    const storedByNode = new Map(storedPieces.map((stored) => [stored.node, stored]));
    const isCopy = !pieces.some((live) => storedByNode.has(live))
      && pieces.length >= storedPieces.length
      && storedPieces.every((stored, i) => showsWrittenText(stored, pieces[i].nodeValue));
    pieces.forEach((live, i) => {
      const stored = storedByNode.get(live) || (isCopy ? storedPieces[i] : undefined);
      if (!stored || stored.text === stored.written || !showsWrittenText(stored, live.nodeValue)) return;
      live.nodeValue = stored.text + live.nodeValue.slice(stored.written.length);
    });
  }

  // Whether a delimited block's text piece shows its written text, alone or with
  // text the page added after it. A page adds rows by making a text piece
  // longer, so text after the written text counts as added when the piece holds
  // a line break or the text starts with one. Elsewhere "5.1" after "5" is a new
  // value.
  function showsWrittenText({ written }, shown) {
    if (shown === written) return true;
    return shown.startsWith(written) && (written.includes('\n') || shown[written.length] === '\n');
  }

  return {
    SIMPLIFIED_CLASS,
    makeCellObj,
    collectTextPieces,
    pieceTexts,
    pieceSpans,
    pieceAt,
    makeFieldLayouts,
    fieldRect,
    sortCellByRecord,

    // Only the tests read these names.
    mapRenderedToFlat,
    mapOntoShownPieces,
    writePatches,
  };
})();
