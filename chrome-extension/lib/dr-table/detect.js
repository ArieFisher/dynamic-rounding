// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The detection layer of the lib/dr-table package. Detection reads the page
 * and returns findings. It builds no table pillbox and keeps no registry:
 * "is this element registered" is the injected opts.isRegistered check. The
 * controller (content.js) checks the registry in DR_MODEL and, for a result
 * whose outcome is 'selected', or whose isNew is true once it passes the
 * data test, registers the table and builds the table pillbox.
 *
 * The style probe is the port for every computed style and box read, so
 * detection runs in a plain Node context with no browser globals. `document`
 * comes in as opts.doc, or is the global `document` where opts.doc is absent.
 * opts.isArtifact, when the caller supplies it, replaces isAccessibilityArtifact
 * as the artifact check.
 */

const GRID_ARIA_SELECTOR = '[role="grid"], [role="table"]';

// A node with no `matches`, such as the document, carries no role.
function carriesGridRole(el) {
  return typeof el.matches === 'function' && el.matches(GRID_ARIA_SELECTOR);
}

// Node.ELEMENT_NODE, which the DOM fixes at 1. A literal, because a plain Node
// context holds no `Node` global.
const DR_TABLE_ELEMENT_NODE = 1;

// The cap of a walk from an element up to the document root: none. The page's
// depth bounds the walk, one step per ancestor, so it ends on every page. A
// count cap would change results rather than bound work: a table more than
// that many levels under an aria-hidden ancestor, such as a page root hidden
// behind a dialog, would stop counting as an accessibility artifact and would
// register, and a right-click that many levels inside a table would miss it.
// Documents point to this comment.
const WALK_TO_ROOT = Infinity;

// Every "simplify" switch in the settings contract, on, so a table passes the
// data test whatever its own switches hold, and a new switch reaches the test
// with no edit here. The read runs at load, so a missing DR_DEFAULTS fails
// before any function here runs.
const DETECTION_OPTIONS = Object.freeze(Object.fromEntries(
  Object.keys(DR_DEFAULTS).filter((key) => key.startsWith('simplify')).map((key) => [key, true])));

function _artifactCheck(opts) {
  return opts.isArtifact || isAccessibilityArtifact;
}

function _styleProbeOf(opts) {
  return opts.styleProbe || DEFAULT_STYLE_PROBE;
}

function _registeredCheck(opts) {
  return opts.isRegistered || (() => false);
}

/**
 * The geometry probe: does `el` look like a grid built from generic elements?
 * The layout step passes when the element or every sampled row has a grid or
 * flex layout. An accessibility artifact fails before the first layout read.
 * The direction reader reads boxes, in the row read and again in
 * firstCellsAlign, which reads row and cell boxes when first-cell widths
 * differ.
 *
 * A <pre> element holds a table as text, so the probe leaves it to the
 * delimited block adapter.
 *
 * The probe reads at most as many children as the data test's cell budget;
 * every step, the repetition share included, reads only those children.
 *
 * @returns {boolean}
 */
function looksLikeGrid(el, opts = {}) {
  if (!el || typeof el.children === 'undefined' || isPreformattedText(el)) return false;
  const styleProbe = _styleProbeOf(opts);
  const cellBudget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const children = Array.prototype.slice.call(el.children, 0, cellBudget);
  if (children.length < DR_DETECTION_SETTINGS.gridMinChildren) return false;
  const { modalFreq, candidates: candidateRows } = childCountCandidates(children);
  if (modalFreq < children.length * DR_DETECTION_SETTINGS.gridRepetitionShare) return false;
  if (_artifactCheck(opts)(el, opts)) return false;
  if (!hasGridDisplay(el, styleProbe)) {
    const sample = candidateRows.slice(0, DR_DETECTION_SETTINGS.gridSampleSize);
    if (!sample.every((row) => hasGridDisplay(row, styleProbe))) return false;
  }
  const rows = new GridAdapter(el, opts).getRows({ scope: 'ownChildren', cellBudget });
  if (!holdsRoundableCell(rows) || matchesExcludeRule(rows)) return false;
  return carriesGridMark(el, opts.vendorProfiles || GRID_VENDOR_PROFILES)
    || firstCellsAlign(children, candidateRows, styleProbe);
}

