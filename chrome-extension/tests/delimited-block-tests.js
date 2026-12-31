// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Delimited blocks: a <pre> element that holds CSV or TSV text, from the
// right-click that registers it to the restore of its text.

(function delimitedBlock_whatARightClickRegisters() {
  const cases = [
    ['CSV in a <pre>', 'pre', [DB_CSV], true],
    ['TSV in a <pre>', 'pre', [DB_TSV], true],
    ['CSV in a <pre><code>', 'pre', [dbEl('code', [DB_CSV])], true],
    ['uneven rows', 'pre', ['a,1234\nb,5678,9\n'], false],
    ['one field per row', 'pre', ['1234\n5678\n'], false],
    ['one row alone', 'pre', ['a,1234\n'], false],
    ['rows with no value to round', 'pre', ['a,b\nc,d\n'], false],
    ['numbers only inside links', 'pre', ['a,', dbEl('a', ['1234']), '\nb,', dbEl('a', ['5678'])], false],
    ['CSV in a <p>', 'p', [DB_CSV], false],
  ];
  for (const [name, tag, children, registers] of cases) {
    const block = dbEl(tag, children);
    const page = afPage([block]);
    const inner = block.children[0] || block;
    const found = rightClickOn(page, inner);
    eq(`delimited block: a right-click on ${name} ${registers ? 'finds the block' : 'finds nothing'}`,
      [found !== null && found.handle === block, found !== null && found.isNew], [registers, registers]);
    eq(`delimited block: the load-time scan over ${name} finds nothing`, scanTables(page).length, 0);
  }

  const hidden = dbEl('pre', [DB_CSV], { 'aria-hidden': 'true' });
  eq('delimited block: a right-click on a block hidden from screen readers finds nothing',
    rightClickOn(afPage([hidden]), hidden), null);

  const inCell = dbEl('pre', [DB_CSV]);
  const grid = dbEl('div', [dbEl('div', [dbEl('div', [inCell], { role: 'cell' }), dbEl('div', ['5'], { role: 'cell' })],
    { role: 'row' })], { role: 'grid' });
  const found = rightClickOn(afPage([grid]), inCell);
  eq('delimited block: a right-click on a block inside a grid cell finds the block', found !== null && found.handle === inCell, true);

  const marked = dbEl('pre', [DB_CSV], { role: 'table' });
  eq('delimited block: a <pre> with a table role is read as a grid', makeAdapter(marked).getKind(), 'grid');
})();

(function delimitedBlock_onThenOffReturnsTheExactText() {
  const cases = [
    ['a <pre> of CSV', [DB_CSV], DB_CSV_WRITTEN],
    ['a <pre> of TSV', [DB_TSV],
      'name\tcount\tday\nalpha\t10,000  \t2024\nbeta\t1000000\t2023\n'],
    ['a <pre><code>', [dbEl('code', [DB_CSV])], DB_CSV_WRITTEN],
    ['a <pre> with a <code> for each line',
      [dbEl('code', ['name,count']), '\n', dbEl('code', ['alpha,1234']), '\n', dbEl('code', ['beta,56789'])],
      'name,count\nalpha,1000\nbeta,55000'],
    ['values in colored spans',
      ['name,count\nalpha,', dbEl('span', ['1234']), '\nbeta,', dbEl('span', ['56789']), '\n'], DB_CSV_WRITTEN],
    ['TSV values in colored spans, where the added spaces follow the value',
      ['k\tv\tz\na\t', dbEl('span', ['12345.67']), '\tx\nb\t', dbEl('span', ['1234']), '\ty'],
      'k\tv\tz\na\t10,000  \tx\nb\t1,000\ty'],
    ['a number inside a link', ['name,count\nalpha,', dbEl('a', ['1234']), '\nbeta,56789\n'],
      'name,count\nalpha,1234\nbeta,55000\n'],
    ['a value split across two elements',
      ['name,count\nalpha,', dbEl('span', ['12']), dbEl('span', ['34']), '\nbeta,56789\n'],
      'name,count\nalpha,1234\nbeta,55000\n'],
    ['a superscript in one field',
      ['name,count\nalpha,1234\nbeta 7', dbEl('sup', ['2']), ',56789\n'],
      'name,count\nalpha,1000\nbeta 72,55000\n'],
    ['quoted fields', ['name,count\nalpha,"1,234"\nbeta,"56,789 units"\n'],
      'name,count\nalpha,"1,000"\nbeta,"55,000 units"\n'],
    ['an empty field', ['a,b\n,1234\nc,\n'], 'a,b\n,1000\nc,\n'],
  ];
  for (const [name, children, written] of cases) {
    dbWithBlock(children, ({ pre, apply }) => {
      const before = pre.textContent;
      const nodes = rwTextNodesOf(pre);
      apply({ enabled: true, offsetTop: -0.5, offsetOther: -0.5 });
      eq(`delimited block: ${name}: the text while on`, pre.textContent, written);
      eq(`delimited block: ${name}: no hover text while on`, [pre, ...pre.querySelectorAll('span, code, a')].map((el) => el.title).join(''), '');
      apply({ enabled: false });
      eq(`delimited block: ${name}: a toggle off returns the exact text in the page's own nodes`,
        [pre.textContent === before, afSame(rwTextNodesOf(pre), nodes), isRounded(pre)],
        [true, true, false]);
    });
  }
})();

