// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Finding tables and grids, adapters, text pieces, and patches (lib/dr-table).

// ---------------------------------------------------------------------------
// Numbers inside markup ranges
// ---------------------------------------------------------------------------

(function ac1_wholeLinkCell() {
  withLinkCreateTreeWalker(function() {
    const cell = makeLinkCell(['1234'], null);
    eq('getMarkupRanges covers the whole text of <td><a>1234</a></td>',
      getMarkupRanges(cell, null), [{ start: 0, end: 4 }]);
  });
})();

(function ac1_noLinkCell() {
  const plainCell = {
    innerText: '1234',
    querySelectorAll: () => [],
  };
  eq('converse: getMarkupRanges holds nothing when no <a> or <code> is present',
    getMarkupRanges(plainCell, null), []);
  eq('converse: getMarkupRanges holds nothing for a cell with no querySelectorAll',
    getMarkupRanges({ innerText: '123' }, null), []);
})();

// A <code> element marks a markup range the same way an <a> does.
(function ac1_codeCell() {
  withLinkCreateTreeWalker(function() {
    const code = { tagName: 'CODE' };
    const cell = {
      innerText: 'Set 9,876,543 to 4,236,000',
      querySelectorAll: (sel) => sel === 'code' ? [code] : [],
      contains: (node) => node === code,
      _textNodes: [
        { nodeValue: 'Set ', parentElement: { closest: () => null } },
        { nodeValue: '9,876,543', parentElement: { closest: (sel) => sel === 'code' ? code : null } },
        { nodeValue: ' to 4,236,000', parentElement: { closest: () => null } },
      ],
    };
    eq('getMarkupRanges covers the text inside <code>',
      getMarkupRanges(cell, null), [{ start: 4, end: 13 }]);
  });
})();

// A link around the whole table sits outside the cell, so it marks nothing.
(function ac1_linkOutsideCell() {
  withLinkCreateTreeWalker(function() {
    const outer = { tagName: 'A' };
    const inner = { tagName: 'A' };
    const cell = {
      innerText: '1234',
      querySelectorAll: (sel) => sel === 'a' ? [inner] : [],
      contains: (node) => node === inner,
      _textNodes: [{ nodeValue: '1234', parentElement: { closest: (sel) => sel === 'a' ? outer : null } }],
    };
    eq('getMarkupRanges skips a link that sits outside the cell',
      getMarkupRanges(cell, null), []);
  });
})();

// via roundTable: a pure-numeric whole-link cell holds no stretch,
// so it never gets the dr-ext-rounded class.
(function ac1_roundTable_wholeLinkCellNotRounded() {
  withLinkCreateTreeWalker(function() {
    // Build a table row with one whole-link cell containing a large number.
    const linkCell = makeLinkCell(['8584629'], null);

    const table = {
      rows: [{ cells: [linkCell] }],
      querySelector: () => null,
      dataset: {},
    };
    const opts = roundTableOpts({ simplifyFirstRow: false });
    roundTable(table, opts);
    eq('a cell whose whole text is the linked 8584629 stays as written',
      linkCell.classList.contains('dr-ext-rounded'), false);
  });
})();

// --- Mixed visible text with <a>5</a> inline — linked number preserved ---
(function ac3_inlineLinkPreservesLinkedNumber() {
  withLinkCreateTreeWalker(function() {
    // Cell: "Revenue 3000 " + <a>5</a>; the ranges count in the pieces' flat
    // text, "Revenue 3000 5", which the layout holds as the original.
    const cell = makeLinkCell(['5'], 'Revenue 3000 ');
    const original = cell._textNodes.map((node) => node.nodeValue);
    const markupRanges = getMarkupRanges(cell, { original, toFlat: null });
    eq('getMarkupRanges covers only the linked 5', markupRanges, [{ start: 13, end: 14 }]);

    const classification = classifyCell({ text: original.join(''), rowIndex: 1, columnIndex: 1, ranges: null, markupRanges },
      { simplifyFirstColumn: true, simplifyFirstRow: true, simplifyDates: true, simplifyTimes: true });
    const nums = classification.stretches.map(s => s.num);
    eq('in "Revenue 3000 <a>5</a>", the classification holds no number stretch for the linked 5', nums.includes(5), false);
    eq('in "Revenue 3000 <a>5</a>", the classification holds a number stretch for the unlinked 3000', nums.includes(3000), true);
  });
})();

// The patch writer returns what it did: the landed count is the write path's
// only evidence that the screen changed.
(function patchWriter_returnsLandedCount() {
  global.document.createTreeWalker = function () {
    let done = false;
    return {
      nextNode: function () {
        if (done) return null;
        done = true;
        return { nodeValue: 'A 100 B 200' };
      },
    };
  };
  try {
    const { landed } = writePatches({}, [
      { index: 2, numStr: '100', newNum: '90' },
      { index: 8, numStr: '999', newNum: '1,000' },
    ], ['A 100 B 200']);
    eq('patch writer: of two patches on "A 100 B 200", one with other characters at its position, 1 lands',
      landed, 1);
    eq('patch writer: an empty patch list on "A 100 B 200" lands 0 patches',
      writePatches({}, [], ['A 100 B 200']).landed, 0);
  } finally {
    delete global.document.createTreeWalker;
  }
})();

// ---------------------------------------------------------------------------
// The data test needs at least two rows and a row of two or more cells, then
// counts a cell when the classification ladder rounds it with
// every switch on and no range expression: a date, a time, a unit number, a
// bracketed number, and a number after words count; a cell whose only digits
// form a phone number does not, and a whole-link cell does not. The test
// reads no table settings, so a table passes or fails the same way whatever
// its switches hold.
// ---------------------------------------------------------------------------

(function dataTest_tableShapesAndCellValues() {
  const cases = [
    ['a 1×1 table holding "42" fails', [['42']], false],
    ['a 2×2 table of words alone fails', [['foo', 'bar'], ['baz', 'qux']], false],
    ['a 2×2 table holding one number ("1,234") passes', [['label', 'other'], ['row2', '1,234']], true],
    ['a 3×3 table of words alone fails',
      [['Name', 'Role', 'Dept'], ['Alice', 'Eng', 'R&D'], ['Bob', 'Design', 'UX']], false],
    ['a 1-row table of numbers fails', [['100', '200', '300']], false],
    ['a 2-row 1-column table of numbers fails', [['1000'], ['2000']], false],
    ['a table whose only value is a date ("2024-01-15") passes', [['Date', 'Owner'], ['2024-01-15', 'Alice']], true],
    ['a table whose only value is a slash date ("15/03/2024") passes', [['Date', 'Owner'], ['15/03/2024', 'Bob']], true],
    ['a table whose only value is a time ("09:30") passes', [['Time', 'Event'], ['09:30', 'Standup']], true],
    ['a table whose only number sits beside a unit ("3.5 kg") passes', [['Weight', 'Item'], ['3.5 kg', 'Box']], true],
    ['a table whose only number is a bracketed number ("(1,234)") passes', [['Amount', 'Item'], ['(1,234)', 'Refund']], true],
    ['a table whose only number sits beside words ("I am 68.5 years old") passes', [['Name', 'Note'], ['Tami', 'I am 68.5 years old']], true],
    ['a table whose only number sits beside words ("0 units") passes', [['Name', 'Note'], ['Tami', '0 units']], true],
    ['a table whose cell holds a clock time and "37 minutes ago" passes',
      [['Name', 'Seen'], ['Tami', 'Seen 3:44 PM (37 minutes ago)']], true],
    ['a table whose only digits form a phone number fails',
      [['Name', 'Phone'], ['Tami', '416-555-1234'], ['Oren', '(647) 555-0198']], false],
    ['a table whose only number sits in a date ("Nov 3, 2026") passes', [['Name', 'Joined'], ['Tami', 'Nov 3, 2026']], true],
    ['a table whose only value is a month-day ("Nov 3") fails', [['Name', 'Joined'], ['Tami', 'Nov 3']], false],
    ['a table holding a pure cell ("$1,234") passes', [['Name', 'Sales'], ['Tami', '$1,234']], true],
    // The shipped defaults hold the Times switch off. The data test reads
    // every switch as on, so a clock time still counts.
    ['a table whose only number sits in a clock time passes', [['Name', 'Seen'], ['Tami', '3:44 PM']], true],
  ];
  for (const [name, rows, expected] of cases) {
    eq('data test: ' + name, isDataTable(makeIsDataTable(rows)), expected);
  }
})();

(function dataTest_aWholeLinkCellFails() {
  const anchor = { tagName: 'A', innerText: '42' };
  anchor.closest = (sel) => (sel === 'a' ? anchor : null);
  const linkCell = withTextPiece({
    textContent: '42', innerText: '42',
    querySelectorAll: (sel) => (sel === 'a' ? [anchor] : []),
    contains: (node) => node === anchor,
  });
  linkCell.childNodes[0].parentElement = anchor;
  const table = { rows: [
    { cells: [withTextPiece({ textContent: 'Name' }), withTextPiece({ textContent: 'Page' })] },
    { cells: [withTextPiece({ textContent: 'Tami' }), linkCell] },
  ] };
  eq('data test: a table whose only number is a whole-link cell fails',
    isDataTable(table), false);
})();

(function dataTest_aGridGivesTheSameResult() {
  eq('data test: a grid whose only number sits after words passes',
    isDataTable(makeGridWrapper([['Name', 'Note'], ['Tami', 'I am 68.5 years old']]).wrapperEl), true);
  eq('data test: a grid whose only digits form a phone number fails',
    isDataTable(makeGridWrapper([['Name', 'Phone'], ['Tami', '416-555-1234']]).wrapperEl), false);
})();

// The geometry probe's numeric step reads the same rule as the data test.
(function geometryProbe_numericStepReadsTheDataTestRule() {
  const makeEl = (texts) => ({
    className: '',
    getAttribute: (name) => (name === 'role' ? 'grid' : null),
    children: texts.map((text) => ({ className: 'row', children: [withTextPiece({ textContent: 'Tami' }), withTextPiece({ textContent: text })] })),
  });
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  eq('geometry probe: rows whose only number sits after words pass the numeric step',
    looksLikeGrid(makeEl(Array(5).fill('I am 68.5 years old')), { styleProbe: gridProbe }), true);
  eq('geometry probe: rows whose only digits form a phone number fail the numeric step',
    looksLikeGrid(makeEl(Array(5).fill('416-555-1234')), { styleProbe: gridProbe }), false);
})();

// --- Exclude rules: a month calendar fails the data test ---

(function excludeRules_aMonthCalendarFailsTheDataTest() {
  const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const CASES = [
    ['a month whose days run 29, 30, 1 to 31, then 1 to 9', calendarMonthRows(), false],
    ['a month whose days outside the month are blank', calendarMonthRows({ blankOutside: true }), false],
    ['a fare calendar whose day cells hold a price', calendarMonthRows({ dayText: (day) => `${day}\n$120` }), true],
    ['seven columns of 13 consecutive days',
      [weekdays, ['1', '2', '3', '4', '5', '6', '7'], ['8', '9', '10', '11', '12', '13', '']], true],
    ['a month whose days skip from 3 to 5', calendarMonthRows().map((row) => row.map((t) => (t === '4' ? '5' : t))), true],
    ['a month with a ninth row', [...calendarMonthRows(), ['Today', '', '', '', '', '', '']], true],
    ['a seven-column table of figures', [weekdays, ['12', '40', '7', '19', '3', '88', '51'],
      ['14', '2', '33', '9', '27', '61', '5']], true],
  ];
  for (const [label, rows, expected] of CASES) {
    eq(`exclude rules: ${label} passes the data test as a native table: ${expected}`,
      isDataTable(makeIsDataTable(rows)), expected);
    eq(`exclude rules: ${label} passes the data test as a grid: ${expected}`,
      isDataTable(makeGridWrapper(rows).wrapperEl), expected);
  }
})();

(function excludeRules_theGeometryProbeReadsTheSameRules() {
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  const gridOf = (rows) => ({
    className: '',
    getAttribute: (name) => (name === 'role' ? 'grid' : null),
    children: rows.map((texts) => ({ className: 'row', children: texts.map((text) => withTextPiece({ textContent: text })) })),
  });
  eq('exclude rules: the geometry probe fails six weeks of a month calendar',
    looksLikeGrid(gridOf(calendarMonthRows().slice(2)), { styleProbe: gridProbe }), false);
  eq('exclude rules: the geometry probe passes six rows of seven figures',
    looksLikeGrid(gridOf(Array(6).fill(['12', '40', '7', '19', '3', '88', '51'])), { styleProbe: gridProbe }), true);
})();

// The numeric step reads each cell through the rounding pass's per-cell
// read, so a number inside a link inside words and a number split across
// text pieces count for nothing there, the way they count for nothing in
// the data test. A plain number in the same place passes, so neither
// failure comes from the grid's shape.
(function geometryProbe_numericStepCountsOnlyACellThatRounds() {
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  const gridOf = (pieces) => rwEl('div', { role: 'grid' }, Array.from({ length: 5 }, () =>
    rwEl('div', {}, [rwEl('div', {}, rwPieces('Tami')), rwEl('div', {}, rwPieces(pieces))])));
  withRewritePage(() => {
    eq('geometry probe: rows whose only number is a plain "42" pass the numeric step',
      looksLikeGrid(gridOf('42'), { styleProbe: gridProbe }), true);
    eq('geometry probe: rows whose only number sits inside a link inside words fail the numeric step',
      looksLikeGrid(gridOf(['see ', { tag: 'a', text: 'page 42' }]), { styleProbe: gridProbe }), false);
    eq('geometry probe: rows whose only number is split as "1" and a bold "23" fail the numeric step',
      looksLikeGrid(gridOf(['1', { tag: 'b', text: '23' }]), { styleProbe: gridProbe }), false);
    eq('geometry probe: rows whose only number is split as "4." and "91" fail the numeric step',
      looksLikeGrid(gridOf(['4.', { tag: 'span', text: '91' }]), { styleProbe: gridProbe }), false);
  });
})();

// The data test on both table kinds: a table whose only date sits in two text
// pieces, beside the same table with the date in one piece.
(function isDataTable_aTableWhoseOnlyDateIsSplit() {
  const rowsWith = (dateCell) => [['Opened', dateCell], ['Owner', 'Tami']];
  for (const kind of ['native', 'grid']) {
    withRewritePage(() => {
      eq(`data test (${kind}): rows of words and one date "2024-03-15" pass`,
        isDataTable(rwBuildTable(kind, rowsWith('2024-03-15')).table), true);
      eq(`data test (${kind}): rows of words and one date split as bold "2024-" and bold "03-15" fail`,
        isDataTable(rwBuildTable(kind, rowsWith([{ tag: 'b', text: '2024-' }, { tag: 'b', text: '03-15' }])).table), false);
      eq(`data test (${kind}): rows of words and one date split as "Mar " and bold "2096" fail`,
        isDataTable(rwBuildTable(kind, rowsWith(['Mar ', { tag: 'b', text: '2096' }])).table), false);
      eq(`data test (${kind}): rows of words and one time split as bold "10:" and bold "47" fail`,
        isDataTable(rwBuildTable(kind, rowsWith([{ tag: 'b', text: '10:' }, { tag: 'b', text: '47' }])).table), false);
    });
  }
})();

// The numeric step spends the data test's budget of cell reads, walked row
// by row. Rows of ten cells each: a number at the budget-th cell passes, and
// the same grid with its only number one cell past the budget fails.
(function geometryProbe_numericStepSpendsTheDataTestBudget() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const cols = 10;
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  const gridWithNumberAt = (position) => ({
    className: '',
    getAttribute: (name) => (name === 'role' ? 'grid' : null),
    children: Array.from({ length: Math.ceil(position / cols) }, (_, r) => ({
      className: 'row',
      children: Array.from({ length: cols }, (__, c) =>
        withTextPiece({ textContent: r * cols + c + 1 === position ? '42' : 'text' })),
    })),
  });
  eq('geometry probe: rows whose only number sits at the budget-th cell pass the numeric step',
    looksLikeGrid(gridWithNumberAt(budget), { styleProbe: gridProbe }), true);
  eq('geometry probe: rows whose only number sits one cell past the budget fail the numeric step',
    looksLikeGrid(gridWithNumberAt(budget + 1), { styleProbe: gridProbe }), false);
})();

// Each child records its position when the probe reads its children.
(function geometryProbe_readsNoChildPastTheCellBudget() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  let furthestRead = -1;
  const children = Array.from({ length: budget * 3 }, (_, i) => {
    const cells = [withTextPiece({ textContent: '' })];
    return {
      className: 'row',
      get children() { furthestRead = Math.max(furthestRead, i); return cells; },
    };
  });
  const grid = { className: '', getAttribute: () => null, children };
  eq('geometry probe: three budgets\' worth of rows of one empty cell fail the probe',
    looksLikeGrid(grid, { styleProbe: gridProbe }), false);
  eq('geometry probe: three budgets\' worth of rows of one empty cell are read no further than the budget',
    furthestRead < budget, true);
})();

(function geometryProbe_aWrapperOfWordSectionsFailsOnTheNumbersOfATableInside() {
  const probe = { getComputedStyle: (el) => ({ display: (el && el._display) || 'block' }), getOffsetWidth: () => 100 };
  const optsFor = (page) => ({ isRegistered: () => false, styleProbe: probe, doc: { body: page } });
  const resolvedLabel = (found, wrapper) => {
    if (!found) return 'no table';
    return found.handle === wrapper ? 'the wrapper' : 'another element';
  };

  const gridOfSales = () => {
    const holder = wrapperOfWordSections({ el: rwEl('div', {}, []) });
    const rows = [['Name', 'Sales'], ['Tami', '1,234'], ['Ravi', '5,678'], ['Noa', '9,012'], ['Lior', '3,456']]
      .map(([a, b]) => holder.block('flex', [holder.leaf(a), holder.leaf(b)]));
    return holder.block('grid', rows);
  };
  const grid = gridOfSales();
  const withGrid = wrapperOfWordSections({ el: grid });
  const value = grid.children[1].children[1];
  eq('geometry probe: a flex wrapper of four word sections and an unmarked grid of sales fails the probe',
    looksLikeGrid(withGrid.wrapper, optsFor(withGrid.page)), false);
  const found = findTargetTable(value, optsFor(withGrid.page));
  eq('geometry probe: a right-click on a sales value in that grid resolves the grid, not the wrapper',
    !!found && found.handle === grid, true);

  const native = rwBuildTable('native', [['Tami', '1,234'], ['Ravi', '5,678']], { header: ['Name', 'Sales'] }).table;
  const withNative = wrapperOfWordSections({ el: native, wrapped: true });
  eq('geometry probe: a right-click on the word "Overview" beside a native table of sales, in a flex wrapper of word sections, resolves no table',
    resolvedLabel(findTargetTable(withNative.word, optsFor(withNative.page)), withNative.wrapper), 'no table');

  const marked = rwBuildTable('grid', [['Tami', '1,234'], ['Ravi', '5,678']]).table;
  const withMarked = wrapperOfWordSections({ el: marked, wrapped: true });
  eq('geometry probe: a right-click on the word "Overview" beside a marked grid of sales, in a flex wrapper of word sections, resolves no table',
    resolvedLabel(findTargetTable(withMarked.word, optsFor(withMarked.page)), withMarked.wrapper), 'no table');
})();

(function rightClick_aWordBesideARegisteredNativeTableRegistersNoSecondTable() {
  withRightClickSandbox((ctx) => {
    const native = rwBuildTable('native', [['Tami', '1,234'], ['Ravi', '5,678']], { header: ['Name', 'Sales'] }).table;
    const { wrapper, word } = wrapperOfWordSections({ el: native, wrapped: true });
    wrapper.parentNode = global.document.body;
    wrapper.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: native.rows[1].cells[1] });
    ctx.contextmenuHandler({ target: word });
    eq('right-click: a value in a native table of sales, then the word "Overview" in the flex wrapper around it, leave the native table as the one registered table',
      ctx.model.getRegisteredTables().map((el) => el === native), [true]);
  });
})();

// 300 rows of 10 word cells hold three budgets' worth of cells within the
// first 1,000 children, so only the cell budget ends the read.
(function geometryProbe_columnPlanReadsSpansWithinTheDataTestBudget() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  let spanReads = 0;
  const grid = {
    className: '',
    getAttribute: (name) => (name === 'role' ? 'grid' : null),
    children: Array.from({ length: 300 }, () => ({
      className: 'row',
      children: Array.from({ length: 10 }, () => withTextPiece({
        textContent: 'text',
        getAttribute: (name) => { if (name === 'aria-colspan') spanReads++; return null; },
      })),
    })),
  };
  eq('geometry probe: 300 rows of 10 word cells fail the numeric step',
    looksLikeGrid(grid, { styleProbe: gridProbe }), false);
  eq('geometry probe: 300 rows of 10 word cells have spans read for no more than the data test budget of cells',
    spanReads <= budget, true);
})();

// Ten columns of 300 word items turn into 300 rows of 10 cells.
(function geometryProbe_columnFirstColumnPlanReadsSpansWithinTheDataTestBudget() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const plan = makeColumnFirstGrid(Array.from({ length: 10 }, (_, c) =>
    Array.from({ length: 300 }, (__, r) => `Item ${String.fromCharCode(65 + c)}${'x'.repeat(r % 3)}`)));
  let spanReads = 0;
  plan.itemEls.flat().forEach((item) => {
    const read = item.getAttribute;
    item.getAttribute = (name) => {
      if (name === 'aria-colspan') spanReads++;
      return typeof read === 'function' ? read.call(item, name) : null;
    };
  });
  withElementDisplays(() => {
    eq('geometry probe: ten columns of 300 word items fail the numeric step',
      looksLikeGrid(plan.gridEl), false);
  });
  eq('geometry probe: ten columns of 300 word items have spans read for no more than the data test budget of cells',
    spanReads > 0 && spanReads <= budget, true);
})();

// Five rows of 2,500 word cells: the first row alone holds more cells than
// the budget.
(function geometryProbe_aRowWiderThanTheBudgetHasSpansReadWithinIt() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const gridProbe = { getComputedStyle: () => ({ display: 'grid' }), getOffsetWidth: () => 100 };
  let spanReads = 0;
  const grid = {
    className: '',
    getAttribute: () => null,
    children: Array.from({ length: 5 }, () => ({
      className: 'row',
      children: Array.from({ length: budget * 2.5 }, () => withTextPiece({
        textContent: 'text',
        getAttribute: (name) => { if (name === 'aria-colspan') spanReads++; return null; },
      })),
    })),
  };
  eq('geometry probe: five rows of 2,500 word cells fail the numeric step',
    looksLikeGrid(grid, { styleProbe: gridProbe }), false);
  eq('geometry probe: five rows of 2,500 word cells have spans read for no more than the data test budget of cells',
    spanReads > 0 && spanReads <= budget, true);
})();

// Each column records the furthest item position the probe reads from it.
(function geometryProbe_columnFirstItemsAreReadWithinTheBudget() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const columnCount = 5;
  const plan = makeColumnFirstGrid(Array.from({ length: columnCount }, (_, c) =>
    Array.from({ length: 1000 }, () => `Item ${String.fromCharCode(65 + c)}`)));
  let furthestItem = -1;
  plan.columnEls.forEach((column) => {
    column.children = new Proxy(column.children, {
      get(items, key) {
        if (typeof key === 'string' && /^\d+$/.test(key)) furthestItem = Math.max(furthestItem, Number(key));
        return items[key];
      },
    });
  });
  withElementDisplays(() => {
    eq('geometry probe: five columns of 1,000 word items fail the numeric step',
      looksLikeGrid(plan.gridEl), false);
  });
  eq('geometry probe: five columns of 1,000 word items are read no further than the data test budget of cells allows',
    furthestItem >= 0 && furthestItem < Math.ceil(budget / columnCount), true);
})();

// The removed repetition step passed when the largest first-class-token share
// or the largest child-count share (zero-child entries included) reached the
// floor. The consistent-cell-count step reads the largest non-zero child-count
// share against the same floor, which never exceeds the removed step's share,
// so the removed step rejected nothing. These tests restate it as a pure
// function and show the later step passing implies it passing.
const oldRepetitionStepPasses = (children) => {
  const classFreq = new Map();
  for (const child of children) {
    const cls = (child.className && typeof child.className === 'string')
      ? child.className.trim().split(/\s+/)[0]
      : '';
    classFreq.set(cls, (classFreq.get(cls) || 0) + 1);
  }
  const childCountFreq = new Map();
  for (const child of children) {
    const cc = child.children ? child.children.length : 0;
    childCountFreq.set(cc, (childCountFreq.get(cc) || 0) + 1);
  }
  const floor = children.length * DR_DETECTION_SETTINGS.gridRepetitionShare;
  return Math.max(...classFreq.values()) >= floor || Math.max(...childCountFreq.values()) >= floor;
};
const consistentCellCountStepPasses = (children) =>
  childCountCandidates(children).modalFreq >= children.length * DR_DETECTION_SETTINGS.gridRepetitionShare;

// Ten children make a floor of five. The last case holds a zero-child share
// alone: only the removed step counted zero-child entries.
(function geometryProbe_theRemovedRepetitionStepRejectedNothing() {
  const sameClass = Array(10).fill('row');
  const ownClass = Array.from({ length: 10 }, (_, i) => 'row' + i);
  const repeatedCount = [2, 2, 2, 2, 2, 2, 1, 3, 4, 5];
  const spreadCount = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  const cases = [
    { name: 'class share and child-count share reach the floor', classes: sameClass, counts: repeatedCount, laterStep: true, removedStep: true, probe: true },
    { name: 'class share reaches the floor, child-count share does not', classes: sameClass, counts: spreadCount, laterStep: false, removedStep: true, probe: false },
    { name: 'child-count share reaches the floor, class share does not', classes: ownClass, counts: repeatedCount, laterStep: true, removedStep: true, probe: true },
    { name: 'neither share reaches the floor', classes: ownClass, counts: spreadCount, laterStep: false, removedStep: false, probe: false },
    { name: 'only the zero-child share reaches the floor', classes: ownClass, counts: [0, 0, 0, 0, 0, 1, 2, 3, 4, 5], laterStep: false, removedStep: true, probe: false },
  ];
  let laterPassedWhereRemovedFailed = 0;
  for (const c of cases) {
    const rows = c.counts.map((count, i) => makeGridRow(Array(count).fill({ text: '5' }), c.classes[i]));
    const container = makeGridContainer(rows, 'flex', 'grid', '');
    const children = Array.from(container.children);
    eq('geometry probe: the consistent-cell-count step reads ' + c.name,
      consistentCellCountStepPasses(children), c.laterStep);
    eq('geometry probe: the removed repetition step read ' + c.name,
      oldRepetitionStepPasses(children), c.removedStep);
    if (consistentCellCountStepPasses(children) && !oldRepetitionStepPasses(children)) laterPassedWhereRemovedFailed++;
    withGridComputedStyle(container, 'flex', function() {
      eq('geometry probe: a grid with the grid role where ' + c.name + ' gives the result the probe gave with the removed step',
        looksLikeGrid(container), c.probe);
    });
  }
  eq('geometry probe: no case passes the consistent-cell-count step and fails the removed repetition step',
    laterPassedWhereRemovedFailed, 0);
})();

// 1024 x 32 + 4096 x 64 = 294,912 inputs (child-count vectors of length 5 and
// 6 over {0, 1, 2, 3}, crossed with first class tokens "a" and "b"). The cap
// keeps the loop under a second. A second token in each class string checks
// that only the first token groups children.
(function geometryProbe_everyBoundedInputPassingTheLaterStepPassesTheRemovedStep() {
  const countValues = [0, 1, 2, 3];
  let checked = 0;
  let laterPasses = 0;
  let removedOnly = 0;
  const violations = [];
  for (const length of [5, 6]) {
    for (let countCode = 0; countCode < Math.pow(countValues.length, length); countCode++) {
      for (let classCode = 0; classCode < Math.pow(2, length); classCode++) {
        const children = Array.from({ length }, (_, i) => ({
          className: (((classCode >> i) & 1) ? 'b' : 'a') + ' s' + i,
          children: { length: countValues[Math.floor(countCode / Math.pow(countValues.length, i)) % countValues.length] },
        }));
        const later = consistentCellCountStepPasses(children);
        const removed = oldRepetitionStepPasses(children);
        checked++;
        if (later) laterPasses++;
        if (removed && !later) removedOnly++;
        if (later && !removed && violations.length < 3) violations.push(children.map((c) => c.className + ':' + c.children.length));
      }
    }
  }
  eq('geometry probe: the bounded loop checks 294,912 inputs', checked, 294912);
  eq('geometry probe: no bounded input passes the consistent-cell-count step and fails the removed repetition step',
    violations, []);
  eq('geometry probe: the bounded loop holds inputs that pass the consistent-cell-count step (the check is not empty)',
    laterPasses > 0, true);
  eq('geometry probe: the bounded loop holds inputs that pass only the removed repetition step (the check can fail)',
    removedOnly > 0, true);
})();

(function mapRenderedToFlat_positions() {
  eq('mapRenderedToFlat: equal texts map each position to itself',
    mapRenderedToFlat('a 1', 'a 1'), [0, 1, 2]);
  eq('mapRenderedToFlat: collapsed line breaks and indentation map past the raw whitespace',
    mapRenderedToFlat('Grew 1', '\n  Grew\n    1\n'), [3, 4, 5, 6, 7, 12]);
  eq('mapRenderedToFlat: a line break the browser adds at a <br> maps to the next flat character',
    mapRenderedToFlat('5\nkg', '5kg'), [0, 1, 1, 2]);
  eq('mapRenderedToFlat: hidden text in the flat text returns null',
    mapRenderedToFlat('+2.3%', '700023000+2.3%'), null);
  eq('mapRenderedToFlat: flat text ending in more than whitespace returns null',
    mapRenderedToFlat('5', '5 kg'), null);
})();

(function mapOntoShownPieces_positions() {
  for (const [label, rendered, texts, shown, expected] of [
    ['a hidden copy before the shown value maps into the shown piece',
      '$21.93', ['$21.93', '$21.93'], [false, true], [6, 7, 8, 9, 10, 11]],
    ['a hidden copy after the shown value maps into the shown piece',
      '$21.93', ['$21.93', '$21.93'], [true, false], [0, 1, 2, 3, 4, 5]],
    ['a shown sign and value around a hidden sort key map past the sort key',
      '$7', ['7002300', '$', '7'], [false, true, true], [7, 8]],
    ['a value only a hidden piece holds returns null',
      'USD 1', ['USD 1', 'usd 1'], [false, true], null],
  ]) {
    eq(`mapOntoShownPieces: ${label}`, mapOntoShownPieces(rendered, texts, shown), expected);
  }
})();

(function placeClassification_keepsTheNumbersThatSitInOnePiece() {
  const match = (numStr, index) => expectedNumberStretch(index, numStr, Number(numStr));
  const extracted = (...stretches) => ({ stretches });
  const layout = (original, toFlat) => ({ original, toFlat });
  eq('placeClassification: pieces on separate lines keep both numbers',
    placeClassification(extracted(match('1', 0), match('23', 2)), layout(['1', '23'], [0, 1, 1, 2])), extracted(match('1', 0), match('23', 2)));
  eq('placeClassification: "123" drawn as "1" and "23" holds no stretch and is split',
    placeClassification(extracted(match('123', 0)), layout(['1', '23'], [0, 1, 2])), { stretches: [], split: true });
  eq('placeClassification: a split number leaves the cell\'s other numbers',
    placeClassification(extracted(match('123', 0), match('45', 4)), layout(['1', '23 ', '45'], [0, 1, 2, 3, 4, 5])),
    { stretches: [match('45', 4)], split: true });
  eq('placeClassification: a number in one piece stands',
    placeClassification(extracted(match('123', 0)), layout(['123'], null)), extracted(match('123', 0)));
  eq('placeClassification: a number in its own piece between whitespace pieces stands',
    placeClassification(extracted(match('123', 0)), layout(['\n  ', '123', '\n'], [3, 4, 5])), extracted(match('123', 0)));
})();

(function placeClassification_keepsTheDatesAndTimesThatSitInOnePiece() {
  const opts = Object.assign({}, LADDER_OPTS, { simplifyTimes: true });
  const place = (pieces) => placeClassification(classifyAt(pieces.join(''), opts), { original: pieces, toFlat: null });
  eq('placeClassification: " 14:29" drawn as " 14" and ":29" holds no stretch and is split',
    place([' 14', ':29']), { stretches: [], split: true });
  eq('placeClassification: " 14:29" drawn as " " and "14:29" keeps its time stretch',
    place([' ', '14:29']).stretches.map((s) => [s.kind, s.start, s.end]), [['time', 1, 6]]);
  const twoDates = place(['2024-', '03-15 and 2024-04-20']);
  eq('placeClassification: "2024-03-15 and 2024-04-20" with the first date across two pieces keeps the second date and is split',
    [twoDates.stretches.map((s) => [s.kind, s.start, s.end]), twoDates.split], [[['date', 15, 25]], true]);
  eq('placeClassification: "2024-03-15" drawn as "2024-" and "03-15" holds no stretch and is split',
    place(['2024-', '03-15']), { stretches: [], split: true });
})();

// ---------------------------------------------------------------------------
// Superscript ranges: a cell's superscript ranges cover the characters inside a <sup>
// ---------------------------------------------------------------------------
(function superscriptRanges_coverTheCharactersInsideASup() {
  for (const [label, segments, expected] of [
    ['"1012" with no <sup>', [{ text: '1012', inSup: false }], []],
    ['"10<sup>12</sup>"', [{ text: '10', inSup: false }, { text: '12', inSup: true }], [{ start: 2, end: 4 }]],
    ['"20 × 10<sup>15</sup>"', [{ text: '20 × 10', inSup: false }, { text: '15', inSup: true }], [{ start: 7, end: 9 }]],
    // The minus sign is U+2212, one character.
    ['"~ 10<sup>−32</sup> sec"',
      [{ text: '~ 10', inSup: false }, { text: '−32', inSup: true }, { text: ' sec', inSup: false }],
      [{ start: 4, end: 7 }]],
  ]) {
    const result = expected.length === 0 ? 'no superscript range'
      : expected.map(({ start, end }) => `the superscript range [${start}, ${end})`).join(', ');
    withSupCreateTreeWalker(function() {
      eq(`superscript ranges: ${label} holds ${result}`,
        getSuperscriptRanges(makeSuperscriptCell(segments)), expected);
    });
  }
})();

// ---------------------------------------------------------------------------
// Extra: a cell with no child nodes and no tree walker gives no superscript range
// ---------------------------------------------------------------------------
(function supExtra_noTreeWalker() {
  const savedWalker = global.document.createTreeWalker;
  delete global.document.createTreeWalker;
  const cell = makeSuperscriptCell([{ text: '10', inSup: false }, { text: '12', inSup: true }]);
  const ranges = getSuperscriptRanges(cell);
  eq('sup extra: a cell with no child nodes and no tree walker gives no superscript range',
    ranges, []);
  if (savedWalker !== undefined) global.document.createTreeWalker = savedWalker;
})();

// ---------------------------------------------------------------------------
// Extra: getSuperscriptRanges returns [] for a null/undefined cell argument
// ---------------------------------------------------------------------------
(function supExtra_nullCell() {
  withSupCreateTreeWalker(function() {
    eq('sup extra: getSuperscriptRanges(null) returns []',
      getSuperscriptRanges(null), []);
    eq('sup extra: getSuperscriptRanges(undefined) returns []',
      getSuperscriptRanges(undefined), []);
  });
})();

// =============================================================================
// writePatches — unit tests and integration regression tests
// =============================================================================