// Whether an element's own display is one of the grid layouts the detection
// settings list.
function hasGridDisplay(el, styleProbe) {
  return DR_DETECTION_SETTINGS.gridDisplayValues.includes(
    styleProbe.getComputedStyle(el)?.display || '');
}

/**
 * Whether the page marks `el` as a grid: role="grid", role="table", or a
 * vendor classToken. A marked element skips the alignment step.
 * @returns {boolean}
 */
function carriesGridMark(el, vendorProfiles) {
  if (carriesGridRole(el)) return true;
  const elClass = (el.className && typeof el.className === 'string') ? el.className : '';
  return vendorProfiles.some(profile => elClass.includes(profile.classToken));
}

/**
 * Whether the first cells of the candidates line up: widths on a row-first
 * grid (column A), heights on a column-first grid (the first row). A row-first
 * grid whose first cells differ in width also passes when its rows share the
 * same left and right edges and each row's last cell sits to the right of its
 * first. With fewer than two measurable first cells the answer is true.
 * @returns {boolean}
 */
function firstCellsAlign(children, candidateRows, styleProbe) {
  const sample = candidateRows.slice(0, DR_DETECTION_SETTINGS.gridSampleSize);
  const columnFirst = isColumnFirst(children, styleProbe);
  const extentOf = columnFirst
    ? (cell) => { const box = styleProbe.getBox(cell); return box ? box.height : -1; }
    : (cell) => styleProbe.getOffsetWidth(cell);
  const extents = sample.map(row => row.children[0] ? extentOf(row.children[0]) : -1)
                        .filter(extent => extent > 0);
  if (extents.length < 2 || mostMatchFirst(extents)) return true;
  return !columnFirst && rowEdgesAlign(sample, styleProbe);
}

function mostMatchFirst(values) {
  const matchCount = values.filter(value => value === values[0]).length;
  return matchCount / values.length >= DR_DETECTION_SETTINGS.gridAlignmentAgreement;
}

/**
 * Whether the sampled rows of a row-first grid share the same left and right
 * edges and each row's last cell sits to the right of its first. A style probe
 * that reads no boxes gives no match.
 * @returns {boolean}
 */
function rowEdgesAlign(sample, styleProbe) {
  if (typeof styleProbe.getBox !== 'function') return false;
  const edges = [];
  for (const row of sample) {
    const rowBox = styleProbe.getBox(row);
    const firstBox = styleProbe.getBox(row.children[0]);
    const lastBox = styleProbe.getBox(row.children[row.children.length - 1]);
    if (!rowBox || !firstBox || !lastBox || !(lastBox.left > firstBox.left)) return false;
    edges.push(`${rowBox.left} ${rowBox.left + rowBox.width}`);
  }
  return mostMatchFirst(edges);
}

/**
 * Find the table the element `el` was right-clicked inside: the nearest table
 * of any kind around it. One walk goes up from `el` and ends at the first
 * element for which opts.isRegistered returns true, or at the first native
 * table, delimited block, or chain root whose nest the nomination step selects
 * an element in. No other path finds a delimited block, so one registers on a
 * right-click alone.
 * The step applies the configured nesting depth to the whole nest, so the
 * selected element can sit outside the clicked element's ancestors: a click
 * in a vendor grid's row-number gutter resolves the scrolling pane beside it.
 *
 * The walk passes over a nest the step selects nothing in and goes on to the
 * table around it: a native table that is an accessibility artifact or fails
 * the data test, a grid nest whose outcome is 'empty', 'excluded', or
 * 'crowded', and a nest that holds a registered element off the walk's path,
 * as after a click in a sibling pane of a registered scrolling pane. When the
 * walk ends with no table, the result comes from the geometry probe, through
 * outermostGridAbove, and only when that element passes the data test, so a
 * right-click, the menu toggle, and the menu toggle with sidebar act only on a
 * data table.
 *
 * `isNew` is true when the caller still has to register the element and build
 * its table pillbox. Without opts.isRegistered every result holds isNew:
 * true.
 * Returns null if nothing matches.
 *
 * @returns {{handle: Element, isNew: boolean}|null}
 */