(function delimitedBlock_thePressActivatesAndToggles() {
  dbWithBlock([DB_CSV], ({ pre, press }) => {
    press();
    eq('delimited block: a press turns the block on and makes it the active table',
      [DR_MODEL.isTableOn(pre), DR_MODEL.getActiveTable() === pre, pre.textContent !== DB_CSV], [true, true, true]);
    press();
    eq('delimited block: a second press returns the text', [DR_MODEL.isTableOn(pre), pre.textContent], [false, DB_CSV]);
  });
})();

(function delimitedBlock_aSpaceBeforeAQuotedField() {
  const csv = 'A, "4,236,000"\nB, "5,236,111"\n';
  dbWithBlock([csv], ({ pre, apply, press }) => {
    apply({ enabled: false, simplifyFirstRow: true });
    press();
    eq('delimited block: a press rounds a number in a quoted field after a space whole', pre.textContent,
      'A, "4,000,000"\nB, "5,000,000"\n');
    press();
    eq('delimited block: a second press returns the text of a block with a space before a quoted field', pre.textContent, csv);
  });
})();

(function delimitedBlock_aPressRoundsAQuotedField() {
  for (const [name, csv, written] of [
    ['a space after it', 'A,"4,236,000" ,5\nB,"5,236,111" ,6\n', 'A,"4,236,000" ,5\nB,"5,250,000" ,6\n'],
    ['a whole number on each of its two lines', 'Item,Units\nA,"12345\n98765"\n', 'Item,Units\nA,"10,000\n100,000"\n'],
  ]) {
    dbWithBlock([csv], ({ pre, press }) => {
      press();
      eq(`delimited block: a press rounds each number of a quoted field with ${name}`, pre.textContent, written);
      press();
      eq(`delimited block: a second press returns the text of a block that holds a quoted field with ${name}`,
        pre.textContent, csv);
    });
  }
})();

(function delimitedBlock_aPassOnUnchangedTextWritesNothing() {
  dbWithBlock([DB_CSV], ({ pre, apply }) => {
    apply({ enabled: true });
    const [node] = rwTextNodesOf(pre);
    const writes = node.writes;
    reapplyRounding(pre);
    eq('delimited block: a re-apply pass on unchanged text writes nothing', node.writes, writes);
  });
})();

(function delimitedBlock_textThePageAddsJoinsTheOriginals() {
  const line = 'gamma,98765\n';
  const cases = [
    ['a line added to the text node', (pre) => { rwTextNodesOf(pre)[0].nodeValue += line; }, DB_CSV + line, true],
    ['the first part of a line', (pre) => { rwTextNodesOf(pre)[0].nodeValue += 'gam'; }, DB_CSV + 'gam', false],
    ['a line in two parts', (pre, settle) => {
      rwTextNodesOf(pre)[0].nodeValue += 'gam';
      settle();
      rwTextNodesOf(pre)[0].nodeValue += 'ma,98765\n';
    }, DB_CSV + line, false],
    ['a line added to the text in a new text node', (pre) => rwSetChildren(pre, [rwText(pre.textContent + line)]), DB_CSV + line, true],
    ['a new text node', (pre) => rwSetChildren(pre, pre.childNodes.concat([rwText(line)])), DB_CSV + line, true],
    ['a rewrite of the whole text', (pre) => { rwTextNodesOf(pre)[0].nodeValue = 'x,y\nz,4321\n'; }, 'x,y\nz,4321\n', true],
  ];
  for (const [name, change, whole, staysOn] of cases) {
    for (const waits of [true, false]) {
      dbWithBlock([DB_CSV], ({ pre, apply, settle, press }) => {
        apply({ enabled: true });
        change(pre, settle);
        if (waits) {
          settle();
          eq(`delimited block: ${name}: the re-apply pass ${staysOn ? 'simplifies the text' : 'leaves the block unregistered with its text whole'}`,
            staysOn ? [DR_MODEL.hasTable(pre), pre.textContent !== whole] : [DR_MODEL.hasTable(pre), pre.textContent],
            staysOn ? [true, true] : [false, whole]);
        }
        if (DR_MODEL.hasTable(pre)) press();
        eq(`delimited block: ${name}: a toggle off ${waits ? 'after' : 'before'} the pass returns the page's text whole`,
          pre.textContent, whole);
      });
    }
  }
})();