// ---------------------------------------------------------------------------
// Unit tests for writePatches
// ---------------------------------------------------------------------------
(function patchWriter_unitTests() {

  // AP1: single text node, single patch
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([{ text: 'Revenue 1500 USD' }]);
    writePatches(cell, [{ index: 8, numStr: '1500', newNum: '2k' }], ['Revenue 1500 USD']);
    eq('AP1: "1500" patched to "2k" in the one text piece "Revenue 1500 USD": the piece reads "Revenue 2k USD"',
      cell._textNodes[0].nodeValue, 'Revenue 2k USD');
  });

  // AP2: two patches in the same text piece
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([{ text: '1500 and 2500' }]);
    writePatches(cell, [
      { index: 0,  numStr: '1500', newNum: '2k' },
      { index: 9,  numStr: '2500', newNum: '3k' },
    ], ['1500 and 2500']);
    eq('AP2: two patches in the one text piece "1500 and 2500": the piece reads "2k and 3k"',
      cell._textNodes[0].nodeValue, '2k and 3k');
  });

  // AP3: patch targets a plain node; sup node is untouched
  // cell: "1.5×10"(plain) + "31"(sup) + " m"(plain) + "3"(sup)
  // flat: "1.5×1031 m3", patch "1.5" at index 0 → "2"
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([
      { text: '1.5×10' },
      { text: '31', inSup: true },
      { text: ' m' },
      { text: '3', inSup: true },
    ]);
    writePatches(cell, [{ index: 0, numStr: '1.5', newNum: '2' }], ['1.5×10', '31', ' m', '3']);
    const name = 'AP3: "1.5" patched to "2" in "1.5×10<sup>31</sup> m<sup>3</sup>"';
    eq(`${name}: the piece "1.5×10" reads "2×10"`, cell._textNodes[0].nodeValue, '2×10');
    eq(`${name}: the superscript piece "31" keeps its text`, cell._textNodes[1].nodeValue, '31');
    eq(`${name}: the piece " m" keeps its text`, cell._textNodes[2].nodeValue, ' m');
    eq(`${name}: the superscript piece "3" keeps its text`, cell._textNodes[3].nodeValue, '3');
  });

  // AP4: patch in a later plain node; earlier node untouched
  // cell: "text, "(plain) + "1500"(plain)
  // patch "1500" at index 6
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([
      { text: 'text, ' },
      { text: '1500' },
    ]);
    writePatches(cell, [{ index: 6, numStr: '1500', newNum: '2k' }], ['text, ', '1500']);
    const name = 'AP4: "1500" patched to "2k" in the pieces "text, " and "1500"';
    eq(`${name}: the first piece keeps "text, "`, cell._textNodes[0].nodeValue, 'text, ');
    eq(`${name}: the second piece reads "2k"`, cell._textNodes[1].nodeValue, '2k');
  });

  // AP5: defensive — wrong numStr at index → node unchanged
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([{ text: 'abc 1500 def' }]);
    writePatches(cell, [{ index: 4, numStr: '9999', newNum: '10k' }], ['abc 1500 def']);
    eq('AP5: a patch for "9999" at the position of "1500" in "abc 1500 def": the piece keeps its text',
      cell._textNodes[0].nodeValue, 'abc 1500 def');
  });

  // AP6: empty patches array → no-op
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([{ text: 'abc 1500 def' }]);
    writePatches(cell, [], ['abc 1500 def']);
    eq('AP6: an empty patch list on "abc 1500 def": the piece keeps its text',
      cell._textNodes[0].nodeValue, 'abc 1500 def');
  });

})();

// ---------------------------------------------------------------------------
// Integration regression tests via roundTable
// These reproduce the three Wikipedia bugs.
// ---------------------------------------------------------------------------
(function patchWriter_regressionTests() {

  const makeSupTable = (cell) => ({
    rows: [{ cells: [cell] }],
    querySelector: () => null,
    dataset: {},
  });

  // RG1: Comma preservation
  // Cell: "1.5×10<sup>31</sup>, more text"
  // flat: "1.5×1031, more text"
  // "1.5" is in the base node; after rounding it shortens.
  // The comma and "more text" node must be untouched.
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([
      { text: '1.5×10' },
      { text: '31', inSup: true },
      { text: ', more text' },
    ]);
    cell.querySelector = (sel) => sel === 'sup' ? { tagName: 'SUP' } : null;
    roundTable(makeSupTable(cell), supTestOpts);
    eq('RG1: comma and trailing text preserved',
      cell._textNodes[2].nodeValue, ', more text');
    eq('RG1: sup exponent node untouched',
      cell._textNodes[1].nodeValue, '31');
  });

  // RG2: Superscript digit preserved after rounding
  // Cell: "1.5×10<sup>31</sup> m<sup>3</sup>"
  // flat: "1.5×1031 m3"
  // Rounding "1.5" → shorter string must not corrupt the <sup>3</sup> node.
  withSupCreateTreeWalker(function() {
    const cell = makeExtractedCell([
      { text: '1.5×10' },
      { text: '31', inSup: true },
      { text: ' m' },
      { text: '3', inSup: true },
    ]);
    cell.querySelector = (sel) => sel === 'sup' ? { tagName: 'SUP' } : null;
    roundTable(makeSupTable(cell), supTestOpts);
    eq('RG2: sup "3" node still contains "3" after rounding',
      cell._textNodes[3].nodeValue, '3');
    eq('RG2: " m" node still contains " m"',
      cell._textNodes[2].nodeValue, ' m');
  });

  // RG3: Anchor text node intact after rounding an adjacent number
  // Cell structure (flat): "1234 lithium-7"
  // "1234" is in a plain node; "lithium-7" is inside an anchor node.
  // The markup range excludes "7" (inside anchor), so only "1234" is rounded.
  // 1234 with offsetTop=-0.5 rounds to 1000 (confirmed: step=500, round(1234/500)=2, 2×500=1000).
  // The anchor text node must be exactly "lithium-7" after rounding.
  withSupCreateTreeWalker(function() {
    const anchor = {
      innerText: 'lithium-7',
      textContent: 'lithium-7',
      _isAnchor: true,
    };
    const plainNode = {
      nodeValue: '1234 ',
      parentNode: {},
      parentElement: { closest: () => null },
    };
    const anchorNode = {
      nodeValue: 'lithium-7',
      parentNode: anchor,
      parentElement: { closest: (sel) => sel === 'a' ? anchor : null },
    };
    const cell = Object.assign(makeFakeTextCell('1234 lithium-7'), {
      querySelectorAll: (sel) => sel === 'a' ? [anchor] : [],
      contains: (node) => node === anchor,
      _textNodes: [plainNode, anchorNode],
    });
    roundTable(makeSupTable(cell), supTestOpts);
    eq('RG3: anchor text node is intact after rounding adjacent number',
      anchorNode.nodeValue, 'lithium-7');
    eq('RG3: plain node was rounded (1234 → 1,000)',
      plainNode.nodeValue, '1,000 ');
  });

})();

// =============================================================================
// A right-click resolves a table, and the geometry probe qualifies an unmarked grid
// =============================================================================

// ---------------------------------------------------------------------------
// Mock-element helpers for grid detection tests
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// A grid of numbers passes the geometry probe
// ---------------------------------------------------------------------------

// LG1: Pass — unmarked div-grid, VARIABLE ROW HEIGHTS
// Row height is NOT tested. Rows must have differing heights yet
// the function must still return true. Column-0 offsetWidths are uniform (80px)
// so the alignment step passes.
(function looksLikeGrid_pass_variableRowHeights() {
  const rows = [
    makeGridRow([{text:'Name',width:80},{text:'1234'}], 'row', 20),
    makeGridRow([{text:'Foo',width:80},{text:'5678'}], 'row', 35),  // taller
    makeGridRow([{text:'Bar baz',width:80},{text:'9012'}], 'row', 50), // even taller
    makeGridRow([{text:'Qux',width:80},{text:'3456'}], 'row', 20),
    makeGridRow([{text:'Etc',width:80},{text:'7890'}], 'row', 80),  // very tall
  ];
  const container = makeGridContainer(rows, 'flex', null, '');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: pass — unmarked, variable row heights',
      looksLikeGrid(container), true);
  });
})();

// LG2: Pass — ARIA short-circuit (role="grid") skips the alignment step
// The alignment step is skipped when role="grid". We prove this by
// making column-0 offsetWidths NON-uniform (all different) on rows that draw
// no boxes, so both width and row-edge alignment would fail. With the ARIA
// short-circuit the function must still return true.
(function looksLikeGrid_pass_ariaShortCircuit() {
  const rows = [
    makeGridRow([{text:'Col',width:10},{text:'1234'}], 'row', 20),  // width 10
    makeGridRow([{text:'Foo',width:20},{text:'5678'}], 'row', 20),  // width 20
    makeGridRow([{text:'Bar',width:30},{text:'9012'}], 'row', 20),  // width 30
    makeGridRow([{text:'Qux',width:40},{text:'3456'}], 'row', 20),  // width 40
    makeGridRow([{text:'Etc',width:50},{text:'7890'}], 'row', 20),  // width 50
  ];
  // All column-0 widths differ and the mock rows draw no boxes, so the
  // alignment step would reject; ARIA role must short-circuit before it.
  const container = makeGridContainer(rows, 'flex', 'grid', '');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: pass — ARIA role="grid" with non-uniform column-0 widths',
      looksLikeGrid(container), true);
  });
})();

// LG3: Pass — database query shape (library class "dg--" short-circuits the alignment step)
// The wrapper contains a pinned pane and a scroll pane as children, but for
// looksLikeGrid we test the wrapper itself: it has four or more row-like
// children, repetitive structure, numeric content, and the "dg--" class which
// short-circuits before the alignment step. Column-0 widths are deliberately
// non-uniform on rows that draw no boxes, so if the alignment step ran it
// would fail — proving the short-circuit works.
(function looksLikeGrid_pass_databaseQueryClass() {
  const rows = [
    makeGridRow([{text:'Header',width:10},{text:'0'}], 'dg--row', 20),
    makeGridRow([{text:'Foo',width:20},{text:'1234.56'}], 'dg--row', 20),
    makeGridRow([{text:'Bar',width:30},{text:'7890.12'}], 'dg--row', 20),
    makeGridRow([{text:'Baz',width:40},{text:'3456.78'}], 'dg--row', 20),
    makeGridRow([{text:'Qux',width:50},{text:'9012.34'}], 'dg--row', 20),
  ];
  const container = makeGridContainer(rows, 'flex', null, 'dg--table-wrapper');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: pass — database query "dg--" class with non-uniform column-0 widths',
      looksLikeGrid(container), true);
  });
})();

// ---------------------------------------------------------------------------
// An element that fails one step of the geometry probe fails the probe;
// aligned first cells pass
// ---------------------------------------------------------------------------

// LG4: Reject — CSS layout/card grid with NO numeric content
// Repetitive card-style divs with text-only content must be rejected.
// This proves the numeric step works as the mandatory false-positive guard.
(function looksLikeGrid_reject_cssCardGrid() {
  const rows = [
    makeGridRow([{text:'Card A',width:100},{text:'Buy now'}], 'card', 20),
    makeGridRow([{text:'Card B',width:100},{text:'Learn more'}], 'card', 20),
    makeGridRow([{text:'Card C',width:100},{text:'Details'}], 'card', 20),
    makeGridRow([{text:'Card D',width:100},{text:'Visit site'}], 'card', 20),
    makeGridRow([{text:'Card E',width:100},{text:'Sign up'}], 'card', 20),
  ];
  const container = makeGridContainer(rows, 'grid', null, 'card-grid');
  withGridComputedStyle(container, 'grid', function() {
    eq('looksLikeGrid: reject — CSS card grid with no numeric content',
      looksLikeGrid(container), false);
  });
})();

// LG5: Reject — nav menu (repetitive rows, no numbers)
// A navigation menu with text-only items must be rejected.
(function looksLikeGrid_reject_navMenu() {
  const rows = [
    makeGridRow([{text:'Home',width:100},{text:''}], 'nav-item', 20),
    makeGridRow([{text:'About',width:100},{text:''}], 'nav-item', 20),
    makeGridRow([{text:'Products',width:100},{text:''}], 'nav-item', 20),
    makeGridRow([{text:'Contact',width:100},{text:''}], 'nav-item', 20),
    makeGridRow([{text:'Blog',width:100},{text:''}], 'nav-item', 20),
  ];
  const container = makeGridContainer(rows, 'flex', null, 'nav-menu');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: reject — nav menu with no numeric content',
      looksLikeGrid(container), false);
  });
})();

// LG6: Reject — too few children (< DR_DETECTION_SETTINGS.gridMinChildren = 4)
(function looksLikeGrid_reject_tooFewChildren() {
  const rows = [
    makeGridRow([{text:'Foo',width:100},{text:'1234'}], 'row', 20),
    makeGridRow([{text:'Bar',width:100},{text:'5678'}], 'row', 20),
    makeGridRow([{text:'Baz',width:100},{text:'9012'}], 'row', 20),
    // only 3 rows — fewer than DR_DETECTION_SETTINGS.gridMinChildren (4)
  ];
  const container = makeGridContainer(rows, 'flex', null, '');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: reject — fewer than 4 children',
      looksLikeGrid(container), false);
  });
})();

// LG7: Reject — display is not grid/flex (layout step)
(function looksLikeGrid_reject_blockDisplay() {
  const rows = [
    makeGridRow([{text:'Name',width:100},{text:'1234'}], 'row', 20),
    makeGridRow([{text:'Foo',width:100},{text:'5678'}], 'row', 20),
    makeGridRow([{text:'Bar',width:100},{text:'9012'}], 'row', 20),
    makeGridRow([{text:'Qux',width:100},{text:'3456'}], 'row', 20),
    makeGridRow([{text:'Etc',width:100},{text:'7890'}], 'row', 20),
  ];
  const container = makeGridContainer(rows, 'block', null, '');
  withGridComputedStyle(container, 'block', function() {
    eq('looksLikeGrid: reject — display:block (not grid/flex)',
      looksLikeGrid(container), false);
  });
})();

// LG8: Reject — non-uniform column-0 widths on rows that draw no boxes
// (alignment step) when no short-circuit. All widths differ and the mock rows
// draw no boxes, so both width and row-edge alignment fail → rejected.
(function looksLikeGrid_reject_nonUniformColumnWidths() {
  const rows = [
    makeGridRow([{text:'Name',width:10},{text:'1234'}], 'row', 20),
    makeGridRow([{text:'Foo',width:20},{text:'5678'}], 'row', 20),
    makeGridRow([{text:'Bar',width:30},{text:'9012'}], 'row', 20),
    makeGridRow([{text:'Qux',width:40},{text:'3456'}], 'row', 20),
    makeGridRow([{text:'Etc',width:50},{text:'7890'}], 'row', 20),
  ];
  // No role, no library class → the alignment step runs and must reject.
  const container = makeGridContainer(rows, 'flex', null, '');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: reject — non-uniform column-0 widths on rows with no boxes',
      looksLikeGrid(container), false);
  });
})();

// LG9: Pass — column-0 widths are uniform (80% threshold satisfied)
// Exactly matching widths → the alignment step passes.
(function looksLikeGrid_pass_uniformColumnWidths() {
  const rows = [
    makeGridRow([{text:'Name',width:100},{text:'1234'}], 'row', 20),
    makeGridRow([{text:'Foo',width:100},{text:'5678'}], 'row', 20),
    makeGridRow([{text:'Bar',width:100},{text:'9012'}], 'row', 20),
    makeGridRow([{text:'Qux',width:100},{text:'3456'}], 'row', 20),
    makeGridRow([{text:'Etc',width:100},{text:'7890'}], 'row', 20),
  ];
  const container = makeGridContainer(rows, 'flex', null, '');
  withGridComputedStyle(container, 'flex', function() {
    eq('looksLikeGrid: pass — uniform column-0 widths',
      looksLikeGrid(container), true);
  });
})();

// ---------------------------------------------------------------------------
// A right-click resolves the table around the click, or none
// ---------------------------------------------------------------------------

// FT1: findTargetTable — returns OUTERMOST matching ancestor, not inner pane
// Build three nested containers: innermost → middle → outer.
// Both innermost and outer pass looksLikeGrid (both have numeric content, flex,
// uniform col-0 widths). Middle also passes. The walk-up must keep going as long
// as the parent passes and return the OUTERMOST (outer), not innermost.
(function findTargetTable_returnsOutermostAncestor() {
  withFindTargetEnv([], function() {
    // inner, middle, outer all pass looksLikeGrid
    const makeRows5 = () => [
      makeGridRow([{text:'A',width:100},{text:'100'}], 'row', 20),
      makeGridRow([{text:'B',width:100},{text:'200'}], 'row', 20),
      makeGridRow([{text:'C',width:100},{text:'300'}], 'row', 20),
      makeGridRow([{text:'D',width:100},{text:'400'}], 'row', 20),
      makeGridRow([{text:'E',width:100},{text:'500'}], 'row', 20),
    ];

    const inner  = makeWalkEl({ display: 'flex', rows: makeRows5() });
    const middle = makeWalkEl({ display: 'flex', rows: makeRows5() });
    const outer  = makeWalkEl({ display: 'flex', rows: makeRows5() });

    // Wire up parent chain: inner → middle → outer → (body = stop)
    inner.parentElement  = middle;
    inner.parentNode     = middle;
    middle.parentElement = outer;
    middle.parentNode    = outer;
    outer.parentElement  = document.body;
    outer.parentNode     = document.body;

    // The click target is inner itself (not in any <table>).

    const result = findTargetTable(inner);

    eq('findTargetTable: returns outermost ancestor, not inner pane',
      result.handle, outer);
  });
})();

// FT2: findTargetTable — does NOT overshoot to <body>
// A chain of 3 containers where only the first two pass looksLikeGrid;
// the third fails. The walk must stop at the second (outermost passing) container,
// not continue to body.
(function findTargetTable_stopsAtFailingParent() {
  withFindTargetEnv([], function() {
    const makeRows5 = () => [
      makeGridRow([{text:'A',width:100},{text:'100'}], 'row', 20),
      makeGridRow([{text:'B',width:100},{text:'200'}], 'row', 20),
      makeGridRow([{text:'C',width:100},{text:'300'}], 'row', 20),
      makeGridRow([{text:'D',width:100},{text:'400'}], 'row', 20),
      makeGridRow([{text:'E',width:100},{text:'500'}], 'row', 20),
    ];

    // Text-only rows: will fail looksLikeGrid at the numeric step (no cell the data test counts)
    const noNumericRows = [
      makeGridRow([{text:'Alpha',width:100},{text:'Foo'}], 'row', 20),
      makeGridRow([{text:'Beta',width:100},{text:'Bar'}], 'row', 20),
      makeGridRow([{text:'Gamma',width:100},{text:'Baz'}], 'row', 20),
      makeGridRow([{text:'Delta',width:100},{text:'Qux'}], 'row', 20),
      makeGridRow([{text:'Epsilon',width:100},{text:'Quux'}], 'row', 20),
    ];

    const inner    = makeWalkEl({ display: 'flex', rows: makeRows5() });
    const outerOk  = makeWalkEl({ display: 'flex', rows: makeRows5() });
    const failsLLG = makeWalkEl({ display: 'flex', rows: noNumericRows });

    inner.parentElement    = outerOk;
    inner.parentNode       = outerOk;
    outerOk.parentElement  = failsLLG;
    outerOk.parentNode     = failsLLG;
    failsLLG.parentElement = document.body;
    failsLLG.parentNode    = document.body;

    inner.closest = function(sel) { return null; };

    const result = findTargetTable(inner);

    // Must return outerOk, not failsLLG or body
    eq('findTargetTable: stops at failing parent, returns outermost passing container',
      result.handle, outerOk);
  });
})();

// FT3: findTargetTable — a native <table> ancestor goes through the
// nomination step, as a nest of one, before the geometry probe. A data table
// resolves, new or registered; a table with nothing to simplify resolves
// nothing, the way a grid nest that selects nothing does.
(function findTargetTable_sendsANativeTableThroughTheNominationStep() {
  withFindTargetEnv([], function() {
    const data = rwBuildTable('native', [['North', '4,281,905'], ['South', '622,148']], { header: ['Region', 'Units'] });
    const words = rwBuildTable('native', [['North', 'alpha'], ['South', 'bravo']], { header: ['Region', 'Code'] });

    const fresh = findTargetTable(data.cell(1, 1), { isRegistered: () => false });
    eq('findTargetTable: a click in a native data table resolves the table',
      fresh && fresh.handle === data.table, true);
    eq('findTargetTable: an unregistered native data table returns isNew: true',
      fresh && fresh.isNew, true);

    const registered = findTargetTable(data.cell(1, 1), { isRegistered: (el) => el === data.table });
    eq('findTargetTable: a registered native table resolves itself',
      registered && registered.handle === data.table, true);
    eq('findTargetTable: a registered native table returns isNew: false',
      registered && registered.isNew, false);

    eq('findTargetTable: a native table with nothing to simplify resolves nothing',
      findTargetTable(words.cell(0, 1), { isRegistered: () => false }) === null, true);
  });
})();

// FT3b: a click in a native table with nothing to simplify, inside a cell of
// a native data table, resolves the data table around it.
(function findTargetTable_passesOverANativeTableWithNothingToSimplify() {
  withFindTargetEnv([], function() {
    const inner = rwBuildTable('native', [['North', 'alpha'], ['South', 'bravo']]);
    const outer = rwBuildTable('native', [['West', '4,281,905'], ['East', '622,148']]);
    rwSetChildren(outer.cell(0, 0), [inner.table]);

    const result = findTargetTable(inner.cell(0, 1), { isRegistered: () => false });
    eq('findTargetTable: a click in a table with nothing to simplify, inside a data table\'s cell, resolves the data table',
      result && result.handle === outer.table, true);
  });
})();

// FT4: findTargetTable — returns null when nothing found
// A click target with no grid ancestors and no <table> ancestor.
(function findTargetTable_returnsNullWhenNothing() {
  withFindTargetEnv([], function() {
    // Text-only rows fail looksLikeGrid (numeric step — no cell the data test counts)
    const noNumericRows = [
      makeGridRow([{text:'Alpha',width:100},{text:'Foo'}], 'row', 20),
      makeGridRow([{text:'Beta',width:100},{text:'Bar'}], 'row', 20),
      makeGridRow([{text:'Gamma',width:100},{text:'Baz'}], 'row', 20),
      makeGridRow([{text:'Delta',width:100},{text:'Qux'}], 'row', 20),
      makeGridRow([{text:'Epsilon',width:100},{text:'Quux'}], 'row', 20),
    ];

    const parent = makeWalkEl({ display: 'flex', rows: noNumericRows });
    parent.parentElement = document.body;
    parent.parentNode    = document.body;

    const clickTarget = {
      tagName: 'DIV',
      nodeType: 1,
      parentElement: parent,
      parentNode: parent,
      closest: function(sel) { return null; },
    };

    const result = findTargetTable(clickTarget);

    eq('findTargetTable: returns null when no grid or table found',
      result, null);
  });
})();

// FT5: findTargetTable — returns registered ancestor without re-walking
// If an ancestor is already registered per opts.isRegistered (see
// lib/dr-table/detect.js), it must be returned immediately without calling
// looksLikeGrid again.
(function findTargetTable_returnsAlreadyTaggedGrid() {
  withFindTargetEnv([], function() {
    const existingGrid = makeWalkEl({ display: 'flex' });

    const clickTarget = {
      tagName: 'DIV',
      nodeType: 1,
      parentElement: existingGrid,
      parentNode: existingGrid,
      closest: function(sel) { return null; },
    };

    const seen = new Set([existingGrid]);
    const result = findTargetTable(clickTarget, { isRegistered: (el) => seen.has(el) });

    eq('findTargetTable: returns registered ancestor immediately',
      result.handle, existingGrid);
    // Already found — the caller has already handled this one; isNew is false.
    eq('findTargetTable: registered ancestor returns isNew: false',
      result.isNew, false);
  });
})();

// FT6: findTargetTable — returns a new grid via { handle, isNew: true } and
// does not register it itself; the caller — content.js's registerIfNew —
// registers it and builds the table pillbox. findTargetTable must resolve the
// new grid AND must leave it unregistered.
(function findTargetTable_reportsNewGridWithoutRegistering() {
  withFindTargetEnv([], function() {
    const makeRows5 = () => [
      makeGridRow([{text:'A',width:100},{text:'100'}], 'row', 20),
      makeGridRow([{text:'B',width:100},{text:'200'}], 'row', 20),
      makeGridRow([{text:'C',width:100},{text:'300'}], 'row', 20),
      makeGridRow([{text:'D',width:100},{text:'400'}], 'row', 20),
      makeGridRow([{text:'E',width:100},{text:'500'}], 'row', 20),
    ];

    const inner = makeWalkEl({ display: 'flex', rows: makeRows5() });
    const outer = makeWalkEl({ display: 'flex', rows: makeRows5() });

    inner.parentElement = outer;
    inner.parentNode    = outer;
    outer.parentElement = document.body;
    outer.parentNode    = document.body;

    inner.closest = function(sel) { return null; };

    const result = findTargetTable(inner);

    eq('findTargetTable: resolves the new grid to the outermost element',
      result.handle, outer);
    eq('findTargetTable: returns isNew: true for a not-yet-registered grid',
      result.isNew, true);
    eq('findTargetTable: does NOT register the grid itself (returns only)',
      DR_MODEL.hasTable(outer), false);
  });
})();

// ---------------------------------------------------------------------------
// Right-click registration: the nomination step runs from each chain root
// around the clicked element.
// ---------------------------------------------------------------------------
//
// The route these assertions pin:
//   - A right-click resolves the nearest table of any kind: one walk up
//     from the clicked element ends at the first registered element, or at
//     the first native table, delimited block, or chain root whose nest the
//     nomination step selects an element in. When the walk ends with no table,
//     the geometry probe runs.
//   - The step returns the element the configured nesting depth selects.
//     That element can sit outside the clicked element's ancestors, so a
//     click in a database query grid's row-number gutter resolves the
//     scrolling pane beside it.
//   - A nest that resolves nothing, with no table around it, falls through
//     to the geometry probe unchanged.
//   - findTargetTable returns what it found: it registers nothing.
//
// Every expected value below comes from that statement, never from the
// detection layer's source. The fixture is makeDatabaseQueryGrid, defined
// in helpers.js.

// --- a click in the scrolling pane resolves the scrolling pane ---

(function rightClickRegisters_aClickInTheScrollingPaneResolvesIt() {
  const grid = makeDatabaseQueryGrid();
  const styleProbe = makeCountingStyleProbe();
  const result = findTargetTable(grid.scrollRowEls[2].children[1],
    { isRegistered: () => false, styleProbe });

  eq('findTargetTable: a click in the scrolling pane resolves the scrolling pane',
    result !== null && result.handle === grid.scrollPaneEl, true);
  eq('findTargetTable: the scrolling pane resolution returns isNew',
    result !== null && result.isNew, true);
  eq('findTargetTable: the resolution reads no layout, so the geometry probe did not produce it',
    styleProbe.layoutReads, 0);
  eq('findTargetTable: the resolution adds no registry entry',
    [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl]
      .map((el) => DR_MODEL.hasTable(el)), [false, false, false]);
})();

// --- a click on the nest's own layers resolves the scrolling pane ---
//
// A right-click inside the grid lands on whatever sits under the pointer, and
// the gaps between the panes belong to the nest's plain layers. The geometry
// probe tests only the clicked element's ancestors: it passes over each one
// that fails until one passes, then stops at the first failure above that one.
// Here every layer above the clicked one holds a single child, too few for the
// probe, so the probe resolves nothing. The nomination step runs from the
// chain root instead, which covers every layer of the nest.

(function rightClickRegisters_aClickOnTheNestsOwnLayersResolvesTheScrollingPane() {
  const plain = makeDatabaseQueryGrid({ plainWrapper: true });
  const paneRowResult = findTargetTable(plain.paneParentEl, { isRegistered: () => false });
  eq('findTargetTable: a click on the plain layer between the panes resolves the scrolling pane',
    paneRowResult !== null && paneRowResult.handle === plain.scrollPaneEl, true);

  const grid = makeDatabaseQueryGrid();
  const wrapperResult = findTargetTable(grid.wrapperEl, { isRegistered: () => false });
  eq('findTargetTable: a click on the wrapper itself resolves the scrolling pane',
    wrapperResult !== null && wrapperResult.handle === grid.scrollPaneEl, true);
})();

// --- a click in the row-number gutter resolves the scrolling pane ---

(function rightClickRegisters_aClickInTheRowNumberGutterResolvesTheScrollingPane() {
  const grid = makeDatabaseQueryGrid();
  const gutterCell = grid.pinnedRowEls[0].children[0];

  eq('findTargetTable: the clicked gutter cell holds a row number',
    /^\d+$/.test(gutterCell.textContent), true);

  const styleProbe = makeCountingStyleProbe();
  const result = findTargetTable(gutterCell, { isRegistered: () => false, styleProbe });

  eq('findTargetTable: a click in the row-number gutter resolves the scrolling pane beside it',
    result !== null && result.handle === grid.scrollPaneEl, true);
  eq('findTargetTable: the gutter resolution returns isNew',
    result !== null && result.isNew, true);
  eq('findTargetTable: the gutter resolution reads no layout, so the geometry probe did not produce it',
    styleProbe.layoutReads, 0);

  // The layout counter is a live probe: the geometry probe does read layout
  // when a case reaches it, so the zero above stands for a route that stopped
  // earlier rather than for a port nothing ever calls.
  const roleLessProbe = makeCountingStyleProbe();
  const roleLess = makeDgNode('DIV', 'plain-host', null,
    [0, 1, 2, 3, 4, 5].map((i) => makeDgRow(i, ['north', '4,281,905', '17.40'])));
  findTargetTable(roleLess.children[0].children[0],
    { isRegistered: () => false, styleProbe: roleLessProbe });
  eq('findTargetTable: a role-less tree does reach the geometry probe and read layout',
    roleLessProbe.layoutReads > 0, true);
})();

// --- a role-bearing element that fails the data test resolves nothing ---

(function rightClickRegisters_aRoleBearingElementThatFailsTheDataTestResolvesNothing() {
  const oneCell = makeRoleBearingNest([makeDgRow(0, ['17'])]);
  const noNumber = makeRoleBearingNest([
    makeDgRow(0, ['north', 'alpha']),
    makeDgRow(1, ['south', 'bravo']),
  ]);

  eq('data test: a role-bearing element of one row of one cell fails',
    isDataTable(oneCell), false);
  eq('data test: a role-bearing element of two rows with no number fails',
    isDataTable(noNumber), false);
  eq('chainRootOf: a cell of the one-row-one-cell element has that element as its chain root',
    chainRootOf(oneCell.children[0].children[0]) === oneCell, true);

  eq('findTargetTable: a click inside the one-row-one-cell element resolves nothing',
    findTargetTable(oneCell.children[0].children[0], { isRegistered: () => false }), null);
  eq('findTargetTable: a click inside the two-rows-no-number element resolves nothing',
    findTargetTable(noNumber.children[0].children[0], { isRegistered: () => false }), null);
})();

// --- a grid the geometry probe qualifies and the data test fails gives no target ---
//
// The two cases above resolve nothing because the geometry probe rejects them
// as well. Six rows of one numeric cell each clear the geometry probe's steps
// (six children holding the same count of children, a flex display, a numeric
// cell, and either a grid role or first cells that line up, by width or by
// shared row edges) and fail the data test at the two-cell gate. The layout
// counter records that the resolution reached the geometry probe, so the null
// comes from the data test on the probe's element.

(function rightClickTarget_aGridThatPassesTheGeometryProbeAndFailsTheDataTestGivesNoTarget() {
  const sixOneCellRows = () => [0, 1, 2, 3, 4, 5].map((i) => makeDgRow(i, ['4,281,905']));
  const cases = [
    { name: 'an unmarked grid', grid: makeDgNode('DIV', 'plain-host', null, sixOneCellRows()) },
    { name: 'a grid with the grid role', grid: makeRoleBearingNest(sixOneCellRows()) },
  ];
  for (const { name, grid } of cases) {
    const styleProbe = makeCountingStyleProbe();
    eq(`right-click target: ${name} of six one-cell rows passes the geometry probe`,
      looksLikeGrid(grid, { styleProbe }), true);
    eq(`right-click target: ${name} of six one-cell rows fails the data test`,
      isDataTable(grid), false);
    const probeAtClick = makeCountingStyleProbe();
    eq(`right-click target: a click in ${name} of six one-cell rows gives no target`,
      findTargetTable(grid.children[0].children[0], { isRegistered: () => false, styleProbe: probeAtClick }) === null, true);
    eq(`right-click target: a click in ${name} of six one-cell rows reaches the geometry probe`,
      probeAtClick.layoutReads > 0, true);
  }
})();

// --- a click inside a registered table resolves it with isNew false ---
//
// The proof goes through the ports the resolver takes, not through the
// source text: opts.isRegistered records the elements the resolver asked the
// registry about, and isNew holds which route resolved the click. The
// registry route returns isNew false; the nomination step returns isNew
// true. The first case in this section clicks the scrolling pane of the same
// grid shape with nothing registered and returns isNew true, so the isNew
// false here stands for the registry route rather than for a resolver that
// never returns a new table.

(function rightClickRegisters_aClickInsideARegisteredTableResolvesItWithIsNewFalse() {
  const grid = makeDatabaseQueryGrid();
  const cell = grid.scrollRowEls[3].children[1];

  const asked = [];
  const result = findTargetTable(cell, {
    isRegistered: (el) => { asked.push(el); return el === grid.scrollPaneEl; },
  });

  eq('findTargetTable: a click inside a registered scrolling pane resolves it',
    result !== null && result.handle === grid.scrollPaneEl, true);
  eq('findTargetTable: the registry route returns isNew false',
    result !== null && result.isNew, false);
  eq('findTargetTable: the registry walk stops at the scrolling pane',
    asked.length > 0 && asked[asked.length - 1] === grid.scrollPaneEl, true);
  eq('findTargetTable: a click inside a registered scrolling pane never passes the wrapper to opts.isRegistered',
    asked.includes(grid.wrapperEl), false);
})();

// --- Edge: a crowded depth falls back outward on a right-click ---

(function rightClickRegisters_edge_aCrowdedDepthFallsBackOutwardOnARightClick() {
  const grid = makeDatabaseQueryGrid({ pinnedColumns: 2 });

  eq('findTargetTable edge: a two-column pinned pane puts two elements at the shipped depth',
    isDataTable(grid.pinnedPaneEl) && isDataTable(grid.scrollPaneEl), true);

  const result = findTargetTable(grid.scrollRowEls[0].children[0], { isRegistered: () => false });
  eq('findTargetTable edge: a click in a nest with two data tables at the shipped depth resolves the wrapper',
    result !== null && result.handle === grid.wrapperEl, true);
})();

// --- Edge: a role-less tree has no chain root ---

(function rightClickRegisters_edge_aRoleLessTreeHasNoChainRoot() {
  withFindTargetEnv([], function () {
    const makeRows5 = () => [
      makeGridRow([{ text: 'A', width: 100 }, { text: '100' }], 'row', 20),
      makeGridRow([{ text: 'B', width: 100 }, { text: '200' }], 'row', 20),
      makeGridRow([{ text: 'C', width: 100 }, { text: '300' }], 'row', 20),
      makeGridRow([{ text: 'D', width: 100 }, { text: '400' }], 'row', 20),
      makeGridRow([{ text: 'E', width: 100 }, { text: '500' }], 'row', 20),
    ];
    const inner = makeWalkEl({ display: 'flex', rows: makeRows5() });
    const outer = makeWalkEl({ display: 'flex', rows: makeRows5() });
    inner.parentElement = outer;
    inner.parentNode = outer;
    outer.parentElement = document.body;
    outer.parentNode = document.body;
    inner.closest = function () { return null; };

    eq('findTargetTable edge: a role-less tree has no chain root',
      chainRootOf(inner), null);
  });
})();

// --- chainRootOf: the nest an arbitrary clicked element sits in ---