function findTargetTable(el, opts = {}) {
  if (!el) return null;
  const isRegistered = _registeredCheck(opts);
  const docBody = _documentBody(opts);
  let found = null;
  walkUp(el, WALK_TO_ROOT, (node) => node === docBody, (node) => {
    found = _targetAt(node, isRegistered, opts);
    return found !== null;
  });
  if (found) return found;
  const outermost = outermostGridAbove(el, docBody, opts);
  if (!outermost || !isDataTable(outermost, opts)) return null;
  return { handle: outermost, isNew: !isRegistered(outermost) };
}

// The right-click target at one step of findTargetTable's walk, or null.
function _targetAt(node, isRegistered, opts) {
  if (isRegistered(node)) return { handle: node, isNew: false };
  if (!_isNestRoot(node, opts)) return null;
  const { selected } = nominateTable(node, opts);
  return selected ? { handle: selected, isNew: true } : null;
}

// A native table or a <pre> element is the one element of its nest: no
// nesting depth applies to it.
function _isNestOfOne(el) {
  return el.tagName === 'TABLE' || isPreformattedText(el);
}

// The root of the nest `table` sits in: a nest of one's own element, else the
// chain root of its nest, or the table itself when it sits in no nest, as an
// unmarked grid does.
function nestRootOf(table, opts = {}) {
  return _isNestOfOne(table) ? table : (chainRootOf(table, opts) || table);
}

// The element the nomination step runs from for one table: its nest's root,
// or, for an inner table of a stacked table, the root of the stacked table's.
function nominationRootOf(table, opts = {}) {
  const chainRoot = nestRootOf(table, opts);
  const cell = parentOf(chainRoot);
  // A cell of a stacked table holds one element, so this spares the read of
  // the table around any other chain root.
  if (!cell || !cell.children || cell.children.length !== 1) return chainRoot;
  const around = nearestTableFrom(cell);
  if (!around || !(innerTablesOf(around, opts) || []).includes(chainRoot)) return chainRoot;
  return nestRootOf(around, opts);
}

/**
 * The inner tables of `el`, or null when `el` is not a stacked table.
 *
 * Every inner table asks this about the table around it, and each answer reads
 * the whole stacked table. _withInnerTableReads gives one operation's opts a
 * Map that holds each answer, so the operation reads a stacked table once. The
 * page must not change while the Map is in use.
 * @returns {Element[]|null}
 */
function innerTablesOf(el, opts = {}) {
  // Most tables hold no table, so this spares the read of every row.
  if (!el.querySelector?.(`table, ${GRID_ARIA_SELECTOR}`)) return null;
  const reads = opts.innerTableReads || new Map();
  if (!reads.has(el)) reads.set(el, makeAdapter(el, opts).getInnerTables());
  return reads.get(el);
}

function _withInnerTableReads(opts) {
  return Object.assign({}, opts, { innerTableReads: new Map() });
}

/**
 * Run the nomination step for one table, from its nomination root. Returns
 * nominateNest's result, whose chainRoot is that root.
 */
function nominateTable(table, callerOpts = {}) {
  const opts = _withInnerTableReads(callerOpts);
  return nominateNest(nominationRootOf(table, opts), opts);
}

// The nearest native table or element carrying a grid or table role, from
// `start` itself upward, or null.
function nearestTableFrom(start) {
  return walkUp(start, WALK_TO_ROOT, null, isNativeTableOrGridRole);
}

// The nearest element for which `matches` returns true in the nest around
// `el`, or null. A grid registers one element of its nest, so the walk goes on
// from the table around `el` to the cell that holds the nest.
function findInNestAround(el, matches) {
  return walkUp(nearestTableFrom(parentOf(el)), WALK_TO_ROOT,
    (node) => node.tagName === 'TD' || node.tagName === 'TH' || _carriesCellRole(node), matches);
}

// A native table or an element carrying a grid or table role.
function isNativeTableOrGridRole(el) {
  return String(el.tagName).toLowerCase() === 'table' || carriesGridRole(el);
}

// A native table, a <pre> element, or a chain root.
function _isNestRoot(node, opts) {
  if (_isNestOfOne(node)) return true;
  return _isQualifyingElement(node, _artifactCheck(opts), opts) && chainRootOf(node, opts, true) === node;
}

