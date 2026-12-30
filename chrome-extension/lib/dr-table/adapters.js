// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The adapter layer of the lib/dr-table package: NativeTableAdapter,
 * GridAdapter, and DelimitedBlockAdapter (chosen by makeAdapter) present a
 * table's rows and cells through one interface.
 */

const DR_ADAPTERS = (() => {
  'use strict';

  // All four roles count as cells, so a header cell at the start of a grid row is
  // column A, as a <th> at the start of a native table row is.
  const GRID_CELL_SELECTOR = '[role="cell"], [role="gridcell"], [role="rowheader"], [role="columnheader"]';

  function parentOf(node) {
    return node.parentElement || node.parentNode || null;
  }

  /**
   * The ancestor walk: the first node from `start` upward for which `found`
   * returns true, or null. The walk ends before a node for which `stopAt`
   * returns true (a null `stopAt` stops nowhere), at the tree's top, and after
   * `cap` nodes, where it returns null.
   * @returns {Node|null}
   */
  function walkUp(start, cap, stopAt, found) {
    let node = start;
    for (let depth = 0; node && depth < cap && !(stopAt && stopAt(node)); depth++) {
      if (found(node)) return node;
      node = parentOf(node);
    }
    return null;
  }

  /**
   * The style probe: every guarded style, offsetWidth, and box read of the
   * lib/dr-table package goes here. With no real getComputedStyle it returns the
   * style of a statically-positioned block element, so detection runs where no
   * styles exist, as in the test suite. getBox returns null when the element
   * draws no box (hidden, or a `display: contents` row). isShown reads
   * checkVisibility: false under display: none on the element or an ancestor,
   * under content-visibility: hidden on an ancestor, and under visibility:
   * hidden. A display: contents element under visibility: visible takes its
   * nearest ancestor's result. With no element or no checkVisibility it returns
   * true. isUndrawn returns true for an element the page shows but the browser
   * has not drawn yet, because content-visibility: auto on an ancestor delays the
   * drawing. With no checkVisibility it returns false.
   */
  const DEFAULT_STYLE_PROBE = {
    getComputedStyle(el) {
      if (typeof getComputedStyle === 'function') {
        try { return getComputedStyle(el) || null; } catch (e) { return null; }
      }
      return { display: 'block', position: 'static', left: '', verticalAlign: '' };
    },
    getOffsetWidth(el) {
      return (el && typeof el.offsetWidth === 'number') ? el.offsetWidth : -1;
    },
    getBox(el) {
      if (!el || typeof el.getBoundingClientRect !== 'function') return null;
      let rect = null;
      try { rect = el.getBoundingClientRect(); } catch (e) { return null; }
      if (!rect || !(rect.width > 0 || rect.height > 0)) return null;
      return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
    },
    isShown(el) {
      if (!el || typeof el.checkVisibility !== 'function') return true;
      if (el.checkVisibility({ visibilityProperty: true })) return true;
      // checkVisibility returns false for an element with no box of its own, and
      // a display: contents element draws none while its contents show, so
      // isShown reads its nearest ancestor in its place. Its own visibility
      // still holds, since its contents inherit it. No count cap: the walk ends
      // at the root, as the comment on WALK_TO_ROOT in detect.js states.
      const style = this.getComputedStyle(el);
      return !!style && style.display === 'contents' && style.visibility === 'visible'
        && this.isShown(el.parentElement);
    },
    isUndrawn(el) {
      if (typeof el.checkVisibility !== 'function') return false;
      if (el.checkVisibility({ contentVisibilityAuto: true })) return false;
      if (!this.isShown(el)) return false;
      // As in isShown, an ancestor stands in for a display: contents element: here
      // the nearest one with a box.
      let boxed = el;
      while (this.getComputedStyle(boxed)?.display === 'contents') boxed = boxed.parentElement;
      // checkVisibility reads content-visibility on the ancestors alone, so the
      // element's own value needs the style read.
      const own = this.getComputedStyle(boxed)?.contentVisibility;
      if (own === 'hidden') return false;
      return (boxed !== el && own === 'auto') || !boxed.checkVisibility({ contentVisibilityAuto: true });
    },
  };

  /**
   * The originals port: per-cell storage for a simplified cell's record
   * (CellRecord). The default WeakMap suits a caller with no application model;
   * content.js passes a port backed by DR_MODEL's registry entry, because the
   * registry holds each table's originals.
   */
  const DEFAULT_ORIGINALS_PORT = new WeakMap();

  /**
   * The children that hold the most common non-zero child count, with that
   * count and how many children hold it. The geometry probe and the grid
   * adapter both call it, so the two read the same set.
   *
   * @returns {{modalChildCount: number, modalFreq: number, candidates: Element[]}}
   */
  function childCountCandidates(children) {
    const childCountFreq = new Map();
    for (const child of children) {
      const childCount = child.children ? child.children.length : 0;
      childCountFreq.set(childCount, (childCountFreq.get(childCount) || 0) + 1);
    }
    let modalChildCount = 0;
    let modalFreq = 0;
    for (const [childCount, freq] of childCountFreq) {
      if (freq > modalFreq && childCount > 0) { modalFreq = freq; modalChildCount = childCount; }
    }
    const candidates = modalFreq > 0
      ? children.filter((c) => c.children && c.children.length === modalChildCount)
      : [];
    return { modalChildCount, modalFreq, candidates };
  }

  /**
   * The direction reader: true for a column-first grid, false for a row-first
   * grid. The geometry probe and the grid adapter both call it, so the two get
   * one direction for one grid.
   *
   * @returns {boolean}
   */
  function isColumnFirst(children, styleProbe) {
    if (typeof styleProbe.getBox !== 'function') return false;
    const sample = children.slice(0, DR_DETECTION_SETTINGS.gridSampleSize);
    const boxes = [];
    for (const child of sample) {
      const box = styleProbe.getBox(child);
      if (box) boxes.push(box);
      if (boxes.length === 2) break;
    }
    if (boxes.length < 2) return false;
    return boxes[1].top === boxes[0].top && boxes[1].left > boxes[0].left;
  }

  // This statement reads DR_DETECTION_SETTINGS at load, so it throws when the
  // object is missing.
  const GRID_VENDOR_PROFILES = DR_DETECTION_SETTINGS.vendorProfiles;

  // The most columns and rows one merged cell covers: the limits the HTML
  // standard sets for colspan and rowspan ("Attributes common to td and th
  // elements"). ARIA gives no number for aria-colspan or aria-rowspan, so a grid
  // takes the same two.
  const SPAN_LIMITS = { colSpan: 1000, rowSpan: 65534 };

  /**
   * Read one span value. A missing or unreadable value is 1. An explicit zero
   * is the "to the end" form, which HTML and ARIA define for rowspan and
   * not for colspan, so the caller passes what zero means. The caller also
   * passes the limit from SPAN_LIMITS, so a malformed value cannot move the
   * column cursor or hold a column past it.
   *
   * @returns {number}
   */
  function normalizeSpan(raw, whenZero, limit) {
    if (raw === null || raw === undefined || raw === '') return 1;
    const value = Math.trunc(Number(raw));
    if (!Number.isFinite(value) || value < 0) return 1;
    if (value === 0) return whenZero;
    return Math.min(value, limit);
  }

  // A td's span property returns 1 with no colspan attribute, so the code checks
  // the attribute.
  function cellSpans(cellEl) {
    const read = (property, htmlAttribute, ariaAttribute) => {
      const declares = typeof cellEl.hasAttribute === 'function'
        ? cellEl.hasAttribute(htmlAttribute) : cellEl[property] != null;
      if (declares && cellEl[property] != null) return cellEl[property];
      return typeof cellEl.getAttribute === 'function' ? cellEl.getAttribute(ariaAttribute) : null;
    };
    return {
      colSpan: normalizeSpan(read('colSpan', 'colspan', 'aria-colspan'), 1, SPAN_LIMITS.colSpan),
      rowSpan: normalizeSpan(read('rowSpan', 'rowspan', 'aria-rowspan'), Infinity, SPAN_LIMITS.rowSpan),
    };
  }

  /**
   * Number every cell by its grid column. Native tables and grids reach it
   * through buildRows. The rule "The code for every column rule reads the grid
   * column" in docs/design.md holds the reason.
   *
   * @returns {{columnIndex: number, columnSpan: number}[][]}
   */
  function assignGridColumns(rowSpans) {
    // Per column, how many further rows a merged cell above holds it for.
    const held = [];
    return rowSpans.map((cells) => {
      let cursor = 0;
      const placed = cells.map(({ colSpan, rowSpan }) => {
        while (held[cursor] > 0) cursor += 1;
        const columnIndex = cursor;
        // Where a cell merged across reaches a column that a merged cell above
        // still holds, the column keeps the longer of the two holds.
        for (let col = cursor; col < cursor + colSpan; col++) {
          held[col] = Math.max(held[col] || 0, rowSpan);
        }
        cursor += colSpan;
        return { columnIndex, columnSpan: colSpan };
      });
      for (let col = 0; col < held.length; col++) {
        if (held[col] > 0) held[col] -= 1;
      }
      return placed;
    });
  }

  /**
   * Each row's cell elements, row by row, until the count of cells read reaches
   * `cellBudget`; the rows after that stay unread, and the last row read keeps
   * only the cells within the budget. `readCellEls` returns a row's cells as a
   * list or a live collection, which this function copies only up to the budget.
   * Every row of the own-children scope holds at least one cell, so the rows read
   * are no more than the budget. assignGridColumns places a cell from the cells
   * before it alone, so the cells read get the same grid columns as in a read of
   * every row.
   * @returns {Element[][]}
   */
  function readRowCellEls(rows, readCellEls, cellBudget = Infinity) {
    const rowCellEls = [];
    let cellsRead = 0;
    for (let r = 0; r < rows.length && cellsRead < cellBudget; r++) {
      const cellEls = Array.prototype.slice.call(readCellEls(rows[r]), 0, cellBudget - cellsRead);
      rowCellEls.push(cellEls);
      cellsRead += cellEls.length;
    }
    return rowCellEls;
  }

  /**
   * The rows of one table, built from each row's cell elements. The caller
   * reads each row's cell elements once, so the column plan and the cell
   * objects count the same row shape.
   * @returns {{isOutside?: boolean, isGrouped?: boolean, getCells(): object[]}[]}
   */
  function buildRows({ rowCellEls, rowProps }, originalsPort) {
    const plan = assignGridColumns(rowCellEls.map((cellEls) => cellEls.map(cellSpans)));
    return rowCellEls.map((cellEls, r) => Object.assign({}, rowProps[r], {
      getCells() {
        return cellEls.map((cellEl, c) => Object.assign({}, plan[r][c], DR_CELLS.makeCellObj(cellEl, originalsPort)));
      },
    }));
  }

  /**
   * The table a cell holds, or null unless the cell holds one native table or one
   * element carrying a grid or table role, and no other element or text.
   * @returns {Element|null}
   */
  function _onlyTableIn(cellEl) {
    const [only, ...others] = cellEl.children || [];
    if (!only || others.length > 0 || !DR_DETECTION.isNativeTableOrGridRole(only)) return null;
    const holdsText = Array.from(cellEl.childNodes)
      .some((node) => node.nodeType === 3 && node.nodeValue.trim() !== '');
    return holdsText ? null : only;
  }

  /**
   * The inner tables of a stacked table, in row order, each with its own rows,
   * or null when the table these rows belong to is not a stacked table.
   * docs/design.md ("A stacked table is one table") holds the rule. The check
   * of an ordinary table ends at its first row.
   * @returns {{table: Element, rows: object[]}[]|null}
   */
  function _innerTablesIn(outer, rowCellEls, opts) {
    if (rowCellEls.length < 2) return null;
    const innerTables = [];
    for (const cellEls of rowCellEls) {
      const table = cellEls.length === 1 ? _onlyTableIn(cellEls[0]) : null;
      if (!table) return null;
      innerTables.push({ table, rows: null });
    }
    let width = null;
    for (const innerTable of innerTables) {
      innerTable.rows = makeAdapter(innerTable.table, opts).getOwnRows();
      const [firstRow] = innerTable.rows;
      const cells = firstRow ? firstRow.getCells() : [];
      if (width === null) width = cells.length;
      else if (cells.length !== width || DR_DETECTION.hasHeaderRow(firstRow, cells)) return null;
      if (width < 2 || DR_DETECTION.detectionSkipsInnerTable(innerTable, outer, opts)) return null;
    }
    return innerTables;
  }

  /**
   * What the adapters share. The native-table and grid adapters supply
   * _readOwnRows(), which returns the element's own rows as
   * { rowCellEls, rowProps }; the delimited block adapter supplies getRows().
   */
  class TableAdapter {
    constructor(el, opts = {}) {
      this.el = el;
      this.opts = opts;
      this.originalsPort = opts.originalsPort || DEFAULT_ORIGINALS_PORT;
      this.styleProbe = opts.styleProbe || DEFAULT_STYLE_PROBE;
    }
    getElement() { return this.el; }
    getWatchedElement() { return this.el; }

    /** @returns {number|null} the tab width the page draws a delimited block at; null when the table gives none */
    getTabWidth() { return null; }

    /** @returns {Element[]|null} null when the element is not a stacked table */
    getInnerTables() {
      const innerTables = _innerTablesIn(this.el, this._readOwnRows().rowCellEls, this.opts);
      return innerTables && innerTables.map(({ table }) => table);
    }

    /** @returns {Element|null} the first table held alone in one of the table's own row cells */
    getFirstInnerTable() {
      for (const cellEls of this._readOwnRows().rowCellEls) {
        if (cellEls.length !== 1) continue;
        const table = _onlyTableIn(cellEls[0]);
        if (table) return table;
      }
      return null;
    }

    getOwnRows() { return buildRows(this._readOwnRows(), this.originalsPort); }

    /**
     * The table's rows: on a stacked table, every inner table's own rows in
     * order, each marked isStacked. Each inner table counts its grid columns
     * alone, so a merged cell in one never reaches into the next.
     *
     * @returns {{isOutside?: boolean, isGrouped?: boolean, isStacked?: boolean, getCells(): object[]}[]}
     */
    getRows() {
      const own = this._readOwnRows();
      const innerTables = _innerTablesIn(this.el, own.rowCellEls, this.opts);
      if (!innerTables) return buildRows(own, this.originalsPort);
      return innerTables.flatMap(({ rows }) => rows.map((row) => Object.assign(row, { isStacked: true })));
    }
  }

  class NativeTableAdapter extends TableAdapter {
    getKind() { return 'native'; }
    _readOwnRows() {
      const rows = Array.from(this.el.rows);
      return {
        rowCellEls: rows.map((row) => Array.from(row.cells)),
        rowProps: rows.map((row) => {
          const parent = parentOf(row);
          return { isOutside: !!parent && parent.tagName === 'THEAD', isGrouped: true };
        }),
      };
    }
  }

  /**
   * Whether an element carries a cell role. A cell bounds a table: a grid inside
   * a cell of another grid is a separate table, as with a native table. Every
   * walk that sorts elements between nested grids reads this one predicate.
   *
   * @returns {boolean}
   */
  function _carriesCellRole(el) {
    if (!el || typeof el.matches !== 'function') return false;
    try { return !!el.matches(GRID_CELL_SELECTOR); } catch (e) { return false; }
  }

  /**
   * The descendants of `root` matching `selector` with no cell-role ancestor
   * between them and `root`. Each ancestor is resolved once, so the work grows
   * with the tree under `root`, not with matches times depth.
   *
   * @returns {Element[]}
   */
  function _ownDescendants(root, selector) {
    if (typeof root.querySelectorAll !== 'function') return [];
    // Element → whether a cell sits between it (itself included) and `root`.
    const insideCell = new Map();
    const isInsideCell = (start) => {
      const passed = [];
      let at = start;
      let answer = false;
      while (at && at !== root) {
        if (insideCell.has(at)) { answer = insideCell.get(at); break; }
        passed.push(at);
        if (_carriesCellRole(at)) { answer = true; break; }
        at = parentOf(at);
      }
      for (const el of passed) insideCell.set(el, answer);
      return answer;
    };
    return Array.from(root.querySelectorAll(selector))
      .filter((match) => !isInsideCell(parentOf(match)));
  }

  /**
   * The first of `root`'s own descendants to match a selector, trying the
   * selectors in order; a selector whose first match is `skip` counts as no
   * match.
   *
   * @returns {Element|null}
   */
  function _firstOwnDescendant(root, selectors, skip) {
    for (const sel of selectors) {
      const found = _ownDescendants(root, sel)[0];
      if (found && found !== skip) return found;
    }
    return null;
  }

  class GridAdapter extends TableAdapter {
    constructor(el, opts = {}) {
      super(el, opts);
      this.vendorProfiles = opts.vendorProfiles || GRID_VENDOR_PROFILES;
    }
    getKind() { return 'grid'; }
    // The re-apply observer watches the scroll container, where a grid redraws
    // its rows.
    getWatchedElement() { return this._getScrollContainer(); }

    _getScrollContainer() {
      const selectors = [
        ...this.vendorProfiles.flatMap((p) => p.scrollContainerSelectors || []),
        '[role="grid"]',
      ];
      return _firstOwnDescendant(this.el, selectors) || this.el;
    }

    _getPinnedPane(scrollContainer) {
      const selectors = this.vendorProfiles.flatMap((p) => p.pinnedPaneSelectors || []);
      // A pinned pane that is the scroll container would join each row's
      // cells to themselves.
      return _firstOwnDescendant(this.el, selectors, scrollContainer);
    }

    /**
     * The <tr> selector covers a grid whose rows are bare <tr> elements with no
     * row role.
     *
     * With row groups present, the selector is chosen from rows inside a group,
     * so a stray role="row" block outside every group (a description panel)
     * cannot change the choice. The result is the container-wide match list in
     * document order, so a row's position is its literal row number.
     *
     * isOutside marks an outside row.
     *
     * A row from the children fallback on a column-first grid has no row
     * element: its entry holds el: null and cellEls.
     *
     * @returns {{el: Element|null, isOutside: boolean, isGrouped: boolean, cellEls?: Element[]}[]}
     */
    _getRowEntries(container) {
      const rowgroups = _ownDescendants(container, '[role="rowgroup"]');
      const isGrouped = rowgroups.length > 0;
      const scopes = isGrouped ? rowgroups : [container];

      for (const sel of ['[role="row"]', '.dg--virtual-row', 'tr']) {
        const rows = scopes.flatMap((scope) => _ownDescendants(scope, sel));
        if (rows.length === 0) continue;
        const inGroup = new Set(rows);
        const matches = isGrouped ? _ownDescendants(container, sel) : rows;
        return matches.map((el) => ({ el, isOutside: !inGroup.has(el), isGrouped }));
      }
      // With no row group, scopes[0] is the container. Row groups that hold no
      // row elements are non-conforming markup, and only the first group's
      // children count.
      return this._childRowEntries(Array.from(scopes[0].children || []), false);
    }

    /**
     * Rows from an element's children: the full scope's fallback when no row
     * selector matches, and the whole of the own-children scope. On a
     * column-first grid each child is a column, and the columns with the most
     * common item count alone are read, so every row holds one cell per column.
     * On a row-first grid `isRepeatedOnly` keeps the children with the most
     * common child count, the rows the geometry probe measures. With a
     * `cellBudget`, a column-first grid turns no more rows than the budget
     * reaches, so a column of many items is read no further than the budget.
     *
     * @returns {{el: Element|null, isOutside: boolean, isGrouped: boolean, cellEls?: Element[]}[]}
     */
    _childRowEntries(children, isRepeatedOnly, cellBudget = Infinity) {
      if (!isColumnFirst(children, this.styleProbe)) {
        const rowEls = isRepeatedOnly ? childCountCandidates(children).candidates : children;
        return rowEls.map((el) => ({ el, isOutside: false, isGrouped: false }));
      }
      const { modalChildCount, candidates: columns } = childCountCandidates(children);
      const rowCount = Math.min(modalChildCount, Math.ceil(cellBudget / columns.length));
      const rows = [];
      for (let r = 0; r < rowCount; r++) {
        rows.push({ el: null, isOutside: false, isGrouped: false, cellEls: columns.map((column) => column.children[r]) });
      }
      return rows;
    }

    _getCellEls(rowEl) {
      for (const sel of [GRID_CELL_SELECTOR, '.dg--cell']) {
        const cells = _ownDescendants(rowEl, sel);
        if (cells.length > 0) return cells;
      }
      return Array.from(rowEl.children || []);
    }

    _getRowKey(rowEl, domIndex) {
      const { row, index } = rowEl.dataset || {};
      return row ?? index ?? String(domIndex);
    }

    /**
     * The grid's rows, read in one of two scopes. Both turn a column-first grid.
     *
     * 'full', the scope every table action reads: rows by role, vendor class,
     * or <tr> anywhere beneath the element, inside its scroll container, with a
     * pinned pane's cells joined to each row. It reads every row and takes no
     * cell budget. This scope alone joins the rows of a stacked table.
     *
     * 'ownChildren', the scope the geometry probe reads: the element's own
     * repeated children as rows and their children as cells, among the first
     * `cellBudget` children, stopping at `cellBudget` cells (see
     * readRowCellEls). The probe tests elements around a right-click, marked or
     * not, often a layout wrapper; a row found anywhere beneath a wrapper belongs
     * to a table inside it, so under the full scope the wrapper would pass on
     * that table's numbers and register over the same cells.
     *
     * @returns {{isOutside?: boolean, isGrouped?: boolean, isStacked?: boolean, getCells(): object[]}[]}
     */
    getRows({ scope = 'full', cellBudget } = {}) {
      if (scope === 'full') return super.getRows();
      if (scope !== 'ownChildren') throw new Error(`GridAdapter: unknown row scope "${scope}"`);
      const children = Array.prototype.slice.call(this.el.children || [], 0, cellBudget);
      const entries = this._childRowEntries(children, true, cellBudget);
      const readCellEls = ({ el: rowEl, cellEls }) => cellEls || rowEl.children;
      const own = this._ownRowsOf(entries, readRowCellEls(entries, readCellEls, cellBudget));
      return buildRows(own, this.originalsPort);
    }

    _ownRowsOf(entries, rowCellEls) {
      return { rowCellEls, rowProps: entries.map(({ isOutside, isGrouped }) => ({ isOutside, isGrouped })) };
    }

    _readOwnRows() {
      const scrollContainer = this._getScrollContainer();
      const pinnedPane = this._getPinnedPane(scrollContainer);
      // The rows of a column-first pinned pane have no row element to join.
      const pinnedRows = pinnedPane
        ? this._getRowEntries(pinnedPane).map((entry) => entry.el).filter(Boolean) : [];
      const pinnedByKey = new Map(pinnedRows.map((pr, idx) => [this._getRowKey(pr, idx), pr]));
      const entries = this._getRowEntries(scrollContainer);
      // A row read from a column-first grid has no row element, so it takes no
      // pinned cells.
      const rowCellEls = entries.map(({ el: rowEl, cellEls }, idx) => {
        if (cellEls) return cellEls;
        const pinnedRowEl = pinnedByKey.get(this._getRowKey(rowEl, idx)) || pinnedRows[idx];
        const pinned = pinnedRowEl ? this._getCellEls(pinnedRowEl) : [];
        return pinned.concat(this._getCellEls(rowEl));
      });
      return this._ownRowsOf(entries, rowCellEls);
    }
  }

  /**
   * Whether `el` can be a delimited block: a <pre> element that carries no grid
   * or table role. The text it holds determines whether it is one.
   * @returns {boolean}
   */
  function isPreformattedText(el) {
    return el.tagName === 'PRE' && !DR_DETECTION.carriesGridRole(el);
  }

  /**
   * A delimited block's fields as cells. No field has an element of its own, so
   * every cell object carries the block as `el`, and its place in the block's
   * text comes through its layout. A write through any field's cell object goes
   * to the block's one record.
   */
  class DelimitedBlockAdapter extends TableAdapter {
    getKind() { return 'delimited'; }
    getInnerTables() { return null; }
    getFirstInnerTable() { return null; }

    // Read on the element around the first tab, because a page can set tab-size
    // on a <code> element inside the block. The browser reports a tab width set
    // as a length with its unit ("32px"), which gives no count of characters.
    getTabWidth() {
      const tabPiece = DR_CELLS.collectTextPieces(this.el).find((piece) => piece.nodeValue.includes('\t'));
      const tabSize = tabPiece && this.styleProbe.getComputedStyle(parentOf(tabPiece))?.tabSize;
      return /^[\d.]+$/.test(tabSize) ? Number(tabSize) : null;
    }

    /**
     * One row per row of the text, none when the text is not delimited text.
     * The rows come from the block's text at the call, so a caller that restores
     * the block reads them again.
     *
     * @returns {{getCells(): object[]}[]}
     */
    getRows() {
      const block = DR_CELLS.makeCellObj(this.el, this.originalsPort, true);
      const text = block.getText();
      const read = DR_DELIMITED.readDelimitedText(text);
      if (!read) return [];
      const { delimiter } = read;
      const layouts = onFirstCall(() => DR_CELLS.makeFieldLayouts(block.getPieceLayout(text)));
      const displayed = onFirstCall(() => {
        const shown = block.getDisplayedText();
        return { shown, shownRead: DR_DELIMITED.readDelimitedText(shown, delimiter) };
      });
      const layoutOf = (field) => layouts()(field.start, field.end);
      const makeFieldCell = (field, r, c) => ({
        el: this.el,
        isHeaderCell: false,
        columnIndex: c,
        columnSpan: 1,
        delimited: { delimiter, isQuoted: field.isQuoted },
        getText: () => text.slice(field.start, field.end),
        // null when the text the block shows no longer holds the field.
        getDisplayedText: () => {
          const { shown, shownRead } = displayed();
          const shownField = shownRead?.rows[r]?.[c];
          return shownField ? shown.slice(shownField.start, shownField.end) : null;
        },
        getPieceLayout: () => layoutOf(field),
        getRect: () => {
          const layout = layoutOf(field);
          return layout && DR_CELLS.fieldRect(layout);
        },
        applyPatches: (patches) => block.applyPatches(patches, { value: text }),
      });
      return read.rows.map((fields, r) => ({
        getCells: () => fields.map((field, c) => makeFieldCell(field, r, c)),
      }));
    }
  }

  // `read`, run on the first call alone; every call returns its result, which is
  // never null.
  function onFirstCall(read) {
    let result = null;
    return () => (result ??= read());
  }

  /**
   * A NativeTableAdapter for a <table> element, a DelimitedBlockAdapter for a
   * <pre> element with no grid or table role, a GridAdapter otherwise. Plain
   * objects with a `rows` property and no tag name (test stubs) count as native
   * tables.
   */
  function makeAdapter(el, opts = {}) {
    if (el.tagName === 'TABLE' || (el.tagName === undefined && el.rows)) {
      return new NativeTableAdapter(el, opts);
    }
    if (isPreformattedText(el)) return new DelimitedBlockAdapter(el, opts);
    return new GridAdapter(el, opts);
  }

  return {
    parentOf,
    walkUp,
    DEFAULT_STYLE_PROBE,
    childCountCandidates,
    isColumnFirst,
    GRID_VENDOR_PROFILES,
    SPAN_LIMITS,
    _carriesCellRole,
    GridAdapter,
    isPreformattedText,
    makeAdapter,

    // Only the tests read these names.
    GRID_CELL_SELECTOR,
    NativeTableAdapter,
  };
})();