(function rightClickRegisters_chainRootOfResolvesTheNestOfAnArbitraryElement() {
  const grid = makeDatabaseQueryGrid();
  const plain = makeDatabaseQueryGrid({ plainWrapper: true });
  const roleLess = makeDgNode('DIV', 'plain-host', null, [makeDgRow(0, ['north', '4,281,905'])]);

  eq('chainRootOf: a null element returns null', chainRootOf(null), null);
  eq('chainRootOf: a role-less tree returns null',
    chainRootOf(roleLess.children[0].children[0]), null);
  eq('chainRootOf: a cell in the scrolling pane returns the wrapper',
    chainRootOf(grid.scrollRowEls[0].children[0]) === grid.wrapperEl, true);
  eq('chainRootOf: a cell in the pinned pane returns the wrapper',
    chainRootOf(grid.pinnedRowEls[0].children[0]) === grid.wrapperEl, true);
  eq('chainRootOf: a plain layer between the wrapper and the panes still returns the wrapper',
    chainRootOf(plain.scrollRowEls[0].children[0]) === plain.wrapperEl, true);
})();

// ---------------------------------------------------------------------------
// Both adapters present a table's rows and cells
// ---------------------------------------------------------------------------

// TA1: NativeTableAdapter round-trip
// Build a native table element, wrap it with makeAdapter(), walk the adapter
// API (getRows → getCells → getText) and assert values match what was put in.
// Also assert getKind() and getElement() returns the element.
(function nativeTableAdapter_roundTrip() {
  const tableEl = makeNativeTableEl([
    [{ tag: 'td', text: '1,234' }, { tag: 'td', text: '5,678' }],
    [{ tag: 'td', text: '9,012' }, { tag: 'td', text: '3,456' }],
  ]);

  const adapter = makeAdapter(tableEl);

  eq('NativeTableAdapter: makeAdapter returns NativeTableAdapter for TABLE element',
    adapter instanceof NativeTableAdapter, true);

  eq('NativeTableAdapter: getElement() returns the original element',
    adapter.getElement(), tableEl);

  eq('NativeTableAdapter: the kind is native',
    adapter.getKind(), 'native');

  const rows = adapter.getRows();
  eq('NativeTableAdapter: getRows() returns 2 rows',
    rows.length, 2);

  const cells0 = rows[0].getCells();
  eq('NativeTableAdapter: row 0 has 2 cells',
    cells0.length, 2);

  eq('NativeTableAdapter: row 0 cell 0 getText() returns "1,234"',
    cells0[0].getText(), '1,234');

  eq('NativeTableAdapter: row 0 cell 1 getText() returns "5,678"',
    cells0[1].getText(), '5,678');

  const cells1 = rows[1].getCells();
  eq('NativeTableAdapter: row 1 cell 0 getText() returns "9,012"',
    cells1[0].getText(), '9,012');

  eq('NativeTableAdapter: row 1 cell 1 getText() returns "3,456"',
    cells1[1].getText(), '3,456');

  // Each cell object must expose .el pointing back to the DOM cell element
  eq('NativeTableAdapter: cell .el is the underlying DOM cell',
    cells0[0].el, tableEl.rows[0].cells[0]);
})();

// TA2: NativeTableAdapter — cell count matches table structure
// A 3-row × 3-column table round-trips with correct row and cell counts.
(function nativeTableAdapter_3x3() {
  const tableEl = makeNativeTableEl([
    [{ tag: 'td', text: 'a' }, { tag: 'td', text: 'b' }, { tag: 'td', text: 'c' }],
    [{ tag: 'td', text: '1' }, { tag: 'td', text: '2' }, { tag: 'td', text: '3' }],
    [{ tag: 'td', text: 'x' }, { tag: 'td', text: 'y' }, { tag: 'td', text: 'z' }],
  ]);

  const adapter = makeAdapter(tableEl);
  const rows = adapter.getRows();

  eq('NativeTableAdapter: 3×3 table — getRows() returns 3 rows',
    rows.length, 3);

  eq('NativeTableAdapter: 3×3 table — row 1 has 3 cells',
    rows[1].getCells().length, 3);

  eq('NativeTableAdapter: 3×3 table — row 2 cell 2 text is "z"',
    rows[2].getCells()[2].getText(), 'z');
})();

// TA3: a div with no rows — makeAdapter returns a GridAdapter that returns the
// div from getElement() and gives no rows.
(function gridAdapter_divWithNoRows() {
  const divEl = makeFakeElement('div');

  const adapter = makeAdapter(divEl);

  eq('GridAdapter: makeAdapter on DIV returns GridAdapter',
    adapter instanceof GridAdapter, true);

  eq('GridAdapter: getElement() returns the div element',
    adapter.getElement(), divEl);

  eq('GridAdapter: a div with no rows gives no rows',
    adapter.getRows().length, 0);
})();

// TA4: roundTable on a div with no rows does not throw: GridAdapter.getRows()
// returns [], so the pass returns no cells.
(function gridAdapter_divWithNoRows_noThrow() {
  const divEl = makeFakeElement('div');

  let threw = false;
  try {
    roundTable(divEl, Object.assign({}, DR_DEFAULTS));
  } catch (e) {
    threw = true;
  }

  eq('GridAdapter: simplifying a div with no rows does not throw',
    threw, false);
})();

// ---------------------------------------------------------------------------
// A cell writes only by patching its text pieces in place
// ---------------------------------------------------------------------------

// TA1b: a native cell writes only through applyPatches, which patches each
// text piece in place and records the original. A writer that assigns a
// cell's textContent or innerHTML flattens the markup of a mixed cell and
// skips that record, so the restore and the lens preview read the rounded
// text as the original. A writer added to this class must patch text pieces
// in place and record the original, as applyPatches does.
(function nativeTableAdapter_hasNoSetText() {
  // Source scan: nothing in the class may assign textContent/innerHTML on a
  // cell. Catches a setText re-added under a different name.
  if (detectCode === null) {
    eq('TA1b: the detection layer\'s source files are in the manifest', false, true);
    return;
  }
  const classBody = sourceBodyOf(detectCode, 'class NativeTableAdapter');

  eq('TA1b (setup): NativeTableAdapter class body located',
    classBody.length > 0, true);

  eq('TA1b: NativeTableAdapter class body has no textContent= assignment',
    /textContent\s*=[^=]/.test(classBody), false);

  eq('TA1b: NativeTableAdapter class body has no innerHTML= assignment',
    /innerHTML\s*=[^=]/.test(classBody), false);
})();

// The writer returns the landed count with each piece's text after the write.
(function patchWriter_returnsPieceTexts() {
  const cell = makeElementNode('', [makeTextNode('A 100 B 200'), makeTextNode(' C 300')]);
  const [first, second] = cell.childNodes;
  // The pieces walk runs with no tree walker in this suite's document.
  let result;
  try {
    result = writePatches(cell, [
      { index: 2, numStr: '100', newNum: '90' },
      { index: 8, numStr: '200', newNum: '250' },
      { index: 14, numStr: '300', newNum: '999' },
      { index: 14, numStr: '777', newNum: '1' },
    ], ['A 100 B 200', ' C 300']);
  } catch (e) {
    eq('patch writer: the writer runs without a tree walker', String(e), null);
    return;
  }
  eq('patch writer: the result carries the landed count', result.landed, 3);
  eq('patch writer: the result lists each piece text after the write, in piece order',
    result.texts, ['A 90 B 250', ' C 999']);
  eq('patch writer: the pieces hold the patched text',
    [first.nodeValue, second.nodeValue], ['A 90 B 250', ' C 999']);
  eq('patch writer: an empty patch list lands nothing and leaves the pieces as they stand',
    writePatches(cell, [], ['A 100 B 200', ' C 300']), { landed: 0, texts: ['A 90 B 250', ' C 999'] });
})();

// ---------------------------------------------------------------------------
// Unmarked variable-row-height grid — structural extraction + rounding
// The headline test: no ARIA roles, no dg-- classes. GridAdapter must fall back
// to direct children as rows and direct row-children as cells.
// ---------------------------------------------------------------------------

(function gr1_unmarkedGrid_extractionAndRounding() {
  // Build a 3×2 grid with numeric values at different magnitudes
  const grid = makeGridWrapper([
    ['8584629', '286'],
    ['1234567', '99'],
    ['7654321', '55'],
  ]);

  const adapter = makeAdapter(grid.wrapperEl);

  eq('makeAdapter returns GridAdapter for div wrapper',
    adapter instanceof GridAdapter, true);

  eq('the kind is grid',
    adapter.getKind(), 'grid');

  const rows = adapter.getRows();
  eq('getRows() returns 3 rows',
    rows.length, 3);

  const cells0 = rows[0].getCells();
  eq('row 0 has 2 cells',
    cells0.length, 2);

  eq('row 0 cell 0 getText() returns "8584629"',
    cells0[0].getText(), '8584629');

  cells0[0].applyPatches([{ index: 0, numStr: '8584629', newNum: '8500000' }], { value: cells0[0].getText() });

  // The dr-ext-rounded class must be on the cell element
  eq('after applyPatches, cell carries dr-ext-rounded class',
    grid.cellEls[0].classList.contains('dr-ext-rounded'), true);
})();

// ---------------------------------------------------------------------------
// .dg--virtual-row / .dg--cell shaped grid — path extracts via library selectors
// ---------------------------------------------------------------------------

(function gr2_dgGrid_extraction() {
  const grid = makeGridWrapper([
    ['1000000', '500'],
    ['2000000', '750'],
  ], { useDgClasses: true });

  const adapter = makeAdapter(grid.wrapperEl);

  const rows = adapter.getRows();
  eq('dg-- grid getRows() returns 2 rows',
    rows.length, 2);

  const cells = rows[0].getCells();
  eq('dg-- grid row 0 has 2 cells',
    cells.length, 2);

  eq('dg-- grid row 0 cell 0 text is "1000000"',
    cells[0].getText(), '1000000');
})();

// ---------------------------------------------------------------------------
// nodeValue write asserts NODE IDENTITY — the regression guard for the
// reconciler crash. The rule: patch in place, never replace the node.
// ---------------------------------------------------------------------------

(function gr3_nodeIdentityPreservation() {
  const grid = makeGridWrapper([
    ['9876543', '123'],
  ]);

  const adapter = makeAdapter(grid.wrapperEl);
  const rows = adapter.getRows();
  const cellObj = rows[0].getCells()[0];

  // Capture the Text node object reference BEFORE the write.
  const textNodeBefore = grid.cellEls[0].childNodes[0];
  const childCountBefore = grid.cellEls[0].childNodes.length;

  // Round via applyPatches
  cellObj.applyPatches([{ index: 0, numStr: '9876543', newNum: '9900000' }], { value: cellObj.getText() });

  // The Text node reference must be the SAME object.
  const textNodeAfter = grid.cellEls[0].childNodes[0];

  eq('text node object identity preserved after applyPatches (same reference)',
    textNodeAfter === textNodeBefore, true);

  eq('text node nodeValue was patched to rounded value',
    textNodeAfter.nodeValue, '9900000');

  // The cell's child node list length must be unchanged (no insertion/removal)
  eq('cell childNodes.length unchanged after applyPatches (no appendChild/removeChild)',
    grid.cellEls[0].childNodes.length, childCountBefore);
})();

// ---------------------------------------------------------------------------
// the write path does NOT use textContent/innerHTML — source-level
// guard. Forbidden: cell.textContent=, cell.innerHTML=, removeChild,
// appendChild on a cell during a write. gr3_nodeIdentityPreservation above
// checks that the text node keeps its identity; this test scans the
// source for the critical prohibition: the cell object every kind shares
// (applyPatches), the patch writer it calls, and the piece restore.
// ---------------------------------------------------------------------------

(function gr3b_noTextContentWriteInWritePath() {
  const src = allContentSrc;
  const bodies = ['function makeCellObj(', 'function writePatches(', 'function restoreTextPieces(']
    .map((signature) => sourceBodyOf(src, signature));

  eq('the write path source is found',
    bodies.every((body) => body.length > 0), true);

  // No 'textContent =' assignment anywhere on the write path.
  eq('the write path contains no textContent= assignment',
    bodies.some((body) => /textContent\s*=(?!=)/.test(body)), false);

  // The writer and the restore write through nodeValue.
  eq('the patch writer and the piece restore write through nodeValue',
    /\.nodeValue\s*=(?!=)/.test(bodies[1]) && /\.nodeValue\s*=(?!=)/.test(bodies[2]), true);
})();

// applyPatches is a no-op when the cell has no text node
(function gr6d_applyPatches_noopWhenNoTextNode() {
  // Build a cell with no text node
  const emptyCell = makeElementNode('empty-cell', []);
  emptyCell.querySelector = function() { return null; };

  const adapter = makeAdapter(
    (function() {
      const wrapEl = makeElementNode('wrapper', []);
      wrapEl.tagName = 'DIV';
      wrapEl.dataset = {};
      wrapEl.querySelector = function() { return null; };
      wrapEl.querySelectorAll = function() { return []; };
      wrapEl.matches = function() { return false; };
      return wrapEl;
    })()
  );

  // Directly call makeCellObj to get a cell object for our empty cell
  const cellObj = makeCellObj(emptyCell, adapter.originalsPort);

  let threw = false;
  try {
    cellObj.applyPatches([{ index: 0, numStr: '123', newNum: 'should-be-noop' }], { value: cellObj.getText() });
  } catch (e) {
    threw = true;
  }

  eq('a write to a cell with no text piece does not throw',
    threw, false);

  eq('a write to a cell with no text piece: the cell carries no marker class',
    emptyCell.classList.contains('dr-ext-rounded'), false);
})();

// isDataTable returns true for a grid with numeric cells
(function gr6f_isDataTable_numericGrid() {
  const grid = makeGridWrapper([
    ['Name', '1234567'],
    ['Foo',  '9876543'],
    ['Bar',  '5555555'],
  ]);

  // isDataTable calls makeAdapter(el).getRows(), so the wrapper must be a div
  eq('isDataTable returns true for grid with numeric cells',
    isDataTable(grid.wrapperEl), true);
})();

// isDataTable returns false for an all-text grid (no finite numbers)
(function gr6g_isDataTable_allTextGrid() {
  const grid = makeGridWrapper([
    ['Name',  'City'],
    ['Alice', 'Paris'],
    ['Bob',   'Berlin'],
    ['Carol', 'Tokyo'],
  ]);

  eq('isDataTable returns false for all-text grid (no numeric cells)',
    isDataTable(grid.wrapperEl), false);
})();

// A grid cell's write: getText after applyPatches returns the stored original
(function gr6i_applyPatches_getTextRoundTrip() {
  const grid = makeGridWrapper([['9876543']]);
  const adapter = makeAdapter(grid.wrapperEl);
  const cellObj = adapter.getRows()[0].getCells()[0];

  eq('(setup): getText before applyPatches returns original',
    cellObj.getText(), '9876543');

  cellObj.applyPatches([{ index: 0, numStr: '9876543', newNum: '9900000' }], { value: cellObj.getText() });

  // getText after the write returns the ORIGINAL, so a re-round starts from
  // the original text.
  eq('a grid cell of 9876543 written to 9900000: the classified text stays 9876543',
    cellObj.getText(), '9876543');
})();

// The write path is nodeValue-only (see "Every write is a patch inside one
// text piece" in docs/design.md): the cell object's applyPatches calls
// writePatches, which assigns nodeValue, never cell.innerHTML.
//
// Source-level assertion: the cell object every kind shares, the patch
// writer, the piece restore, and the controller's restore hold no
// innerHTML= assignment. A native restore writes text pieces too, so no
// write path on any kind assigns markup.
(function gr6j_writePath_sourceGuard_noInnerHTML() {
  const src = allContentSrc;
  const bodies = ['function makeCellObj(', 'function writePatches(', 'function restoreTextPieces(',
    'function restoreTable(', 'function releaseCell(']
    .map((signature) => sourceBodyOf(src, signature));

  eq('the write path has no innerHTML= assignment',
    bodies.every((body) => body.length > 0 && !/innerHTML\s*=(?!=)/.test(body)), true);

  // The cell object writes through the patch writer, and the patch writer
  // writes through nodeValue (the only permitted write).
  eq('applyPatches writes through the patch writer, which assigns nodeValue',
    /writePatches\(/.test(bodies[0]) && /\.nodeValue\s*=(?!=)/.test(bodies[1]), true);
})();

// ---------------------------------------------------------------------------
// A table hidden from screen readers or drawn off-screen is an accessibility artifact
// ---------------------------------------------------------------------------
//
// isAccessibilityArtifact(table) returns true when EITHER signal holds:
//   Signal 1 – table or any ancestor has aria-hidden="true"
//   Signal 2 – nearest positioned ancestor (or the table itself) has
//               left <= DR_DETECTION_SETTINGS.offscreenLeftPx (-9999)
// Returns false for an ordinary on-screen 2-column numeric table.
//
// Mock-building helpers:
//   makeStubEl(attrs)  – minimal element node with getAttribute / parentElement / style
//   chainParents(child, ...parents)  – link elements into a parentElement chain
//   makePositionedAncestor(styleProps)  – element with style.position = 'absolute'

// ---------------------------------------------------------------------------
// Signal 1: aria-hidden="true" on the table itself
// ---------------------------------------------------------------------------
(function accessibilityArtifact_signal1_selfHidden() {
  const table = makeStubEl({ tagName: 'TABLE', attrs: { 'aria-hidden': 'true' } });
  eq('isAccessibilityArtifact: aria-hidden="true" on table itself -> true',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), true);
})();

// Signal 1: aria-hidden="true" on immediate parent
(function accessibilityArtifact_signal1_parentHidden() {
  const table = makeStubEl({ tagName: 'TABLE' });
  const parent = makeStubEl({ tagName: 'DIV', attrs: { 'aria-hidden': 'true' } });
  chainParents(table, parent);
  eq('isAccessibilityArtifact: aria-hidden="true" on immediate parent -> true',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), true);
})();

// Signal 1: aria-hidden="true" several ancestors up (nested deeply)
(function accessibilityArtifact_signal1_deepAncestorHidden() {
  const table      = makeStubEl({ tagName: 'TABLE' });
  const tbody      = makeStubEl({ tagName: 'TBODY' });
  const innerDiv   = makeStubEl({ tagName: 'DIV' });
  const middleDiv  = makeStubEl({ tagName: 'DIV' });
  const outerDiv   = makeStubEl({ tagName: 'DIV', attrs: { 'aria-hidden': 'true' } });
  chainParents(table, tbody, innerDiv, middleDiv, outerDiv);
  eq('isAccessibilityArtifact: aria-hidden="true" several levels up -> true',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), true);
})();

// Edge: aria-hidden="false" must NOT trigger signal 1
(function accessibilityArtifact_signal1_ariaHiddenFalse() {
  const table  = makeStubEl({ tagName: 'TABLE', attrs: { 'aria-hidden': 'false' } });
  const parent = makeStubEl({ tagName: 'DIV',   attrs: { 'aria-hidden': 'false' } });
  chainParents(table, parent);
  eq('isAccessibilityArtifact: aria-hidden="false" does NOT trigger -> false',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), false);
})();

// ---------------------------------------------------------------------------
// A table drawn off-screen, or inside its nearest positioned ancestor drawn
// off-screen, is an accessibility artifact
// ---------------------------------------------------------------------------

// Signal 2: positioned ancestor with left: -10000px (Kaggle evidence)
(function accessibilityArtifact_signal2_offscreenLeft_minus10000() {
  const table  = makeStubEl({ tagName: 'TABLE' });
  const posAnc = makePositionedAncestor({ left: '-10000px' });
  chainParents(table, posAnc);
  eq('isAccessibilityArtifact: positioned ancestor left=-10000px -> true',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), true);
})();

// Signal 2: positioned ancestor at exactly the threshold value (-9999px)
(function accessibilityArtifact_signal2_offscreenLeft_exactThreshold() {
  const table  = makeStubEl({ tagName: 'TABLE' });
  const posAnc = makePositionedAncestor({ left: '-9999px' });
  chainParents(table, posAnc);
  eq('isAccessibilityArtifact: positioned ancestor left=-9999px (at threshold) -> true',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), true);
})();

// Signal 2: table itself is positioned and off-screen (no separate ancestor)
(function accessibilityArtifact_signal2_tableSelfOffscreen() {
  const table = makeStubEl({ tagName: 'TABLE', style: { position: 'absolute', left: '-10000px' } });
  eq('isAccessibilityArtifact: table itself is positioned with left=-10000px -> true',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), true);
})();

// Edge: left value just ABOVE threshold (-9998px) must NOT trigger
(function accessibilityArtifact_signal2_leftJustAboveThreshold() {
  const table  = makeStubEl({ tagName: 'TABLE' });
  const posAnc = makePositionedAncestor({ left: '-9998px' });
  chainParents(table, posAnc);
  eq('isAccessibilityArtifact: positioned ancestor left=-9998px (above threshold) -> false',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), false);
})();

// Edge: non-positioned ancestor with extreme left — should NOT count because the
// ancestor is not positioned; no positioned ancestor found so checkEl = table,
// and table has no extreme left.
(function accessibilityArtifact_signal2_nonPositionedAncestorIgnored() {
  const table   = makeStubEl({ tagName: 'TABLE' });
  // wrapper has no inline style.position and getComputedStyle returns '' for position
  const wrapper = makeStubEl({ tagName: 'DIV', style: { left: '-10000px' } });
  chainParents(table, wrapper);
  // No positioned ancestor found → checkEl = table (which has no extreme left)
  eq('isAccessibilityArtifact: non-positioned ancestor with extreme left -> false',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), false);
})();

// Edge: no positioned ancestor found at all — no crash
(function accessibilityArtifact_noPosAncestor() {
  const table = makeStubEl({ tagName: 'TABLE' });
  // No parentElement — predicate must not throw and returns false
  eq('isAccessibilityArtifact: no positioned ancestor, no signals -> false',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), false);
})();

// ---------------------------------------------------------------------------
// Negative case: ordinary on-screen 2-column numeric table
// ---------------------------------------------------------------------------
(function accessibilityArtifact_negative_ordinaryTable() {
  const table  = makeStubEl({ tagName: 'TABLE' });
  const parent = makeStubEl({ tagName: 'DIV' });
  chainParents(table, parent);
  // No aria-hidden, no off-screen left, no positioned ancestor → false
  eq('isAccessibilityArtifact: ordinary on-screen numeric table -> false',
    isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), false);
})();

// ---------------------------------------------------------------------------
// Guard: invalid / null input
// ---------------------------------------------------------------------------
(function accessibilityArtifact_nullInput() {
  eq('isAccessibilityArtifact: null -> false',
    isAccessibilityArtifact(null), false);
})();

(function accessibilityArtifact_noGetAttribute() {
  eq('isAccessibilityArtifact: plain object without getAttribute -> false',
    isAccessibilityArtifact({}), false);
})();

// --- load-time scan: accessibility artifacts (aria-hidden ancestor) get NO table pillbox ---
// Build N=3 accessibility artifacts (aria-hidden parent), all valid data tables.
// After the load-time scan none of them should be in tablePillboxes.

(function loadTimeScan_ariaHiddenArtifacts_zeroTablePillboxes() {
  function makeAriaHiddenArtifact() {
    const t = makePass1DataTable();
    // aria-hidden="true" on the immediate parent (Signal 1)
    const hiddenParent = {
      tagName: 'DIV',
      getAttribute: function(name) { return name === 'aria-hidden' ? 'true' : null; },
      style: {},
      parentElement: null,
      parentNode: null,
    };
    t.parentElement = hiddenParent;
    t.parentNode    = null;
    return t;
  }

  const artifacts = [makeAriaHiddenArtifact(), makeAriaHiddenArtifact(), makeAriaHiddenArtifact()];

  // Sanity: each artifact is a valid data table (isDataTable guard is NOT the cause of skip)
  eq('data test: an aria-hidden accessibility artifact holding numbers passes',
    isDataTable(artifacts[0]), true);

  runPass1WithTables(artifacts);

  const tablePillboxesCreated = artifacts.filter(t => tablePillboxes.has(t)).length;
  eq('load-time scan: 3 aria-hidden accessibility artifacts → ZERO table pillboxes created',
    tablePillboxesCreated, 0);

  cleanupPass1Tables(artifacts);
})();

// --- load-time scan: accessibility artifacts (off-screen left) get NO table pillbox ---
// Build N=2 accessibility artifacts with positioned ancestor left=-10000px.

(function loadTimeScan_offscreenLeftArtifacts_zeroTablePillboxes() {
  function makeOffscreenArtifact() {
    const t = makePass1DataTable();
    // Positioned ancestor with extreme left (Signal 2)
    const posAnc = {
      tagName: 'DIV',
      getAttribute: function() { return null; },
      style: { position: 'absolute', left: '-10000px' },
      parentElement: null,
      parentNode: null,
      querySelector: function() { return null; },
      querySelectorAll: function() { return []; },
    };
    t.parentElement = posAnc;
    t.parentNode    = null;
    return t;
  }

  const artifacts = [makeOffscreenArtifact(), makeOffscreenArtifact()];

  // Sanity check
  eq('data test: an off-screen accessibility artifact holding numbers passes',
    isDataTable(artifacts[0]), true);

  runPass1WithTables(artifacts);

  const tablePillboxesCreated = artifacts.filter(t => tablePillboxes.has(t)).length;
  eq('load-time scan: 2 off-screen accessibility artifacts → ZERO table pillboxes created',
    tablePillboxesCreated, 0);

  cleanupPass1Tables(artifacts);
})();

// --- load-time scan: a normal on-screen table still gets exactly ONE table pillbox ---

(function loadTimeScan_realTable_getsOneTablePillbox() {
  const realTable = makePass1DataTable();
  // No aria-hidden, no positioned ancestor → isAccessibilityArtifact returns false
  const wrapper = {
    tagName: 'DIV',
    getAttribute: function() { return null; },
    style: {},
    parentElement: null,
    parentNode: null,
  };
  realTable.parentElement = wrapper;
  realTable.parentNode    = null;

  // Sanity checks
  eq('data test: an on-screen table holding numbers passes',
    isDataTable(realTable), true);
  eq('isAccessibilityArtifact: an on-screen table with no aria-hidden gives false',
    isAccessibilityArtifact(realTable, { styleProbe: inlineStyleProbe }), false);

  runPass1WithTables([realTable]);

  eq('load-time scan: normal on-screen table → exactly ONE table pillbox created',
    tablePillboxes.has(realTable), true);

  cleanupPass1Tables([realTable]);
})();

// --- load-time scan adversarial: mix of artifacts + real tables in one scan ---
// Only the real tables should get table pillboxes; count equals exactly the number of real tables.

(function loadTimeScan_mixedFixture_onlyRealTablesGetTablePillboxes() {
  // Two accessibility artifacts (aria-hidden ancestor)
  function makeAriaHiddenArtifact() {
    const t = makePass1DataTable();
    const hiddenParent = {
      tagName: 'DIV',
      getAttribute: function(name) { return name === 'aria-hidden' ? 'true' : null; },
      style: {},
      parentElement: null,
      parentNode: null,
    };
    t.parentElement = hiddenParent;
    t.parentNode    = null;
    return t;
  }

  // One artifact with off-screen left
  function makeOffscreenArtifact() {
    const t = makePass1DataTable();
    const posAnc = {
      tagName: 'DIV',
      getAttribute: function() { return null; },
      style: { position: 'absolute', left: '-10000px' },
      parentElement: null,
      parentNode: null,
      querySelector: function() { return null; },
      querySelectorAll: function() { return []; },
    };
    t.parentElement = posAnc;
    t.parentNode    = null;
    return t;
  }

  // Two real on-screen tables
  function makeRealTable() {
    const t = makePass1DataTable();
    const wrapper = {
      tagName: 'DIV',
      getAttribute: function() { return null; },
      style: {},
      parentElement: null,
      parentNode: null,
    };
    t.parentElement = wrapper;
    t.parentNode    = null;
    return t;
  }

  const artifact1 = makeAriaHiddenArtifact();
  const artifact2 = makeAriaHiddenArtifact();
  const artifact3 = makeOffscreenArtifact();
  const real1    = makeRealTable();
  const real2    = makeRealTable();

  // Interleave so the scan reads them in mixed order
  const allTables = [artifact1, real1, artifact2, real2, artifact3];

  runPass1WithTables(allTables);

  const artifacts = [artifact1, artifact2, artifact3];
  const reals    = [real1, real2];

  const artifactTablePillboxes = artifacts.filter(t => tablePillboxes.has(t)).length;
  const realTablePillboxes    = reals.filter(t => tablePillboxes.has(t)).length;

  eq('load-time scan (mix): accessibility artifacts get ZERO table pillboxes',
    artifactTablePillboxes, 0);
  eq('load-time scan (mix): real tables each get a table pillbox — count equals 2',
    realTablePillboxes, 2);

  cleanupPass1Tables(allTables);
})();

// --- load-time scan: a non-data real table gets no table pillbox ---
// (edge: if a real table fails isDataTable, no table pillbox either — confirm the skip
// here is from isDataTable, not from isAccessibilityArtifact)
(function loadTimeScan_nonDataRealTable_noTablePillbox() {
  // 1-row table: fails isDataTable (< 2 rows)
  const nonDataTable = Object.assign(makeFakeElement('table'), {
    rows: [{ cells: [makeFakeTextCell('100'), makeFakeTextCell('200')] }],
    querySelector: () => null,
  });
  nonDataTable.setBox({ top: 10, left: 10, width: 90, height: 40 });

  // Confirm isAccessibilityArtifact is false (skip is NOT from the artifact guard)
  eq('isAccessibilityArtifact: an on-screen one-row table gives false',
    isAccessibilityArtifact(nonDataTable), false);
  // Confirm isDataTable is false
  eq('data test: an on-screen one-row table of numbers fails',
    isDataTable(nonDataTable), false);

  runPass1WithTables([nonDataTable]);

  eq('load-time scan: non-data real table gets no table pillbox',
    tablePillboxes.has(nonDataTable), false);

  cleanupPass1Tables([nonDataTable]);
})();

// --- load-time scan: a second scan does NOT create a second table pillbox for a real table ---
// (regression guard: tablePillboxes.has check prevents double-insertion)
(function loadTimeScan_duplicateRun_noDoubleTablePillbox() {
  const realTable = makePass1DataTable();
  const wrapper = {
    tagName: 'DIV',
    getAttribute: function() { return null; },
    style: {},
    parentElement: null,
    parentNode: null,
  };
  realTable.parentElement = wrapper;
  realTable.parentNode    = null;

  // First run
  runPass1WithTables([realTable]);

  // Second run — table already in tablePillboxes; the scan should skip it.
  // We verify the table pillbox is not re-inserted: since WeakMap.set overwrites,
  // a re-create would swap the button object, so we check its identity holds.
  const buttonAfterFirst = tablePillboxes.get(realTable);
  runPass1WithTables([realTable]);
  const buttonAfterSecond = tablePillboxes.get(realTable);

  eq('load-time scan: a second scan does not replace the existing table pillbox (same object)',
    buttonAfterFirst === buttonAfterSecond, true);

  cleanupPass1Tables([realTable]);
})();

// ---------------------------------------------------------------------------
// A grid whose data rows are bare <tr> elements inside a row group, with
// header and summary rows outside it (e.g. Kaggle's Data Explorer), gives
// every <tr> row, outside rows included. Standard ARIA only.
// ---------------------------------------------------------------------------

(function gridRowgroup_selectorFromGroup_universeFromGrid() {
  const grid = makeKaggleLikeGrid([
    ['2021-12-15', '5083.954', '8940'],
    ['2022-03-01', '3827.658', '1151'],
    ['2022-02-25', '2618.087', '122'],
  ]);
  const adapter = makeAdapter(grid);
  const rows = adapter.getRows();

  eq('grid-rowgroup: getRows() returns all 5 <tr> rows — header and stats included, desc block excluded',
    rows.length, 5);
  eq('grid-rowgroup: the first row is the header row, not the role="row" desc block',
    rows[0].getCells()[0].getText(), 'Release_Date');
  eq('grid-rowgroup: the data rows follow the header and stats rows',
    rows[2].getCells()[0].getText(), '2021-12-15');
  eq('grid-rowgroup: grid with bare-<tr> data rows is a data table',
    isDataTable(grid), true);
})();

// ---------------------------------------------------------------------------
// A grid with no row group gives its bare <tr> rows as orphan rows
// ---------------------------------------------------------------------------

(function gridOrphanTr_noRowgroup() {
  const dataTrs = [makeTrRow(['a', '10']), makeTrRow(['b', '20'])];
  const wrapper = makeElementNode('grid', dataTrs);
  wrapper.tagName = 'DIV';
  wrapper.matches = () => false;
  wrapper.querySelector = () => null;
  wrapper.querySelectorAll = function(sel) {
    if (sel === 'tr') return dataTrs;
    return []; // no rowgroup, no role="row", no dg classes
  };

  const adapter = makeAdapter(wrapper);
  eq('grid-orphan-tr: getRows() finds bare <tr> rows when no rowgroup present',
    adapter.getRows().length, 2);
  eq('grid-orphan-tr: numeric cell readable',
    adapter.getRows()[0].getCells()[1].getText(), '10');
})();

// ---------------------------------------------------------------------------
// A row group determines the row shape, not the row
// set. The rows found inside it determine the winning selector; the row list is
// then the whole grid's matches for that selector, so header and summary rows
// outside the group are rows like any other. Only the shipped first-row and
// first-column defaults hold rows: the header row holds because it is the
// grid's literal first row, and a Total row below the group rounds with the
// data.
// ---------------------------------------------------------------------------

// Row universe: role="row" grid with a header row before the group and a
// summary row after it — all four rows come back, in document order.
(function gridRowUniverse_roleRows() {
  const g = makeRowgroupRoleGrid(
    ['Region', 'Q1'],
    [['1111111', '1482391'], ['2222222', '918554']],
    ['Total', '2400945']
  );
  const rows = makeAdapter(g.wrapperEl).getRows();
  const firstCellText = function(row) {
    return row ? row.getCells()[0].getText() : '(missing row)';
  };
  eq('row-universe: header, data, and summary rows all count as rows',
    rows.length, 4);
  eq('row-universe: the header row is the grid\'s first row',
    firstCellText(rows[0]), 'Region');
  eq('row-universe: the summary row is the grid\'s last row',
    firstCellText(rows[3]), 'Total');
})();

// Row universe: two rowgroups with rows outside and between them — every
// row of the winning shape comes back, in document order.
(function gridRowUniverse_twoRowgroups() {
  function makeRoleRow(cellTexts) {
    const cellEls = cellTexts.map(makeGridCellWithTextNode);
    const row = makeElementNode('g-row', cellEls);
    row.children = cellEls;
    row.querySelectorAll = function(sel) {
      return sel === GRID_CELL_SELECTOR ? cellEls : [];
    };
    return row;
  }
  const header = makeRoleRow(['Region', 'Q1']);
  const a1 = makeRoleRow(['North', '100']);
  const a2 = makeRoleRow(['South', '200']);
  const sep = makeRoleRow(['Subtotal', '300']);
  const b1 = makeRoleRow(['West', '400']);

  const groupA = makeElementNode('', [a1, a2]);
  groupA.querySelectorAll = (sel) => (sel === '[role="row"]' ? [a1, a2] : []);
  const groupB = makeElementNode('', [b1]);
  groupB.querySelectorAll = (sel) => (sel === '[role="row"]' ? [b1] : []);

  const wrapper = makeElementNode('aria-grid', [header, groupA, sep, groupB]);
  wrapper.tagName = 'DIV';
  wrapper.matches = () => false;
  wrapper.querySelector = () => null;
  wrapper.querySelectorAll = function(sel) {
    if (sel === '[role="rowgroup"]') return [groupA, groupB];
    if (sel === '[role="row"]') return [header, a1, a2, sep, b1]; // document order
    return [];
  };

  const rows = makeAdapter(wrapper).getRows();
  eq('row-universe: two rowgroups — all five rows come back in document order',
    rows.map(function(r) { return r.getCells()[0].getText(); }).join(','),
    'Region,North,South,Subtotal,West');
})();