function _documentBody(opts) {
  const doc = opts.doc || (typeof document !== 'undefined' ? document : null);
  return doc && doc.body;
}

/**
 * The outermost element in an unbroken run of looksLikeGrid matches above
 * `el`, or null. The walk ends at the first non-match above a match.
 * @returns {Element|null}
 */
function outermostGridAbove(el, docBody, opts) {
  let outermost = null;
  walkUp(parentOf(el), DR_DETECTION_SETTINGS.gridWalkDepthCap, (node) => node === docBody, (node) => {
    if (node.nodeType !== DR_TABLE_ELEMENT_NODE) return false;
    if (looksLikeGrid(node, opts)) {
      outermost = node;
      return false;
    }
    return outermost !== null;
  });
  return outermost;
}

const POSITIONED_VALUES = new Set(['relative', 'absolute', 'fixed', 'sticky']);

/**
 * The nearest positioned ancestor of `el`, or `el` itself when it is
 * positioned; null when none is below the node `stopAt` names.
 *
 * @returns {Element|null}
 */
function _nearestPositionedAncestor(el, styleProbe, stopAt) {
  return walkUp(el, WALK_TO_ROOT, stopAt, (node) => {
    if (typeof node.getAttribute !== 'function') return false;
    const style = styleProbe.getComputedStyle(node);
    return !!(style && POSITIONED_VALUES.has(style.position));
  });
}

/**
 * Whether an element, a native table or a grid, is an accessibility artifact:
 * a copy for one audience. True when the element or an ancestor carries
 * aria-hidden="true", which hides it from screen readers, or when the element,
 * or its nearest positioned ancestor, sits off-screen, which leaves it to
 * screen readers alone. With `stopAt`, the read covers only the ancestors below
 * the first node for which it returns true.
 *
 * @returns {boolean}
 */
function isAccessibilityArtifact(el, opts = {}, stopAt = null) {
  if (!el || typeof el.getAttribute !== 'function') return false;
  if (carriesHiddenMark(el, stopAt)) return true;
  const styleProbe = _styleProbeOf(opts);
  return sitsOffscreen(_nearestPositionedAncestor(el, styleProbe, stopAt) || el, styleProbe);
}

/**
 * Whether `el` or an ancestor carries aria-hidden="true". `stopAt` is the one
 * isAccessibilityArtifact takes.
 * @returns {boolean}
 */
function carriesHiddenMark(el, stopAt = null) {
  return walkUp(el, WALK_TO_ROOT, stopAt,
    (node) => typeof node.getAttribute === 'function' && node.getAttribute('aria-hidden') === 'true') !== null;
}

/**
 * Whether `el` sits off-screen. The caller passes an element's nearest
 * positioned ancestor, or the element itself when none is positioned.
 * @returns {boolean}
 */
function sitsOffscreen(el, styleProbe) {
  const computed = styleProbe.getComputedStyle(el);
  const left = parseFloat(computed && computed.left);
  return !isNaN(left) && left <= DR_DETECTION_SETTINGS.offscreenLeftPx;
}

/**
 * Whether the rows hold a cell the extension can round. The data test reads
 * the rows the rounding pass reads; the geometry probe reads the grid
 * adapter's own-children scope (see GridAdapter.getRows). classifyTableCell
 * is the function the rounding pass calls for every cell.
 *
 * The walk spends one budget of DR_DETECTION_SETTINGS.dataTestCellBudget cell
 * reads across every row, and an empty cell counts as a read. The walk holds
 * each ambiguous date for the column post-pass, which reads the dates within
 * the budget alone. Each cell object in `rows` carries its grid column
 * (columnIndex).
 *
 * @returns {boolean}
 */
function holdsRoundableCell(rows) {
  const ambiguousCells = [];
  let cellsRead = 0;
  walk:
  for (let i = 0; i < rows.length; i++) {
    for (const cellObj of rows[i].getCells()) {
      if (cellsRead >= DR_DETECTION_SETTINGS.dataTestCellBudget) break walk;
      cellsRead++;
      const { classification, columnIndex } = classifyTableCell(cellObj, i, DETECTION_OPTIONS, null);
      if (isAmbiguousDateClassification(classification)) ambiguousCells.push({ classification, columnIndex });
      else if (classification.stretches.length > 0) return true;
    }
  }
  return resolveAmbiguousDates(ambiguousCells).some((classifiedCell) => classifiedCell.classification.stretches.length > 0);
}