(function delimitedBlock_aGrowingBlockStopsAtTheCellCap() {
  const cap = DR_DETECTION_SETTINGS.reapplyCellCap;
  DR_DETECTION_SETTINGS.reapplyCellCap = 6;
  try {
    dbWithBlock([DB_CSV], ({ pre, apply, settle }) => {
      apply({ enabled: true });
      rwTextNodesOf(pre)[0].nodeValue += 'gamma,98765\n';
      settle();
      eq('delimited block: the pass that finds the added row keeps the observer', reapplyObservers.has(pre), true);
      rwTextNodesOf(pre)[0].nodeValue += 'delta,43210\n';
      settle();
      eq('delimited block: the next pass stops the observer, because the fields count against the cell cap',
        reapplyObservers.has(pre), false);
      apply({ enabled: false });
      eq('delimited block: a toggle off past the cell cap returns the page\'s text whole',
        pre.textContent, DB_CSV + 'gamma,98765\ndelta,43210\n');
    });
  } finally {
    DR_DETECTION_SETTINGS.reapplyCellCap = cap;
  }
})();

(function delimitedBlock_settingsReadTheFieldsAsCells() {
  const text = '9876,1234\n5678,4321\n';
  const cases = [
    ['with the first row and first column off', {}, '9876,1234\n5678,4500\n'],
    ['with the first row on', { simplifyFirstRow: true }, '9876,1000\n5678,4500\n'],
    ['with the first column on', { simplifyFirstColumn: true }, '9876,1234\n5500,4500\n'],
    ['with a range expression of B1:B1 and the first row on', { simplifyFirstRow: true, rangeExpr: 'B1:B1' }, '9876,1000\n5678,4321\n'],
  ];
  for (const [name, settings, written] of cases) {
    dbWithBlock([text], ({ pre, apply }) => {
      apply(Object.assign({ enabled: true }, settings));
      eq(`delimited block: ${name}`, pre.textContent, written);
    });
  }

  dbWithBlock([DB_CSV], ({ pre, apply }) => {
    const read = () => extractPreviewSamples(pre);
    const off = read();
    eq('delimited block: the lens preview samples hold the fields\' text',
      [off.samples.top.map((s) => s.original), off.samples.other.map((s) => s.original)], [['56789'], ['1234']]);
    eq('delimited block: the lens metrics count the fields', off.lensMetrics.distinctValues, { original: 2, simplified: 2 });
    apply({ enabled: true });
    eq('delimited block: the lens preview and the lens metrics read the originals while on', read(), off);
  });
})();

(function delimitedBlock_tabWidth() {
  const tsv = 'k\tv\tz\na\t1234567 abc\tx\nb\t12345.67\tx\nc\t2024-03-15\tx\nd\t1234567 abcdef\tx';
  for (const [tabSize, tabWidth, written] of [['4', 4, '1000000 abc'], ['8', 8, '1,000,000 abc'],
    ['32px', 8, '1,000,000 abc'], [undefined, 8, '1,000,000 abc']]) {
    dbWithBlock([dbEl('code', [tsv])], ({ pre, apply }) => {
      pre.children[0].style.tabSize = tabSize;
      apply({ enabled: true });
      eq(`delimited block: with the page's tab-size at ${tabSize}, every column keeps its start position at a tab width of ${tabWidth}`,
        [tsvColumnStarts(pre.textContent, tabWidth), pre.textContent.split('\n')[1], pre.textContent.split('\n')[4]],
        [tsvColumnStarts(tsv, tabWidth), `a\t${written}\tx`, 'd\t1000000 abcdef\tx']);
    });
  }
})();