// #513: a row label carrying the row-header role beside cell-role elements
// is a cell, so it counts as column A the way a native table's row header
// does. The grid is the order-summary shape with invented values.
(function gridHeaderRoles_rowHeaderLabelIsColumnA() {
  const g = rwBuildLabelledGrid();
  const rows = makeAdapter(g.table).getRows();
  const texts = rows.map((row) => row.getCells().map((cell) => cell.getText().trim()));
  eq('#513: every body row reads two cells, the label first',
    texts.slice(1).map((row) => row.length), [2, 2, 2, 2, 2]);
  eq('#513: the label column holds the visible labels, tooltip text included under the nested label',
    texts.slice(1).map((row) => row[0]),
    ['Subtotal · 2 items', 'Shipping', 'DutiesShipped from another country.', 'Taxes', 'Total']);
  eq('#513: the amount column holds the amounts',
    texts.slice(1).map((row) => row[1]),
    ['$48.60', '$12.00', '$7.35', '$9.84', 'CAD$77.79']);
  eq('#513: the header row still reads its two column headers',
    texts[0], ['Item', 'Amount']);
})();

// #513: a header row that holds a cell-role corner beside column-header
// elements reads every one of them, in document order.
(function gridHeaderRoles_cornerCellBesideColumnHeaders() {
  const headerRow = rwEl('div', { role: 'row' }, [
    rwEl('div', { role: 'cell' }, [rwText('')]),
    rwEl('div', { role: 'columnheader' }, [rwText('Q1')]),
    rwEl('div', { role: 'columnheader' }, [rwText('Q2')]),
  ]);
  const dataRow = rwEl('div', { role: 'row' }, [
    rwEl('div', { role: 'rowheader' }, [rwText('North')]),
    rwEl('div', { role: 'cell' }, [rwText('1,482,391')]),
    rwEl('div', { role: 'cell' }, [rwText('918,554')]),
  ]);
  const table = rwEl('div', { role: 'grid' }, [headerRow, rwEl('div', { role: 'rowgroup' }, [dataRow])]);
  const rows = makeAdapter(table).getRows();
  eq('#513: the corner cell and both column headers come back as three cells',
    rows[0].getCells().map((cell) => cell.getText()), ['', 'Q1', 'Q2']);
  eq('#513: the data row reads label and two amounts',
    rows[1].getCells().map((cell) => cell.getText()), ['North', '1,482,391', '918,554']);
})();

// #513: an interactive grid tags its values with the grid-cell role. A row
// label with the row-header role beside them reads with every value, and
// the grid still passes the data test.
(function gridHeaderRoles_rowHeaderBesideGridCells() {
  const headerRow = rwEl('div', { role: 'row' }, [
    rwEl('div', { role: 'columnheader' }, [rwText('Region')]),
    rwEl('div', { role: 'columnheader' }, [rwText('Q1')]),
  ]);
  const dataRow = (label, value) => rwEl('div', { role: 'row' }, [
    rwEl('div', { role: 'rowheader' }, [rwText(label)]),
    rwEl('div', { role: 'gridcell' }, [rwText(value)]),
  ]);
  const group = rwEl('div', { role: 'rowgroup' }, [dataRow('North', '1,482,391'), dataRow('South', '918,554')]);
  const table = rwEl('div', { role: 'grid' }, [headerRow, group]);
  const rows = makeAdapter(table).getRows();
  eq('#513 grid cells: each row reads its label and its value',
    rows.map((row) => row.getCells().map((cell) => cell.getText())),
    [['Region', 'Q1'], ['North', '1,482,391'], ['South', '918,554']]);
  eq('#513 grid cells: the grid passes the data test', isDataTable(table), true);
})();

// Detection: the row universe starts at the header row, and a wide header
// of text labels must not exhaust the data-test budget before the scan
// reaches a data row (a six-column sales grid whose data rows lead with four
// text cells keeps its table pillbox).
(function gridRowUniverse_isDataTable_wideHeader() {
  const g = makeRowgroupRoleGrid(
    ['Region', 'Country', 'Segment', 'Channel', 'Units', 'Revenue'],
    [['North', 'Canada', 'Retail', 'Web', '120', '1482391']],
    null
  );
  eq('row-universe: a grouped grid with a wide text header still passes the data test',
    isDataTable(g.wrapperEl), true);
})();

// ---------------------------------------------------------------------------
// The data test spends one budget of
// DR_DETECTION_SETTINGS.dataTestCellBudget cell reads, walked in document order and
// stopped at the first cell that counts, on native tables and grids alike.
// isDataTable and DR_DETECTION_SETTINGS.dataTestCellBudget live in
// chrome-extension/lib/dr-table/detect.js and chrome-extension/constants.js.
// ---------------------------------------------------------------------------

// a grid whose first data row leads with eleven text cells before its
// first number. The data test walks every cell in document order, so the
// number still falls inside it.
(function dataTestBudget_grid_numberInTwelfthColumnPasses() {
  const header = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  const firstDataRow = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', '42'];
  const g = makeRowgroupRoleGrid(header, [firstDataRow], null);
  eq('data test: a grid whose first number sits in the twelfth column of its first data row passes',
    isDataTable(g.wrapperEl), true);
})();

// a native table large enough to cross the budget. The budget reads
// cells in document order, header row included, and stops at the first
// number. A table with no number inside the budget fails; the same table
// with a number at the budget-th cell passes; the same table with its only
// number one cell past the budget fails.
(function dataTestBudget_nativeTable_boundary() {
  const budget = DR_DETECTION_SETTINGS.dataTestCellBudget;
  const cols = 101;
  const rows = Math.ceil((budget + 1) / cols);

  const noNumberTable = makeNativeTableEl(buildBudgetTableRowsSpec(rows, cols, null));
  eq('data test: a native table holding no number within the budget of cell reads fails',
    isDataTable(noNumberTable), false);

  const atBudgetTable = makeNativeTableEl(buildBudgetTableRowsSpec(rows, cols, budget));
  eq('data test: the same table with a number at the budget-th cell passes',
    isDataTable(atBudgetTable), true);

  const pastBudgetTable = makeNativeTableEl(buildBudgetTableRowsSpec(rows, cols, budget + 1));
  eq('data test: the same table with its only number one cell past the budget fails',
    isDataTable(pastBudgetTable), false);
})();

// a native table of three rows by two cells with one number still
// passes. The budget does not disturb a table well inside it.
(function dataTestBudget_smallNativeTablePasses() {
  const table = makeNativeTableEl([
    [{ tag: 'td', text: 'Name' }, { tag: 'td', text: 'Role' }],
    [{ tag: 'td', text: 'Alice' }, { tag: 'td', text: 'Eng' }],
    [{ tag: 'td', text: 'Bob' }, { tag: 'td', text: '42' }],
  ]);
  eq('data test: a three-row, two-cell native table with one number passes',
    isDataTable(table), true);
})();

// The detection layer and the files it reads, in manifest order:
// constants.js for DR_DETECTION_SETTINGS and the settings contract, the
// number library for the cell read, and the classification ladder and the
// table step, which the data test runs through the rounding pass's per-cell
// read (classifyTableCell) and the column post-pass. Each is framework-free,
// so the sandboxes below carry no browser dependency.
const detectionSandboxCode = [
  constantsCode, readerCode, numberTextCode, sourceByName('core/identifiers.js'),
  detectCode, ladderCode, sourceByName('core/table.js'),
].join('\n');

// jsdom-less criterion: detect.js is evaluated with the files it reads —
// constants.js, the number library, and the classification ladder — and
// nothing else, in a vm context with no
// `chrome`, no `window`, and no `getComputedStyle` at all, against a minimal
// fake document holding one plain <table>. Detection must still find the
// table and must not throw — this is the acceptance bar for "runs under
// jsdom-style stubs with no browser globals."
(function detectionRunsWithNoBrowserGlobals() {
  if (detectCode === null || constantsCode === null) {
    eq('jsdom-less: constants.js and the detection layer\'s source files are in the manifest', false, true);
    return;
  }
  const vm = require('vm');

  const fakeTable = {
    tagName: 'TABLE',
    rows: [
      { cells: [withTextPiece({ textContent: 'Name' }), withTextPiece({ textContent: '100' })] },
      { cells: [withTextPiece({ textContent: 'Foo' }),  withTextPiece({ textContent: '200' })] },
    ],
  };
  const fakeDoc = {
    querySelectorAll(sel) {
      if (sel === 'table') return [fakeTable];
      return [];
    },
  };

  // The sandbox carries ONLY fakeDoc/fakeTable and whatever the files in
  // detectionSandboxCode declare — no window, no getComputedStyle, no
  // chrome, no document global.
  const sandbox = { fakeDoc, fakeTable, results: null, threw: null };
  const ctx = vm.createContext(sandbox);

  vm.runInContext(
    detectionSandboxCode + `
    try {
      var found = DR_DETECTION.scanTables(fakeDoc);
      results = {
        isDataTable: DR_DETECTION.isDataTable(fakeTable),
        tablesFound: found.length,
        firstIsFakeTable: found[0].outcome === 'selected' && found[0].selected === fakeTable,
      };
    } catch (e) {
      threw = e.message;
    }
    `,
    ctx
  );

  eq('jsdom-less: detection does not throw with no chrome/window/getComputedStyle',
    sandbox.threw, null);
  eq('jsdom-less: isDataTable finds a plain 2x2 numeric table with no getComputedStyle',
    sandbox.results && sandbox.results.isDataTable, true);
  eq('jsdom-less: the table scan finds the one plain table under a minimal fake document',
    sandbox.results && sandbox.results.tablesFound, 1);
  eq('jsdom-less: the table scan selects the same table object',
    sandbox.results && sandbox.results.firstIsFakeTable, true);
})();

// The detection settings' expected values, written out as literals, so the
// pin catches a change to any value. Key order matches DR_DETECTION_SETTINGS's
// declaration, because eq() compares through JSON.stringify.
const EXPECTED_DETECTION_SETTINGS = {
  nestingDepth: 1,
  gridMinChildren: 4,
  gridWalkDepthCap: 15,
  gridSampleSize: 10,
  gridAlignmentAgreement: 0.8,
  gridRepetitionShare: 0.5,
  gridDisplayValues: ['grid', 'flex', 'inline-grid', 'inline-flex'],
  dataTestCellBudget: 1000,
  vendorProfiles: [
    {
      name: 'databricks',
      classToken: 'dg--',
      scrollContainerSelectors: ['.dg--grid-scroll-container', '.dg--grid-container'],
      pinnedPaneSelectors: ['.dg--pinned-grid'],
    },
    {
      name: 'ag-grid',
      classToken: 'ag-',
      scrollContainerSelectors: ['.ag-center-cols-viewport'],
      pinnedPaneSelectors: ['.ag-pinned-left-cols-container'],
    },
  ],
  settleDelayMs: 100,
  settleMaxWaitMs: 1000,
  reapplyCellCap: 10000,
  passTargetMs: 200,
  pendingRetestCap: 100,
  pendingTableCap: 50,
  offscreenLeftPx: -9999,
};

// jsdom-less criterion, extended: one vm sandbox with no
// chrome/window/getComputedStyle evaluates the detection layer and the
// files it reads (detectionSandboxCode above). The test pins DR_DETECTION_SETTINGS's values against EXPECTED_DETECTION_SETTINGS above and runs
// looksLikeGrid, findTargetTable, and isAccessibilityArtifact against
// fixtures whose expected outcome holds only when each value reads at
// its expected value: a wrong read (a stale copy, a transposed value, a wrong
// sample size) flips at least one outcome below.
(function detectionSettings_sandboxBehaviorMatchesExpectedValues() {
  if (constantsCode === null || detectCode === null) {
    eq('detection settings: constants.js and the detection layer\'s source files are in the manifest', false, true);
    return;
  }
  const vm = require('vm');
  const sandbox = { outcomes: {}, threw: null };
  const ctx = vm.createContext(sandbox);

  vm.runInContext(
    detectionSandboxCode + `
    try {
      outcomes.settingsKeys = Object.keys(DR_DETECTION_SETTINGS).sort();
      outcomes.settings = DR_DETECTION_SETTINGS;

      function makeCell(text, width) { return { textContent: text, offsetWidth: width, childNodes: [{ nodeType: 3, nodeValue: text }] }; }
      function makeRow(cls, cells) { return { className: cls, children: cells }; }
      function makeEl(rows) { return { className: '', children: rows, getAttribute: () => null }; }
      const gridStyleProbe = {
        getComputedStyle: () => ({ display: 'grid' }),
        getOffsetWidth: (el) => (el && typeof el.offsetWidth === 'number') ? el.offsetWidth : -1,
      };
      const uniformRows = () => [0, 1, 2, 3, 4].map(() => makeRow('row', [makeCell('1', 100)]));

      // --- gridMinChildren (step 1): 3 children fails, 4 passes ---
      const threeRows = [0, 1, 2].map(() => makeRow('row', [makeCell('5', 100)]));
      const fourRows = [0, 1, 2, 3].map(() => makeRow('row', [makeCell('5', 100)]));
      outcomes.minChildrenBelowFails = DR_DETECTION.looksLikeGrid(makeEl(threeRows), { styleProbe: gridStyleProbe });
      outcomes.minChildrenAtPasses = DR_DETECTION.looksLikeGrid(makeEl(fourRows), { styleProbe: gridStyleProbe });

      // --- gridRepetitionShare (the consistent-cell-count step): a share below the 0.5 floor
      // fails (3-of-8 sharing a child count); a share
      // exactly at the floor passes (5-of-10) ---
      const belowFloorRows = [
        makeRow('x', [makeCell('1', 100)]),
        makeRow('x', [makeCell('1', 100)]),
        makeRow('x', [makeCell('1', 100)]),
        makeRow('y1', [makeCell('1', 100), makeCell('2', 100)]),
        makeRow('y2', [makeCell('1', 100), makeCell('2', 100), makeCell('3', 100)]),
        makeRow('y3', [makeCell('1', 100), makeCell('2', 100), makeCell('3', 100), makeCell('4', 100)]),
        makeRow('y4', [makeCell('1', 100), makeCell('2', 100), makeCell('3', 100), makeCell('4', 100), makeCell('5', 100)]),
        makeRow('y5', [makeCell('1', 100), makeCell('2', 100), makeCell('3', 100), makeCell('4', 100), makeCell('5', 100), makeCell('6', 100)]),
      ];
      outcomes.repetitionBelowFloorFails = DR_DETECTION.looksLikeGrid(makeEl(belowFloorRows), { styleProbe: gridStyleProbe });

      const atFloorRows = [0, 1, 2, 3, 4].map(() => makeRow('row-a', [makeCell('10', 50), makeCell('20', 50)]))
        .concat([0, 1, 2, 3, 4].map(() => makeRow('row-b', [makeCell('1', 50), makeCell('2', 50), makeCell('3', 50)])));
      outcomes.repetitionAtFloorPasses = DR_DETECTION.looksLikeGrid(makeEl(atFloorRows), { styleProbe: gridStyleProbe });

      // --- gridSampleSize + gridAlignmentAgreement (alignment step): the
      // sample is bounded to the first 10 of 12 uniform rows; 8-of-10
      // matching widths (exactly 0.8) passes, 7-of-10 (0.7) fails ---
      const widthRow = (w) => makeRow('row', [makeCell('1', w)]);
      const widths8of10 = [100, 100, 100, 100, 100, 100, 100, 100, 999, 999, 999, 999].map(widthRow);
      const widths7of10 = [100, 100, 100, 100, 100, 100, 100, 999, 999, 999, 100, 100].map(widthRow);
      outcomes.widthAgreementAtThresholdPasses = DR_DETECTION.looksLikeGrid(makeEl(widths8of10), { styleProbe: gridStyleProbe });
      outcomes.widthAgreementBelowThresholdFails = DR_DETECTION.looksLikeGrid(makeEl(widths7of10), { styleProbe: gridStyleProbe });

      // --- gridDisplayValues: each of the four values passes, a fifth fails.
      // The gridMinChildren case above holds the grid value ---
      const probeForDisplay = (display) => ({ getComputedStyle: () => ({ display }), getOffsetWidth: gridStyleProbe.getOffsetWidth });
      outcomes.displayFlexPasses = DR_DETECTION.looksLikeGrid(makeEl(uniformRows()), { styleProbe: probeForDisplay('flex') });
      outcomes.displayInlineGridPasses = DR_DETECTION.looksLikeGrid(makeEl(uniformRows()), { styleProbe: probeForDisplay('inline-grid') });
      outcomes.displayInlineFlexPasses = DR_DETECTION.looksLikeGrid(makeEl(uniformRows()), { styleProbe: probeForDisplay('inline-flex') });
      outcomes.displayBlockFails = DR_DETECTION.looksLikeGrid(makeEl(uniformRows()), { styleProbe: probeForDisplay('block') });

      // --- vendorProfiles (default, no opts override): with the class
      // 'dg--outer', looksLikeGrid accepts rows whose first cells differ in
      // width and draw no boxes; the same rows with no class fail ---
      const badWidthRows = [100, 200, 300, 400, 500].map(widthRow);
      outcomes.vendorClassShortCircuitsAccept = DR_DETECTION.looksLikeGrid(
        Object.assign(makeEl(badWidthRows), { className: 'dg--outer' }), { styleProbe: gridStyleProbe });
      outcomes.noVendorClassFailsWidthCheck = DR_DETECTION.looksLikeGrid(
        Object.assign(makeEl(badWidthRows), { className: '' }), { styleProbe: gridStyleProbe });

      // --- gridWalkDepthCap (findTargetTable's geometry probe): a
      // 20-deep ancestor chain, every ancestor a looksLikeGrid match that
      // passes the data test, is bounded to the 15th ancestor (label 14,
      // zero-indexed) ---
      function makeAncestor(label) {
        return {
          label,
          className: '',
          getAttribute: () => null,
          nodeType: DR_DETECTION.DR_TABLE_ELEMENT_NODE,
          children: [0, 1, 2, 3, 4].map(() => makeRow('row', [makeCell('1', 100), makeCell('2', 100)])),
          parentElement: null,
        };
      }
      const chain = [];
      for (let i = 0; i < 20; i++) chain.push(makeAncestor(i));
      for (let i = 0; i < chain.length - 1; i++) chain[i].parentElement = chain[i + 1];
      const walkResult = DR_DETECTION.findTargetTable({ parentElement: chain[0] }, { styleProbe: gridStyleProbe });
      outcomes.walkDepthCapLabel = walkResult && walkResult.handle.label;

      // --- offscreenLeftPx (isAccessibilityArtifact signal 2): at the threshold
      // counts as off-screen; just inside it does not ---
      const offscreenProbe = { styleProbe: { getComputedStyle: (el) => el.style } };
      const offscreenTable = (left) => ({ getAttribute: () => null, style: { position: 'static', left: left + 'px' } });
      outcomes.offscreenAtThresholdIsArtifact = DR_DETECTION.isAccessibilityArtifact(offscreenTable(-9999), offscreenProbe);
      outcomes.offscreenInsideThresholdIsNotArtifact = DR_DETECTION.isAccessibilityArtifact(offscreenTable(-9998), offscreenProbe);
    } catch (e) {
      threw = e.message;
    }
    `,
    ctx
  );

  eq('detection settings: the combined sandbox does not throw', sandbox.threw, null);
  eq('detection settings: DR_DETECTION_SETTINGS holds exactly the sixteen expected keys',
    sandbox.outcomes.settingsKeys, Object.keys(EXPECTED_DETECTION_SETTINGS).sort());
  eq('detection settings: DR_DETECTION_SETTINGS holds every expected value',
    sandbox.outcomes.settings, EXPECTED_DETECTION_SETTINGS);
  eq('detection settings: looksLikeGrid rejects 3 children (below gridMinChildren)',
    sandbox.outcomes.minChildrenBelowFails, false);
  eq('detection settings: looksLikeGrid accepts 4 children (at gridMinChildren)',
    sandbox.outcomes.minChildrenAtPasses, true);
  eq('detection settings: looksLikeGrid rejects a 3-of-8 share (below gridRepetitionShare)',
    sandbox.outcomes.repetitionBelowFloorFails, false);
  eq('detection settings: looksLikeGrid accepts a 5-of-10 share (at gridRepetitionShare)',
    sandbox.outcomes.repetitionAtFloorPasses, true);
  eq('detection settings: looksLikeGrid accepts an 8-of-10 sampled-width agreement (at gridAlignmentAgreement, within gridSampleSize)',
    sandbox.outcomes.widthAgreementAtThresholdPasses, true);
  eq('detection settings: looksLikeGrid rejects a 7-of-10 sampled-width agreement (below gridAlignmentAgreement)',
    sandbox.outcomes.widthAgreementBelowThresholdFails, false);
  eq('detection settings: looksLikeGrid accepts display:flex (in gridDisplayValues)',
    sandbox.outcomes.displayFlexPasses, true);
  eq('detection settings: looksLikeGrid accepts display:inline-grid (in gridDisplayValues)',
    sandbox.outcomes.displayInlineGridPasses, true);
  eq('detection settings: looksLikeGrid accepts display:inline-flex (in gridDisplayValues)',
    sandbox.outcomes.displayInlineFlexPasses, true);
  eq('detection settings: looksLikeGrid rejects display:block (not in gridDisplayValues)',
    sandbox.outcomes.displayBlockFails, false);
  eq('detection settings: looksLikeGrid accepts five rows of unequal first-cell widths with no boxes and the class dg--outer',
    sandbox.outcomes.vendorClassShortCircuitsAccept, true);
  eq('detection settings: looksLikeGrid rejects the same rows with no class',
    sandbox.outcomes.noVendorClassFailsWidthCheck, false);
  eq('detection settings: findTargetTable over a 20-deep chain of grids returns the 15th ancestor',
    sandbox.outcomes.walkDepthCapLabel, 14);
  eq('detection settings: isAccessibilityArtifact treats offscreenLeftPx itself as off-screen',
    sandbox.outcomes.offscreenAtThresholdIsArtifact, true);
  eq('detection settings: isAccessibilityArtifact treats a value inside offscreenLeftPx as on-screen',
    sandbox.outcomes.offscreenInsideThresholdIsNotArtifact, false);
})();

// A fresh sandbox with no constants file: the detection layer reads
// DR_DETECTION_SETTINGS as a bare global with no fallback, so evaluating it alone throws
// a ReferenceError naming DR_DETECTION_SETTINGS — at load, before any function in the
// file runs. The try/catch sits outside vm.runInContext, so a caught error
// here can only have come from evaluating the source itself, never from a
// function call the script goes on to make.
(function detectionSettings_detectionFailsClosedWithNoConstantsFile() {
  if (detectCode === null) {
    eq('detection settings: the detection layer\'s source files are in the manifest', false, true);
    return;
  }
  const vm = require('vm');
  const ctx = vm.createContext({});
  let caught = null;
  try {
    vm.runInContext(detectCode, ctx);
  } catch (e) {
    caught = { name: e.name, message: e.message };
  }
  eq('detection settings: evaluating the detection layer with no constants file throws at load',
    caught !== null, true);
  eq('detection settings: the load-time failure is a ReferenceError',
    caught && caught.name, 'ReferenceError');
  eq('detection settings: the load-time failure message carries DR_DETECTION_SETTINGS',
    !!(caught && /DR_DETECTION_SETTINGS/.test(caught.message)), true);
})();

// The table scan's isArtifact: default (isAccessibilityArtifact) drops an accessibility
// artifact; a filter that drops nothing keeps it. Reuses makePass1DataTable / the
// aria-hidden artifact shape from the load-time scan suite above.
(function tableScan_isArtifactDefaultVsDropsNothing() {
  const artifactTable = makePass1DataTable();
  const hiddenParent = {
    tagName: 'DIV',
    getAttribute: (name) => (name === 'aria-hidden' ? 'true' : null),
    style: {},
    parentElement: null,
    parentNode: null,
  };
  artifactTable.parentElement = hiddenParent;
  artifactTable.parentNode = null;

  const root = {
    tagName: 'BODY',
    querySelectorAll(sel) {
      return sel === 'table' ? [artifactTable] : [];
    },
  };

  eq('table scan: default isArtifact (isAccessibilityArtifact) drops an accessibility artifact',
    scannedHandles(root).length, 0);
  eq('table scan: an isArtifact that drops nothing keeps the accessibility artifact',
    scannedHandles(root, { isArtifact: () => false }).length, 1);
})();

// =============================================================================
// One registration per grid, at the configured depth
// =============================================================================
//
// The rule these assertions pin:
//   - A qualifying element carries a grid or table role, is not a native
//     table, and holds no native table the accessibility-artifact guard keeps.
//   - A chain root is a qualifying element with no qualifying ancestor below
//     the nearest element carrying a cell role. A containment chain is the
//     chain root and the qualifying elements nested under it that pass the
//     data test, grouped by nesting depth; the root sits at depth 0.
//   - The step selects the elements at the configured nesting depth. When a
//     depth does not hold exactly one element, the step moves outward to the
//     nearest shallower depth holding exactly one. On a chain shorter than
//     the configured depth, the step clamps to the chain's deepest depth. An
//     empty chain registers nothing.
//     A nest holding a registered element registers nothing more.
//   - The step returns and registers nothing. The load-time scan and the
//     added-node pass both run it.
//
// Every expected value below comes from that statement, never from the
// detection layer's source.

// The selector text the load-time scan's fixtures answer, spelled the way the
// scanner suites above spell it.
const GRID_ARIA_SELECTOR_TEXT = '[role="grid"], [role="table"]';

// --- the database query shape registers the scrolling pane alone ---

(function gridNesting_databaseQueryShapeRegistersTheScrollingPane() {
  const grid = makeDatabaseQueryGrid();

  // The data test is what drops the one-column pinned pane from the chain.
  eq('nesting: the one-column pinned pane fails the data test',
    isDataTable(grid.pinnedPaneEl), false);
  eq('nesting: the wrapper passes the data test, so depth drops it, not the test',
    isDataTable(grid.wrapperEl), true);
  eq('nesting: the scrolling pane passes the data test',
    isDataTable(grid.scrollPaneEl), true);

  const fromHost = scannedHandles(makeNestingHost([grid.wrapperEl]));
  eq('nesting: a root holding the nest returns one table', fromHost.length, 1);
  eq('nesting: the reported table is the scrolling pane',
    fromHost[0] === grid.scrollPaneEl, true);

  const fromWrapper = scannedHandles(grid.wrapperEl);
  eq('nesting: the chain root as root returns one table', fromWrapper.length, 1);
  eq('nesting: the chain root as root returns the scrolling pane',
    fromWrapper[0] === grid.scrollPaneEl, true);

  // The registered element read through the grid adapter: its first column is
  // the identifier column, not the pinned pane's row-number gutter.
  const rows = makeAdapter(grid.scrollPaneEl).getRows();
  eq('nesting: the scrolling pane reads six rows', rows.length, 6);
  eq('nesting: row 0 cell 0 of the registered element is the identifier text',
    rows[0].getCells()[0].getText(), 'alpha');
  eq('nesting: row 0 cell 0 of the registered element is no row number',
    /^\d+$/.test(rows[0].getCells()[0].getText()), false);
})();

// --- a range expression addresses the identifier column as column A ---
//
// Mechanism: roundTable runs twice on two fresh copies of the fixture, once
// with a range expression naming column A and once naming column B. Column A
// holds the identifier text and no number, so naming it leaves every numeric
// cell alone; naming column B changes the count column and leaves the rate
// column alone. The pair places the identifier column at A and the first
// numeric column at B. Both runs simplify the first row and the first column
// so the positional exclusions cannot stand in for the range.

(function gridNesting_rangeExpressionAddressesTheIdentifierColumnAsA() {
  const rangeOpts = { simplifyFirstRow: true, simplifyFirstColumn: true };

  const gridA = makeDatabaseQueryGrid();
  const countsBeforeA = dgColumnTexts(gridA.scrollRowEls, 1);
  const ratesBeforeA = dgColumnTexts(gridA.scrollRowEls, 2);
  roundTable(gridA.scrollPaneEl,
    Object.assign({}, DR_DEFAULTS, rangeOpts, { rangeExpr: 'A1:A6' }));
  eq('nesting: a range expression naming column A leaves the count column unchanged',
    dgColumnTexts(gridA.scrollRowEls, 1), countsBeforeA);
  eq('nesting: a range expression naming column A leaves the rate column unchanged',
    dgColumnTexts(gridA.scrollRowEls, 2), ratesBeforeA);
  eq('nesting: a range expression naming column A rounds no cell of the identifier column',
    gridA.scrollRowEls.some((rowEl) => rowEl.children[0].classList.contains('dr-ext-rounded')), false);

  const gridB = makeDatabaseQueryGrid();
  const identifiersBeforeB = dgColumnTexts(gridB.scrollRowEls, 0);
  const countsBeforeB = dgColumnTexts(gridB.scrollRowEls, 1);
  const ratesBeforeB = dgColumnTexts(gridB.scrollRowEls, 2);
  roundTable(gridB.scrollPaneEl,
    Object.assign({}, DR_DEFAULTS, rangeOpts, { rangeExpr: 'B1:B6' }));
  const countsAfterB = dgColumnTexts(gridB.scrollRowEls, 1);
  eq('nesting: a range expression naming column B changes every cell of the count column',
    countsAfterB.every((text, i) => text !== countsBeforeB[i]), true);
  eq('nesting: a range expression naming column B leaves the rate column unchanged',
    dgColumnTexts(gridB.scrollRowEls, 2), ratesBeforeB);
  eq('nesting: a range expression naming column B leaves the identifier column unchanged',
    dgColumnTexts(gridB.scrollRowEls, 0), identifiersBeforeB);

  forgetRegisteredTable(gridA.scrollPaneEl);
  forgetRegisteredTable(gridB.scrollPaneEl);
})();

// --- depth 0 registers the wrapper, gutter first ---

(function gridNesting_depthZeroRegistersTheWrapper() {
  const grid = makeDatabaseQueryGrid();
  const results = scannedHandles(makeNestingHost([grid.wrapperEl]), { nestingDepth: 0 });
  eq('nesting: depth 0 returns one table', results.length, 1);
  eq('nesting: depth 0 returns the wrapper',
    results[0] === grid.wrapperEl, true);

  const rows = makeAdapter(grid.wrapperEl).getRows();
  eq('nesting: the wrapper stitches the pinned cells first, so row 0 cell 0 is a row number',
    rows[0].getCells()[0].getText(), '1');
})();

// --- two qualifying siblings at the configured depth: the step moves outward ---

(function gridNesting_crowdedDepthMovesOutwardToTheWrapper() {
  const grid = makeDatabaseQueryGrid({ pinnedColumns: 2 });
  const results = scannedHandles(makeNestingHost([grid.wrapperEl]));
  eq('nesting: a depth holding two elements still returns one table', results.length, 1);
  eq('nesting: the fall-back outward lands on the wrapper',
    results[0] === grid.wrapperEl, true);
})();

// --- a chain shorter than the configured depth clamps to its innermost ---

(function gridNesting_shortChainClampsToItsInnermostElement() {
  const lone = makeLoneGrid();
  eq('nesting: the lone grid passes the data test', isDataTable(lone), true);
  const loneResults = scannedHandles(makeNestingHost([lone]));
  eq('nesting: a one-element chain at the shipped depth returns one table',
    loneResults.length, 1);
  eq('nesting: a one-element chain at the shipped depth returns itself',
    loneResults[0] === lone, true);

  const grid = makeDatabaseQueryGrid();
  const deepResults = scannedHandles(makeNestingHost([grid.wrapperEl]), { nestingDepth: 5 });
  eq('nesting: a depth past the chain returns one table', deepResults.length, 1);
  eq('nesting: a depth past the chain clamps to the scrolling pane',
    deepResults[0] === grid.scrollPaneEl, true);
})();

// --- Adversarial: a plain element between two qualifying elements adds no depth ---
//
// A nesting depth counts qualifying elements, so a role-less div between the
// wrapper and the two panes leaves both panes at depth 1 and the chain two
// long. A count of every ancestor instead would file the panes at depth 2,
// leave the shipped depth empty, and the step would move outward to the wrapper.

(function gridNesting_aPlainElementBetweenQualifyingElementsAddsNoDepth() {
  const grid = makeDatabaseQueryGrid({ plainWrapper: true });
  const host = makeNestingHost([grid.wrapperEl]);

  eq('nesting: the plain layer sits between the wrapper and the two panes',
    grid.paneParentEl !== null &&
      grid.scrollPaneEl.parentElement === grid.paneParentEl &&
      grid.pinnedPaneEl.parentElement === grid.paneParentEl &&
      grid.paneParentEl.parentElement === grid.wrapperEl,
    true);
  eq('nesting: the plain layer carries no grid or table role',
    grid.paneParentEl.matches(GRID_ARIA_SELECTOR_TEXT), false);

  const shipped = scannedHandles(host);
  eq('nesting: a plain layer inside the wrapper still returns one table', shipped.length, 1);
  eq('nesting: the shipped depth returns the scrolling pane past the plain layer',
    shipped[0] === grid.scrollPaneEl, true);

  eq('nesting: depth 0 past the plain layer returns the wrapper',
    scannedHandles(host, { nestingDepth: 0 }).map((handle) => handle === grid.wrapperEl), [true]);
  eq('nesting: depth 2 past the plain layer clamps to the scrolling pane',
    scannedHandles(host, { nestingDepth: 2 }).map((handle) => handle === grid.scrollPaneEl), [true]);
})();

// --- two nests under one plain parent give separate results ---

(function gridNesting_siblingNestsReportSeparately() {
  const first = makeDatabaseQueryGrid();
  const second = makeDatabaseQueryGrid();
  const results = scannedHandles(makeNestingHost([first.wrapperEl, second.wrapperEl]));
  eq('nesting: two nests under one plain parent return two tables', results.length, 2);
  eq('nesting: each nest returns its own scrolling pane',
    results.map((handle) => handle === first.scrollPaneEl || handle === second.scrollPaneEl),
    [true, true]);
  eq('nesting: the two reported tables are different elements',
    results.length === 2 && results[0] !== results[1], true);
})();

(function gridNesting_loadTimeScanBuildsOneTablePillbox() {
  const grid = makeDatabaseQueryGrid();
  const before = DR_MODEL.getRegisteredTables().length;

  withTablePillboxDocumentMock(function () {
    // What a page holding the fixture hands the two passes: no native table,
    // and the three role-bearing elements in document order.
    global.document.querySelectorAll = function (sel) {
      if (sel === 'table') return [];
      if (sel === GRID_ARIA_SELECTOR_TEXT) {
        return [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl];
      }
      return [];
    };
    scanAndRegisterTables();
  });

  const added = DR_MODEL.getRegisteredTables().slice(before);
  eq('nesting: the load-time scan on the fixture adds one registry entry', added.length, 1);
  eq('nesting: the registered element is the scrolling pane',
    added.length === 1 && added[0] === grid.scrollPaneEl, true);
  eq('nesting: the scrolling pane carries one table pillbox',
    tablePillboxes.has(grid.scrollPaneEl), true);
  eq('nesting: the wrapper carries no table pillbox', tablePillboxes.has(grid.wrapperEl), false);
  eq('nesting: the pinned pane carries no table pillbox', tablePillboxes.has(grid.pinnedPaneEl), false);

  forgetRegisteredTable(grid.scrollPaneEl);
})();