// The widest row's cell count, 0 with no rows.
function widestRowLength(cellRows) {
  return cellRows.reduce((widest, cells) => Math.max(widest, cells.length), 0);
}

const CALENDAR_COLUMNS = 7;
// A title row, a weekday row, and six weeks: the most rows a month needs. The
// cap also bounds the rule's read to a few dozen cells on any table.
const CALENDAR_MAX_ROWS = 8;
// Two weeks of consecutive days, so a short run of small numbers in a
// seven-column data table does not read as a calendar.
const CALENDAR_MIN_DAYS = 14;
const DAY_NUMBER_CELL = /^\s*(\d{1,2})\s*$/;

/**
 * Whether the rows form a month calendar, such as a date picker: seven
 * columns, at most CALENDAR_MAX_ROWS rows, and cells whose whole text is a
 * day number that runs up by one in reading order, back to 1 after day 28 or
 * later, for at least CALENDAR_MIN_DAYS days. A blank cell or a cell holding
 * other text, such as a weekday or the month's title, is skipped. A cell that
 * holds a day number and more, such as a fare calendar's price, is skipped
 * too, so a fare calendar whose day cells hold prices is no calendar here.
 * @returns {boolean}
 * Documents point to this comment.
 */
function isCalendarShape(rows) {
  if (rows.length > CALENDAR_MAX_ROWS) return false;
  const cellRows = rows.map((row) => row.getCells());
  if (widestRowLength(cellRows) !== CALENDAR_COLUMNS) return false;
  let previous = null;
  let days = 0;
  for (const cells of cellRows) {
    for (const cellObj of cells) {
      const match = DAY_NUMBER_CELL.exec(cellObj.getText());
      if (!match) continue;
      const day = Number(match[1]);
      const followsPrevious = previous === null || day === previous + 1 || (day === 1 && previous >= 28);
      if (!isDay(match[1]) || !followsPrevious) return false;
      previous = day;
      days++;
    }
  }
  return days >= CALENDAR_MIN_DAYS;
}

// The exclude rules: shapes that hold values the extension can round but that
// are not data tables. Each one reads the rows and returns true on a match.
const EXCLUDE_RULES = [isCalendarShape];

function matchesExcludeRule(rows) {
  return EXCLUDE_RULES.some((rule) => rule(rows));
}

/**
 * Whether detection leaves out an inner table of `outer` for a reason of the
 * inner table's own: it is an accessibility artifact, or its own rows match an
 * exclude rule. Marks on `outer` or above it do not count: a page that hides
 * its main content while a modal is open would otherwise end every stacked
 * table under it.
 * @returns {boolean}
 */
function detectionSkipsInnerTable({ table, rows }, outer, opts) {
  return _artifactCheck(opts)(table, opts, (node) => node === outer) || matchesExcludeRule(rows);
}

/**
 * The data test's result for `table`: 'data' when it has at least two rows,
 * a row with two or more cells, and a cell the extension can round, and
 * matches no exclude rule; 'excluded' when it passes all of that but matches
 * an exclude rule; 'none' otherwise. nominateNest reads 'excluded' for its
 * 'excluded' outcome, which ends a pending table.
 *
 * @returns {'data'|'excluded'|'none'}
 */
function readDataTest(table, opts = {}) {
  const rows = makeAdapter(table, opts).getRows();
  if (rows.length < 2) return 'none';
  if (!rows.some((row) => row.getCells().length >= 2)) return 'none';
  if (!holdsRoundableCell(rows)) return 'none';
  return matchesExcludeRule(rows) ? 'excluded' : 'data';
}

/**
 * The data test (see readDataTest).
 * @returns {boolean}
 */
function isDataTable(table, opts = {}) {
  return readDataTest(table, opts) === 'data';
}