(function delimitedBlock_thePulseCoversTheFieldsInTheRange() {
  dbWithBlock(['name,count\nalpha,1234\nbeta,\ngamma,56789\n'], ({ pre, apply, boxTexts }) => {
    apply({ enabled: true, rangeExpr: 'B2:B4' });
    boxTexts.length = 0;
    withTablePillboxDocumentMock((appendedToBody) => {
      flashRangePulse(pre, parseRangeExpr('B2:B4').ranges);
      const { top, left, width, height } = appendedToBody[0].style;
      eq('delimited block: the pulse covers the boxes of the fields in the range, not the block',
        [top, left, width, height], ['20px', '60px', '50px', '60px']);
    });
    eq('delimited block: the pulse reads the box of each field in the range that holds text', boxTexts, ['1000', '55000']);
  });
})();

(function delimitedBlock_theCaptureHoldsRedactedTextAlone() {
  dbWithBlock(['zebra,quokka\nwombat,1234\nnumbat,56789 lemurs\n'], ({ pre, apply }) => {
    apply({ enabled: true });
    const state = readCaptureState(pre);
    eq('delimited block: a cell of the capture state holds its field\'s text beside its field\'s original',
      state.subject.cells.slice(4).map((cell) => [cell.row, cell.col, cell.text, cell.original]),
      [[2, 0, 'numbat', 'numbat'], [2, 1, '55000 lemurs', '56789 lemurs']]);
    const capture = redactCapture(state, { trigger: 'menu', seed: readSeedNodes(pre) });
    eq('delimited block: the capture states its kind, its row count, and its column count',
      [capture.subject.kind, capture.subject.rowCount, capture.subject.columnCount], ['delimited', 3, 2]);
    eq('delimited block: the capture holds the numbers and no word of the text',
      [/56789/.test(JSON.stringify(capture)), /zebra|quokka|wombat|numbat|lemurs/i.test(JSON.stringify(capture))], [true, false]);
  });
})();

(function delimitedBlock_eachReadOfOneFieldStaysInsideTheField() {
  const rows = Array.from({ length: 400 }, (_, i) => [`row${i},`, dbEl('span', [String(1000 + i)]), '\n']).flat();
  dbWithBlock(rows, ({ pre }) => {
    const layouts = makeAdapter(pre).getRows().flatMap((row) => row.getCells()).map((cell) => cell.getPieceLayout());
    eq('delimited block: a field\'s layout holds only the text pieces the field sits in',
      Math.max(...layouts.map((layout) => layout.original.length)), 1);
  });
})();

(function delimitedBlock_aPageEditRestoresEveryValue() {
  // Unchanged values ("1000", "100") equal another value's written text, so a
  // pairing by text would take the wrong one.
  const values = ['1234', '1000', '1001', '100', '101', '10', '1234'];
  const children = () => values.flatMap((value, i) => [rwText(`${i ? '\n' : ''}r${i},`), dbEl('span', [value])]);
  const added = () => rwText('\nr9,7654');
  // New nodes that hold the text on screen, as innerHTML += makes them.
  const copyOf = (kids) => kids.map(rwClone);
  const cases = [
    ['a node added at the end', (kids) => kids.concat([added()]), (text) => text + '\nr9,7654'],
    ['a node added at the start', (kids) => [rwText('r9,7654\n')].concat(kids), (text) => 'r9,7654\n' + text],
    ['a row added in the middle', (kids) => kids.slice(0, 6).concat([added()], kids.slice(6)),
      (text) => text.replace('\nr3', '\nr9,7654\nr3')],
    ['the first row removed', (kids) => kids.slice(2), (text) => text.slice(text.indexOf('\n'))],
    ['a value rewritten to one that starts with its written text', (kids) => {
      kids[kids.length - 1].childNodes[0].nodeValue = '10005';
      return kids;
    }, (text) => text.replace(/1234$/, '10005')],
    ['a line started in the last value\'s node and a node added', (kids) => {
      kids[kids.length - 1].childNodes[0].nodeValue += '\nr9';
      return kids.concat([rwText(',7654')]);
    }, (text) => text + '\nr9,7654'],
    ['every node copied', (kids) => copyOf(kids), (text) => text],
    ['every node copied and a row added', (kids) => copyOf(kids).concat([added()]), (text) => text + '\nr9,7654'],
    ['every node redrawn and a row added', () => children().concat([added()]), (text) => text + '\nr9,7654'],
    ['every node redrawn and the first row removed', () => children().slice(2), (text) => text.slice(text.indexOf('\n'))],
    ['every node redrawn in the reverse order', () => children().reverse(), (text, kids) => kids.reverse().map((kid) => kid.nodeValue || kid.textContent).join('')],
  ];
  for (const [name, change, wholeOf] of cases) {
    for (const waits of [true, false]) {
      dbWithBlock(children(), ({ pre, apply, settle }) => {
        const whole = wholeOf(pre.textContent, children());
        apply({ enabled: true, simplifyFirstRow: true });
        rwSetChildren(pre, change(pre.childNodes.slice()));
        if (waits) settle();
        if (DR_MODEL.hasTable(pre)) apply({ enabled: false });
        eq(`delimited block: values in colored spans, with ${name}: a toggle off ${waits ? 'after' : 'before'} the pass returns the page's text whole`,
          pre.textContent, whole);
      });
    }
  }
})();