(function gridNesting_addedNodePassBuildsOneTablePillbox() {
  const grid = makeDatabaseQueryGrid();
  const before = DR_MODEL.getRegisteredTables().length;

  withTablePillboxDocumentMock(function () {
    scanAndRegisterTables(grid.wrapperEl);
  });

  const added = DR_MODEL.getRegisteredTables().slice(before);
  eq('nesting: the added-node pass on the fixture adds one registry entry', added.length, 1);
  eq('nesting: the added-node pass registers the scrolling pane',
    added.length === 1 && added[0] === grid.scrollPaneEl, true);
  eq('nesting: the added-node pass puts one table pillbox on the scrolling pane',
    tablePillboxes.has(grid.scrollPaneEl), true);
  eq('nesting: the added-node pass puts no table pillbox on the wrapper',
    tablePillboxes.has(grid.wrapperEl), false);
  eq('nesting: the added-node pass puts no table pillbox on the pinned pane',
    tablePillboxes.has(grid.pinnedPaneEl), false);

  // A node added inside a nest that already holds a registered element adds
  // no second registration.
  const beforeRediscovery = DR_MODEL.getRegisteredTables().length;
  withTablePillboxDocumentMock(function () {
    scanAndRegisterTables(grid.scrollPaneEl);
  });
  eq('nesting: a node added inside a registered nest adds no registry entry',
    DR_MODEL.getRegisteredTables().length, beforeRediscovery);

  forgetRegisteredTable(grid.scrollPaneEl);
})();

// --- Adversarial: a rediscovery returns nothing for a registered nest ---

(function gridNesting_rediscoveryIsIdempotent() {
  const grid = makeDatabaseQueryGrid();
  eq('nesting: a nest whose scrolling pane is registered returns nothing',
    scannedHandles(grid.wrapperEl, { isRegistered: (el) => el === grid.scrollPaneEl }).length, 0);
  eq('nesting: a nest whose wrapper is registered returns nothing',
    scannedHandles(grid.wrapperEl, { isRegistered: (el) => el === grid.wrapperEl }).length, 0);
  eq('nesting: a nest whose pinned pane is registered returns nothing',
    scannedHandles(grid.wrapperEl, { isRegistered: (el) => el === grid.pinnedPaneEl }).length, 0);
})();

// --- Adversarial: an empty wrapper returns nothing and throws nothing ---

(function gridNesting_anEmptyWrapperReportsNothing() {
  const grid = makeDatabaseQueryGrid({ rows: 0 });
  let caught = null;
  let results = null;
  try {
    results = scannedHandles(makeNestingHost([grid.wrapperEl]));
  } catch (e) {
    caught = e.message;
  }
  eq('nesting: an empty wrapper throws nothing', caught, null);
  eq('nesting: an empty wrapper returns no table', results && results.length, 0);
})();

// --- Adversarial: a native table beside a nest comes first ---

(function gridNesting_nativeTableBesideANestReportsFirst() {
  const nativeTable = makePass1DataTable();
  const grid = makeDatabaseQueryGrid();
  const root = {
    tagName: 'BODY',
    querySelectorAll(sel) {
      if (sel === 'table') return [nativeTable];
      if (sel === GRID_ARIA_SELECTOR_TEXT) {
        return [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl];
      }
      return [];
    },
  };

  eq('nesting: the plain native table is no accessibility artifact',
    isAccessibilityArtifact(nativeTable), false);
  const results = scannedHandles(root);
  eq('nesting: a root holding one native table and one nest returns two tables',
    results.length, 2);
  eq('nesting: a native table beside a nest comes first',
    results.length === 2 && results[0] === nativeTable, true);
  eq('nesting: the nest\'s scrolling pane comes second',
    results.length === 2 && results[1] === grid.scrollPaneEl, true);
})();

// --- Adversarial: the step returns and registers nothing ---

(function gridNesting_theStepReportsAndRegistersNothing() {
  const grid = makeDatabaseQueryGrid();
  const nestElements = [grid.wrapperEl, grid.pinnedPaneEl, grid.scrollPaneEl];
  const before = DR_MODEL.getRegisteredTables().length;

  scannedHandles(makeNestingHost([grid.wrapperEl]));

  eq('nesting: the nomination step adds no registry entry',
    DR_MODEL.getRegisteredTables().length, before);
  eq('nesting: the nomination step registers no element of the nest',
    nestElements.map((el) => DR_MODEL.hasTable(el)), [false, false, false]);
})();

// =============================================================================
// The shape fingerprint: the reader, the comparison, and the chain-root walk
// The shape fingerprint row in docs/vocabulary.md defines the fingerprint.
// =============================================================================
//
// The rule these assertions pin:
//   - A shape fingerprint is the column count, whether the table is a stacked
//     table, and the header row's cell texts where the table has a header row,
//     recorded for a table when it enters the registry.
//   - The column count is the widest row's cell count.
//   - A grid has a header row where it groups its data rows and its first row
//     sits outside every group, or where it has a row group and its first
//     row holds header cells alone. A native table has one where its first
//     row sits in the head section or holds header cells alone.
//   - A table with no header row carries no header texts, and a grid that
//     groups nothing reads no header row from its first row. The comment on
//     readTableFingerprint holds the reason.
//   - The row count stays out, for the reason that comment holds.
//   - A stacked table and a table that is none never describe the same shape.
//   - Two fingerprints describe the same shape when the column counts match
//     and the header texts match element by element, each compared on its
//     letters and digits alone, in any script. Two readings that found no
//     header row compare on the other two fields alone, and a reading that
//     found one against a reading that did not is a difference.
//   - The originals port supplies a cell's stored pre-simplification text, so
//     the extension's own writes to a header cell read as no change.
//
// Every expected value below comes from that statement, never from the
// detection layer's source.

// --- The reader ---

(function shapeFingerprint_theReaderReportsColumnsAndTheHeaderRowsTexts() {
  const g = makeScrollingRowgroupGrid(['Region', 'Q1', 'Q2'], [
    ['North', '1,482,391', '918,554'], ['South', '55,120', '7,314'],
  ]);
  const reading = readTableFingerprint(g.wrapperEl);
  eq('fingerprint reader: the reading carries the grid\'s column count',
    reading.columnCount, 3);
  eq('fingerprint reader: the reading carries the header row\'s cell texts',
    reading.headerTexts, ['Region', 'Q1', 'Q2']);
  eq('fingerprint reader: the reading carries those three fields and no row count',
    Object.keys(reading).sort(), ['columnCount', 'headerTexts', 'isStacked']);
})();

// A grid that groups no rows has a data row first. Its text describes the rows
// on the screen rather than the table, so the reading leaves it out.
(function shapeFingerprint_aGrouplessGridCarriesTheColumnCountAlone() {
  const grid = makeDatabaseQueryGrid();
  const reading = readTableFingerprint(grid.scrollPaneEl);
  eq('fingerprint reader: a groupless grid\'s reading carries its column count',
    reading.columnCount, 3);
  eq('fingerprint reader: a groupless grid\'s reading carries no header texts',
    reading.headerTexts, null);
})();

(function shapeFingerprint_theColumnCountIsTheWidestRowNotTheFirstRow() {
  const grouped = makeScrollingRowgroupGrid(['Region', 'Q1'], [
    ['North', '1,482,391', '9,105'], ['South', '918,554'],
  ]);
  const groupedReading = readTableFingerprint(grouped.wrapperEl);
  eq('fingerprint reader: the column count is the widest row\'s cell count',
    groupedReading.columnCount, 3);
  eq('fingerprint reader: the header texts stay the header row\'s, narrower than the count',
    groupedReading.headerTexts, ['Region', 'Q1']);

  const groupless = makeGridWrapper([
    ['Region', 'Q1'],
    ['North', '1,482,391', '9,105'],
    ['South', '918,554'],
  ]);
  const grouplessReading = readTableFingerprint(groupless.wrapperEl);
  eq('fingerprint reader: a groupless grid\'s widest row still sets the column count',
    grouplessReading.columnCount, 3);
  eq('fingerprint reader: a groupless grid carries no header texts whatever its rows',
    grouplessReading.headerTexts, null);
})();

// Two native-table forms. The native-table adapter marks a row in the head
// section as an outside row.
(function shapeFingerprint_aNativeTablesHeaderRowIsItsHeadSection() {
  const headSection = makeHeadSectionTable(['Region', 'Q1'], [['North', '1,482,391']]);
  eq('fingerprint reader: a native table whose first row sits in a head section carries header texts',
    readTableFingerprint(headSection).headerTexts, ['Region', 'Q1']);

  const dataFirst = makeTablePillboxTestTable([
    [{ tag: 'td', text: 'North' }, { tag: 'td', text: '1,482,391' }],
    [{ tag: 'td', text: 'South' }, { tag: 'td', text: '918,554' }],
  ]);
  const dataFirstReading = readTableFingerprint(dataFirst);
  eq('fingerprint reader: a native table whose first row holds data cells carries its column count',
    dataFirstReading.columnCount, 2);
})();

// The header-row test is one rule on both kinds: the first row sits in the head
// section or outside every row group, or it holds header cells alone and the
// table groups its rows. A native table always groups its rows. A grid with no
// row group carries no header texts, because a virtualized grid can
// scroll its first row away.
(function shapeFingerprint_aFirstRowOfHeaderCellsAloneCarriesHeaderTextsOnATableThatGroupsItsRows() {
  const headerRow = (header, texts) => texts.map((pieces) => ({ pieces, header }));
  const draw = (kind, grouped, firstRow) => rwDrawTable(kind, [
    { part: grouped ? 'body' : 'bare', grouped, rows: [firstRow, ['North', '1,482,391'], ['South', '918,554']] },
  ]).table;
  for (const kind of ['native', 'grid']) {
    for (const grouped of [false, true]) {
      const groups = kind === 'native' || grouped;
      const label = `${kind}, ${grouped ? 'with' : 'no'} row group`;
      for (const header of ['col', 'row']) {
        eq(`header row (${label}, ${header} header cells): a first row of header cells alone ${groups ? 'carries the header texts' : 'carries no header texts'}`,
          readTableFingerprint(draw(kind, grouped, headerRow(header, ['Region', 'Q1']))),
          { columnCount: 2, headerTexts: groups ? ['Region', 'Q1'] : null, isStacked: false });
        eq(`header row (${label}, ${header} header cells): new header texts at the same column count compare ${groups ? 'different' : 'the same'}`,
          sameTableFingerprint(
            readTableFingerprint(draw(kind, grouped, headerRow(header, ['Region', 'Q1']))),
            readTableFingerprint(draw(kind, grouped, headerRow(header, ['Region', 'Q2'])))), !groups);
      }
      eq(`header row (${label}): a first row holding a data cell beside a header cell carries no header texts`,
        readTableFingerprint(draw(kind, grouped, [{ pieces: 'Region', header: 'col' }, 'Q1'])),
        { columnCount: 2, headerTexts: null, isStacked: false });
      eq(`header row (${label}): a first row of data cells carries no header texts`,
        readTableFingerprint(draw(kind, grouped, ['Region', 'Q1'])),
        { columnCount: 2, headerTexts: null, isStacked: false });
      eq(`header row (${label}): new data texts in the first row at the same column count compare the same`,
        sameTableFingerprint(
          readTableFingerprint(draw(kind, grouped, ['Region', 'Q1'])),
          readTableFingerprint(draw(kind, grouped, ['Area', 'Q2']))), true);
    }
  }
})();

// A cell with a colspan numbers the columns after it the same way on a native
// table and on a grid of bare <tr> and <td> elements with no table element.
(function columnPlacement_aGridOfBareRowsAndCellsNumbersItsColumnsLikeTheNativeTable() {
  const shapes = [
    { name: 'a colspan across two columns', rows: [
      [{ text: 'Both', colSpan: 2 }, { text: 'C' }],
      [{ text: 'A' }, { text: 'B' }, { text: 'C' }],
    ], expected: [[[0, 2], [2, 1]], [[0, 1], [1, 1], [2, 1]]] },
    { name: 'a rowspan down two rows', rows: [
      [{ text: 'A', rowSpan: 2 }, { text: 'B' }],
      [{ text: 'C' }],
    ], expected: [[[0, 1], [1, 1]], [[1, 1]]] },
    { name: 'a colspan of three beside a data cell', rows: [
      [{ text: 'Wide', tag: 'th', colSpan: 3 }, { text: '1,482,391' }],
      [{ text: 'A' }, { text: 'B' }, { text: 'C' }, { text: 'D' }],
    ], expected: [[[0, 3], [3, 1]], [[0, 1], [1, 1], [2, 1], [3, 1]]] },
  ];
  for (const { name, rows, expected } of shapes) {
    const native = readColumnPlacement(drawBareMarkupTable('native', rows));
    const grid = readColumnPlacement(drawBareMarkupTable('grid', rows));
    eq(`column placement, ${name}: the native table numbers the columns by the span`, native, expected);
    eq(`column placement, ${name}: the grid of bare rows and cells numbers the columns as the native table does`,
      grid, native);
  }
})();

// One span reader: the element's span property first, then the accessibility
// attribute. A grid cell of generic elements holds no property.
(function columnPlacement_aCellsSpanReadsTheHtmlAttributeThenTheAccessibilityAttribute() {
  const cellOf = (props, attrs) => {
    const el = rwEl('div', attrs, [rwText('x')]);
    Object.assign(el, props);
    return el;
  };
  const rowOf = (cellEls) => rwEl('div', { role: 'row' }, cellEls);
  const placementOf = (rowEls) => readColumnPlacement(rwEl('div', { role: 'grid' }, rowEls));

  eq('span reader: a cell holding the colSpan property and aria-colspan reads the property',
    placementOf([rowOf([cellOf({ colSpan: 3 }, { colspan: '3', 'aria-colspan': '2' }), cellOf({}, {})])])[0],
    [[0, 3], [3, 1]]);
  eq('span reader: a td whose colSpan property is 1 with no colspan attribute reads aria-colspan',
    placementOf([rowOf([cellOf({ colSpan: 1 }, { 'aria-colspan': '2' }), cellOf({}, {})])])[0],
    [[0, 2], [2, 1]]);
  eq('span reader: a cell holding the aria-colspan attribute alone reads the attribute',
    placementOf([rowOf([cellOf({}, { 'aria-colspan': '2' }), cellOf({}, {})])])[0],
    [[0, 2], [2, 1]]);
  eq('span reader: a cell holding neither spans one column',
    placementOf([rowOf([cellOf({}, {}), cellOf({}, {})])])[0],
    [[0, 1], [1, 1]]);

  // A rowSpan reaches the next row as a held column.
  const downFrom = (props, attrs) => placementOf([
    rowOf([cellOf(props, attrs), cellOf({}, {})]),
    rowOf([cellOf({}, {})]),
  ])[1];
  eq('span reader: a cell holding the rowSpan property and aria-rowspan reads the property',
    downFrom({ rowSpan: 2 }, { rowspan: '2', 'aria-rowspan': '1' }), [[1, 1]]);
  eq('span reader: a td whose rowSpan property is 1 with no rowspan attribute reads aria-rowspan',
    downFrom({ rowSpan: 1 }, { 'aria-rowspan': '2' }), [[1, 1]]);
  eq('span reader: a cell holding the aria-rowspan attribute alone reads the attribute',
    downFrom({}, { 'aria-rowspan': '2' }), [[1, 1]]);
  eq('span reader: a cell holding neither leaves the next row at the first column',
    downFrom({}, {}), [[0, 1]]);
})();

// Every row joins the dataset, and the shape fingerprint still reads a
// grid's header row from the outside-row mark. One drawing per kind: a header
// row in a head section (a grid draws it outside every row group), body rows
// in a body section (a grid draws them in a row group), and a total row in a
// footer section (a grid draws it after the row group, outside it). A total
// row outside every group carries the same mark as the header row, so the
// reading takes the first row alone. Invented values.
(function shapeFingerprint_theHeaderRowReadHoldsWithEveryRowInTheDataset() {
  const draw = (kind, withHead) => rwDrawTable(kind, (withHead
    ? [{ part: 'head', rows: [[{ pieces: 'Region', header: 'col' }, { pieces: 'Q1', header: 'col' }]] }]
    : []).concat([
    { part: 'body', rows: [['North', '1,482,391'], ['South', '918,554']], grouped: true },
    { part: 'foot', rows: [['Total', '2,400,945']] },
  ])).table;
  for (const kind of ['native', 'grid']) {
    eq(`fingerprint reader (${kind}): a table with a header row, grouped body rows, and a total row carries the header row's texts`,
      readTableFingerprint(draw(kind, true)), { columnCount: 2, headerTexts: ['Region', 'Q1'], isStacked: false });
  }
  for (const kind of ['native', 'grid']) {
    eq(`fingerprint reader (${kind}): a table whose first row is a body row and whose total row is last carries no header texts`,
      readTableFingerprint(draw(kind, false)), { columnCount: 2, headerTexts: null, isStacked: false });
  }
})();

(function shapeFingerprint_theOriginalsPortReadsPastTheExtensionsOwnWrites() {
  const g = makeScrollingRowgroupGrid(['Region', 'Q1'], [
    ['North', '1,482,391'], ['South', '918,554'],
  ]);
  const beforeSimplification = readTableFingerprint(g.wrapperEl);
  const headerCells = g.headerRow.children;
  const stored = new Map();
  headerCells.forEach((cellEl) => { stored.set(cellEl, cellEl.childNodes[0].nodeValue); });
  // What a simplification of the header row leaves on the screen.
  headerCells.forEach((cellEl) => { cellEl.childNodes[0].nodeValue = '7M'; });

  const throughThePort = readTableFingerprint(g.wrapperEl,
    { originalText: (cellEl) => stored.get(cellEl) });
  eq('fingerprint reader: a read through the originals port matches the pre-simplification reading',
    sameTableFingerprint(beforeSimplification, throughThePort), true);
  eq('fingerprint reader: the same read without the port carries the simplified texts',
    sameTableFingerprint(beforeSimplification, readTableFingerprint(g.wrapperEl)), false);
  eq('fingerprint reader: a port holding nothing for a cell falls back to the cell\'s own text',
    readTableFingerprint(g.wrapperEl, { originalText: () => undefined }).headerTexts,
    ['7M', '7M']);
})();

// --- The comparison ---

(function shapeFingerprint_theComparisonReadsColumnsAndHeaderTextsAlone() {
  const base = { columnCount: 3, headerTexts: ['Region', 'Q1', 'Q2'], isStacked: false };
  eq('fingerprint comparison: two equal readings compare the same',
    sameTableFingerprint(base, { columnCount: 3, headerTexts: ['Region', 'Q1', 'Q2'], isStacked: false }), true);
  eq('fingerprint comparison: a different column count compares different',
    sameTableFingerprint(base, { columnCount: 4, headerTexts: ['Region', 'Q1', 'Q2'], isStacked: false }), false);
  eq('fingerprint comparison: one differing header text compares different',
    sameTableFingerprint(base, { columnCount: 3, headerTexts: ['Region', 'Q1', 'Q3'], isStacked: false }), false);
  eq('fingerprint comparison: a shorter header list compares different',
    sameTableFingerprint(base, { columnCount: 3, headerTexts: ['Region', 'Q1'], isStacked: false }), false);
  eq('fingerprint comparison: a missing reading compares different',
    sameTableFingerprint(base, null), false);
})();

// One case table for the header text comparison, on a native table and on a
// grid that has a header row. A sort mark or other symbol leaves the letters
// and digits unchanged; a change to a letter or digit changes them.
(function shapeFingerprint_headerTextsCompareOnLettersAndDigitsAlone() {
  const cases = [
    { name: 'a sort mark added', before: 'Age', after: 'Age 🔽', match: true },
    { name: 'a sort mark changed', before: 'Age 🔽', after: 'Age ▲', match: true },
    { name: 'a sort mark removed', before: 'Age 🔽', after: 'Age', match: true },
    { name: 'a symbol with no space before it', before: 'Age', after: 'Age🔽', match: true },
    { name: 'a non-Latin header with a sort mark', before: '年齢', after: '年齢 🔽', match: true },
    { name: 'a changed digit', before: 'Q1', after: 'Q2', match: false },
    { name: 'a changed word', before: 'Age', after: 'Visits', match: false },
  ];
  const draw = (kind, headerTexts) => rwDrawTable(kind, [
    { part: 'head', rows: [headerTexts.map((pieces) => ({ pieces, header: 'col' }))] },
    { part: 'body', grouped: true, rows: [['North', '1,482,391'], ['South', '918,554']] },
  ]).table;
  for (const kind of ['native', 'grid']) {
    for (const { name, before, after, match } of cases) {
      eq(`fingerprint comparison (${kind}): ${name} compares ${match ? 'the same' : 'different'}`,
        sameTableFingerprint(
          readTableFingerprint(draw(kind, ['Region', before])),
          readTableFingerprint(draw(kind, ['Region', after]))), match);
    }
  }
})();

// A table with no header row compares on the column count and on whether
// it is a stacked table. A table that gained or lost its header row compares
// different.
(function shapeFingerprint_theComparisonReadsTwoHeaderlessReadingsOnTheColumnCount() {
  const headerless = { columnCount: 3, headerTexts: null, isStacked: false };
  eq('fingerprint comparison: two readings with no header row and one column count compare the same',
    sameTableFingerprint(headerless, { columnCount: 3, headerTexts: null, isStacked: false }), true);
  eq('fingerprint comparison: two readings with no header row and different column counts compare different',
    sameTableFingerprint(headerless, { columnCount: 4, headerTexts: null, isStacked: false }), false);
  eq('fingerprint comparison: a reading with a header row against one without compares different',
    sameTableFingerprint(headerless, { columnCount: 3, headerTexts: ['Region', 'Q1', 'Q2'], isStacked: false }), false);
  eq('fingerprint comparison: that difference reads the same either way round',
    sameTableFingerprint({ columnCount: 3, headerTexts: ['Region', 'Q1', 'Q2'], isStacked: false }, headerless), false);
})();

// The consequence on a groupless grid: a scroll changes the first row's text
// and the reading holds; a new result set changes the column count and the
// reading moves.
(function shapeFingerprint_aGrouplessGridsFirstRowTextIsNoPartOfTheReading() {
  const grid = makeDatabaseQueryGrid();
  const before = readTableFingerprint(grid.scrollPaneEl);
  dgReplaceRowCells(grid.scrollRowEls[0], ['golf', '44,190', '12.08']);
  eq('fingerprint comparison: a groupless grid\'s first-row text change compares the same',
    sameTableFingerprint(before, readTableFingerprint(grid.scrollPaneEl)), true);

  dgAppendRowCell(grid.scrollRowEls[0], '3,006');
  eq('fingerprint comparison: a groupless grid\'s column count change compares different',
    sameTableFingerprint(before, readTableFingerprint(grid.scrollPaneEl)), false);
})();

// The row count plays no part. A virtualized grid changes its drawn row count
// on every scroll, so a fingerprint carrying the count would read a scroll
// as a shape change.
(function shapeFingerprint_theRowCountPlaysNoPartInTheComparison() {
  const sixRows = makeGridWrapper([
    ['Region', 'Q1'], ['North', '1,482,391'], ['South', '918,554'],
    ['East', '55,120'], ['West', '7,314'], ['Inland', '2,905'],
  ]);
  const twoRows = makeGridWrapper([['Region', 'Q1'], ['North', '1,482,391']]);
  eq('fingerprint comparison: a six-row reading and a two-row reading of one shape compare the same',
    sameTableFingerprint(
      readTableFingerprint(sixRows.wrapperEl), readTableFingerprint(twoRows.wrapperEl)), true);
})();

// --- The chain-root walk the mismatch path re-runs the nomination step from ---

(function shapeFingerprint_theChainRootWalkIsPublic() {
  const plain = makeDatabaseQueryGrid({ plainWrapper: true });
  eq('fingerprint chain root: a plain layer inside the wrapper leaves the chain root the wrapper',
    chainRootOf(plain.scrollPaneEl) === plain.wrapperEl, true);

  eq('fingerprint chain root: an element in no nest has none',
    chainRootOf(makeNestingHost([])) === null, true);
})();

// =============================================================================
// Pending tables: the nomination step returns one nest at a time
// =============================================================================
//
// nominateNest's comment (lib/dr-table/detect.js) holds what each outcome
// means. The load-time scan registers the element of a 'selected' outcome
// alone; the other outcomes register nothing.

(function nominationStep_reportsSelectedForTheDatabaseQueryShape() {
  const grid = makeDatabaseQueryGrid();
  const result = nominateNest(grid.wrapperEl);

  eq('nomination: a filled database query grid returns the selected outcome',
    result.outcome, 'selected');
  eq('nomination: the selected element is the scrolling pane',
    result.selected === grid.scrollPaneEl, true);
  eq('nomination: the reported chain root is the wrapper',
    result.chainRoot === grid.wrapperEl, true);
})();

(function nominationStep_reportsEmptyForAGridWithNoRows() {
  const grid = makeDatabaseQueryGrid({ rows: 0 });
  const result = nominateNest(grid.wrapperEl);

  eq('nomination: a grid with no rows returns the empty outcome', result.outcome, 'empty');
  eq('nomination: the empty outcome selects nothing', result.selected, null);
  eq('nomination: the empty outcome returns the wrapper as the chain root',
    result.chainRoot === grid.wrapperEl, true);
  eq('nomination: the table scan of a grid with no rows registers nothing',
    scannedHandles(grid.wrapperEl).length, 0);
})();

(function nominationStep_reportsCrowdedWhenTheDepthHoldsTwoAndTheRootFails() {
  const nest = makeCrowdedNest();

  eq('nomination: the crowded root fails the data test', isDataTable(nest.rootEl), false);
  eq('nomination: both panes of the crowded nest pass the data test',
    [nest.paneAEl, nest.paneBEl].map(isDataTable), [true, true]);

  const result = nominateNest(nest.rootEl);
  eq('nomination: two passing siblings with a failing root return the crowded outcome',
    result.outcome, 'crowded');
  eq('nomination: the crowded outcome selects nothing', result.selected, null);
  eq('nomination: the table scan of the crowded shape registers nothing',
    scannedHandles(nest.rootEl).length, 0);
})();

(function nominationStep_reportsRegisteredWhenTheNestHoldsASeenElement() {
  const grid = makeDatabaseQueryGrid();
  const result = nominateNest(grid.wrapperEl, { isRegistered: (el) => el === grid.scrollPaneEl });

  eq('nomination: a nest holding a seen element returns the registered outcome',
    result.outcome, 'registered');
  eq('nomination: the registered outcome selects nothing', result.selected, null);
})();

(function nominationStep_reportsOneResultPerNestInDocumentOrder() {
  const first = makeDatabaseQueryGrid();
  const second = makeDatabaseQueryGrid();
  const results = scanTables(makeNestingHost([first.wrapperEl, second.wrapperEl]));

  eq('nomination: a host holding two grids returns two results', results.length, 2);
  eq('nomination: the first result belongs to the first grid',
    results[0] && results[0].chainRoot === first.wrapperEl, true);
  eq('nomination: the second result belongs to the second grid',
    results[1] && results[1].chainRoot === second.wrapperEl, true);
})();

(function nominationStep_theChainRootWalkFindsTheOutermostQualifyingElement() {
  const grid = makeDatabaseQueryGrid();
  eq('nomination: the walk from the scrolling pane lands on the wrapper',
    chainRootOf(grid.scrollPaneEl) === grid.wrapperEl, true);
  eq('nomination: the walk from the pinned pane lands on the same wrapper',
    chainRootOf(grid.pinnedPaneEl) === grid.wrapperEl, true);
  eq('nomination: the walk from the wrapper lands on the wrapper itself',
    chainRootOf(grid.wrapperEl) === grid.wrapperEl, true);
  eq('nomination: a plain element with no qualifying ancestor has no chain root',
    chainRootOf(makeDgNode('DIV', 'plain-element', null, [])), null);
})();

// =============================================================================
// A cell bounds a nest (issue #527)
// =============================================================================
//
// The rule these assertions pin:
//   - A walk upward from a qualifying element ends at the first element
//     carrying a cell role, so a grid inside a cell, with no qualifying
//     element between the grid and the cell, is its own chain root.
//   - The nest's membership test uses the same stop, so a grid inside a cell
//     never counts as a member of the outer grid's nest, and the outer nest's
//     already-registered check never reads the inner grid.
//   - A vendor grid's panes sit outside any cell, so the nesting depth still
//     picks the scrolling pane there.
//   - A right-click inside the inner grid resolves the inner grid, and a
//     right-click in another cell of the outer grid resolves the outer grid.
//   - Each grid reads its own rows and cells and leaves out the other's.
//
// Every expected value below comes from that statement, never from the
// detection layer's source. Invented values.

// The inner table: two body rows of a label beside a number.
const CN_INNER = {
  sections: [{ part: 'body', rows: [['Q1', '1,234'], ['Q2', '3,587']], grouped: true }],
};

// A table whose first body row's last cell holds `nested`, drawn in the
// pair's grid form unless `kind` names the native form.
function cnSections(nested) {
  return [
    { part: 'head', rows: [[
      { pieces: 'Region', header: 'col' }, { pieces: '2023', header: 'col' },
      { pieces: 'By quarter', header: 'col' },
    ]] },
    { part: 'body', rows: [
      ['North', '4,821', { pieces: [], nested }],
      ['South', '2,734', ''],
    ], grouped: true },
  ];
}

// A host holding one outer grid with a grid inside one of its cells. The
// outer grid carries `outerRole`, the inner grid `innerRole`.
function cnGridInCell(outerRole, innerRole) {
  const inner = Object.assign({}, CN_INNER, { opts: { gridRole: innerRole || 'grid' } });
  const outer = rwDrawTable('grid', cnSections(inner), { gridRole: outerRole || 'grid' }).table;
  const host = rwEl('div', {}, [outer]);
  const innerEl = outer.querySelectorAll(GRID_ARIA_SELECTOR_TEXT)[0];
  const rowsOf = (gridEl) => dgDescendantsMatching(gridEl, '[role="row"]');
  return {
    host, outer, inner: innerEl,
    // The outer grid's North row cell holding the inner grid, its South row
    // number cell, and the inner grid's second-row number cell.
    holdingCell: rowsOf(outer)[1].children[2],
    outerSouthCell: rowsOf(outer).filter((row) => !innerEl.contains(row))[2].children[1],
    innerCell: rowsOf(innerEl)[1].children[1],
  };
}

// The texts of every cell a table reads through its adapter, row by row.
function cnAdapterTexts(tableEl) {
  return makeAdapter(tableEl).getRows().map((row) => row.getCells().map((cell) => cell.getText()));
}

// The cell elements a table reads through its adapter.
function cnAdapterCellEls(tableEl) {
  return makeAdapter(tableEl).getRows().flatMap((row) => row.getCells().map((cell) => cell.el));
}

// --- Detection: both grids register ---

(function cellNest_aGridInsideACellRegistersBesideTheGridAroundIt() {
  const page = cnGridInCell();

  eq('cell nest: the fixture puts the inner grid inside a cell of the outer grid',
    page.inner.parentElement === page.holdingCell && page.holdingCell.getAttribute('role') === 'cell', true);
  eq('cell nest: both grids pass the data test',
    [isDataTable(page.outer), isDataTable(page.inner)], [true, true]);

  const handles = scannedHandles(page.host);
  eq('cell nest: the two tables are the outer grid and the inner grid, in document order',
    handles.length === 2 && handles[0] === page.outer && handles[1] === page.inner, true);

  eq('cell nest: the inner grid is its own chain root',
    chainRootOf(page.inner) === page.inner, true);
  eq('cell nest: a cell of the inner grid sits in the inner grid\'s nest',
    chainRootOf(page.innerCell) === page.inner, true);
  eq('cell nest: a cell of the outer grid sits in the outer grid\'s nest',
    chainRootOf(page.outerSouthCell) === page.outer, true);

  const outerResult = nominateNest(page.outer);
  eq('cell nest: the outer nest selects the outer grid', outerResult.selected === page.outer, true);
  const innerResult = nominateNest(page.inner);
  eq('cell nest: the inner nest selects the inner grid', innerResult.selected === page.inner, true);

  const results = scanTables(page.host);
  eq('cell nest: the nomination step returns one result per grid',
    results.map((r) => [r.chainRoot === page.outer || r.chainRoot === page.inner, r.outcome]),
    [[true, 'selected'], [true, 'selected']]);
})();

// --- Right-click: each grid resolves itself ---

(function cellNest_aRightClickResolvesTheGridItLandsIn() {
  const page = cnGridInCell();
  const fresh = { isRegistered: () => false };

  const inInner = findTargetTable(page.innerCell, fresh);
  eq('cell nest: a right-click inside the inner grid resolves the inner grid',
    inInner !== null && inInner.handle === page.inner, true);
  eq('cell nest: that resolution returns isNew', inInner !== null && inInner.isNew, true);

  const inOuter = findTargetTable(page.outerSouthCell, fresh);
  eq('cell nest: a right-click in another cell of the outer grid resolves the outer grid',
    inOuter !== null && inOuter.handle === page.outer, true);

  const onHoldingCell = findTargetTable(page.holdingCell, fresh);
  eq('cell nest: a right-click on the cell holding the inner grid, outside the inner grid, resolves the outer grid',
    onHoldingCell !== null && onHoldingCell.handle === page.outer, true);

  const registered = new Set([page.outer, page.inner]);
  const both = { isRegistered: (el) => registered.has(el) };
  const inInnerRegistered = findTargetTable(page.innerCell, both);
  eq('cell nest: with both grids registered, a right-click inside the inner grid resolves the inner grid',
    inInnerRegistered !== null && inInnerRegistered.handle === page.inner && !inInnerRegistered.isNew, true);
  const inOuterRegistered = findTargetTable(page.outerSouthCell, both);
  eq('cell nest: with both grids registered, a right-click in another cell of the outer grid resolves the outer grid',
    inOuterRegistered !== null && inOuterRegistered.handle === page.outer && !inOuterRegistered.isNew, true);
})();

// --- A second run registers nothing new ---
//
// The nest's already-registered check reads only the nest's own members. A
// check that read every qualifying element under the chain root would find a
// registered inner grid and leave the outer grid unregistered.

(function cellNest_aSecondRunRegistersNothingNew() {
  const page = cnGridInCell();

  const both = new Set([page.outer, page.inner]);
  eq('cell nest: with both grids registered, every nest returns the registered outcome',
    scanTables(page.host, { isRegistered: (el) => both.has(el) }).map((r) => r.outcome),
    ['registered', 'registered']);
  eq('cell nest: with both grids registered, a second run returns no table',
    scannedHandles(page.host, { isRegistered: (el) => both.has(el) }).length, 0);

  const innerOnly = scannedHandles(page.host, { isRegistered: (el) => el === page.inner });
  eq('cell nest: a registered inner grid leaves the outer grid to register',
    innerOnly.map((handle) => handle === page.outer), [true]);
  const outerOnly = scannedHandles(page.host, { isRegistered: (el) => el === page.outer });
  eq('cell nest: a registered outer grid leaves the inner grid to register',
    outerOnly.map((handle) => handle === page.inner), [true]);
})();

(function cellNest_theLoadTimeScanRegistersBothGridsOnce() {
  const page = cnGridInCell();
  const before = DR_MODEL.getRegisteredTables().length;
  const runScan = () => withTablePillboxDocumentMock(function () {
    global.document.querySelectorAll = function (sel) {
      if (sel === GRID_ARIA_SELECTOR_TEXT) return page.host.querySelectorAll(sel);
      return [];
    };
    scanAndRegisterTables();
  });

  try {
    runScan();
    const added = DR_MODEL.getRegisteredTables().slice(before);
    eq('cell nest: the load-time scan adds two registry entries', added.length, 2);
    eq('cell nest: the load-time scan registers the outer grid and the inner grid',
      [added.includes(page.outer), added.includes(page.inner)], [true, true]);
    eq('cell nest: each grid carries a table pillbox',
      [tablePillboxes.has(page.outer), tablePillboxes.has(page.inner)], [true, true]);

    const afterFirst = DR_MODEL.getRegisteredTables().length;
    runScan();
    eq('cell nest: a second load-time scan adds no registry entry',
      DR_MODEL.getRegisteredTables().length, afterFirst);
  } finally {
    forgetRegisteredTable(page.outer);
    forgetRegisteredTable(page.inner);
  }
})();

// --- The database query shape: the depth rule holds outside cells ---