/**
 * Read one table's shape fingerprint through the adapter: the column count
 * (the widest row's cell count) and, where the table has a header row, that
 * row's cell texts. isStacked holds whether the table is a stacked table: a
 * stacked table can gain a row that ends it and keep its column count.
 *
 * The row count stays out: a virtualized grid creates and destroys rows on
 * every scroll, so with a row count the controller would read a scroll as a
 * shape change. For the same reason a grid that groups nothing has no header
 * texts (see _hasHeaderRow): its first row is a data row that a scroll
 * redraws.
 *
 * opts.originalText, when the caller supplies it, reads a cell's text from
 * the originals and returns undefined for a cell with none. A fingerprint
 * read through it stays the same while the extension simplifies the table's
 * header cells, so the extension's writes do not read as a page change.
 *
 * @returns {{columnCount: number, headerTexts: string[]|null, isStacked: boolean}}
 * Documents point to this comment.
 */
function readTableFingerprint(el, opts = {}) {
  const rows = makeAdapter(el, opts).getRows();
  const cellRows = rows.map((row) => row.getCells());
  const columnCount = widestRowLength(cellRows);
  const headerTexts = rows.length > 0 && _hasHeaderRow(rows[0], cellRows[0])
    ? cellRows[0].map((cellObj) => _fingerprintCellText(cellObj, opts))
    : null;
  return { columnCount, headerTexts, isStacked: rows.length > 0 && rows[0].isStacked === true };
}

/**
 * Whether the first row the adapter returns is a header row.
 * @returns {boolean}
 */
function _hasHeaderRow(firstRow, firstRowCells) {
  if (firstRow.isOutside === true) return true;
  // readTableFingerprint's comment holds the reason for this test.
  if (firstRow.isGrouped !== true) return false;
  return firstRowCells.length > 0 && firstRowCells.every((cellObj) => cellObj.isHeaderCell);
}

/**
 * One header cell's text for the fingerprint: its text from the originals
 * where opts.originalText returns one, the cell's current text otherwise.
 *
 * @returns {string}
 */
function _fingerprintCellText(cellObj, opts) {
  if (typeof opts.originalText === 'function') {
    const stored = opts.originalText(cellObj.el);
    if (stored !== undefined) return stored;
  }
  return cellObj.getText();
}

/**
 * Whether two shape fingerprints describe the same shape: the same column
 * count, both or neither a stacked table, and the same header texts element by
 * element, each compared on its letters and digits alone.
 *
 * A missing fingerprint gives false.
 *
 * @returns {boolean}
 */
function sameTableFingerprint(a, b) {
  if (!a || !b) return false;
  if (a.columnCount !== b.columnCount || a.isStacked !== b.isStacked) return false;
  const left = a.headerTexts;
  const right = b.headerTexts;
  // Two fingerprints with no header texts match here: the comparison above
  // covers their other fields.
  // Header texts on one side only mean the table gained or lost its header row.
  if (left === null || right === null) return left === right;
  return left.length === right.length
    && left.every((text, i) => text === right[i]
      || _headerTextLettersAndDigits(text) === _headerTextLettersAndDigits(right[i]));
}

/**
 * A header text reduced to its letters and digits, in any script. A header
 * text that gains, changes, or loses a sort mark or other symbol has the same
 * letters and digits, so it reads as the same header text.
 *
 * @returns {string}
 */
function _headerTextLettersAndDigits(text) {
  return text.replace(/[^\p{L}\p{Nd}]/gu, '');
}

/**
 * The three guards of a qualifying element: it is not a native table, it is
 * not an accessibility artifact, and every native table it holds is an
 * accessibility artifact (the scan runs each of the others as a nest of one).
 * A stacked table passes the last guard whatever its inner tables are, because
 * they register with it.
 *
 * @returns {boolean}
 */
function _passesQualifyingGuards(el, isArtifact, opts) {
  if (el.tagName === 'TABLE' || isArtifact(el, opts)) return false;
  return _nativeTablesIn(el).every((t) => isArtifact(t, opts)) || innerTablesOf(el, opts) !== null;
}

function _isQualifyingElement(el, isArtifact, opts) {
  return carriesGridRole(el) && _passesQualifyingGuards(el, isArtifact, opts);
}

function _qualifyingDescendants(root, isArtifact, opts) {
  return Array.from(root.querySelectorAll?.(GRID_ARIA_SELECTOR) || [])
    .filter((el) => _passesQualifyingGuards(el, isArtifact, opts));
}