(function delimitedBlock_rowsAddedAtTheTopTakeNoOriginal() {
  // Each row holds one label, so the rows on screen can match row for row.
  const rowsOf = (values) => values.flatMap((value) => [rwText('x,'), dbEl('span', [value]), rwText('\n')]);
  const textOf = (values) => values.map((value) => `x,${value}\n`).join('');
  const values = ['1000', '1234', '1100'];
  const cases = [
    ['two rows added above the block\'s own nodes', ['1000', '1000'].concat(values),
      (kids) => rowsOf(['1000', '1000']).concat(kids)],
    ['every node redrawn under one more row', ['98765', '1000', '1234', '1100'],
      () => rowsOf(['98765', '1000', '1234', '1100'])],
  ];
  for (const [name, after, change] of cases) {
    dbWithBlock(rowsOf(values), ({ pre, apply }) => {
      apply({ enabled: true, simplifyFirstRow: true });
      rwSetChildren(pre, change(pre.childNodes.slice()));
      apply({ enabled: false });
      eq(`delimited block: rows with the same label, with ${name}: a toggle off returns the page's text whole`,
        pre.textContent, textOf(after));
    });
  }
})();

(function delimitedBlock_thePulseStopsReadingBoxesAtItsCap() {
  const rows = Array.from({ length: 1200 }, (_, i) => `r${i},${2000 + i}`).join('\n');
  dbWithBlock([rows], ({ pre, boxTexts }) => {
    withTablePillboxDocumentMock((appendedToBody) => {
      flashRangePulse(pre, parseRangeExpr('B:B').ranges);
      eq('delimited block: a pulse over 1,200 fields reads 1,000 boxes and still reaches from the first row to the last',
        [boxTexts.length, appendedToBody[0].style.top, appendedToBody[0].style.height], [1000, '0px', '24000px']);
    });
  });
})();

(function delimitedBlock_aChangedCountOfFieldsKeepsTheSettings() {
  const wider = 'name,count,total\nalpha,1234,98765\nbeta,56789,4321\n';
  for (const enabled of [true, false]) {
    dbWithBlock([DB_CSV], ({ pre, apply, settle, press }) => {
      DR_MODEL.setActiveTable(pre);
      apply({ enabled, offsetTop: -1, offsetOther: 0, simplifyFirstRow: true, rangeExpr: 'B2' });
      pre.childNodes[0].nodeValue = wider;
      settle();
      // A block that is off has no observer, so the redraw read finds the change.
      let settings = null;
      afWithPageMocks(() => { settings = askContentScript({ topic: 'request:activeTable' }).settings; });
      const label = `delimited block: after a change of its count of fields, a block that is ${enabled ? 'on' : 'off'}`;
      eq(`${label} keeps every setting but the range expression`, settings,
        Object.assign({}, DR_DEFAULTS, { enabled, offsetTop: -1, offsetOther: 0, simplifyFirstRow: true }));
      eq(`${label} shows ${enabled ? 'simplified values in every column' : 'the page\'s text'}`, pre.textContent,
        enabled ? 'name,count,total\nalpha,1000,99000\nbeta,57000,4000\n' : wider);
      if (!enabled) return;
      press();
      eq(`${label} shows the page's text after a press turns it off`, pre.textContent, wider);
    });
  }
})();

(function delimitedBlock_aFirstRowValueSimplifiesTheFirstRow() {
  const receipt = 'Subtotal:,$14.00\nShipping:,$0.00 USD\nTotal:,$86.35\nPaid:,$31.20\n';
  dbWithBlock([receipt], ({ pre, press }) => {
    press();
    eq('delimited block: a press on a receipt simplifies its first row',
      pre.textContent, 'Subtotal:,$15\nShipping:,$0 USD\nTotal:,$85\nPaid:,$30\n');
    press();
    eq('delimited block: a second press on the receipt returns its text', pre.textContent, receipt);
  });
})();