(function cellNest_theDatabaseQueryShapeInsideACellStillRegistersItsScrollingPane() {
  const grid = makeDatabaseQueryGrid();
  const outer = rwDrawTable('grid', [
    { part: 'body', rows: [['North', '4,821', ''], ['South', '2,734', '6,051']], grouped: true },
  ]).table;
  const holdingCell = dgDescendantsMatching(outer, '[role="row"]')[0].children[2];
  rwSetChildren(holdingCell, [grid.wrapperEl]);
  const host = rwEl('div', {}, [outer]);

  const handles = scannedHandles(host);
  eq('cell nest: an outer grid holding the database query shape in a cell returns two tables',
    handles.length, 2);
  eq('cell nest: the outer grid registers',
    handles.includes(outer), true);
  eq('cell nest: the database query shape inside the cell registers its scrolling pane',
    handles.includes(grid.scrollPaneEl), true);
  eq('cell nest: neither the wrapper nor the pinned pane registers',
    handles.includes(grid.wrapperEl) || handles.includes(grid.pinnedPaneEl), false);
  eq('cell nest: a right-click in the scrolling pane resolves the scrolling pane',
    findTargetTable(grid.scrollRowEls[1].children[1], { isRegistered: () => false }).handle === grid.scrollPaneEl,
    true);
})();

// A cell role on an ancestor of the chain root, with no grid around it, ends
// the walk above the nest and leaves the nest as it is.
(function cellNest_aCellRoleAboveTheChainRootLeavesTheNestAsItIs() {
  const grid = makeDatabaseQueryGrid();
  const strayCell = rwEl('div', { role: 'cell' }, [grid.wrapperEl]);
  rwEl('div', {}, [strayCell]);

  eq('cell nest: a cell role above the wrapper leaves the wrapper the chain root',
    chainRootOf(grid.scrollRowEls[0].children[0]) === grid.wrapperEl, true);
  eq('cell nest: a cell role above the wrapper still selects the scrolling pane at the configured depth',
    scannedHandles(strayCell).map((handle) => handle === grid.scrollPaneEl), [true]);
  const result = nominateNest(grid.wrapperEl);
  eq('cell nest: a cell role above the wrapper still returns the selected outcome',
    result.outcome, 'selected');
  eq('cell nest: depth 0 still selects the wrapper',
    scannedHandles(strayCell, { nestingDepth: 0 }).map((handle) => handle === grid.wrapperEl), [true]);

  const lone = makeLoneGrid();
  rwEl('div', { role: 'gridcell' }, [lone]);
  eq('cell nest: a lone grid under a grid-cell role is its own chain root',
    chainRootOf(lone.children[0].children[0]) === lone, true);
})();

// --- Three levels of nesting ---

(function cellNest_threeLevelsRegisterThreeTables() {
  const innermostSpec = Object.assign({}, CN_INNER);
  const middleSpec = {
    sections: [{ part: 'body', rows: [
      ['Q1', '1,234', { pieces: [], nested: innermostSpec }],
      ['Q2', '3,587', '9,016'],
    ], grouped: true }],
  };
  const outer = rwDrawTable('grid', cnSections(middleSpec)).table;
  const host = rwEl('div', {}, [outer]);
  const [middle, innermost] = outer.querySelectorAll(GRID_ARIA_SELECTOR_TEXT);
  const rowsOf = (gridEl) => dgDescendantsMatching(gridEl, '[role="row"]');
  const ownRows = (gridEl, nestedEl) => rowsOf(gridEl).filter((row) => !nestedEl || !nestedEl.contains(row));

  eq('cell nest: the fixture nests three grids, each inside a cell of the one around it',
    [middle.parentElement.getAttribute('role'), innermost.parentElement.getAttribute('role')], ['cell', 'cell']);

  const handles = scannedHandles(host);
  eq('cell nest: the three tables are the three grids, outermost first',
    handles.length === 3 && handles[0] === outer && handles[1] === middle && handles[2] === innermost, true);

  const fresh = { isRegistered: () => false };
  eq('cell nest: a right-click in the innermost grid resolves the innermost grid',
    findTargetTable(rowsOf(innermost)[0].children[1], fresh).handle === innermost, true);
  eq('cell nest: a right-click in another cell of the middle grid resolves the middle grid',
    findTargetTable(ownRows(middle, innermost)[1].children[2], fresh).handle === middle, true);
  eq('cell nest: a right-click in another cell of the outer grid resolves the outer grid',
    findTargetTable(ownRows(outer, middle)[2].children[1], fresh).handle === outer, true);

  eq('cell nest: the outer grid reads its own three rows',
    cnAdapterTexts(outer).map((row) => row.slice(0, 2)), [['Region', '2023'], ['North', '4,821'], ['South', '2,734']]);
  eq('cell nest: the middle grid reads its own two rows',
    cnAdapterTexts(middle).map((row) => row.slice(0, 2)), [['Q1', '1,234'], ['Q2', '3,587']]);
  eq('cell nest: the innermost grid reads its own two rows',
    cnAdapterTexts(innermost), [['Q1', '1,234'], ['Q2', '3,587']]);
  eq('cell nest: no cell the outer grid reads sits inside the middle grid',
    cnAdapterCellEls(outer).some((el) => middle.contains(el)), false);
  eq('cell nest: no cell the middle grid reads sits inside the innermost grid',
    cnAdapterCellEls(middle).some((el) => innermost.contains(el)), false);

  const all = new Set([outer, middle, innermost]);
  eq('cell nest: with all three grids registered, a second run returns no table',
    scannedHandles(host, { isRegistered: (el) => all.has(el) }).length, 0);
})();

// --- A grid inside a cell of a native table ---
//
// A native cell carries no cell role, so the walk up from the grid passes
// through it and the grid stays its own chain root. Both tables register,
// and a right-click resolves the nearest table of either kind (issue #600).

(function cellNest_aGridInsideANativeCellRegistersBesideTheNativeTable() {
  const { host, nativeTable, grid } = makeGridInNativeCell();

  const handles = scannedHandles(host);
  eq('cell nest: the native table comes first and the grid second',
    handles.length === 2 && handles[0] === nativeTable && handles[1] === grid, true);
  eq('cell nest: the grid inside the native cell is its own chain root',
    chainRootOf(grid) === grid, true);
  eq('cell nest: the native table reads its own three rows',
    cnAdapterTexts(nativeTable).map((row) => row.slice(0, 2)),
    [['Region', '2023'], ['North', '4,821'], ['South', '2,734']]);
  eq('cell nest: the grid inside the native cell reads its own two rows',
    cnAdapterTexts(grid), [['Q1', '1,234'], ['Q2', '3,587']]);
})();

(function cellNest_aRightClickInsideAGridInANativeCellResolvesTheGrid() {
  const page = makeGridInNativeCell();
  const fresh = { isRegistered: () => false };

  const inGrid = findTargetTable(page.gridCell, fresh);
  eq('grid in a native cell: a right-click inside the grid resolves the grid as new',
    inGrid && [inGrid.handle === page.grid, inGrid.isNew], [true, true]);
  const inNative = findTargetTable(page.nativeCell, fresh);
  eq('grid in a native cell: a right-click in another cell of the native table resolves the native table',
    inNative !== null && inNative.handle === page.nativeTable, true);
  const onHoldingCell = findTargetTable(page.holdingCell, fresh);
  eq('grid in a native cell: a right-click on the cell holding the grid, outside the grid, resolves the native table',
    onHoldingCell !== null && onHoldingCell.handle === page.nativeTable, true);

  const registered = new Set([page.nativeTable, page.grid]);
  const inGridRegistered = findTargetTable(page.gridCell, { isRegistered: (el) => registered.has(el) });
  eq('grid in a native cell: with both tables registered, a right-click inside the grid resolves the grid',
    inGridRegistered && [inGridRegistered.handle === page.grid, inGridRegistered.isNew], [true, false]);
})();

// --- A grid with nothing to simplify, nested in a grid's cell ---
//
// The right-click walk passes over a nest that selects nothing for the table
// around it, as it passes over a native table with nothing to simplify.

(function cellNest_aRightClickInAGridWithNothingToSimplifyResolvesTheDataGridAroundIt() {
  const words = { sections: [{ part: 'body', rows: [['Q1', 'alpha'], ['Q2', 'bravo']], grouped: true }] };
  const outer = rwDrawTable('grid', cnSections(words)).table;
  rwEl('div', {}, [outer]);
  const inner = outer.querySelectorAll(GRID_ARIA_SELECTOR_TEXT)[0];
  const innerCell = dgDescendantsMatching(inner, '[role="row"]')[1].children[1];

  eq('cell nest: the inner grid fails the data test and the outer grid passes it',
    [isDataTable(inner), isDataTable(outer)], [false, true]);
  const result = findTargetTable(innerCell, { isRegistered: () => false });
  eq('cell nest: a click in a grid with nothing to simplify, inside a data grid\'s cell, resolves the data grid',
    result !== null && result.handle === outer, true);
})();

(function cellNest_aRightClickInAGridWithNothingToSimplifyResolvesNothingInItsCells() {
  const outer = rwDrawTable('grid', [
    { part: 'body', rows: [
      ['North', 'alpha', { pieces: [], nested: CN_INNER }],
      ['South', 'bravo', ''],
    ], grouped: true },
  ]).table;
  rwEl('div', {}, [outer]);
  const inner = outer.querySelectorAll(GRID_ARIA_SELECTOR_TEXT)[0];
  const outerCell = dgDescendantsMatching(outer, '[role="row"]').filter((row) => !inner.contains(row))[1].children[1];

  eq('cell nest: the outer grid fails the data test and the inner grid passes it',
    [isDataTable(outer), isDataTable(inner)], [false, true]);
  eq('cell nest: a click in a grid with nothing to simplify, holding a data grid in another cell, resolves nothing',
    findTargetTable(outerCell, { isRegistered: () => false }) === null, true);
})();

// --- A click deep inside a cell ---
//
// The right-click walk climbs to the document root, so the depth of the
// click inside a cell does not change the result on either table kind.

(function cellNest_aRightClickTwentyLevelsInsideACellResolvesTheTable() {
  // A span under 20 plain wrappers, appended to `cell`; returns the span.
  const buryInCell = (cell) => {
    const target = rwEl('span', {}, []);
    let top = target;
    for (let i = 0; i < 20; i++) top = rwEl('div', {}, [top]);
    rwSetChildren(cell, cell.childNodes.concat([top]));
    return target;
  };

  const grid = rwDrawTable('grid', CN_INNER.sections).table;
  rwEl('div', {}, [grid]);
  const inGrid = buryInCell(dgDescendantsMatching(grid, '[role="row"]')[1].children[1]);
  const fresh = findTargetTable(inGrid, { isRegistered: () => false });
  eq('deep click: a click 20 levels inside a grid cell resolves the grid as new',
    fresh && [fresh.handle === grid, fresh.isNew], [true, true]);
  const registered = findTargetTable(inGrid, { isRegistered: (el) => el === grid });
  eq('deep click: a click 20 levels inside a registered grid\'s cell resolves the grid',
    registered && [registered.handle === grid, registered.isNew], [true, false]);

  const nativeTable = rwDrawTable('native', cnSections(undefined)).table;
  rwEl('div', {}, [nativeTable]);
  const inNative = buryInCell(nativeTable.rows[2].cells[1]);
  const nativeResult = findTargetTable(inNative, { isRegistered: () => false });
  eq('deep click: a click 20 levels inside a native table cell resolves the native table',
    nativeResult !== null && nativeResult.handle === nativeTable, true);
})();

// =============================================================================
// The grid adapter reads its own rows and cells
// =============================================================================
//
// A grid's rows, row groups, cells, and scrolling pane are its own when no
// element carrying a cell role sits between them and the grid. Whatever sits
// inside one of the grid's cells belongs to the table nested there.

(function cellNest_theOuterGridReadsOnlyItsOwnCells() {
  for (const [outerRole, innerRole] of [['grid', 'grid'], ['table', 'table'], ['table', 'grid']]) {
    const page = cnGridInCell(outerRole, innerRole);
    const label = `an outer ${outerRole} role holding an inner ${innerRole} role`;

    eq(`cell nest adapter, ${label}: the outer grid reads its own cell texts`,
      cnAdapterTexts(page.outer).map((row) => row.slice(0, 2)),
      [['Region', '2023'], ['North', '4,821'], ['South', '2,734']]);
    eq(`cell nest adapter, ${label}: each outer row reads three cells`,
      makeAdapter(page.outer).getRows().map((row) => row.getCells().length), [3, 3, 3]);
    eq(`cell nest adapter, ${label}: no cell the outer grid reads sits inside the inner grid`,
      cnAdapterCellEls(page.outer).some((el) => page.inner.contains(el)), false);
    eq(`cell nest adapter, ${label}: the outer grid reads the cell holding the inner grid as one cell`,
      cnAdapterCellEls(page.outer).includes(page.holdingCell), true);
    eq(`cell nest adapter, ${label}: the inner grid reads its own two rows`,
      cnAdapterTexts(page.inner), [['Q1', '1,234'], ['Q2', '3,587']]);
    eq(`cell nest adapter, ${label}: every cell the inner grid reads sits inside the inner grid`,
      cnAdapterCellEls(page.inner).every((el) => page.inner.contains(el) && el !== page.inner), true);
  }
})();

// A grid with no nesting reads every row and cell as before.
(function cellNest_anOrdinaryGridReadsAsBefore() {
  const grid = rwDrawTable('grid', [
    { part: 'head', rows: [[{ pieces: 'Region', header: 'col' }, { pieces: '2023', header: 'col' }, { pieces: '2024', header: 'col' }]] },
    { part: 'body', rows: [[{ pieces: 'North', header: 'row' }, '4,821', '9,187'], ['South', '2,734', '6,051']], grouped: true },
    { part: 'foot', rows: [['Total', '7,555', '15,238']] },
  ]).table;
  rwEl('div', {}, [grid]);

  eq('cell nest adapter: an ordinary grid reads every row and cell',
    cnAdapterTexts(grid),
    [['Region', '2023', '2024'], ['North', '4,821', '9,187'], ['South', '2,734', '6,051'], ['Total', '7,555', '15,238']]);
  eq('cell nest adapter: an ordinary grid reads every cell element it holds',
    cnAdapterCellEls(grid).length, dgDescendantsMatching(grid, GRID_CELL_SELECTOR).length);

  const queryGrid = makeDatabaseQueryGrid();
  eq('cell nest adapter: the database query wrapper still stitches the pinned gutter first',
    cnAdapterTexts(queryGrid.wrapperEl)[0], ['1', 'alpha', '7,318,204', '284.51']);
})();

// The read of a grid's own rows and cells resolves each element between a
// match and the grid once per query, so the role checks it runs grow with the
// size of the tree. Each element's `matches` counts its calls; the bound is a
// fixed multiple of the element count.
(function cellNest_ownDescendantsWorkGrowsLinearlyWithTheTree() {
  const PER_ELEMENT_BOUND = 20;
  const row = (n) => rwEl('div', { role: 'row' }, [
    rwEl('div', { role: 'cell' }, [rwText(`Item ${n}`)]),
    rwEl('div', { role: 'cell' }, [rwText(String(1000 + n))]),
  ]);
  const rowsOf = (count) => Array.from({ length: count }, (_, n) => row(n));
  // Wrap `inner` in `levels` elements, each built by `wrap`.
  const nestIn = (levels, wrap, inner) => Array.from({ length: levels })
    .reduce((children) => [wrap(children)], inner);
  // Count every `matches` call on every element of the tree.
  const countMatches = (root) => {
    const counter = { calls: 0, elements: 0 };
    (function visit(el) {
      counter.elements++;
      const original = el.matches;
      el.matches = (selector) => { counter.calls++; return original(selector); };
      el.children.forEach(visit);
    })(root);
    return counter;
  };

  const cases = [
    { name: 'plain elements above the rows', rows: 500,
      grid: rwEl('div', { role: 'grid' }, nestIn(200, (children) => rwEl('div', {}, children), rowsOf(500))) },
    { name: 'row groups nested in row groups above the rows', rows: 300,
      grid: rwEl('div', { role: 'grid' }, nestIn(60, (children) => rwEl('div', { role: 'rowgroup' }, children), rowsOf(300))) },
  ];
  for (const { name, rows, grid } of cases) {
    rwEl('div', {}, [grid]);
    const counter = countMatches(grid);
    const read = makeAdapter(grid).getRows().map((r) => r.getCells().length);
    eq(`cell nest adapter, ${name}: the grid reads every row`, read.length, rows);
    eq(`cell nest adapter, ${name}: each row reads its two cells`, read.every((count) => count === 2), true);
    eq(`cell nest adapter, ${name}: the role checks grow with the size of the tree`,
      counter.calls < PER_ELEMENT_BOUND * counter.elements, true);
  }
})();

// ---------------------------------------------------------------------------
// Contextmenu activation pin. The contextmenu handler in content.js publishes
// intent:activateTable. The expected message sequence below is a
// literal, so the pin holds on main and in shallow CI checkouts.
// ---------------------------------------------------------------------------
(function appModelSelection_parentEquivalence_contextmenuSelectionFlow() {
  // One sequence: the contextmenu handler reads nothing about the sidebar.
  const PARENT_EXPECTED_SEQUENCE = [{ topic: 'state:tableActivated' }];

  // Minimal fixture the contextmenu handler's findTargetTable() walk-up
  // recognizes immediately as a table (its tag is TABLE) — same shape the
  // existing table-contextmenu-activation runtime test uses.
  function makeFixtureTarget() {
    const target = Object.assign(makeFakeElement('table'), {
      offsetWidth: 0,
      rows: [],
      querySelector: () => null,
    });
    target.closest = (sel) => (sel === 'table' ? target : null);
    return target;
  }

  // Evaluates `bundle`, then `postEvalLine` (same eval call, so postEvalLine
  // can still reference the bundle's top-level let/const bindings — e.g.
  // DR_MODEL — even though those bindings are not reachable from outside
  // this function once eval() returns), captures the 'contextmenu' listener
  // the bundle registers, fires it once against a fresh fixture target, and
  // returns the resulting sendMessage sequence.
  function runContextmenuFixture(bundle, postEvalLine) {
    let capturedHandler = null;
    const sentMessages = [];
    const captureDoc = {
      addEventListener(type, handler) { if (type === 'contextmenu') capturedHandler = handler; },
      querySelectorAll: () => [],
      readyState: 'complete',
      body: { appendChild() {} },
      createElement: () => ({}),
      head: { appendChild() {} },
    };
    const captureChrome = {
      runtime: {
        onMessage: { addListener() {} },
        sendMessage(msg) { sentMessages.push(msg); },
      },
    };
    const saved = {
      document: global.document, chrome: global.chrome, window: global.window,
      MutationObserver: global.MutationObserver, ResizeObserver: global.ResizeObserver,
      Node: global.Node, NodeFilter: global.NodeFilter,
    };
    global.document = captureDoc;
    global.chrome = captureChrome;
    global.window = { addEventListener() {}, getComputedStyle: () => ({ display: 'block', visibility: 'visible' }) };
    global.MutationObserver = class { observe() {} disconnect() {} };
    global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    global.Node = { ELEMENT_NODE: 1 };
    global.NodeFilter = { SHOW_TEXT: 4 };
    // postEvalLine runs in this scope, so it can reach the fixture.
    const target = makeFixtureTarget();
    try {
      eval(bundle + postEvalLine);
      if (typeof capturedHandler !== 'function') return null;
      capturedHandler({ target });
      return sentMessages;
    } finally {
      global.document = saved.document; global.chrome = saved.chrome; global.window = saved.window;
      global.MutationObserver = saved.MutationObserver; global.ResizeObserver = saved.ResizeObserver;
      global.Node = saved.Node; global.NodeFilter = saved.NodeFilter;
    }
  }

  // The fixture holds no rows, so it resolves only as a registered table: a
  // native table with nothing to simplify activates nothing.
  const headMessages = runContextmenuFixture(contentScriptBundle, '\nDR_MODEL.registerTable(target);');

  eq("parent-equivalence: HEAD's contextmenu handler was captured",
    headMessages !== null, true);
  eq('parent-equivalence: contextmenu sendMessage sequence matches the frozen parent sequence',
    headMessages, PARENT_EXPECTED_SEQUENCE);
})();

// ---------------------------------------------------------------------------
// Hidden cells: the data test, roundTable, and the lens preview pool read a
// cell's rendered text alone (see makeCellObj), so text the browser does not
// show stays out.
// ---------------------------------------------------------------------------

// (a) The data test counts only a value the browser shows.
(function hiddenCells_dataTestCountsShownValuesAlone() {
  const CASES = [
    ['a number in a hidden cell', hiddenTdCell('45230'), false],
    ['a shadow host\'s fallback date', hiddenTdCell('Dec 7, 2026'), false],
    ['a number in a shown cell', tdCell('45230'), true],
  ];
  for (const [label, valueCell, expected] of CASES) {
    const table = makeTableOfCells([[tdCell('Metric'), tdCell('Value')], [tdCell('Revenue'), valueCell]]);
    eq(`hidden cells: a table whose only value is ${label} passes the data test: ${expected}`,
      isDataTable(table), expected);
  }
})();

// (b) roundTable leaves a hidden cell as written.
(function hiddenCells_roundTableLeavesHiddenCellAsWritten() {
  const cell = hiddenTdCell('4523789');
  roundTable(makeTableOfCells([[tdCell('Header')], [cell]]),
    Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: false, simplifyFirstColumn: true }));
  eq('hidden cells: simplifying the table leaves the hidden cell\'s text as written',
    cell.textContent, '4523789');
  eq('hidden cells: simplifying the table leaves the hidden cell unmarked',
    cell.classList.contains('dr-ext-rounded'), false);
})();

// (c) The lens preview pool (collectPreviewPool) leaves out the hidden cell.
(function hiddenCells_lensPreviewPoolLeavesOutHiddenCell() {
  const table = makeTableOfCells([[tdCell('Metric'), tdCell('Value')], [tdCell('Revenue'), hiddenTdCell('45230')]]);
  eq('hidden cells: the lens preview pool leaves out the hidden cell\'s number',
    collectPreviewPool(table).some(c => c.num === 45230), false);
})();

// (d) A visible cell whose rendered text is "+2.3%" and whose flat text is
// "700023000+2.3%" (a display:none sort key ahead of the visible percent)
// reads as "+2.3%" — through the real adapter, and in the lens preview pool.
(function hiddenCells_visibleCellReadsRenderedTextNotSortKey() {
  const sortKeyCell = tdCell('+2.3%');
  sortKeyCell.textContent = '700023000+2.3%';
  const table = {
    rows: [
      { cells: [thCell(''), thCell('Change')] },
      { cells: [thCell('Row'), sortKeyCell] },
    ],
  };

  const adapterCell = makeAdapter(table).getRows()[1].getCells()[1];
  eq('hidden cells: the adapter reads the visible cell\'s rendered text, not its raw sort-key-prefixed text',
    adapterCell.getText(), '+2.3%');

  eq('hidden cells: the lens preview pool extracts 2.3 from the cell, never the hidden sort key 700023000',
    collectPreviewPool(table).map(c => c.num), [2.3]);
})();

// ---------------------------------------------------------------------------
// Undrawn cells: content-visibility: auto delays a cell's drawing, and the
// extension reads the cell's text before the browser draws it.
// ---------------------------------------------------------------------------

(function undrawnCells_renderedText() {
  const CASES = [
    ['a drawn cell', visibilityTdCell('9945,230', { rendered: '45,230' }), '45,230'],
    ['a drawn cell that shows no text', visibilityTdCell('45,230'), ''],
    ['an undrawn cell', visibilityTdCell('45,230', { undrawn: true }), '45,230'],
    ['a cell in a display: none row',
      visibilityTdCell('45,230', { rendered: '45,230', hiddenBy: 'ancestor' }), '45,230'],
    ['a cell under visibility: hidden', visibilityTdCell('45,230', { hiddenBy: 'visibility' }), ''],
    ['an undrawn cell under visibility: hidden',
      visibilityTdCell('45,230', { undrawn: true, hiddenBy: 'visibility' }), ''],
    ['a cell under content-visibility: hidden', visibilityTdCell('45,230', { hiddenBy: 'ancestor' }), ''],
    ['a cell with content-visibility: hidden of its own in an undrawn row',
      visibilityTdCell('45,230', { undrawn: true, hiddenBy: 'own content-visibility' }), ''],
    ['a drawn display: contents cell that shows no text', contentsTdCell('45,230', {}), ''],
    ['an undrawn display: contents cell', contentsTdCell('45,230', { undrawn: true }), '45,230'],
    ['a display: contents cell in a row with content-visibility: auto',
      contentsTdCell('45,230', {}, { contentVisibility: 'auto' }), '45,230'],
    ['a display: contents cell in a row with content-visibility: hidden',
      contentsTdCell('45,230', { hiddenBy: 'own content-visibility' }), ''],
    ['an undrawn cell in a browser with no checkVisibility call', hiddenTdCell('45,230'), ''],
  ];
  withCellStyles(() => {
    for (const [label, cell, expected] of CASES) {
      const table = makeTableOfCells([[cell]]);
      eq(`undrawn cells: the rendered text of ${label} is "${expected}"`,
        makeAdapter(table).getRows()[0].getCells()[0].getText(), expected);
    }
  });
})();

(function undrawnCells_theTableRegistersAndSimplifies() {
  const value = visibilityTdCell('4,523,789', { undrawn: true });
  const table = makeTableOfCells([
    [tdCell('Metric'), tdCell('Value')],
    [visibilityTdCell('Revenue', { undrawn: true }), value],
  ]);
  eq('undrawn cells: a table whose only value sits in an undrawn cell passes the data test',
    isDataTable(table), true);
  roundTable(table, DR_DEFAULTS);
  eq('undrawn cells: simplifying the table rounds the undrawn cell', value.textContent, '4,500,000');
})();

// --- Placement: a bracket may hold its own text piece ---

(function bracketInItsOwnPieceKeepsItsNumber() {
  const pieces = ['(', '1,234', ')'];
  const text = pieces.join('');
  const layout = { original: pieces, toFlat: null };
  const classification = classifyCell({ text, rowIndex: 1, columnIndex: 1, ranges: null }, bracketOpts);
  eq('bracketed: "(1,234)" with each bracket in its own text piece keeps its number stretch',
    placeClassification(classification, layout), { stretches: [expectedNumberStretch(1, '1,234', -1234)] });
})();

// ---------------------------------------------------------------------------
// A merged cell shifts the columns after it
//
// A cell's column number is its grid column — the column the browser lays the
// cell out in — not its position in the row read. A cell merged across
// advances the cursor by its whole width, and a cell merged down holds its
// columns on every row it covers, so the cells after a merge keep their real
// column number. Both table kinds run the same rule and read the span the
// same way.
// ---------------------------------------------------------------------------

// --- The column number is the grid column ---

(function mergedCellsCarryTheirGridColumn() {
  eq('#330: a row merged down and a row merged across keep every column number',
    adapterColumnsOf(makeMergedSpanTable()), [[0, 1, 2], [0, 1, 2], [1, 2], [0, 2]]);
})();

(function aTableWithNoMergeNumbersByReadPosition() {
  eq('#330: a table with no merge numbers its columns by read position',
    adapterColumnsOf(makeUnmergedSpanTable()), [[0, 1, 2], [0, 1, 2], [0, 1, 2]]);
})();

(function aMergedCellReportsItsWidth() {
  const widths = makeAdapter(makeMergedSpanTable()).getRows()[3]
    .getCells().map((cell) => cell.columnSpan);
  eq('#330: a cell merged across spans the columns it covers', widths, [2, 1]);
})();

(function anOverlappingMergedCellKeepsTheLongerHold() {
  // Markup a table model calls an error, still laid out: the second row's
  // cell is wide enough to reach a column the three-row merged cell above
  // already holds. Both cells keep the shared slot, so the cursor carries the
  // longer hold and the last row's third cell lands past it.
  const table = makeMockTable([
    [{ tag: 'td', text: 'A', rowSpan: 2 }, { tag: 'td', text: 'B' }, { tag: 'td', text: 'C', rowSpan: 3 }],
    [{ tag: 'td', text: 'D', colSpan: 2 }],
    [{ tag: 'td', text: 'E' }, { tag: 'td', text: 'F' }, { tag: 'td', text: 'G' }],
  ]);
  eq('#330: a merge reaching into a held column does not release that column',
    adapterColumnsOf(table), [[0, 1, 2], [1], [0, 1, 3]]);
})();

// --- A grid runs the same rule ---

(function aGridCellCarriesItsGridColumn() {
  const grid = declareGridSpans(makeGridWrapper([
    ['West', '1,234', '2,345'],
    ['12,500', '3,210'],
  ], { useDgClasses: true }), { 0: { rowSpan: 2 } });
  eq('#330: a grid cell after a declared downward merge keeps its grid column',
    adapterColumnsOf(grid.wrapperEl), [[0, 1, 2], [1, 2]]);
})();

(function aGridWithNoDeclaredMergeNumbersByReadPosition() {
  const grid = declareGridSpans(
    makeGridWrapper([['4.91', '5,432.1'], ['12', '34']], { useDgClasses: true }), {});
  eq('#330: a grid that declares no merge numbers its columns by read position',
    adapterColumnsOf(grid.wrapperEl), [[0, 1], [0, 1]]);
})();

// =============================================================================
// Column-first grids (issue #511)
// A column-first grid's children are columns drawn side by side; a
// row-first grid's children are rows drawn one below another. The direction
// reader compares the boxes of the first two children that draw a box, among
// at most gridSampleSize children. When the second box has the same top and
// a larger left, the grid is column-first; otherwise it is row-first.
// =============================================================================

// Run fn with the bare getComputedStyle reading each element's own display,
// the read the default style probe makes in a page.
function withElementDisplays(fn) {
  const saved = global.getComputedStyle;
  global.getComputedStyle = (el) => ({ display: (el && el._display) || 'block', visibility: 'visible' });
  try { fn(); } finally { global.getComputedStyle = saved; }
}

// --- The probe and the right-click ---

(function columnFirst_theProbePassesTheGridWithAWiderLabelColumn() {
  const plan = makeColumnFirstGrid(planGridColumns());
  withElementDisplays(() => {
    eq('column-first: a column-first grid with no role and a wider label column passes the geometry probe',
      looksLikeGrid(plan.gridEl), true);
  });
})();

(function columnFirst_theWalkUpResolvesTheWholeGrid() {
  const plan = makeColumnFirstGrid(planGridColumns());
  withFindTargetEnv([], () => {
    plan.gridEl.parentElement = global.document.body;
    const found = findTargetTable(plan.spanAt(1, 1), { isRegistered: () => false });
    eq('column-first: a right-click walk from a value resolves the whole grid',
      !!found && found.handle === plan.gridEl, true);
  });
})();

(function columnFirst_aRightClickRegistersTheGrid() {
  withRightClickSandbox(function (ctx) {
    const plan = makeColumnFirstGrid(planGridColumns());
    plan.gridEl.parentElement = global.document.body;
    eq('column-first right-click: the contextmenu handler was captured',
      typeof ctx.contextmenuHandler, 'function');
    if (typeof ctx.contextmenuHandler !== 'function') return;

    ctx.contextmenuHandler({ target: plan.spanAt(5, 1) });

    eq('column-first right-click: the grid becomes the active table',
      ctx.model.getActiveTable() === plan.gridEl, true);
    eq('column-first right-click: the registry holds the grid alone',
      ctx.model.getRegisteredTables().map((el) => el === plan.gridEl), [true]);
    eq('column-first right-click: the grid carries a table pillbox',
      ctx.tablePillboxes.has(plan.gridEl), true);
    eq('column-first right-click: no column carries a table pillbox',
      plan.columnEls.some((column) => ctx.tablePillboxes.has(column)), false);
  });
})();

// --- The turned read ---

(function columnFirst_theAdapterReadsRowsAsRows() {
  const columns = planGridColumns();
  const plan = makeColumnFirstGrid(columns);
  const rows = makeAdapter(plan.gridEl).getRows();
  eq('column-first read: row r holds the r-th item of every column, in column order',
    adapterRowTexts(makeAdapter(plan.gridEl)),
    columns[0].map((_, r) => columns.map((column) => column[r])));
  eq('column-first read: each cell is the item element itself',
    rows[2].getCells().map((cell) => cell.el === plan.itemEls[cell.columnIndex][2]),
    [true, true, true, true, true, true, true]);
  eq('column-first read: each cell\'s grid column is its column\'s position',
    rows.map((row) => row.getCells().map((cell) => cell.columnIndex)),
    [0, 1, 2, 3, 4].map(() => [0, 1, 2, 3, 4, 5, 6]));
  eq('column-first read: no turned row is an outside row',
    rows.map((row) => row.isOutside), [false, false, false, false, false]);
})();