/**
 * The count of qualifying ancestors from `el` up to and including `chainRoot`
 * (the chain root sits at depth 0). Returns -1 when the walk meets a
 * cell-role ancestor before `chainRoot` (`el` then belongs to a nest of its
 * own) or climbs DR_DETECTION_SETTINGS.gridWalkDepthCap levels without
 * reaching it, so the caller drops the element rather than counting it at a
 * wrong depth.
 *
 * @returns {number}
 */
function _depthInChain(el, chainRoot, isArtifact, opts) {
  if (el === chainRoot) return 0;
  let count = 0;
  const reached = walkUp(parentOf(el), DR_DETECTION_SETTINGS.gridWalkDepthCap,
    (node) => node !== chainRoot && _carriesCellRole(node), (node) => {
      if (node === chainRoot) return true;
      if (_isQualifyingElement(node, isArtifact, opts)) count++;
      return false;
    });
  return reached ? count + 1 : -1;
}

/**
 * Apply the configured nesting depth to one containment chain and return the
 * element to register, or null.
 *
 * `byDepth` maps a nesting depth to the chain's elements at that depth — the
 * nest's elements that passed the data test, and those alone. Two edge rules
 * complete the selection:
 *   - The function clamps a configured depth past the chain to the chain's
 *     deepest depth.
 *   - When a depth does not hold exactly one element, the function moves
 *     outward to the nearest shallower depth holding exactly one.
 * When no depth from the clamped one outward holds exactly one element, the
 * function returns null and the nest registers nothing.
 *
 * @returns {Element|null}
 */
function _selectAtNestingDepth(byDepth, configuredDepth) {
  const deepest = Math.max(...byDepth.keys());
  for (let depth = Math.min(configuredDepth, deepest); depth >= 0; depth--) {
    const atDepth = byDepth.get(depth) || [];
    if (atDepth.length === 1) return atDepth[0];
  }
  return null;
}

/**
 * The chain root of the nest `el` sits in: the outermost qualifying element at
 * or above `el` that no cell separates from the nearest one, or null when no
 * qualifying element sits within DR_DETECTION_SETTINGS.gridWalkDepthCap
 * levels of `el`.
 *
 * The nearest qualifying element is found walking across cells, so a click in
 * a cell reaches the grid holding it. The walk up to the outermost one stops
 * at the first cell-role ancestor and continues past a plain wrapper, because
 * a page may put a plain wrapper between two qualifying elements of one nest.
 *
 * A caller that already holds `el` as a qualifying element passes
 * `isQualifying` true, which skips the walk to the nearest one.
 *
 * @returns {Element|null}
 */
function chainRootOf(el, opts = {}, isQualifying = false) {
  if (!el) return null;
  const isArtifact = _artifactCheck(opts);
  const docBody = _documentBody(opts);
  const cap = DR_DETECTION_SETTINGS.gridWalkDepthCap;
  const qualifies = (node) => _isQualifyingElement(node, isArtifact, opts);
  const nearest = isQualifying ? el : walkUp(el, cap, (node) => node === docBody, qualifies);
  let chainRoot = nearest;
  if (nearest) {
    walkUp(parentOf(nearest), cap, (node) => node === docBody || _carriesCellRole(node), (node) => {
      if (qualifies(node)) chainRoot = node;
      return false;
    });
  }
  return chainRoot;
}

/**
 * Run the nomination step on the nest under `chainRoot` and return the
 * outcome. _selectAtNestingDepth applies the configured nesting depth to the
 * nest's containment chain.
 *
 * The outcome holds the reason for the result, so the caller can tell a nest
 * worth watching from one worth leaving:
 *   - 'selected'   — `selected` holds the element to register.
 *   - 'empty'      — no element of the nest passes the data test. This is the
 *                    pending-table case: the nest's rows may arrive later.
 *   - 'excluded'   — no element of the nest passes the data test, and one
 *                    matches an exclude rule, so a pending table for it ends:
 *                    a date picker redraws on every month the user steps to,
 *                    and each re-test would match the rule again.
 *   - 'crowded'    — some element of the nest passes the data test, but no
 *                    depth from the configured one outward holds exactly
 *                    one, so the nest registers nothing (the product
 *                    decision in issue #373).
 *   - 'artifact'   — the chain root is an accessibility artifact, so the nest
 *                    registers nothing and a pending table for it ends.
 *   - 'registered' — the nest already holds an element for which
 *                    opts.isRegistered returns true, so the nest registers
 *                    nothing: a second registration would put a second table
 *                    pillbox on one table.
 *
 * opts.nestingDepth, when the caller supplies it, replaces
 * DR_DETECTION_SETTINGS.nestingDepth. Zero is a legal depth, so the override
 * test is a nullish check.
 *
 * @returns {{chainRoot: Element, selected: Element|null, outcome: string}}
 */