(function columnFirst_aRangeNamingColumnBReachesTheSecondColumn() {
  const plan = makeColumnFirstGrid(planGridColumns());
  const before = planGridColumns();
  try {
    roundTableUnder(plan.gridEl, Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B2:B5' }));
    eq('column-first range: B2:B5 changes the Free plan\'s credits',
      plan.textAt(1, 1) !== '12,500', true);
    const others = [];
    before.forEach((column, c) => column.forEach((text, r) => {
      if (c === 1) return;
      if (plan.textAt(c, r) !== text) others.push(`${c},${r}`);
    }));
    eq('column-first range: B2:B5 leaves every item outside the second column as written',
      others, []);
    eq('column-first range: B2:B5 leaves the Free plan\'s name as written',
      plan.textAt(1, 0), 'Free');
  } finally {
    DR_MODEL.unregisterTable(plan.gridEl);
  }
})();

(function columnFirst_theDefaultsRoundTheBodyAndHoldTheLabels() {
  const plan = makeColumnFirstGrid(planGridColumns());
  const before = planGridColumns();
  try {
    roundTableUnder(plan.gridEl, DR_DEFAULTS);
    eq('column-first defaults: 1,962,800 shows 2,000,000',
      plan.textAt(5, 1), '2,000,000');
    eq('column-first defaults: the label column stays as written',
      before[0].map((_, r) => plan.textAt(0, r)), before[0]);
    eq('column-first defaults: the plan names stay as written',
      before.map((_, c) => plan.textAt(c, 0)), before.map((column) => column[0]));
  } finally {
    DR_MODEL.unregisterTable(plan.gridEl);
  }
})();

// A label column that carries numbers, so the first-column switch shows on it.
function numericLabelColumns() {
  return [
    ['Code', '4,812,377', '3,906,154', '2,775,031', '1,648,902'],
    ['North', '8,584,629', '7,318,204', '2,140,663', '1,234,567'],
    ['South', '6,431,708', '5,902,113', '3,377,250', '2,861,449'],
    ['East', '9,104,236', '4,417,852', '1,906,374', '3,520,618'],
    ['West', '7,763,091', '6,285,940', '4,049,517', '2,318,775'],
  ];
}

(function columnFirst_theFirstColumnSwitchGovernsTheLabelColumn() {
  const columns = numericLabelColumns();
  const held = makeColumnFirstGrid(numericLabelColumns());
  try {
    roundTableUnder(held.gridEl, Object.assign({}, DR_DEFAULTS, { simplifyFirstColumn: false }));
    eq('column-first first column off: the label column\'s values stay as written',
      [1, 2, 3, 4].map((r) => held.textAt(0, r)), columns[0].slice(1));
    eq('column-first first column off: every data column\'s values change',
      [1, 2, 3, 4].every((c) => [1, 2, 3, 4].every((r) => held.textAt(c, r) !== columns[c][r])), true);
  } finally {
    DR_MODEL.unregisterTable(held.gridEl);
  }
  const released = makeColumnFirstGrid(numericLabelColumns());
  try {
    roundTableUnder(released.gridEl, Object.assign({}, DR_DEFAULTS, { simplifyFirstColumn: true }));
    eq('column-first first column on: the label column\'s values change',
      [1, 2, 3, 4].map((r) => released.textAt(0, r) !== columns[0][r]), [true, true, true, true]);
    eq('column-first first column on: 4,812,377 in the label column shows 5,000,000',
      released.textAt(0, 1), '5,000,000');
  } finally {
    DR_MODEL.unregisterTable(released.gridEl);
  }
})();

// --- The turned read feeds every consumer through the adapter ---

(function columnFirst_theDataTestReadsTheTurnedGrid() {
  const plan = makeColumnFirstGrid(planGridColumns());
  eq('column-first consumers: the data test passes the grid', isDataTable(plan.gridEl), true);
})();

// Each column's dates share one order, and the columns use two orders, so
// a row of columns mixes both orders.
function officeDateColumns() {
  return [
    ['Office', 'Opened', 'Audited'],
    ['Boston', '4/25/2019', '3/14/2021'],
    ['Denver', '5/18/2018', '6/30/2020'],
    ['Leeds', '25/4/2019', '14/3/2021'],
    ['York', '18/5/2018', '30/6/2020'],
    ['Bath', '22/7/2017', '19/2/2022'],
  ];
}

// Every column holds one date in each order, so each column is mixed and
// each row of columns holds one order.
function eachColumnMixedDateColumns() {
  return [
    ['Office', 'Opened', 'Audited'],
    ['Boston', '4/25/2019', '14/3/2021'],
    ['Denver', '5/18/2018', '30/6/2020'],
    ['Leeds', '7/25/2019', '14/9/2021'],
    ['York', '8/18/2018', '30/1/2020'],
    ['Bath', '2/22/2017', '19/2/2022'],
  ];
}

(function columnFirst_theGeometryProbeAndTheDataTestReadTheSameCells() {
  for (const [label, columns, expected] of [
    ['columns of dates, each column in one order and the columns in two orders,', officeDateColumns(), true],
    ['columns that each hold dates in both orders', eachColumnMixedDateColumns(), false],
  ]) {
    const plan = makeColumnFirstGrid(columns);
    withElementDisplays(() => {
      eq(`column-first consumers: ${label} ${expected ? 'pass' : 'fail'} the geometry probe`,
        looksLikeGrid(plan.gridEl), expected);
    });
    eq(`column-first consumers: ${label} ${expected ? 'pass' : 'fail'} the data test`,
      isDataTable(plan.gridEl), expected);
  }
})();

(function columnFirst_theLensPreviewPoolReadsTheTurnedGrid() {
  const plan = makeColumnFirstGrid(planGridColumns());
  eq('column-first consumers: the lens preview pool under B2:B5 holds the Free plan\'s values',
    collectPreviewPool(plan.gridEl, { rangeExpr: 'B2:B5' }).map((cell) => cell.num), [12500, 4, 18]);
  eq('column-first consumers: the lens preview pool under C2 holds the Starter plan\'s credits',
    collectPreviewPool(plan.gridEl, { rangeExpr: 'C2' }).map((cell) => cell.num), [36200]);
})();

(function columnFirst_theCaptureReadsTheTurnedGrid() {
  const plan = makeColumnFirstGrid(planGridColumns());
  try {
    roundTableUnder(plan.gridEl, Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B2:B5' }));
    const tableRec = collectCaptureState(plan.gridEl, { adapterFor: registryAdapter }).subject;
    eq('column-first capture: the grid records five rows', tableRec && tableRec.rowCount, 5);
    eq('column-first capture: the grid records seven columns', tableRec && tableRec.columnCount, 7);
    const at = (r, c) => tableRec.cells.find((cell) => cell.row === r && cell.col === c);
    eq('column-first capture: row 0 column 1 holds the Free plan\'s name',
      at(0, 1) && at(0, 1).text, 'Free');
    eq('column-first capture: row 1 column 0 holds the credits label',
      at(1, 0) && at(1, 0).text, 'Credits per month');
    eq('column-first capture: row 1 column 1 records the Free plan\'s original credits',
      at(1, 1) && at(1, 1).original, '12,500');
    eq('column-first capture: row 1 column 2 records no original',
      at(1, 2) && at(1, 2).original, null);
  } finally {
    DR_MODEL.unregisterTable(plan.gridEl);
  }
})();

// --- Row-first grids read the same ---

(function rowFirst_section12GridReadsAsRows() {
  const rows = unmarkedGridRows();
  const grid = makeRowFirstGrid(rows);
  withElementDisplays(() => {
    eq('row-first: section 12\'s grid passes the geometry probe', looksLikeGrid(grid.gridEl), true);
  });
  eq('row-first: section 12\'s grid reads as seven rows of four cells, row by row',
    adapterRowTexts(makeAdapter(grid.gridEl)), rows);
  eq('row-first: each row of section 12\'s grid keeps its row element\'s cells',
    makeAdapter(grid.gridEl).getRows()[3].getCells().map((cell) => cell.el === grid.cellAt(3, cell.columnIndex)),
    [true, true, true, true]);
})();

(function rowFirst_section12GridRegistersOnRightClick() {
  withRightClickSandbox(function (ctx) {
    const grid = makeRowFirstGrid(unmarkedGridRows());
    grid.gridEl.parentElement = global.document.body;
    if (typeof ctx.contextmenuHandler !== 'function') {
      eq('row-first right-click: the contextmenu handler was captured', typeof ctx.contextmenuHandler, 'function');
      return;
    }
    ctx.contextmenuHandler({ target: grid.cellAt(2, 1) });
    eq('row-first right-click: section 12\'s grid enters the registry as the active table',
      ctx.model.hasTable(grid.gridEl) && ctx.model.getActiveTable() === grid.gridEl, true);
  });
})();

(function rowFirst_contentsRowsReadAsRows() {
  const rows = unmarkedGridRows();
  const grid = makeRowFirstGrid(rows, { contentsRows: true });
  eq('row-first contents rows: rows that draw no box read row by row',
    adapterRowTexts(makeAdapter(grid.gridEl)), rows);
  withElementDisplays(() => {
    eq('row-first contents rows: the grid passes the geometry probe', looksLikeGrid(grid.gridEl), true);
  });
})();

// --- The alignment step on a column-first grid ---

(function columnFirst_firstCellsThatDoNotLineUpFailTheProbe() {
  const ragged = makeColumnFirstGrid(planGridColumns(), { firstItemHeights: [40, 64, 28, 52, 90, 36, 71] });
  const even = makeColumnFirstGrid(planGridColumns(), { firstItemHeights: [40, 40, 40, 40, 40, 40, 40] });
  withElementDisplays(() => {
    eq('column-first alignment: side-by-side children whose first cells do not line up fail the probe',
      looksLikeGrid(ragged.gridEl), false);
    eq('column-first alignment: the same children with first cells that line up pass the probe',
      looksLikeGrid(even.gridEl), true);
  });
})();

// --- The direction reader skips a child with no box ---

(function columnFirst_theDirectionReaderSkipsAHiddenSecondChild() {
  const plan = makeColumnFirstGrid(planGridColumns(), { hiddenColumns: [1] });
  eq('column-first hidden child: a hidden second column leaves the read column-first, by the third column\'s box',
    makeAdapter(plan.gridEl).getRows().length, 5);
  eq('column-first hidden child: row 1 opens with the credits label',
    adapterRowTexts(makeAdapter(plan.gridEl))[1][0], 'Credits per month');
})();

(function columnFirst_theDirectionReaderSkipsAHiddenFirstChild() {
  const plan = makeColumnFirstGrid(planGridColumns(), { hiddenColumns: [0] });
  eq('column-first hidden child: a hidden first column leaves the read column-first, by the next two boxes',
    makeAdapter(plan.gridEl).getRows().length, 5);
})();

(function rowFirst_aHiddenSecondRowReadsByTheNextRowBelow() {
  const rows = unmarkedGridRows();
  const grid = makeRowFirstGrid(rows);
  grid.rowEls[1].getBoundingClientRect = () => makeNoBoxRect();
  eq('row-first hidden child: a hidden second row leaves the read row-first, by the third row\'s box',
    adapterRowTexts(makeAdapter(grid.gridEl)), rows);
})();

// --- A probe without the box member ---

(function columnFirst_aProbeWithoutTheBoxMemberReadsRowFirst() {
  const plan = makeColumnFirstGrid(planGridColumns());
  const probe = makeBoxlessStyleProbe();
  const rows = makeAdapter(plan.gridEl, { styleProbe: probe }).getRows();
  eq('no box member: the adapter reads each column as a row',
    rows.length, 7);
  eq('no box member: the first row holds the label column\'s items',
    rows[0].getCells().map((cell) => cell.getText()), planGridColumns()[0]);
  eq('no box member: the geometry probe measures widths, and the wider label column fails it',
    looksLikeGrid(plan.gridEl, { styleProbe: probe }), false);
  eq('no box member: the data test reads the grid row-first and still finds a number',
    isDataTable(plan.gridEl, { styleProbe: probe }), true);
})();

// --- The direction reader's cap ---

// Twelve children of two cells each. Only the children at the positions in
// `boxed` draw a box, side by side on one top.
function makeSparselyBoxedGrid(boxed) {
  const children = [];
  for (let i = 0; i < 12; i++) {
    const at = boxed.indexOf(i);
    const rect = at >= 0 ? makeBoxRect(100, 200 * at, 200, 80) : makeNoBoxRect();
    const cells = [`Item ${i}`, String(100 + i)].map((text) => makeBoxedNode('cell', [makeTextNode(text)], rect));
    children.push(makeBoxedNode('child', cells, rect));
  }
  const gridEl = makeBoxedNode('sparse-grid', children, makeBoxRect(100, 0, 400, 80));
  gridEl._display = 'grid';
  return gridEl;
}

(function directionReader_inspectsAtMostTheSampleCap() {
  const cap = DR_DETECTION_SETTINGS.gridSampleSize;
  const gridEl = makeSparselyBoxedGrid([cap, cap + 1]);
  const probe = makeCountingBoxProbe();
  const rows = makeAdapter(gridEl, { styleProbe: probe }).getRows();
  eq('direction reader cap: the read inspects at most gridSampleSize children',
    probe.boxReads.length <= cap, true);
  eq('direction reader cap: the read inspects no child past the cap',
    probe.boxReads.some((el) => gridEl.children.indexOf(el) >= cap), false);
  eq('direction reader cap: with no box inside the cap the read answers row-first',
    rows.length, 12);
})();

(function directionReader_oneBoxInsideTheCapReadsRowFirst() {
  const cap = DR_DETECTION_SETTINGS.gridSampleSize;
  const gridEl = makeSparselyBoxedGrid([cap - 1, cap]);
  eq('direction reader cap: one box inside the cap answers row-first',
    makeAdapter(gridEl, { styleProbe: makeCountingBoxProbe() }).getRows().length, 12);
})();

(function directionReader_twoBoxesInsideTheCapReadColumnFirst() {
  const cap = DR_DETECTION_SETTINGS.gridSampleSize;
  const gridEl = makeSparselyBoxedGrid([cap - 2, cap - 1]);
  const probe = makeCountingBoxProbe();
  const rows = makeAdapter(gridEl, { styleProbe: probe }).getRows();
  eq('direction reader cap: two side-by-side boxes as the last two children inside the cap read column-first',
    rows.map((row) => row.getCells().length), [12, 12]);
  eq('direction reader cap: the read stops at the second box',
    probe.boxReads.length, cap);
})();

// --- Edge cases ---

(function columnFirst_aColumnWithADifferentItemCountStaysOut() {
  const columns = planGridColumns();
  columns[2] = columns[2].slice(0, 4);
  const plan = makeColumnFirstGrid(columns);
  const texts = adapterRowTexts(makeAdapter(plan.gridEl));
  eq('column-first unequal counts: every row holds one cell per five-item column',
    texts.map((row) => row.length), [6, 6, 6, 6, 6]);
  eq('column-first unequal counts: the four-item column stays out of every row',
    texts.some((row) => row.includes('Starter') || row.includes('36,200')), false);
  eq('column-first unequal counts: row 1 reads the five-item columns in order',
    texts[1], ['Credits per month', '12,500', '118,400', '547,300', '1,962,800', '7,214,600']);
})();

(function columnFirst_aSingleChildReadsAsOneRow() {
  const plan = makeColumnFirstGrid([planGridColumns()[1]]);
  const rows = makeAdapter(plan.gridEl).getRows();
  eq('single child: a grid with one child reads row-first as one row', rows.length, 1);
  withElementDisplays(() => {
    eq('single child: the geometry probe rejects a grid with one child', looksLikeGrid(plan.gridEl), false);
  });
})();

(function columnFirst_equalWidthCardsReadAsColumns() {
  const cards = [['Basic', '9'], ['Plus', '19'], ['Team', '49'], ['Office', '99'], ['Enterprise', '249']];
  const grid = makeColumnFirstGrid(cards, { labelWidth: 160, columnWidth: 160 });
  withElementDisplays(() => {
    eq('cards: five equal-width cards that carry a number pass the geometry probe',
      looksLikeGrid(grid.gridEl), true);
  });
  eq('cards: five equal-width cards read as columns, two rows of five cells',
    adapterRowTexts(makeAdapter(grid.gridEl)),
    [['Basic', 'Plus', 'Team', 'Office', 'Enterprise'], ['9', '19', '49', '99', '249']]);
})();

// A grid element that matches a selector itself resolves to itself when no
// descendant matches; a matching descendant resolves ahead of it.
(function gridAdapter_scrollContainerOfAnElementThatMatchesASelectorItself() {
  const matchesEverySelector = () => true;
  const alone = { matches: matchesEverySelector, querySelectorAll: () => [] };
  eq('grid adapter: a grid element that matches a scroll-container selector itself resolves to itself',
    new GridAdapter(alone)._getScrollContainer() === alone, true);

  const inner = { parentElement: null, parentNode: null };
  const outer = {
    matches: matchesEverySelector,
    querySelectorAll: (sel) => (sel === '[role="grid"]' ? [inner] : []),
  };
  inner.parentElement = outer;
  eq('grid adapter: a matching descendant resolves ahead of a grid element that matches a selector itself',
    new GridAdapter(outer)._getScrollContainer() === inner, true);
})();

(function superscriptWalk_aComputedSuperscriptOnAnAncestorCounts() {
  const probeOf = (superEl) => ({
    getComputedStyle: (el) => ({ verticalAlign: el === superEl ? 'super' : 'baseline' }),
  });
  const build = () => {
    const cell = { tagName: 'TD' };
    const outerSpan = { tagName: 'SPAN', parentNode: cell, parentElement: cell };
    const innerSpan = { tagName: 'SPAN', parentNode: outerSpan, parentElement: outerSpan };
    cell._textNodes = [
      { nodeValue: '10', parentNode: cell, parentElement: cell },
      { nodeValue: '12', parentNode: innerSpan, parentElement: innerSpan },
    ];
    return { cell, outerSpan, innerSpan };
  };
  withSupCreateTreeWalker(function() {
    const own = build();
    eq('superscript walk: a computed superscript on the text\'s own parent gives one range',
      getSuperscriptRanges(own.cell, { styleProbe: probeOf(own.innerSpan) }), [{ start: 2, end: 4 }]);
    const far = build();
    eq('superscript walk: a computed superscript two ancestors above the text gives one range',
      getSuperscriptRanges(far.cell, { styleProbe: probeOf(far.outerSpan) }), [{ start: 2, end: 4 }]);
    const none = build();
    eq('superscript walk: no computed superscript on any ancestor gives no range',
      getSuperscriptRanges(none.cell, { styleProbe: probeOf(null) }), []);
  });
})();

// An inline style the probe does not return has no effect.
(function accessibilityArtifact_readsPositionAndLeftThroughTheStyleProbe() {
  const probeOf = (styles) => ({
    getComputedStyle: (el) => Object.assign({ position: 'static', left: '0px' }, styles.get(el)),
  });
  const offscreen = { position: 'absolute', left: '-10000px' };

  const inlineOnly = makeStubEl({ tagName: 'TABLE', style: offscreen });
  eq('artifact filter: an inline off-screen style the style probe does not return gives false',
    isAccessibilityArtifact(inlineOnly, { styleProbe: probeOf(new Map()) }), false);

  const probedOnly = makeStubEl({ tagName: 'TABLE', style: { position: 'static', left: '0px' } });
  eq('artifact filter: an off-screen style only the style probe returns gives true',
    isAccessibilityArtifact(probedOnly, { styleProbe: probeOf(new Map([[probedOnly, offscreen]])) }), true);

  const table = makeStubEl({ tagName: 'TABLE' });
  const inlineAncestor = makeStubEl({ style: offscreen });
  chainParents(table, inlineAncestor);
  eq('artifact filter: an ancestor with an inline positioned off-screen style the style probe does not return gives false',
    isAccessibilityArtifact(table, { styleProbe: probeOf(new Map()) }), false);

  const probedTable = makeStubEl({ tagName: 'TABLE' });
  const probedAncestor = makeStubEl({ style: { position: 'static', left: '0px' } });
  chainParents(probedTable, probedAncestor);
  eq('artifact filter: an ancestor the style probe returns as positioned and off-screen gives true',
    isAccessibilityArtifact(probedTable, { styleProbe: probeOf(new Map([[probedAncestor, offscreen]])) }), true);
})();

// ---------------------------------------------------------------------------
// One accessibility-artifact filter on both table kinds
// ---------------------------------------------------------------------------
//
// Fixtures: AF_ARTIFACT_FORMS and AF_VISIBLE_FORMS in helpers.js. Each case
// asserts the registry and the table pillbox together (afRegistered), through
// the load-time scan and through the right-click.

// A grid in any artifact form gets no registry entry, no table pillbox, and
// no right-click resolution. The visible forms are the control: the same
// grid registers.
(function artifactFilter_aGridInAnArtifactFormIsSkippedOnBothPaths() {
  for (const role of ['grid', 'table']) {
    for (const form of AF_ARTIFACT_FORMS) {
      const grid = afTable('grid', role);
      const page = afPage([form.place(grid)]);
      afScan(page);
      eq(`artifact filter, ${role} role, ${form.name}: the load-time scan registers nothing and draws no table pillbox`,
        afRegistered(page).length, 0);
      afForget(page);
      eq(`artifact filter, ${role} role, ${form.name}: the right-click resolves nothing`,
        afRightClick(page, grid) === null, true);
      eq(`artifact filter, ${role} role, ${form.name}: the right-click path registers nothing`,
        afRegistered(page).length, 0);
    }
    for (const form of AF_VISIBLE_FORMS) {
      const grid = afTable('grid', role);
      const page = afPage([form.place(grid)]);
      afScan(page);
      eq(`artifact filter, ${role} role, ${form.name}: the load-time scan registers the grid`,
        afSame(afRegistered(page), [grid]), true);
      afForget(page);
      const resolved = afRightClick(page, grid);
      eq(`artifact filter, ${role} role, ${form.name}: the right-click resolves the grid as new`,
        resolved && [resolved.handle === grid, resolved.isNew], [true, true]);
      afForget(page);
    }
  }
})();

// The native table gets the same verdict from the same forms.
(function artifactFilter_aNativeTableInAnArtifactFormIsSkipped() {
  for (const form of AF_ARTIFACT_FORMS) {
    const table = afTable('native');
    const page = afPage([form.place(table)]);
    afScan(page);
    eq(`artifact filter, native, ${form.name}: the load-time scan registers nothing`,
      afRegistered(page).length, 0);
    afForget(page);
  }
  for (const form of AF_VISIBLE_FORMS) {
    const table = afTable('native');
    const page = afPage([form.place(table)]);
    afScan(page);
    eq(`artifact filter, native, ${form.name}: the load-time scan registers the table`,
      afSame(afRegistered(page), [table]), true);
    afForget(page);
  }
})();

// An added node goes through the same filter on both kinds.
(function artifactFilter_anAddedNodeInAnArtifactFormIsSkipped() {
  for (const kind of ['native', 'grid']) {
    for (const form of AF_ARTIFACT_FORMS) {
      const table = afTable(kind);
      const page = afPage([form.place(table)]);
      afAddNode(page);
      eq(`artifact filter, added node, ${kind}, ${form.name}: nothing registers`,
        afRegistered(page).length, 0);
      afForget(page);
    }
    const table = afTable(kind);
    const page = afPage([table]);
    afAddNode(page);
    eq(`artifact filter, added node, ${kind}, no marks: the table registers`, afSame(afRegistered(page), [table]), true);
    afForget(page);
  }
})();

// The geometry probe rejects an unmarked grid at its entry: it reads no
// layout, and the role short-circuit does not rescue a marked grid.
(function artifactFilter_theGeometryProbeRejectsAnArtifactAtItsEntry() {
  const unmarkedGrid = (role) => makeGridContainer([
    makeGridRow([{ text: 'Name', width: 80 }, { text: '1234' }], 'row', 20),
    makeGridRow([{ text: 'Foo', width: 80 }, { text: '5678' }], 'row', 20),
    makeGridRow([{ text: 'Bar', width: 80 }, { text: '9012' }], 'row', 20),
    makeGridRow([{ text: 'Qux', width: 80 }, { text: '3456' }], 'row', 20),
    makeGridRow([{ text: 'Etc', width: 80 }, { text: '7890' }], 'row', 20),
  ], 'flex', role, '');
  const withMarks = (el, attrs, style) => {
    const role = el.getAttribute('role');
    el.getAttribute = (name) => (name === 'role' ? role : (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null));
    el.style = style || {};
    return el;
  };
  for (const role of [null, 'grid']) {
    const label = role ? 'a role-bearing grid' : 'an unmarked grid';
    const control = makeArtifactStyleProbe();
    eq(`geometry probe, ${label}: a grid with no marks passes (the cases below reject it for the marks alone)`,
      looksLikeGrid(unmarkedGrid(role), { styleProbe: control }), true);
    eq(`geometry probe, ${label}: the pass reads layout, so the zero reads below stand for an entry rejection`,
      control.layoutReads > 0, true);

    const hiddenSelf = withMarks(unmarkedGrid(role), { 'aria-hidden': 'true' });
    const probeSelf = makeArtifactStyleProbe();
    eq(`geometry probe, ${label}: aria-hidden on the grid is rejected`,
      looksLikeGrid(hiddenSelf, { styleProbe: probeSelf }), false);
    eq(`geometry probe, ${label}: aria-hidden on the grid reads no layout`, probeSelf.layoutReads, 0);

    const hiddenAncestor = withMarks(unmarkedGrid(role), {});
    const outer = makeStubEl({ attrs: { 'aria-hidden': 'true' } });
    chainParents(hiddenAncestor, makeStubEl(), outer);
    const probeAncestor = makeArtifactStyleProbe();
    eq(`geometry probe, ${label}: aria-hidden on an ancestor is rejected`,
      looksLikeGrid(hiddenAncestor, { styleProbe: probeAncestor }), false);
    eq(`geometry probe, ${label}: aria-hidden on an ancestor reads no layout`, probeAncestor.layoutReads, 0);

    const offscreenSelf = withMarks(unmarkedGrid(role), {}, { position: 'absolute', left: AF_OFFSCREEN_LEFT });
    const probeOffscreen = makeArtifactStyleProbe();
    eq(`geometry probe, ${label}: a positioned grid drawn off-screen is rejected`,
      looksLikeGrid(offscreenSelf, { styleProbe: probeOffscreen }), false);
    eq(`geometry probe, ${label}: the off-screen grid reads no layout`, probeOffscreen.layoutReads, 0);

    const offscreenAncestor = withMarks(unmarkedGrid(role), {});
    chainParents(offscreenAncestor, makePositionedAncestor({ left: AF_OFFSCREEN_LEFT }));
    const probeBox = makeArtifactStyleProbe();
    eq(`geometry probe, ${label}: a grid inside an off-screen positioned box is rejected`,
      looksLikeGrid(offscreenAncestor, { styleProbe: probeBox }), false);
    eq(`geometry probe, ${label}: the grid inside the off-screen box reads no layout`, probeBox.layoutReads, 0);
  }
})();

// The right-click reaches the geometry probe for a grid with no role; the
// probe's entry rejection holds on that route too.
(function artifactFilter_aRoleLessHiddenGridResolvesNothingOnARightClick() {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((label) => makeGridRow([{ text: label, width: 80 }, { text: '1234' }], 'row', 20));
  const container = makeGridContainer(rows, 'flex', null, '');
  rows.forEach((row) => { row.parentElement = container; row.parentNode = container; });
  rows[0].children[1].parentElement = rows[0];
  const hidden = { 'aria-hidden': 'true' };
  container.getAttribute = (name) => (hidden[name] === undefined ? null : hidden[name]);
  const body = { nodeType: 1, tagName: 'BODY', parentElement: null, parentNode: null, getAttribute: () => null };
  container.parentElement = body;
  container.parentNode = body;
  const click = rows[0].children[1];
  eq('artifact filter: a click inside a hidden role-less grid resolves nothing',
    findTargetTable(click, { doc: { body }, isRegistered: () => false, styleProbe: makeArtifactStyleProbe() }) === null, true);
  hidden['aria-hidden'] = 'false';
  const resolved = findTargetTable(click, { doc: { body }, isRegistered: () => false, styleProbe: makeArtifactStyleProbe() });
  eq('artifact filter: the same click resolves the grid once it is not hidden (control)',
    resolved && resolved.handle === container, true);
})();

// The chart check is gone: a labelled svg beside or inside a positioned table
// changes nothing, on both kinds.
(function artifactFilter_aLabelledSvgNoLongerMakesATableAnArtifact() {
  const labelled = () => rwEl('svg', { 'aria-label': 'Sorted ascending' }, []);
  const holdsSvgInACell = (table) => {
    const cell = table.querySelectorAll('td')[0] || table.querySelectorAll('[role="cell"]')[0];
    rwSetChildren(cell, cell.childNodes.concat([labelled()]));
    return table;
  };
  const cases = [
    { name: 'a positioned table holding a labelled svg in a cell',
      build: (kind) => { const t = holdsSvgInACell(afTable(kind)); afMark(t, {}, { position: 'relative' }); return [t, [t]]; } },
    { name: 'a table beside a labelled svg in a positioned box',
      build: (kind) => { const t = afTable(kind); return [t, [afBox([t, labelled()], {}, { position: 'relative' })]]; } },
    { name: 'a table in a positioned box that holds a labelled svg further down',
      build: (kind) => { const t = afTable(kind); return [t, [afBox([afBox([t]), afBox([labelled()])], {}, { position: 'absolute', left: '0px' })]]; } },
  ];
  for (const kind of ['native', 'grid']) {
    for (const { name, build } of cases) {
      const [table, children] = build(kind);
      const page = afPage(children);
      eq(`artifact filter, ${kind}: ${name} is not an accessibility artifact`,
        isAccessibilityArtifact(table, { styleProbe: inlineStyleProbe }), false);
      afScan(page);
      eq(`artifact filter, ${kind}: ${name} registers on the load-time scan`, afSame(afRegistered(page), [table]), true);
      afForget(page);
    }
  }
})();

// Native behavior stays as it was: an added table holding a data table
// registers both, and the load-time scan registers the data tables in
// document order, leaving the artifacts out.
(function artifactFilter_nativeBehaviorIsUnchanged() {
  const outer = rwDrawTable('native', [
    { part: 'head', rows: [[{ pieces: 'Region', header: 'col' }, { pieces: '2023', header: 'col' }, { pieces: 'By quarter', header: 'col' }]] },
    { part: 'body', rows: [['North', '4,821', { pieces: [], nested: {
      sections: [{ part: 'body', rows: [['Q1', '1,234'], ['Q2', '3,587']], grouped: true }],
    } }], ['South', '2,734', '']], grouped: true },
  ]).table;
  const inner = outer.querySelectorAll('table')[0];
  const addedPage = afPage([outer]);
  afAddNode(outer);
  eq('native added node: a table holding a nested data table registers both, outer first',
    afSame(afCandidates(addedPage).filter((el) => DR_MODEL.hasTable(el)), [outer, inner]), true);
  eq('native added node: both gain a table pillbox', [outer, inner].map((el) => tablePillboxes.has(el)), [true, true]);
  afForget(addedPage);

  const first = afTable('native');
  const hiddenOne = afMark(afTable('native'), { 'aria-hidden': 'true' });
  const second = afTable('native');
  const offscreenOne = afBox([afTable('native')], {}, { position: 'absolute', left: AF_OFFSCREEN_LEFT });
  const third = afBox([afTable('native')], { 'aria-hidden': 'false' });
  const page = afPage([first, hiddenOne, second, offscreenOne, third]);
  const order = [];
  const savedCreate = createTablePillbox;
  createTablePillbox = function (table) { order.push(table); return savedCreate.apply(this, arguments); };
  try { afScan(page); } finally { createTablePillbox = savedCreate; }
  eq('native load-time scan: the data tables register in document order and the artifacts stay out',
    afSame(order, [first, second, third.querySelectorAll('table')[0]]), true);
  afForget(page);
})();

// A right-click inside a table resolves by one rule on both kinds: a table in
// an artifact form resolves nothing, and a table that stays on the page
// resolves.
(function artifactFilter_aRightClickResolvesByOneRuleOnBothKinds() {
  for (const kind of ['native', 'grid']) {
    for (const form of AF_ARTIFACT_FORMS) {
      const table = afTable(kind);
      const page = afPage([form.place(table)]);
      eq(`artifact filter, right-click, ${kind}, ${form.name}: resolves nothing`,
        afRightClick(page, table) === null, true);
    }
    for (const form of AF_VISIBLE_FORMS) {
      const table = afTable(kind);
      const page = afPage([form.place(table)]);
      const resolved = afRightClick(page, table);
      eq(`artifact filter, right-click, ${kind}, ${form.name}: resolves the table`,
        resolved !== null && resolved.handle === table, true);
      afForget(page);
    }
  }
})();

(function artifactFilter_anArtifactInsideAVisibleTableCellResolvesTheOuterTable() {
  for (const kind of ['native', 'grid']) {
    const inner = afMark(afTable(kind), { 'aria-hidden': 'true' });
    // The outer table holds numbers, so it passes the data test on its own.
    const outer = rwEl('table', {}, [rwEl('tbody', {}, [
      rwEl('tr', {}, [rwEl('td', {}, [inner]), rwEl('td', {}, [rwText('4,281,905')])]),
      rwEl('tr', {}, [rwEl('td', {}, [rwText('South')]), rwEl('td', {}, [rwText('622,148')])]),
    ])]);
    const page = afPage([outer]);
    const resolved = afRightClick(page, inner);
    eq(`artifact filter, right-click, ${kind} artifact in a native table cell: resolves the outer table`,
      resolved !== null && resolved.handle === outer, true);
  }
})();

// --- Merge spans and grid columns ---

// Four numbers per row, written one under another. The first cell of the
// first row carries the span under test; a range expression names the one grid
// column that rounds, so the written text shows which column each cell sits in.
const SPAN_ROW_VALUES = ['1,482,391', '2,345,678', '3,111,222', '4,555,666'];
const SPAN_ROUNDED = { '1,482,391': '1,500,000', '2,345,678': '2,500,000', '3,111,222': '3,000,000', '4,555,666': '4,500,000' };

// The row's written texts when only the cell at `roundedAt` rounds.
function spanRowWhere(values, roundedAt) {
  return values.map((text, c) => (c === roundedAt ? SPAN_ROUNDED[text] : text));
}

// Draw rows of numbers whose first cell of row 0 carries `firstCell`'s span
// fields, simplify the table under `rangeExpr`, and return each row's texts.
function spanRowsAfterPass(kind, firstCell, rangeExpr) {
  const { table } = rwDrawTable(kind, [{ part: 'body', grouped: true, rows: [
    [Object.assign({ pieces: SPAN_ROW_VALUES[0] }, firstCell)].concat(SPAN_ROW_VALUES.slice(1)),
    SPAN_ROW_VALUES,
  ] }]);
  return writtenRowsAfterPass(table, { rangeExpr, simplifyFirstRow: true });
}

(function mergeSpans_aColspanValueMovesTheCellsAfterIt() {
  // `rounded` is the position, in the first row, of the one cell the range rounds.
  const cases = [
    { name: 'no colspan', span: undefined, range: 'B1:B2', rounded: 1 },
    { name: 'colspan 0', span: 0, range: 'B1:B2', rounded: 1 },
    { name: 'colspan 1', span: 1, range: 'B1:B2', rounded: 1 },
    { name: 'colspan ""', span: '', range: 'B1:B2', rounded: 1 },
    { name: 'colspan -1', span: -1, range: 'B1:B2', rounded: 1 },
    { name: 'colspan "abc"', span: 'abc', range: 'B1:B2', rounded: 1 },
    { name: 'colspan "Infinity"', span: 'Infinity', range: 'B1:B2', rounded: 1 },
    { name: 'colspan 2 against column B', span: 2, range: 'B1:B2', rounded: null },
    { name: 'colspan 2 against column C', span: 2, range: 'C1:C2', rounded: 1 },
    { name: 'colspan "2.7" against column C', span: '2.7', range: 'C1:C2', rounded: 1 },
    { name: 'colspan 3 against column D', span: 3, range: 'D1:D2', rounded: 1 },
    { name: 'colspan 999 against column ALL', span: 999, range: 'ALL1:ALL2', rounded: 1 },
    { name: 'colspan 1000 against column ALM', span: 1000, range: 'ALM1:ALM2', rounded: 1 },
    { name: 'colspan 1001 against column ALM', span: 1001, range: 'ALM1:ALM2', rounded: 1 },
    { name: 'colspan 5000 against column ALM', span: 5000, range: 'ALM1:ALM2', rounded: 1 },
  ];
  for (const kind of ['native', 'grid']) {
    for (const { name, span, range, rounded } of cases) {
      eq(`merge spans (${kind}), ${name}: the first row rounds ${rounded === null ? 'no cell' : 'the cell after the merged cell'}`,
        spanRowsAfterPass(kind, span === undefined ? {} : { colSpan: span }, range)[0],
        spanRowWhere(SPAN_ROW_VALUES, rounded));
    }
  }
})();

// Rows of numbers under a range expression naming column B: each row's one
// rounded cell shows which cell of the row sits in grid column 1. The first
// cell of row 0 carries `firstCell`'s span fields.
function rowspanRoundedPositions(kind, firstCell) {
  const values = ['1,482,391', '2,345,678', '3,111,222'];
  const { table } = rwDrawTable(kind, [{ part: 'body', grouped: true, rows: [
    [Object.assign({ pieces: values[0] }, firstCell), values[1], values[2]],
    [values[0], values[1]],
    [values[1], values[2]],
    [values[2], values[0]],
  ] }]);
  const rows = writtenRowsAfterPass(table, { rangeExpr: 'B1:B4', simplifyFirstRow: true });
  const originals = [values, [values[0], values[1]], [values[1], values[2]], [values[2], values[0]]];
  return rows.map((row, r) => row.findIndex((text, c) => text !== originals[r][c]));
}

(function mergeSpans_aRowspanValueHoldsItsColumnForTheRowsBelow() {
  // Per row, the position of the cell that sits in column B.
  const cases = [
    { name: 'no rowspan', span: undefined, positions: [1, 1, 1, 1] },
    { name: 'rowspan 1', span: 1, positions: [1, 1, 1, 1] },
    { name: 'rowspan 2', span: 2, positions: [1, 0, 1, 1] },
    { name: 'rowspan 3', span: 3, positions: [1, 0, 0, 1] },
    { name: 'rowspan 0, held to the table\'s end', span: 0, positions: [1, 0, 0, 0] },
    { name: 'rowspan 1000', span: 1000, positions: [1, 0, 0, 0] },
    { name: 'rowspan 1001', span: 1001, positions: [1, 0, 0, 0] },
    { name: 'rowspan ""', span: '', positions: [1, 1, 1, 1] },
    { name: 'rowspan -1', span: -1, positions: [1, 1, 1, 1] },
    { name: 'rowspan "abc"', span: 'abc', positions: [1, 1, 1, 1] },
  ];
  for (const kind of ['native', 'grid']) {
    for (const { name, span, positions } of cases) {
      eq(`merge spans (${kind}), ${name}: the cell in column B sits at these positions, row by row`,
        rowspanRoundedPositions(kind, span === undefined ? {} : { rowSpan: span }), positions);
    }
  }
})();

(function mergeSpans_aCellMergedAcrossAHeldColumnKeepsTheLongerHold() {
  // Row 1's wide cell spans columns A and B, and column B is held for two
  // more rows by the cell above it.
  const rows = [
    ['1,482,391', { pieces: '2,345,678', rowSpan: 3 }, '3,111,222'],
    [{ pieces: '4,555,666', colSpan: 2 }, '1,482,391'],
    ['2,345,678', '3,111,222'],
    ['4,555,666', '1,482,391'],
  ];
  for (const kind of ['native', 'grid']) {
    const { table } = rwDrawTable(kind, [{ part: 'body', grouped: true, rows }]);
    const written = writtenRowsAfterPass(table, { rangeExpr: 'C1:C4', simplifyFirstRow: true });
    eq(`merge spans (${kind}), a wide cell across a held column: column C rounds the third cell of row 0, the second of row 1, and the second of row 2`,
      written, [['1,482,391', '2,345,678', '3,000,000'], ['4,555,666', '1,500,000'],
        ['2,345,678', '3,000,000'], ['4,555,666', '1,482,391']]);
  }
})();


// --- Reading a grid ---

(function readingAGrid_everyRowOfEveryGroupingRoundsOnBothKinds() {
  const head = { part: 'head', rows: [[{ pieces: 'Region', header: 'col' }, { pieces: '1,482,391', header: 'col' }]] };
  const body = { part: 'body', grouped: true, rows: [['North', '2,345,678'], ['South', '3,111,222']] };
  const foot = { part: 'foot', rows: [['Total', '4,555,666']] };
  const bare = { part: 'bare', rows: [['North', '2,345,678'], ['South', '3,111,222']] };
  const cases = [
    { name: 'a head row, grouped body rows, and a foot row', sections: [head, body, foot],
      expected: [['Region', '1,500,000'], ['North', '2,500,000'], ['South', '3,000,000'], ['Total', '4,500,000']] },
    { name: 'grouped body rows alone', sections: [body],
      expected: [['North', '2,500,000'], ['South', '3,000,000']] },
    { name: 'rows with no row group', sections: [bare],
      expected: [['North', '2,500,000'], ['South', '3,000,000']] },
    { name: 'a foot row outside the group after grouped rows', sections: [body, foot],
      expected: [['North', '2,500,000'], ['South', '3,000,000'], ['Total', '4,500,000']] },
  ];
  for (const kind of ['native', 'grid']) {
    for (const { name, sections, expected } of cases) {
      eq(`grid reading (${kind}), ${name}: every row rounds its number`,
        writtenRowsAfterPass(rwDrawTable(kind, sections).table, { simplifyFirstRow: true }), expected);
    }
  }
})();

(function readingAGrid_eachRoleAndVendorClassAndChildFormReadsAsACell() {
  const rowForms = {
    'role row': (cells) => rwEl('div', { role: 'row' }, cells),
    'vendor class row': (cells) => { const row = rwEl('div', {}, cells); row.classList.add('dg--virtual-row'); return row; },
    'bare tr': (cells) => rwEl('tr', {}, cells),
  };
  const cellForms = {
    'cell role': (text) => rwEl('div', { role: 'cell' }, [rwText(text)]),
    'gridcell role': (text) => rwEl('div', { role: 'gridcell' }, [rwText(text)]),
    'rowheader role': (text) => rwEl('div', { role: 'rowheader' }, [rwText(text)]),
    'columnheader role': (text) => rwEl('div', { role: 'columnheader' }, [rwText(text)]),
    'vendor class cell': (text) => { const cell = rwEl('div', {}, [rwText(text)]); cell.classList.add('dg--cell'); return cell; },
    'bare child': (text) => rwEl('div', {}, [rwText(text)]),
  };
  for (const [rowName, makeRow] of Object.entries(rowForms)) {
    for (const [cellName, makeCell] of Object.entries(cellForms)) {
      const grid = rwEl('div', { role: 'grid' }, [
        makeRow([makeCell('North'), makeCell('2,345,678'), makeCell('3,111,222')]),
        makeRow([makeCell('South'), makeCell('4,555,666'), makeCell('1,482,391')]),
      ]);
      eq(`grid reading, ${rowName} of ${cellName}s: a range naming column B rounds the second cell of each row`,
        writtenRowsAfterPass(grid, { rangeExpr: 'B1:B2', simplifyFirstRow: true }),
        [['North', '2,500,000', '3,111,222'], ['South', '4,500,000', '1,482,391']]);
    }
  }
})();

(function readingAGrid_onlyTheCellsOfTheMostSpecificFormCountInARow() {
  const roleCell = (text) => rwEl('div', { role: 'cell' }, [rwText(text)]);
  const vendorCell = (text) => { const cell = rwEl('div', {}, [rwText(text)]); cell.classList.add('dg--cell'); return cell; };
  const plain = (text) => rwEl('div', {}, [rwText(text)]);
  const cases = [
    { name: 'a vendor class cell beside role cells, and vendor class cells alone',
      rows: [[vendorCell('4,555,666'), roleCell('North'), roleCell('2,345,678')], [vendorCell('South'), vendorCell('3,111,222'), vendorCell('1,482,391')]],
      result: 'rounds the second cell of that form in each row',
      expected: [['4,555,666', 'North', '2,500,000'], ['South', '3,000,000', '1,482,391']] },
    { name: 'one cell role beside one unmarked child',
      rows: [[roleCell('2,345,678'), plain('3,111,222')], [roleCell('4,555,666'), plain('1,482,391')]],
      result: 'rounds no cell, since each row holds one cell of that form',
      expected: [['2,345,678', '3,111,222'], ['4,555,666', '1,482,391']] },
    { name: 'one vendor class cell beside one unmarked child',
      rows: [[vendorCell('2,345,678'), plain('3,111,222')], [vendorCell('4,555,666'), plain('1,482,391')]],
      result: 'rounds no cell, since each row holds one cell of that form',
      expected: [['2,345,678', '3,111,222'], ['4,555,666', '1,482,391']] },
  ];
  for (const { name, rows, result, expected } of cases) {
    const grid = rwEl('div', { role: 'grid' }, rows.map((cells) => rwEl('div', { role: 'row' }, cells)));
    eq(`grid reading, ${name}: a range naming column B ${result}`,
      writtenRowsAfterPass(grid, { rangeExpr: 'B1:B2', simplifyFirstRow: true }), expected);
  }
})();

// A scrolling pane beside a pinned pane. The main pane holds three rows of
// three numbers, keyed a, b, and c. A key's pinned row holds as many numbers
// as its pinned count, so which pinned row joins which main row shows in the
// grid column each cell takes.
const PINNED_COUNTS = { a: 1, b: 2, c: 3 };
const PINNED_NUMBERS = ['4,555,666', '1,482,391', '2,345,678'];
const MAIN_NUMBERS = ['3,111,222', '2,345,678', '4,555,666'];

// `keyRow(row, key, position, isPinned)` marks each row with its key and its
// position in its own pane; `pinnedKeys` lists the keys in the order the pinned pane draws them.
function drawPinnedPair(classes, pinnedKeys, keyRow) {
  const makeRow = (texts) => rwEl('div', { role: 'row' }, texts.map((text) => rwEl('div', { role: 'cell' }, [rwText(text)])));
  const mainRows = ['a', 'b', 'c'].map((key, position) => keyRow(makeRow(MAIN_NUMBERS), key, position, false));
  const pinnedRows = pinnedKeys.map((key, position) =>
    keyRow(makeRow(PINNED_NUMBERS.slice(0, PINNED_COUNTS[key])), key, position, true));
  const pane = (className, rows) => { const el = rwEl('div', {}, rows); el.classList.add(className); return el; };
  return { wrapper: rwEl('div', {}, [pane(classes.pinned, pinnedRows), pane(classes.scroll, mainRows)]), mainRows, pinnedRows };
}

(function readingAGrid_aPinnedPaneRowJoinsTheMainRowItPairsWith() {
  const vendors = {
    'the dg classes': { scroll: 'dg--grid-scroll-container', pinned: 'dg--pinned-grid' },
    'the ag classes': { scroll: 'ag-center-cols-viewport', pinned: 'ag-pinned-left-cols-container' },
  };
  const joinedByKey = {
    main: [['3,000,000', '2,345,678', '4,555,666'], ['3,111,222', '2,345,678', '4,555,666'], ['3,111,222', '2,345,678', '4,555,666']],
    pinned: [['4,555,666', '1,500,000', '2,345,678'], ['4,555,666', '1,500,000'], ['4,555,666']],
  };
  const cases = [
    { name: 'data-row keys, pinned rows in reverse order', pinnedKeys: ['c', 'b', 'a'],
      keyRow: (row, key) => { row.dataset.row = key; return row; }, expected: joinedByKey },
    { name: 'data-index keys, pinned rows in reverse order', pinnedKeys: ['c', 'b', 'a'],
      keyRow: (row, key) => { row.dataset.index = key; return row; }, expected: joinedByKey },
    { name: 'data-row keys beside data-index positions, pinned rows in reverse order', pinnedKeys: ['c', 'b', 'a'],
      keyRow: (row, key, position) => { row.dataset.row = key; row.dataset.index = String(position); return row; },
      expected: joinedByKey },
    { name: 'no keys, pinned rows in the main rows\' order', pinnedKeys: ['a', 'b', 'c'],
      keyRow: (row) => row, expected: {
        main: joinedByKey.main,
        pinned: [['4,555,666'], ['4,555,666', '1,500,000'], ['4,555,666', '1,500,000', '2,345,678']],
      } },
    { name: 'data-row keys on the main rows and none on the pinned rows, pinned rows in reverse order', pinnedKeys: ['c', 'b', 'a'],
      keyRow: (row, key, position, isPinned) => { if (!isPinned) row.dataset.row = key; return row; },
      expected: {
        main: [['3,111,222', '2,345,678', '4,555,666'], ['3,111,222', '2,345,678', '4,555,666'], ['3,000,000', '2,345,678', '4,555,666']],
        pinned: [['4,555,666', '1,500,000', '2,345,678'], ['4,555,666', '1,500,000'], ['4,555,666']],
      } },
  ];
  for (const [vendorName, classes] of Object.entries(vendors)) {
    for (const { name, pinnedKeys, keyRow, expected } of cases) {
      const { wrapper, mainRows, pinnedRows } = drawPinnedPair(classes, pinnedKeys, keyRow);
      roundTableUnder(wrapper, Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B1:B9', simplifyFirstRow: true }));
      const texts = (rows) => rows.map((row) => row.children.map((cell) => cell.textContent));
      eq(`pinned pane (${vendorName}), ${name}: column B rounds the cell that follows the paired pinned cells`,
        { main: texts(mainRows), pinned: texts(pinnedRows) }, expected);
      DR_MODEL.unregisterTable(wrapper);
    }
  }
})();

(function readingAGrid_aPaneThatIsBothScrollContainerAndPinnedPaneJoinsNoCellsToThemselves() {
  const makeRow = (texts) => rwEl('div', { role: 'row' }, texts.map((text) => rwEl('div', { role: 'cell' }, [rwText(text)])));
  const pane = rwEl('div', {}, [makeRow(['North', '2,345,678', '3,111,222']), makeRow(['South', '4,555,666', '1,482,391'])]);
  pane.classList.add('dg--grid-scroll-container');
  pane.classList.add('dg--pinned-grid');
  eq('pinned pane, one pane holding both classes: a range naming column D rounds no cell',
    writtenRowsAfterPass(rwEl('div', {}, [pane]), { rangeExpr: 'D1:D2', simplifyFirstRow: true }),
    [['North', '2,345,678', '3,111,222'], ['South', '4,555,666', '1,482,391']]);
})();

(function readingAGrid_aRowGroupLimitsTheRowFormToItsRowsAndLeavesStrayRowsAlone() {
  const vendorRow = (texts) => {
    const row = rwEl('div', {}, texts.map((text) => rwEl('div', { role: 'cell' }, [rwText(text)])));
    row.classList.add('dg--virtual-row');
    return row;
  };
  const roleRow = (texts) => rwEl('div', { role: 'row' }, texts.map((text) => rwEl('div', { role: 'cell' }, [rwText(text)])));
  const stray = roleRow(['Note', '4,555,666']);
  const group = rwEl('div', { role: 'rowgroup' }, [vendorRow(['North', '2,345,678']), vendorRow(['South', '3,111,222'])]);
  const grid = rwEl('div', { role: 'grid' }, [stray, group]);
  eq('grid reading, a role row outside the only row group and vendor class rows inside it: the group\'s rows round and the stray row stays',
    writtenRowsAfterPass(grid, { simplifyFirstRow: true }),
    [['Note', '4,555,666'], ['North', '2,500,000'], ['South', '3,000,000']]);
})();

(function readingAGrid_rowGroupsHoldingNoRowElementsReadTheFirstGroupsChildrenAsRows() {
  const bareRow = (texts) => rwEl('div', {}, texts.map((text) => rwEl('div', {}, [rwText(text)])));
  const rows = [bareRow(['North', '2,345,678']), bareRow(['South', '3,111,222']), bareRow(['East', '4,555,666'])];
  const grid = rwEl('div', { role: 'grid' }, [
    rwEl('div', { role: 'rowgroup' }, rows.slice(0, 2)),
    rwEl('div', { role: 'rowgroup' }, rows.slice(2)),
  ]);
  roundTableUnder(grid, Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true }));
  eq('grid reading, two row groups of unmarked rows: the first group\'s rows round and the second group stays',
    rows.map((row) => row.children.map((cell) => cell.textContent)),
    [['North', '2,500,000'], ['South', '3,000,000'], ['East', '4,555,666']]);
  DR_MODEL.unregisterTable(grid);
})();

(function readingAGrid_aTableInsideACellReadsAsItsOwnTable() {
  const outerRows = [
    ['North', { pieces: '2,345,678', nested: { sections: [{ part: 'body', grouped: true, rows: [['Q1', '1,482,391'], ['Q2', '3,111,222']] }] } }],
    ['South', '4,555,666'],
  ];
  const keepParentNodeAlone = (el) => {
    for (const child of el.children) { child.parentElement = null; keepParentNodeAlone(child); }
  };
  const links = {
    'parent elements and parent nodes': () => {},
    'parent nodes alone': keepParentNodeAlone,
  };
  for (const kind of ['native', 'grid']) {
    for (const [linkName, link] of Object.entries(links)) {
      const outer = rwDrawTable(kind, [{ part: 'body', grouped: true, rows: outerRows }]).table;
      link(outer);
      eq(`grid reading (${kind}), a table inside a cell, tree linked by ${linkName}: the outer pass rounds the outer cells and leaves the inner table's numbers as written`,
        writtenRowsAfterPass(outer, { simplifyFirstRow: true }),
        [['North', '2,500,000Q11,482,391Q23,111,222'], ['Q1', '1,482,391'], ['Q2', '3,111,222'], ['South', '4,500,000']]);
    }
  }
})();


// --- Column-first grids and the own-children scope ---

// A grid with no role on its rows or cells: each child of the grid is a
// column, each child of a column an item. `boxes[c]` is the box column c
// draws, or null for a column that draws none.
const COLUMN_FIRST_ITEMS = [
  ['1,482,391', '2,345,678', '3,111,222'],
  ['2,345,678', '3,111,222', '4,555,666'],
  ['3,111,222', '4,555,666', '1,482,391'],
];

function drawColumnsOfItems(columns, boxes) {
  const columnEls = columns.map((items, c) => {
    const column = rwEl('div', {}, items.map((text) => rwEl('div', {}, [rwText(text)])));
    if (boxes[c]) column.setBox(boxes[c]);
    else column.setBox({ left: 0, top: 0, width: 0, height: 0 });
    return column;
  });
  return { grid: rwEl('div', { role: 'grid' }, columnEls), columnEls };
}

// Each column's items as written after a pass that simplifies the first row
// and holds the first column: a column-first read holds the first column's
// items; a row-first read holds each column's first item.
function columnsAfterPass(boxes, patch, columns) {
  const { grid, columnEls } = drawColumnsOfItems(columns || COLUMN_FIRST_ITEMS, boxes);
  roundTableUnder(grid, Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true }, patch));
  DR_MODEL.unregisterTable(grid);
  return columnEls.map((column) => column.children.map((item) => item.textContent));
}

(function columnFirst_theDirectionFollowsTheBoxesOfTheFirstTwoDrawnChildren() {
  const side = (c, extra) => Object.assign({ top: 100, left: 100 * c, width: 100, height: 40 }, extra);
  const columnFirst = COLUMN_FIRST_ITEMS.map((items, c) => items.map((text) => (c === 0 ? text : SPAN_ROUNDED[text])));
  const rowFirst = COLUMN_FIRST_ITEMS.map((items) => items.map((text, r) => (r === 0 ? text : SPAN_ROUNDED[text])));
  const cases = [
    { name: 'three columns drawn side by side', boxes: [side(0), side(1), side(2)], expected: columnFirst },
    { name: 'a first column with no box before two side by side', boxes: [null, side(1), side(2)], expected: columnFirst },
    { name: 'boxes of width alone', boxes: [side(0, { height: 0 }), side(1, { height: 0 }), side(2, { height: 0 })], expected: columnFirst },
    { name: 'boxes of height alone', boxes: [side(0, { width: 0 }), side(1, { width: 0 }), side(2, { width: 0 })], expected: columnFirst },
    { name: 'boxes of width 1 alone', boxes: [side(0, { width: 1, height: 0 }), side(1, { width: 1, height: 0 }), side(2, { width: 1, height: 0 })], expected: columnFirst },
    { name: 'boxes of height 1 alone', boxes: [side(0, { width: 0, height: 1 }), side(1, { width: 0, height: 1 }), side(2, { width: 0, height: 1 })], expected: columnFirst },
    { name: 'one box and two columns with none', boxes: [side(0), null, null], expected: rowFirst },
    { name: 'no box on any column', boxes: [null, null, null], expected: rowFirst },
    { name: 'columns stacked on one left edge', boxes: [side(0, { left: 0 }), side(0, { top: 200, left: 0 }), side(0, { top: 300, left: 0 })], expected: rowFirst },
    { name: 'columns on one left edge at the same top', boxes: [side(0, { left: 0 }), side(0, { left: 0 }), side(0, { left: 0 })], expected: rowFirst },
    { name: 'rows stepped to the right as they step down', boxes: [side(0, { top: 100, left: 0 }), side(0, { top: 150, left: 20 }), side(0, { top: 200, left: 40 })], expected: rowFirst },
  ];
  for (const { name, boxes, expected } of cases) {
    eq(`column-first read, ${name}: a pass holding the first column leaves ${expected === columnFirst ? 'the first column' : 'the first item of each column'} as written`,
      columnsAfterPass(boxes, {}), expected);
  }
})();

(function columnFirst_theDirectionReaderMeasuresTwoChildrenAtMost() {
  const { grid } = drawColumnsOfItems(
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(() => COLUMN_FIRST_ITEMS[0]),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((c) => ({ top: 100, left: 100 * c, width: 100, height: 40 })));
  const probe = makeCountingBoxProbe();
  eq('column-first read: twelve columns drawn side by side hold a number',
    isDataTable(grid, { styleProbe: probe }), true);
  eq('column-first read: the read measures the first two columns and no more',
    probe.boxReads.length, 2);
})();

(function columnFirst_aGridWithEveryColumnAtADifferentItemCountReadsTheFirstColumnAlone() {
  const columns = [COLUMN_FIRST_ITEMS[0].slice(0, 2), COLUMN_FIRST_ITEMS[1], COLUMN_FIRST_ITEMS[2].concat(['1,482,391'])];
  const boxes = columns.map((_, c) => ({ top: 100, left: 100 * c, width: 100, height: 40 }));
  eq('column-first read, columns of two, three, and four items: a pass that simplifies the first column rounds the first column and leaves the others as written',
    columnsAfterPass(boxes, { simplifyFirstColumn: true }, columns),
    [['1,500,000', '2,500,000'], columns[1], columns[2]]);
})();

(function geometryProbe_aTieBetweenTwoChildCountsKeepsTheCountOfTheFirstChild() {
  const textRow = () => ['alpha', 'beta', 'gamma'].map((word) => rwEl('div', {}, [rwText(word)]));
  const numberRow = () => ['Anvils', '1,482,391'].map((word) => rwEl('div', {}, [rwText(word)]));
  const gridOf = (first, second) => {
    const grid = rwEl('div', {}, [first(), first(), first(), second(), second(), second()].map((cells) => rwEl('div', {}, cells)));
    grid._display = 'flex';
    return grid;
  };
  withElementDisplays(() => {
    eq('geometry probe: three rows of two cells with a number, then three rows of three words, pass the probe',
      looksLikeGrid(gridOf(numberRow, textRow)), true);
    eq('geometry probe: three rows of three words, then three rows of two cells with a number, fail the probe',
      looksLikeGrid(gridOf(textRow, numberRow)), false);
  });
})();

(function geometryProbe_aFirstCellsOffsetWidthCountsForAlignmentOnlyWhenItIsANumber() {
  const gridWith = (widths) => {
    const rows = widths.map((width, r) => {
      const cells = [`Item ${r}`, String(1000 + r)].map((text) => rwEl('div', {}, [rwText(text)]));
      cells[0].offsetWidth = width;
      return rwEl('div', {}, cells);
    });
    const grid = rwEl('div', {}, rows);
    grid._display = 'flex';
    return grid;
  };
  const cases = [
    { name: 'the same width', widths: [120, 120, 120, 120, 120], expected: true },
    { name: 'a width in every row that differs', widths: [120, 240, 120, 80, 300], expected: false },
    { name: 'a width of 0', widths: [0, 0, 0, 0, 0], expected: true },
    { name: 'no width', widths: [undefined, undefined, undefined, undefined, undefined], expected: true },
    { name: 'a width that is not a number', widths: ['120', '240', '120', '80', '300'], expected: true },
  ];
  for (const { name, widths, expected } of cases) {
    withElementDisplays(() => {
      eq(`geometry probe, rows of two cells with ${name} on each first cell: ${expected ? 'passes' : 'fails'} the probe`,
        looksLikeGrid(gridWith(widths)), expected);
    });
  }
})();

(function geometryProbe_theLayoutMaySitOnTheContainerOrOnEverySampledRow() {
  const gridOf = (containerDisplay, rowDisplays) => {
    const rows = rowDisplays.map((display, r) => {
      const row = makeGridRow([{ text: 'Item ' + r, width: 100 }, { text: String(1200 + r), width: 100 }], 'row', 20);
      row._display = display;
      return row;
    });
    return makeGridContainer(rows, containerDisplay);
  };
  const cases = [
    { name: 'a block container with flex rows', container: 'block', rows: ['flex', 'flex', 'flex', 'flex', 'flex'], expected: true },
    { name: 'a block container with grid rows', container: 'block', rows: ['grid', 'grid', 'grid', 'grid', 'grid'], expected: true },
    { name: 'a block container with block rows', container: 'block', rows: ['block', 'block', 'block', 'block', 'block'], expected: false },
    { name: 'a block container where one sampled row has a block layout', container: 'block', rows: ['flex', 'flex', 'block', 'flex', 'flex'], expected: false },
    { name: 'a flex container with block rows', container: 'flex', rows: ['block', 'block', 'block', 'block', 'block'], expected: true },
  ];
  withElementDisplays(() => {
    for (const { name, container, rows, expected } of cases) {
      eq(`geometry probe, ${name}: ${expected ? 'passes' : 'fails'} the layout step`,
        looksLikeGrid(gridOf(container, rows)), expected);
    }
  });
})();

(function geometryProbe_readsNoMoreRowLayoutsThanTheSampleSize() {
  const rows = Array.from({ length: DR_DETECTION_SETTINGS.gridSampleSize + 5 }, (_, r) => {
    const row = makeGridRow([{ text: 'Item ' + r, width: 100 }, { text: String(1200 + r), width: 100 }], 'row', 20);
    row._display = 'flex';
    return row;
  });
  const grid = makeGridContainer(rows, 'block');
  const rowSet = new Set(rows);
  const readRows = new Set();
  const baseProbe = makeBoxlessStyleProbe();
  const probe = Object.assign({}, baseProbe, {
    getComputedStyle(el) {
      if (rowSet.has(el)) readRows.add(el);
      return baseProbe.getComputedStyle(el);
    },
  });
  eq('geometry probe: a block container with more flex rows than the sample passes the layout step',
    looksLikeGrid(grid, { styleProbe: probe }), true);
  eq('geometry probe: the probe reads the layout of no more rows than the sample size',
    readRows.size, DR_DETECTION_SETTINGS.gridSampleSize);
})();

(function geometryProbe_aBlockContainerOfFlexRowsRegistersOnlyWhenACellCanRound() {
  const gridOf = (rows) => {
    const grid = makeRowFirstGrid(rows);
    grid.gridEl._display = 'block';
    return grid;
  };
  const empty = gridOf([
    ['Depot', 'Parcels'],
    ['North', 'Empty'],
    ['South', 'None'],
    ['East', 'Idle'],
    ['West', 'Closed'],
  ]);
  const data = gridOf([
    ['Depot', 'Parcels'],
    ['North', '4,763,784'],
    ['South', '2,894,503'],
    ['East', '913,131'],
    ['West', '1,723,208'],
  ]);
  withRightClickSandbox((ctx) => {
    attachToBody(empty.gridEl);
    attachToBody(data.gridEl);
    withElementDisplays(() => {
      ctx.contextmenuHandler({ target: empty.cellAt(1, 1) });
      eq('geometry probe: a right-click in a block container of flex rows that hold no value the extension can round registers nothing',
        ctx.model.getRegisteredTables().length, 0);
      ctx.contextmenuHandler({ target: data.cellAt(1, 1) });
      eq('geometry probe: a right-click in a block container of flex rows with a value the extension can round registers the table',
        ctx.model.hasTable(data.gridEl) && ctx.model.getActiveTable() === data.gridEl, true);
    });
  });
})();

// --- Label-and-value columns: row edges ---

const LABEL_VALUE_ROWS = [
  ['Market cap', '2,481,905,300'],
  ['P/E ratio', '31.42'],
  ['Dividend yield', '0.84%'],
  ['Average volume', '18,204,115'],
];

(function geometryProbe_aLabelAndValueColumnPassesOnlyWithFourRowsThatLineUpAndHoldANumber() {
  const narrowSecondRow = (rowEls) => rowEls[1].setBox({ width: LABEL_VALUE_WIDTH - 40 });
  const indentSecondRow = (rowEls) => rowEls[1].setBox({ left: 40, width: LABEL_VALUE_WIDTH - 40 });
  const moveValuesToTheLeftEdge = (rowEls) => rowEls.forEach((row) =>
    row.children[1].setBox({ left: row.children[0].getBoundingClientRect().left }));
  const menuRows = [['Inbox', 'Empty'], ['Sent', 'Empty'], ['Drafts', 'Empty'], ['Trash', 'Empty']];
  const cases = [
    { name: 'labels of different widths in rows that share both edges pass the probe', expected: true },
    { name: 'a grid of four rows passes the probe', opts: { labelWidths: [80, 80, 80, 80] }, expected: true },
    { name: 'a grid of three rows fails the probe', rows: LABEL_VALUE_ROWS.slice(0, 3), expected: false },
    { name: 'rows whose right edges differ (a badge beside its label) fail the probe', adjust: narrowSecondRow, expected: false },
    { name: 'rows whose left edges alone differ fail the probe', adjust: indentSecondRow, expected: false },
    { name: 'rows whose last cell does not sit to the right of the first fail the probe', adjust: moveValuesToTheLeftEdge, expected: false },
    { name: 'a menu whose rows hold no number fails the probe', rows: menuRows, expected: false },
  ];
  for (const { name, rows = LABEL_VALUE_ROWS, opts, adjust = () => {}, expected } of cases) {
    const { column, rowEls } = makeLabelValueColumn(rows, opts);
    adjust(rowEls);
    withElementDisplays(() => {
      eq(`geometry probe: ${name}`, looksLikeGrid(column), expected);
    });
  }
})();

(function geometryProbe_aStyleProbeThatReadsNoBoxesGivesNoMatchOnRowEdges() {
  const { column } = makeLabelValueColumn(LABEL_VALUE_ROWS);
  const probes = [
    { name: 'a style probe whose getBox returns null', probe: Object.assign(makeBoxlessStyleProbe(), { getBox: () => null }) },
    { name: 'a style probe with no getBox member', probe: makeBoxlessStyleProbe() },
  ];
  for (const { name, probe } of probes) {
    let threw = null;
    let result;
    try {
      result = looksLikeGrid(column, { styleProbe: probe });
    } catch (e) {
      threw = e;
    }
    eq(`geometry probe: ${name} throws nothing on row edges`, threw, null);
    eq(`geometry probe: ${name} gives no match on row edges`, result, false);
  }
})();

// --- Groups of label-and-value columns register column by column or as one table ---

(function labelValueColumns_aGroupOfThreeRegistersEachColumnAloneOnRightClick() {
  const fiveRows = LABEL_VALUE_ROWS.concat([['Shares outstanding', '1,204,338']]);
  const group = makeLabelValueGroup([LABEL_VALUE_ROWS, fiveRows, fiveRows]);
  withRightClickSandbox((ctx) => {
    attachToBody(group.group);
    for (let c = 0; c < 3; c++) {
      ctx.contextmenuHandler({ target: group.cellAt(c, 1, 1) });
      eq(`label-and-value columns: a right-click in column ${c + 1} of a group of three registers that column alone`,
        [ctx.model.getActiveTable() === group.columnAt(c),
          ctx.model.hasTable(group.group),
          group.columns.every((_, i) => ctx.model.hasTable(group.columnAt(i)) === (i <= c))],
        [true, false, true]);
    }
  });
})();

(function labelValueColumns_aGroupOfFourRegistersAsOneTable() {
  const group = makeLabelValueGroup(Array(4).fill(LABEL_VALUE_ROWS));
  withRightClickSandbox((ctx) => {
    attachToBody(group.group);
    ctx.contextmenuHandler({ target: group.cellAt(1, 1, 1) });
    eq('label-and-value columns: a right-click in a group of four registers the group as one table',
      [ctx.model.getActiveTable() === group.group,
        ctx.model.getRegisteredTables().map((el) => el === group.group)],
      [true, [true]]);
  });
})();

(function geometryProbe_section18ThreeRowGridFails() {
  const grid = makeRowFirstGrid([
    ['Item', 'Count', 'Rate', 'Net'],
    ['One', '4,120', '0.51', '2,101'],
    ['Two', '1,893', '0.22', '416'],
  ]);
  withElementDisplays(() => {
    eq('geometry probe: section 18\'s grid of three rows fails the probe', looksLikeGrid(grid.gridEl), false);
  });
  withRightClickSandbox((ctx) => {
    attachToBody(grid.gridEl);
    ctx.contextmenuHandler({ target: grid.cellAt(1, 1) });
    eq('geometry probe: a right-click in section 18\'s grid registers no table',
      ctx.model.getRegisteredTables().length, 0);
  });
})();


(function readingAGrid_vendorClassCellsInsideAnUnmarkedChildOfTheRowAreItsCells() {
  const vendorCell = (text) => { const cell = rwEl('div', {}, [rwText(text)]); cell.classList.add('dg--cell'); return cell; };
  const row = (texts) => rwEl('div', { role: 'row' }, [rwEl('div', {}, texts.map(vendorCell))]);
  const grid = rwEl('div', { role: 'grid' }, [row(['North', '2,345,678']), row(['South', '3,111,222'])]);
  roundTableUnder(grid, Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B1:B2', simplifyFirstRow: true }));
  eq('grid reading, two vendor class cells inside one unmarked child of each row: a range naming column B rounds the second cell',
    grid.querySelectorAll('.dg--cell').map((cell) => cell.textContent),
    ['North', '2,500,000', 'South', '3,000,000']);
  DR_MODEL.unregisterTable(grid);
})();


(function readingAGrid_anElementBetweenAGridAndItsRowsThatCannotMatchASelectorIsNoCell() {
  const cases = [
    { name: 'no matches function', disable: (el) => { el.matches = undefined; } },
    { name: 'a matches function that throws', disable: (el) => { el.matches = () => { throw new Error('unsupported selector'); }; } },
  ];
  for (const { name, disable } of cases) {
    const row = (texts) => rwEl('div', { role: 'row' }, texts.map((text) => rwEl('div', { role: 'cell' }, [rwText(text)])));
    const wrapper = rwEl('div', {}, [row(['North', '2,345,678']), row(['South', '3,111,222'])]);
    disable(wrapper);
    eq(`grid reading, rows inside a wrapper with ${name}: a range naming column B rounds the second cell of each row`,
      writtenRowsAfterPass(rwEl('div', { role: 'grid' }, [wrapper]), { rangeExpr: 'B1:B2', simplifyFirstRow: true }),
      [['North', '2,500,000'], ['South', '3,000,000']]);
  }
})();

(function readingAGrid_aGridElementThatAnswersNoDescendantQueryReadsItsChildrenAsRows() {
  const row = (texts) => rwEl('div', { role: 'row' }, texts.map((text) => rwEl('div', { role: 'cell' }, [rwText(text)])));
  const rows = [
    row(['North', '2,345,678', '3,111,222']), row(['South', '4,555,666', '1,482,391']),
    row(['East', '3,111,222', '2,345,678']), row(['Total', '4,555,666']),
  ];
  const grid = rwEl('div', { role: 'grid' }, rows);
  grid.querySelectorAll = undefined;
  roundTableUnder(grid, Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B1:B4', simplifyFirstRow: true }));
  eq('grid reading, a grid element with no descendant query and a short last row: a range naming column B rounds the second cell of every row',
    rows.map((r) => r.children.map((cell) => cell.textContent)),
    [['North', '2,500,000', '3,111,222'], ['South', '4,500,000', '1,482,391'],
      ['East', '3,000,000', '2,345,678'], ['Total', '4,500,000']]);
  DR_MODEL.unregisterTable(grid);
})();

(function readingAGrid_aGridThatGroupsNothingHoldsNoHeaderTexts() {
  const row = (texts, role) => rwEl('div', {}, texts.map((text) => rwEl('div', { role }, [rwText(text)])));
  const rowFirst = rwEl('div', { role: 'grid' }, [
    row(['Region', 'Q1'], 'columnheader'), row(['North', '2,345,678'], 'cell'), row(['South', '3,111,222'], 'cell'),
  ]);
  eq('shape fingerprint, unmarked rows whose first row holds column headers: the grid groups nothing, so it holds no header texts',
    readTableFingerprint(rowFirst), { columnCount: 2, headerTexts: null, isStacked: false });
  const { grid, columnEls } = drawColumnsOfItems([['Region', 'North', 'South'], ['Q1', '2,345,678', '3,111,222']],
    [{ top: 100, left: 0, width: 100, height: 40 }, { top: 100, left: 100, width: 100, height: 40 }]);
  columnEls.forEach((column) => column.children[0].setAttribute('role', 'columnheader'));
  eq('shape fingerprint, unmarked columns drawn side by side whose first items are column headers: the grid groups nothing, so it holds no header texts',
    readTableFingerprint(grid), { columnCount: 2, headerTexts: null, isStacked: false });
  const headerCell = (text) => { const cell = rwEl('th', {}, [rwText(text)]); cell.colSpan = 1; cell.rowSpan = 1; return cell; };
  const sectionRow = (cells) => rwEl('tr', {}, cells);
  const sectionRows = [sectionRow(['Region', 'Q1'].map(headerCell)), sectionRow([rwEl('td', {}, [rwText('North')]), rwEl('td', {}, [rwText('2,345,678')])])];
  const section = rwEl('tbody', { role: 'grid' }, sectionRows);
  section.rows = sectionRows;
  eq('shape fingerprint, a tbody marked as a grid whose first row holds header cells: the grid groups nothing, so it holds no header texts',
    readTableFingerprint(section), { columnCount: 2, headerTexts: null, isStacked: false });
})();