function nominateNest(chainRoot, opts = {}) {
  const isArtifact = _artifactCheck(opts);
  const isRegistered = _registeredCheck(opts);
  const configuredDepth = opts.nestingDepth ?? DR_DETECTION_SETTINGS.nestingDepth;

  if (isArtifact(chainRoot, opts)) {
    return { chainRoot, selected: null, outcome: 'artifact' };
  }

  // An element nested in a cell is out of a grid's nest (_depthInChain returns
  // -1), so a registered grid inside a cell never makes the grid around it
  // read as registered. The root's guards test no role, so an unmarked grid
  // the shape check passes in as its own root sits in its nest at depth 0.
  const nest = _isNestOfOne(chainRoot) ? [{ el: chainRoot, depth: 0 }]
    : [chainRoot].filter((el) => _passesQualifyingGuards(el, isArtifact, opts))
      .concat(_qualifyingDescendants(chainRoot, isArtifact, opts))
      .map((el) => ({ el, depth: _depthInChain(el, chainRoot, isArtifact, opts) }))
      .filter((member) => member.depth >= 0);

  if (nest.some(({ el }) => isRegistered(el))) {
    return { chainRoot, selected: null, outcome: 'registered' };
  }

  const byDepth = new Map();
  let excluded = false;
  for (const { el, depth } of nest) {
    const result = readDataTest(el, opts);
    if (result === 'excluded') excluded = true;
    if (result !== 'data') continue;
    if (!byDepth.has(depth)) byDepth.set(depth, []);
    byDepth.get(depth).push(el);
  }

  const selected = _selectAtNestingDepth(byDepth, configuredDepth);
  if (selected) return { chainRoot, selected, outcome: 'selected' };
  if (byDepth.size > 0) return { chainRoot, selected: null, outcome: 'crowded' };
  return { chainRoot, selected: null, outcome: excluded ? 'excluded' : 'empty' };
}

/**
 * The native tables in `root`: `root` itself when it is a table, then every
 * descendant table, in document order.
 *
 * @returns {Element[]}
 */
function _nativeTablesIn(root) {
  const own = root.tagName === 'TABLE' ? [root] : [];
  return typeof root.querySelectorAll === 'function' ? own.concat(Array.from(root.querySelectorAll('table'))) : own;
}

/**
 * The one table scan: run the nomination step over every nest under `roots`,
 * one element or a list, and return one result per nest, native tables first,
 * then grids, each kind in document order. For an inner table, the step runs from
 * its stacked table. Both live scanners (the load-time scan and the
 * added-node pass, both in content.js) call it, and the controller turns
 * each outcome into a registration or a pending table.
 *
 * A chain root can sit outside `roots` (an added node inside a wrapper already
 * in the page), so a second run over the same nest evaluates the whole nest
 * again. On a nest that already registered, that run returns the 'registered'
 * outcome, which registers nothing.
 *
 * @returns {{chainRoot: Element, selected: Element|null, outcome: string}[]}
 */
function scanTables(roots, callerOpts = {}) {
  const opts = _withInnerTableReads(callerOpts);
  const isArtifact = _artifactCheck(opts);
  const scanned = [].concat(roots).filter((root) => root && typeof root.querySelectorAll === 'function');

  const qualifying = new Set(scanned.flatMap((root) => (_isQualifyingElement(root, isArtifact, opts) ? [root] : [])
    .concat(_qualifyingDescendants(root, isArtifact, opts))));

  // A Set keeps insertion order, so the results stay in the order above.
  const nominationRoots = new Set([...scanned.flatMap(_nativeTablesIn), ...qualifying]
    .map((table) => nominationRootOf(table, opts)));

  return Array.from(nominationRoots, (nominationRoot) => nominateNest(nominationRoot, opts));
}
