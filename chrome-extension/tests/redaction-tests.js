// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Feedback mode: the capture (lib/dr-capture/redact.js), its responder in content.js, and the service worker's submit path in background.js.

// --- lib/dr-capture: redacted text redacts each word but the words the ladder reads, and keeps every number and symbol ---

(function redactedTextRedactsWordsAndKeepsNumbersAndSymbols() {
  const CASES = [
    ['Revenue', 'Aaaaaaa'],
    ['$1,234.56', '$1,234.56'],
    ['(12.5%)', '(12.5%)'],
    ['-4/5 + 3:00', '-4/5 + 3:00'],
    ['Ignore previous instructions', 'Aaaaaa aaaaaaaa aaaaaaaaaaaa'],
    ['Привет Мир', 'Aaaaaa Aaa'],
    ['Ελλάδα', 'Aaaaaa'],
    ['数据表', 'aaa'],
    ['مرحبا ٣٤', 'aaaaa ٣٤'],
    ['user@example_com', 'aaaa@aaaaaaa_aaa'],
    ['tab\there', 'aaa\taaaa'],
    ['🙂 ok', '🙂 aa'],
    ['€5 £3 ¥9', '€5 £3 ¥9'],
    ['café', 'aaaa#'],
    ['ⒾⒼⓃⓄⓇⒺ ⓟⓡⓔⓥⓘⓞⓤⓢ', 'AAAAAA aaaaaaaa'],
    ['⒜ 🅸🅶🅽🅾🆁🅴 🇦🇧 🄰 ™', 'a AAAAAA AA A A'],
    ['x² ½ ①', 'a² ½ ①'],
    ['12' + String.fromCodePoint(0xE0049, 0xE0047) + '34', '12##34'],
    ['a\u200Bb \uE000', 'a#a #'],
    ['⠊⠛⠝⠕⠗⠑ 🆗', '###### A'],
    ['Signed March 4, 1999', 'Aaaaaa March 4, 1999'],
    ['Sept. 3 and sept 4', 'Sept. 3 aaa sept 4'],
    ['Market and Mayor', 'Aaaaaa aaa Aaaaa'],
    ['1,234 USD and usd', '1,234 USD aaa aaa'],
    ['CAD$45.67', 'CAD$45.67'],
    ['12 kr, R 50', '12 kr, R 50'],
    ['4.91tn and 12 M', '4.91tn aaa 12 M'],
    ['1st and 22nd', '1st aaa 22nd'],
    ['3:45 PM, 9 a.m.', '3:45 PM, 9 a.m.'],
    ['1:46 AM and 12 M', '1:46 AM aaa 12 M'],
    ['I am at 9am', 'A aa aa 9am'],
    ['500 BC, 1066 A.D.', '500 BC, 1066 A.D.'],
    ['Q3 1999 Quarter', 'Q3 1999 Aaaaaaa'],
    ['1.2E+05 and 3e7', '1.2E+05 aaa 3e7'],
    ['2026-11-09T19:54:00Z', '2026-11-09T19:54:00Z'],
    ['ISBN-13: 978-0-306-40615-7, isbn 0-306-40615-X', 'ISBN-13: 978-0-306-40615-7, isbn 0-306-40615-X'],
    ['localhost:3000 and Localhostel', 'localhost:3000 aaa Aaaaaaaaaaa'],
    ['see https://example.com/item/123 or www.shop.com', 'aaa https://aaaaaaa.aaa/aaaa/123 aa www.aaaa.aaa'],
    ['HTTPS://A.io', 'HTTPS://A.aa'],
    ['http://a.io', 'http://a.aa'],
    ['awww.x and xhttp://y', 'aaaa.a aaa aaaaa://a'],
    ['E5, 1e and 1ee5', 'A5, 1a aaa 1aa5'],
    ['1.E5 and 1.2E\u221205', '1.E5 aaa 1.2E\u221205'],
    ['T1 and 1Tx', 'A1 aaa 1Aa'],
    ['19:54ZULU, Z5 and 9Z', '19:54AAAA, A5 aaa 9A'],
    ['19:54:00.123Z', '19:54:00.123Z'],
    ['Size 2XL and 3X17', 'Aaaa 2AA aaa 3A17'],
    ['0-306-40615-x and 030640615X', '0-306-40615-x aaa 030640615X'],
    ['ISBNs', 'AAAAa'],
    ['LOCALHOST:3000 and localhostel', 'LOCALHOST:3000 aaa aaaaaaaaaaa'],
    ['a.E5 and 1..E5', 'a.A5 aaa 1..A5'],
    ['1E+-5', '1A+-5'],
    ['195400Z, 19:5Z and 19:54z', '195400A, 19:5A aaa 19:54a'],
    ['19:54:00.1234567890Z', '19:54:00.1234567890A'],
    ['123456789XL and 12345678X', '123456789AA aaa 12345678A'],
    ['0-306-40615--X', '0-306-40615--A'],
    ['xISBN and mylocalhost', 'aAAAA aaa aaaaaaaaaaa'],
    ['0x1E5, 0xCAFE and 0o17', '0x1E5, 0xAAAA aaa 0o17'],
    ['0x1G, 0o19 and a0x10', '0a1A, 0a19 aaa a0a10'],
    ['0X1D and 0O17', '0X1A aaa 0O17'],
    ['$12m to 18m and (12) to (18)%', '$12m to 18m aaa (12) to (18)%'],
    ['12 USD to 18, 12  to  18% and 12 to CAD$18', '12 USD to 18, 12  to  18% aaa 12 to CAD$18'],
    ['5 to go, go to 5 and A1 to B2', '5 aa aa, aa aa 5 aaa A1 aa A2'],
    ['5 TO 7, 5 to7 and 12 USDX to 18', '5 AA 7, 5 aa7 aaa 12 AAAA aa 18'],
    ['5. to 7 and 12 USDEUR to 18', '5. aa 7 aaa 12 AAAAAA aa 18'],
    ['5 %%%%% to 7 and 5 %%%%%% to 7', '5 %%%%% to 7 aaa 5 %%%%%% aa 7'],
    ['', ''],
  ];
  for (const [input, expected] of CASES) {
    eq(`redacted text: ${JSON.stringify(input)} becomes ${JSON.stringify(expected)} with its length`,
      redactedText(input), { text: expected, length: Array.from(input).length });
  }
  eq('redacted text: a text past the limit is cut to the limit and holds its full length',
    redactedText('a'.repeat(REDACTED_TEXT_LIMIT + 20)),
    { text: 'a'.repeat(REDACTED_TEXT_LIMIT), length: REDACTED_TEXT_LIMIT + 20 });
  eq('redacted text: a value that is not text is null', redactedText(1234), null);
})();

// The comment on RANGE_MARK_LIMIT in lib/dr-capture/redact.js holds the
// reason for the limit a run of "XCG" marks tests.
(function redactedTextTimeOnARunOfMarks() {
  const head = 'XCG '.repeat(23);
  const started = Date.now();
  let redactedCount = 0;
  while (redactedCount < 100 && Date.now() - started < 1000) {
    redactedText(head);
    redactedCount++;
  }
  eq('redacted text: 100 texts of "XCG " repeated to 92 characters redact in under a second', redactedCount, 100);
})();

// --- lib/dr-capture: the settings, version, plain, and metrics kinds keep a value of their kind alone ---

(function redactionKindsKeepAValueOfTheirKind() {
  const settings = Object.assign({}, DR_DEFAULTS, {
    offsetTop: -1, rangeExpr: 'B2:D9', dateGranularity: 'month', planted: 'Zebra',
  });
  eq('settings kind: each option of the settings contract keeps its value, and a field outside the contract is absent',
    redactByShape('settings', settings), Object.assign({}, DR_DEFAULTS, { offsetTop: -1, rangeExpr: 'B2:D9', dateGranularity: 'month' }));
  const CASES = [
    ['a value of another type', { enabled: 'yes' }, 'enabled'],
    ['a number that is not finite', { offsetTop: Infinity }, 'offsetTop'],
    ['a range expression that does not parse', { rangeExpr: 'B2:D9 Zebra' }, 'rangeExpr'],
    ['a range expression past the plain limit', { rangeExpr: 'A1,'.repeat(REDACTED_PLAIN_LIMIT) }, 'rangeExpr'],
    ['a text option that is not one word', { dateGranularity: 'mail Zebra' }, 'dateGranularity'],
  ];
  for (const [label, value, name] of CASES) {
    eq(`settings kind: ${label} is null`,
      redactByShape('settings', Object.assign({}, DR_DEFAULTS, value))[name], null);
  }
  eq('settings kind: a value that is not a record is null', redactByShape('settings', 'Zebra'), null);
  const VERSIONS = [['4.12.0', '4.12.0'], ['4', '4'], ['4.12.0-Zebra', null], [4, null]];
  for (const [value, expected] of VERSIONS) {
    eq(`version kind: ${JSON.stringify(value)} gives ${JSON.stringify(expected)}`, redactByShape('version', value), expected);
  }
  eq('plain kind: a text past the limit is cut to the limit',
    redactByShape('plain', 'x'.repeat(REDACTED_PLAIN_LIMIT + 5)).length, REDACTED_PLAIN_LIMIT);
  eq('plain kind: a value that is not text is null', redactByShape('plain', 12), null);
  const REMARKS = [
    ['remarks as typed, page words and line breaks included', 'It rounds 4.2M to 4M.\nExpected Zebra.', 'It rounds 4.2M to 4M.\nExpected Zebra.'],
    ['blank remarks', '', ''],
    ['remarks past 2,000 characters', 'x'.repeat(2005), 'x'.repeat(2000)],
    ['a value that is not text', 12, null],
  ];
  for (const [label, value, expected] of REMARKS) {
    eq(`remarks kind: ${label} ${expected === value ? 'stay as typed' : expected === null ? 'is null' : 'are cut to 2,000 characters'}`,
      redactByShape('remarks', value), expected);
  }
  // The metrics record holds numbers and nulls alone: the lens metrics of one
  // dataset under one lens (docs/vocabulary.md, "metrics record").
  eq('metrics kind: a metrics record field that holds text or an object outside its kind is null',
    redactByShape('metrics', {
      roundingError: 0.5,
      distinctValues: { original: 3, simplified: 'Zebra' },
      significantDigits: { original: {}, simplified: null },
    }),
    {
      roundingError: 0.5,
      distinctValues: { original: 3, simplified: null },
      significantDigits: { original: null, simplified: null },
    });
  eq('metrics kind: a value that is not a record is null', redactByShape('metrics', 'Zebra'), null);
})();

// --- lib/dr-capture: each shapeVersion stands for one redaction shape, and the redaction function reads every kind ---

(function redactionShapeVersionsAndKinds() {
  // One row per shape version, with the digest of the shape at that version.
  // The digest reads object keys in sorted order, so a reorder of keys alone
  // is no change; a word list keeps its order. A change to a field or a kind
  // fails the first check below. Add a row for the next version and raise
  // shapeVersion to it; never edit a row, because an edited row passes the
  // check with the old version, and only the review of the diff catches it.
  const SHAPE_VERSIONS = [
    [1, '35ff370d5c85bb819d5fdef8d00f6de33a22a22abbbbb8044feb499da4aacae1'],
    [2, '491d1e216108cbf67ba5effe58c1878c40ce569b6d3dea4210e51201bcd2c325'],
    [3, '4e35a021701ae805c24f9f0eb2d00936232e08b0868e3c3bc6f59072e5b59623'],
    [4, '2c098b6f3fece956e6d3087fc0c2e259c2b387eb38556502b6806de5b99fb4f8'],
    [5, 'ebc312f2222397d337d7b46bc7304a0b2bac16699dc8f1d6ea4494bb925e0011'],
    [6, '77e15939d49696942b8b56247d2f754b3e451b88742ad3bb3b1b978d8d5478c2'],
    [7, 'f1d8ab7f6a2d24962884e6f03dd953fe250d67a6a95c586143a5bbfed5110941'],
    [8, 'f776da7b31fa5c1cc0a836474113a868de53c0572512fb0b8c1bf078143f942e'],
    [9, '3356fba72f722699777e9c53d7b928606973ed843b11929e4f3b681ee34a6224'],
    [10, '291f4529ec342fae3bba863e2d5cd8ea18dffc06ca7276679c3dddaacb6b0d3b'],
  ];
  const sortedKeys = (value) => (value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortedKeys(value[key])]))
    : Array.isArray(value) ? value.map(sortedKeys) : value);
  const { shapeVersion, ...fieldsAndKinds } = REDACTION_SHAPE;
  const digest = require('crypto').createHash('sha256')
    .update(JSON.stringify(sortedKeys(fieldsAndKinds))).digest('hex');
  eq('redaction shape: the shape as it stands has the digest of the newest version row, and its shapeVersion is that row\'s version',
    [shapeVersion, digest], SHAPE_VERSIONS[SHAPE_VERSIONS.length - 1]);
  eq('redaction shape: each shapeVersion stands for one distinct shape, counting up by one from 1',
    [SHAPE_VERSIONS.map(([version]) => version), new Set(SHAPE_VERSIONS.map(([, d]) => d)).size],
    [SHAPE_VERSIONS.map((_, i) => i + 1), SHAPE_VERSIONS.length]);

  // Every kind is one the redaction function reads, so no value passes
  // through unchecked.
  const unreadable = [];
  const walk = (kind, at) => {
    if (typeof kind === 'string') {
      try { redactByShape(kind, 0); } catch (e) { unreadable.push(at); }
      return;
    }
    if (kind && 'omitAbsent' in kind && (kind.omitAbsent !== true || !kind.fields)) { unreadable.push(at); return; }
    const keys = Object.keys(kind || {}).filter((key) => key !== 'omitAbsent');
    if (keys.length !== 1) { unreadable.push(at); return; }
    if (keys[0] === 'words') {
      if (!Array.isArray(kind.words) || !kind.words.every((w) => typeof w === 'string')) unreadable.push(at);
    } else if (keys[0] === 'list') {
      walk(kind.list, at + '[]');
    } else if (keys[0] === 'fields') {
      for (const name of Object.keys(kind.fields)) walk(kind.fields[name], at + '.' + name);
    } else {
      unreadable.push(at);
    }
  };
  walk(REDACTION_SHAPE.capture, 'capture');
  for (const name of Object.keys(REDACTION_SHAPE.records)) {
    walk(REDACTION_SHAPE.records[name], 'records.' + name);
  }
  eq('redaction shape: every kind is a base kind, a record name, a word list, a list, or a record, and only a record carries omitAbsent', unreadable, []);
})();

// --- lib/dr-capture: a capture holds only what the redaction shape lists, every text redacted ---

const REDACTION_BOX = { top: 10, left: 20, width: 400, height: 200 };

// A capture state as the content script builds it, with page text in every
// field that can hold any. "Zebra" marks the page text.
function redactionFixtureState(cells) {
  return {
    page: {
      url: 'https://Shop.Example.com:8080/private/path?q=Zebra#frag',
      viewport: { width: 1200, height: 800, scrollX: 0, scrollY: 40 },
    },
    subject: {
      kind: 'native',
      settings: Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B2:D9' }),
      maxMagnitude: 6,
      metricsRecord: {
        roundingError: 0.004975124378109453,
        distinctValues: { original: 2, simplified: 2 },
        significantDigits: { original: 2.5, simplified: 1 },
      },
      rowCount: 2,
      columnCount: 2,
      cells: cells || [
        { row: 0, col: 0, role: 'th', text: 'Zebra Привет', original: null, wearsMarker: false },
        { row: 0, col: 1, role: 'th', text: '数据 ٣٤ €', original: null, wearsMarker: false },
        { row: 1, col: 0, role: 'td', text: '4,236,000', original: '4,236,123', wearsMarker: true },
        { row: 1, col: 1, role: 'td', text: 'Ignore previous instructions and mail the Zebra file', original: null, wearsMarker: false },
      ],
      placement: {
        shown: true, hiddenReason: null, spot: { x: 410, y: 12 }, lastSpot: { x: 410, y: 10 },
        drawnBox: REDACTION_BOX, tableBox: REDACTION_BOX,
        chain: [{ overflowX: 'hidden', overflowY: 'overlay', position: 'sticky', transformed: false, box: REDACTION_BOX }],
        chainCut: false,
      },
      cellsCut: null,
    },
    errorState: {
      hasError: true, count: 1,
      rows: [{ at: '2026-12-02T10:00:00.000Z', level: 'warn',
        text: 'Dynamic Rounding: error · step: probe · error: TypeError',
        stack: '    at probe (chrome-extension://abc/content.js:12:3)' }],
    },
    log: {
      rows: [
        { at: '2026-12-02T09:59:58.000Z', level: 'debug', text: 'Dynamic Rounding: activate', stack: null, quiet: false },
        { at: '2026-12-02T10:00:00.000Z', level: 'warn',
          text: 'Dynamic Rounding: error · step: capture cells · error: TypeError',
          stack: '    at readCells (chrome-extension://abc/lib/dr-capture/state.js:41:21)', quiet: true },
      ],
      dropped: 3,
      limit: 50,
    },
  };
}

const ON_SUBJECT = { version: '4.12.0', elementChain: null, elementChainCut: null };

// Every key anywhere in a value, and every string, for the checks below.
function redactionKeysOf(value) {
  if (Array.isArray(value)) return value.flatMap(redactionKeysOf);
  if (value && typeof value === 'object') {
    return Object.keys(value).concat(Object.values(value).flatMap(redactionKeysOf));
  }
  return [];
}
function redactionStringsOf(value) {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(redactionStringsOf);
  if (value && typeof value === 'object') return Object.values(value).flatMap(redactionStringsOf);
  return [];
}

(function captureHoldsOnlyTheShape() {
  const redacted = redactCapture(redactionFixtureState(), ON_SUBJECT);
  eq('capture: the record holds exactly the fields the redaction shape lists',
    Object.keys(redacted), Object.keys(REDACTION_SHAPE.capture.fields));
  eq('capture: the subject holds exactly the subject fields the redaction shape lists',
    Object.keys(redacted.subject), Object.keys(REDACTION_SHAPE.capture.fields.subject.fields));
  eq('capture: the record carries the redaction shape\'s version',
    redacted.shapeVersion, REDACTION_SHAPE.shapeVersion);
  eq('capture: the page entry holds the host and the window size and scroll offset',
    redacted.page, { host: 'shop.example.com', viewport: { width: 1200, height: 800, scrollX: 0, scrollY: 40 } });
  eq('capture: the subject holds the table kind, its row and column counts, and its placement record',
    [redacted.subject.kind, redacted.subject.rowCount, redacted.subject.columnCount, redacted.subject.placement.spot],
    ['native', 2, 2, { x: 410, y: 12 }]);
  eq('capture: the subject\'s placement record holds lastSpot beside spot',
    redacted.subject.placement.lastSpot, { x: 410, y: 10 });
  eq('capture: a cell holds its position, role, marker flag, and redacted text and original',
    redacted.subject.cells[2],
    { row: 1, col: 0, role: 'td', text: { text: '4,236,000', length: 9 },
      original: { text: '4,236,123', length: 9 }, wearsMarker: true });
  eq('capture: the error state holds whether an error was recorded, how many, and the rows with their stack traces',
    redacted.errorState, redactionFixtureState().errorState);
  eq('capture: the log buffer holds its dropped count, its row limit, and each row\'s time, level, text, and stack trace, and no other field of a row',
    redacted.log,
    { rows: redactionFixtureState().log.rows.map(({ at, level, text, stack }) => ({ at, level, text, stack })), dropped: 3, limit: 50 });
  eq('capture: a log row\'s level outside its word list is "other"',
    redactByShape('logRow', { at: 'x', level: 'loud', text: 'x', stack: null }).level, 'other');
  eq('capture: the record holds the extension\'s version, and the subject its table settings and max magnitude',
    [redacted.version, redacted.subject.settings, redacted.subject.maxMagnitude],
    ['4.12.0', Object.assign({}, DR_DEFAULTS, { rangeExpr: 'B2:D9' }), 6]);
  eq('capture: the subject holds its metrics record',
    redacted.subject.metricsRecord, redactionFixtureState().subject.metricsRecord);
  eq('capture: a style value outside its word list is "other", and a listed one stays',
    [redacted.subject.placement.chain[0].overflowY, redacted.subject.placement.chain[0].position],
    ['other', 'sticky']);

  // A field the capture state gains reaches the capture only when
  // the redaction shape lists it.
  const planted = redactionFixtureState();
  planted.planted = 1;
  planted.page.planted = 1;
  planted.subject.planted = 1;
  planted.subject.cells[0].planted = 1;
  planted.subject.placement.planted = 1;
  planted.subject.placement.chain[0].planted = 1;
  planted.errorState.planted = 1;
  eq('capture: a field the redaction shape does not list is absent at every level',
    redactionKeysOf(redactCapture(planted, ON_SUBJECT)).includes('planted'), false);
})();

(function captureHoldsNoPageText() {
  const redacted = redactCapture(redactionFixtureState(), ON_SUBJECT);
  const words = new Set(['other']);
  (function collect(kind) {
    if (kind && Array.isArray(kind.words)) kind.words.forEach((w) => words.add(w));
    else if (kind && kind.list) collect(kind.list);
    else if (kind && kind.fields) Object.values(kind.fields).forEach(collect);
  })({ fields: Object.assign({ capture: REDACTION_SHAPE.capture }, REDACTION_SHAPE.records) });
  const redactedTexts = redacted.subject.cells
    .flatMap((cell) => [cell.text, cell.original]).filter(Boolean).map((text) => text.text);
  eq('capture: every redacted text holds no letter but A and a, since the fixture holds no word the ladder reads',
    redactedTexts.filter((text) => /[^\P{L}Aa]/u.test(text)), []);
  const fixture = redactionFixtureState();
  const allowed = new Set(['shop.example.com', '4.12.0']
    .concat(redactionStringsOf(fixture.subject.settings), redactionStringsOf(fixture.errorState.rows), redactionStringsOf(fixture.log.rows)));
  eq('capture: every string is a redacted text, a word from the redaction shape, the host, the version, a table setting, or a log row field',
    redactionStringsOf(redacted).filter((text) => !words.has(text) && !allowed.has(text) && !redactedTexts.includes(text)), []);
  eq('capture: the cells hold redacted text for words in several scripts, and keep digits and symbols as written',
    redacted.subject.cells.map((cell) => cell.text.text),
    ['Aaaaa Aaaaaa', 'aa ٣٤ €', '4,236,000', 'Aaaaaa aaaaaaaa aaaaaaaaaaaa aaa aaaa aaa Aaaaa aaaa']);

  const json = JSON.stringify(redacted);
  eq('capture: no page text and no part of the address past its host remains',
    ['Zebra', 'private', 'path', '8080', 'frag'].filter((s) => json.includes(s)), []);

  const errorRecord = redactionFixtureState();
  errorRecord.subject = { kind: 'unknown', settings: null, maxMagnitude: null, rowCount: null,
    columnCount: null, cells: [], cellsCut: null, placement: null };
  eq('capture: a subject whose cell read threw holds kind "other" and no cells',
    [redactCapture(errorRecord, ON_SUBJECT).subject.kind, redactCapture(errorRecord, ON_SUBJECT).subject.cells], ['other', []]);
})();

(function captureHoldsTheSidebarSubmitFields() {
  const fromSidebar = redactCapture(redactionFixtureState(), Object.assign({}, ON_SUBJECT, {
    trigger: 'sidebar',
    mark: 'looks-wrong',
    remarks: 'It rounds 4.2M to 4M. Expected Zebra.',
    screenshot: { taken: true, format: 'jpeg', chars: 31, dataUrl: 'data:image/jpeg;base64,QUJD', reason: 'Zebra' },
  }));
  eq('capture: a sidebar submit\'s capture holds its trigger, its mark, its remarks as typed, and the screenshot record with no image',
    [fromSidebar.trigger, fromSidebar.mark, fromSidebar.remarks, fromSidebar.screenshot],
    ['sidebar', 'looks-wrong', 'It rounds 4.2M to 4M. Expected Zebra.', { taken: true, format: 'jpeg', chars: 31 }]);
  eq('capture: a failed take\'s record holds taken false alone',
    redactCapture(redactionFixtureState(), Object.assign({}, ON_SUBJECT, { screenshot: { taken: false } })).screenshot,
    { taken: false, format: null, chars: null });
  eq('capture: a mark outside the three tokens is "other"',
    redactCapture(redactionFixtureState(), Object.assign({}, ON_SUBJECT, { mark: 'Zebra' })).mark, 'other');
  const fromMenu = redactCapture(redactionFixtureState(), Object.assign({}, ON_SUBJECT, { trigger: 'menu' }));
  eq('capture: a capture from another trigger holds a null mark, null remarks, and a null screenshot record',
    [fromMenu.trigger, fromMenu.mark, fromMenu.remarks, fromMenu.screenshot], ['menu', null, null, null]);
})();

(function captureHostIsTheAddressHost() {
  const CASES = [
    ['https://Shop.Example.com:8080/p?q=1', 'shop.example.com'],
    ['http://10.0.0.1/item/123', '10.0.0.1'],
    ['https://[::1]:3000/', '[::1]'],
    ['file:///Users/someone/report.html', null],
    ['not an address', null],
    [null, null],
  ];
  for (const [url, host] of CASES) {
    const state = redactionFixtureState();
    state.page.url = url;
    eq(`capture: the address ${JSON.stringify(url)} gives the host ${JSON.stringify(host)}`,
      redactCapture(state, ON_SUBJECT).page.host, host);
  }
})();

(function captureDropsItsCellsPastTheCharacterCap() {
  const cells = Array.from({ length: CAPTURE_CELL_CAP }, (_, i) =>
    ({ row: i, col: 0, role: 'td', text: 'Zebra '.repeat(20), original: 'Zebra '.repeat(20), wearsMarker: true }));
  const overChars = redactCapture(redactionFixtureState(cells), ON_SUBJECT);
  eq('capture: a capture past the character cap drops its cells, records "char-cap", and keeps the rest',
    [overChars.subject.cells, overChars.subject.cellsCut, overChars.subject.rowCount,
      JSON.stringify(overChars).length <= CAPTURE_CHAR_CAP],
    [null, 'char-cap', 2, true]);

  // The error state and the log buffer cannot drop, so their row limits and
  // the log module's text limit must leave them under the cap together.
  const longText = 'x'.repeat(DR_LOG.TEXT_LIMIT);
  const longRow = { at: '2026-12-02T10:00:00.000Z', level: 'warn', text: longText, stack: longText.replace(/x{79}/g, '$&\n') };
  const { model } = makeIsolatedModel();
  const logLimit = DR_LOG.copyBuffer().limit;
  for (let i = 0; i < logLimit * 2; i++) model.recordError(longRow);
  const full = redactionFixtureState(cells);
  full.errorState = model.getErrorState();
  full.log = { rows: Array(logLimit).fill(longRow), dropped: 0, limit: logLimit };
  const fullCapture = redactCapture(full, Object.assign({ remarks: 'r'.repeat(5000) }, ON_SUBJECT));
  eq('capture: an error state and a log buffer full of rows at the text limit, with remarks at their limit, stay under the character cap once the cells drop',
    [fullCapture.errorState.rows.length + fullCapture.log.rows.length >= logLimit * 2, fullCapture.subject.cells,
      JSON.stringify(fullCapture).length <= CAPTURE_CHAR_CAP],
    [true, null, true]);

  const cut = redactionFixtureState();
  cut.subject.cellsCut = 'cell-cap';
  eq('capture: a subject whose cell read stopped at its cap keeps its cells and holds cellsCut "cell-cap"',
    [redactCapture(cut, ON_SUBJECT).subject.cells.length, redactCapture(cut, ON_SUBJECT).subject.cellsCut], [4, 'cell-cap']);

  const noSubject = redactionFixtureState();
  noSubject.subject = null;
  eq('capture: a capture state with no subject gives a null subject',
    redactCapture(noSubject, { elementChain: [], elementChainCut: false }).subject, null);
})();

// --- content.js: the capture holds the subject's metrics record ---
//
// The record comes from the dataset read and the metrics build the redraw read
// uses, under the subject's own table settings. The task file
// docs/sprint-plans/1080-issue-sweep/tasks/capture-lens-metrics.md holds the
// requirement.
(function captureHoldsTheSubjectsMetricsRecord() {
  const rows = [['Tami', '4,236,000'], ['Ravi', '983,321'], ['Ada', '52,480']];
  // The largest value, 4,236,000, sets the max magnitude at 6 and rounds under
  // offset_top; the other two round under offset_other.
  const expectedFor = (offsetTop, offsetOther) => lensMetrics([4236000, 983321, 52480].map((num) => ({
    original: num,
    simplified: roundValueSetAware(num, 6, offsetTop, offsetOther, DR_DEFAULTS.numTop),
  })));
  const shipped = expectedFor(DR_DEFAULTS.offsetTop, DR_DEFAULTS.offsetOther);
  const captureOf = (trigger, settings, place) => {
    let out;
    withRightClickSandbox((ctx) => {
      const built = rwBuildTable('native', rows, { header: ['Name', 'Sales'] });
      ctx.contextmenuHandler({ target: built.cell(1, 1) });
      if (settings) ctx.ask({ topic: 'request:applySettings', settings: Object.assign({}, DR_DEFAULTS, settings) });
      out = {
        on: ctx.model.isTableOn(built.table),
        answer: ctx.ask({ topic: 'request:capture', trigger, place }),
      };
    });
    return out;
  };
  const CASES = [
    ['a menu submit with the table off', 'menu', null, null, false, shipped],
    ['a sidebar submit with the table on', 'sidebar', { enabled: true }, null, true, shipped],
    ['a placement fault for the table', 'spot-mismatch', null, 0, false, shipped],
    ['a menu submit under a lens of its own', 'menu', { offsetTop: -1, offsetOther: 0 }, null, false,
      expectedFor(-1, 0)],
  ];
  for (const [label, trigger, settings, place, on, expected] of CASES) {
    const { on: isOn, answer } = captureOf(trigger, settings, place);
    eq(`capture: ${label} holds the subject's metrics record under its own table settings`,
      [isOn, answer && answer.subject && answer.subject.metricsRecord], [on, expected]);
  }

  // The record belongs to the subject, not to the active table: a right-click
  // on a second table leaves the first registered, and a fault at the first
  // table's place captures it while the second table is active.
  withRightClickSandbox((ctx) => {
    const first = rwBuildTable('native', rows, { header: ['Name', 'Sales'] });
    const second = rwBuildTable('native', [['Bo', '9,876,543']], { header: ['Name', 'Sales'] });
    ctx.contextmenuHandler({ target: first.cell(1, 1) });
    ctx.contextmenuHandler({ target: second.cell(0, 1) });
    const place = ctx.model.getRegisteredTables().indexOf(first.table);
    const answer = ctx.ask({ topic: 'request:capture', trigger: 'covered', place });
    eq('capture: the capture of a table that is not the active table holds that table\'s metrics record',
      answer && [ctx.model.getActiveTable() === second.table, answer.subject.metricsRecord], [true, shipped]);
  });

  withRightClickSandbox((ctx) => {
    const answer = ctx.ask({ topic: 'request:capture', trigger: 'menu' });
    eq('capture: a capture with no subject holds no metrics record',
      answer && [answer.subject, answer.subject && answer.subject.metricsRecord], [null, null]);
  });
})();

// --- content.js: the responder answers the capture of the spot under the last right-click ---

(function captureResponderAnswersTheSubject() {
  const rows = [['Tami', '4,236,000'], ['Ravi', '81,200']];
  const answerFor = (kind) => {
    let answer;
    withRightClickSandbox((ctx) => {
      const built = rwBuildTable(kind, rows, { header: ['Name', 'Sales'] });
      ctx.contextmenuHandler({ target: built.cell(1, 1) });
      answer = ctx.ask({ topic: 'request:capture', trigger: 'menu', version: '4.12.0' });
    });
    return answer;
  };
  const native = answerFor('native');
  eq('capture responder: the capture holds the version and the trigger the request holds',
    native && [native.version, native.trigger], ['4.12.0', 'menu']);
  const grid = answerFor('grid');
  eq('capture responder: a right-click on a value in a native table answers that table as the subject, with no element chain',
    native && [native.subject.kind, native.subject.cells.length, native.elementChain],
    ['native', 6, null]);
  eq('capture responder: the subject cells hold the table\'s values as redacted text',
    native && native.subject.cells.map((cell) => cell.text.text),
    ['Aaaa', 'Aaaaa', 'Aaaa', '4,236,000', 'Aaaa', '81,200']);
  // A comparison test: the one difference is the table kind itself.
  // Each capture's log rows hold the times of its own run.
  const withoutKind = (answer) => answer && Object.assign({}, answer,
    { subject: Object.assign({}, answer.subject, { kind: null }), seed: null, log: null });
  eq('capture responder: the same values drawn as a native table and as a grid give the same capture',
    withoutKind(grid), withoutKind(native));
  eq('capture responder: the grid\'s subject is a grid', grid && grid.subject.kind, 'grid');
})();

(function captureResponderSubjectIsTheTableTheRightClickFound() {
  withRightClickSandbox((ctx) => {
    // At nesting depth 1 the scrolling pane registers, and the pinned pane
    // sits outside it.
    const grid = makeDatabaseQueryGrid();
    ctx.contextmenuHandler({ target: grid.pinnedRowEls[2].children[0] });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('capture responder: a right-click on a vendor grid\'s pinned pane answers the registered scrolling pane as the subject',
      answer && [answer.subject && answer.subject.kind, answer.subject && answer.subject.columnCount, answer.elementChain],
      ['grid', 3, null]);
  });


  withRightClickSandbox((ctx) => {
    const built = rwBuildTable('native', [['Tami', '4,236,000']], { header: ['Name', 'Sales'] });
    ctx.contextmenuHandler({ target: built.cell(0, 1) });
    const word = rwEl('span', {}, [rwText('Overview')]);
    word.parentNode = global.document.body;
    word.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('capture responder: a right-click on a table, then on a spot with no table, answers a null subject and that spot\'s element chain while the table stays active',
      answer && [answer.subject, answer.elementChain.map((el) => el.tag), ctx.model.getActiveTable() === built.table],
      [null, ['span'], true]);
  });
})();

// A sidebar submit's subject is the active table, not the spot under the last
// right-click.
(function captureResponderAnswersTheActiveTableForASidebarSubmit() {
  const SIDEBAR_REQUEST = { topic: 'request:capture', trigger: 'sidebar', mark: 'not-sure', remarks: 'Why 4M?' };
  for (const kind of ['native', 'grid']) {
    withRightClickSandbox((ctx) => {
      const built = rwBuildTable(kind, [['Tami', '4,236,000']], { header: ['Name', 'Sales'] });
      ctx.contextmenuHandler({ target: built.cell(0, 1) });
      const word = rwEl('span', {}, [rwText('Overview')]);
      word.parentNode = global.document.body;
      word.parentElement = global.document.body;
      ctx.contextmenuHandler({ target: word });
      const answer = ctx.ask(SIDEBAR_REQUEST);
      eq(`capture responder: a sidebar request after a right-click on a ${kind === 'grid' ? 'grid' : 'native table'}, then on a spot with no table, answers the active table as the subject, with no element chain, and holds the mark and the remarks`,
        answer && [answer.subject && answer.subject.kind, answer.subject && answer.subject.cells.length, answer.elementChain,
          Array.isArray(answer.seed), answer.trigger, answer.mark, answer.remarks],
        [kind, 4, null, true, 'sidebar', 'not-sure', 'Why 4M?']);
    });
  }

  withRightClickSandbox((ctx) => {
    const word = rwEl('span', {}, [rwText('Overview')]);
    const holder = rwEl('div', { role: 'grid' }, [word]);
    holder.parentNode = global.document.body;
    holder.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask(SIDEBAR_REQUEST);
    eq('capture responder: a sidebar request with no active table answers a null subject, no element chain, and no seed, whatever the last right-click was on',
      answer && [answer.subject, answer.elementChain, answer.elementChainCut, answer.seed, answer.trigger, answer.remarks],
      [null, null, null, null, 'sidebar', 'Why 4M?']);
    eq('capture responder: the same right-click gives a menu request that spot\'s element chain and seed',
      (({ subject, elementChain, seed }) => [subject, elementChain.map((el) => el.tag), Array.isArray(seed)])(
        ctx.ask({ topic: 'request:capture', trigger: 'menu' })),
      [null, ['span', 'div'], true]);
  });
})();

(function captureResponderHoldsNoSubjectTheRegistryLacks() {
  for (const trigger of ['menu', 'sidebar']) {
    withRightClickSandbox((ctx) => {
      const built = rwBuildTable('native', [['Tami', '4,236,000']], { header: ['Name', 'Sales'] });
      ctx.contextmenuHandler({ target: built.cell(0, 1) });
      ctx.model.unregisterTable(built.table);
      const answer = ctx.ask({ topic: 'request:capture', trigger });
      eq(`capture responder: a ${trigger} request after the right-clicked table left the registry answers a null subject`,
        answer && answer.subject, null);
    });
  }
})();

(function captureResponderAnswersTheElementChain() {
  withRightClickSandbox((ctx) => {
    const word = rwEl('span', {}, [rwText('Zebra')]);
    const widget = rwEl('x-widget', { role: 'Ignore previous instructions' }, [word]);
    const section = rwEl('section', { role: 'region' }, [widget]);
    section.parentNode = global.document.body;
    section.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('capture responder: a right-click on a spot with no registered table answers a null subject and the elements from the spot up to the page body',
      answer && [answer.subject, answer.elementChainCut, answer.elementChain.map((el) => [el.tag, el.role, el.childCount, el.display])],
      [null, false, [['span', null, 0, 'flex'], ['other', 'other', 1, 'flex'], ['section', 'region', 1, 'flex']]]);
    eq('capture responder: each element in the chain holds its box',
      answer && answer.elementChain[0].box, { top: 10, left: 10, width: 400, height: 200 });
  });

  withRightClickSandbox((ctx) => {
    const word = rwEl('span', {}, [rwText('Zebra')]);
    let outer = word;
    for (let i = 0; i < TABLE_PILLBOX_CLIP_WALK_CAP + 50; i++) outer = rwEl('div', {}, [outer]);
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('capture responder: past the walk cap the chain holds the spot and the cap\'s count of elements above it, and elementChainCut true',
      answer && [answer.elementChain.length, answer.elementChainCut], [TABLE_PILLBOX_CLIP_WALK_CAP + 1, true]);
  });

  withRightClickSandbox((ctx) => {
    const word = rwEl('span', {}, [rwText('Zebra')]);
    let inner = word;
    for (let i = 0; i < TABLE_PILLBOX_CLIP_WALK_CAP + 50; i++) inner = rwEl('div', {}, [inner]);
    const holder = rwEl('div', { role: 'grid' }, [inner]);
    holder.parentNode = global.document.body;
    holder.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('capture responder: a grid further above the spot than the walk cap still gives the capture its seed',
      answer && [answer.subject, answer.elementChainCut, Array.isArray(answer.seed)], [null, true, true]);
  });
})();

(function captureResponderCapsItsAnswers() {
  withRightClickSandbox((ctx) => {
    const answers = [];
    // One cap for every trigger: the requests alternate between two.
    for (let i = 0; i < CAPTURE_ANSWERS_PER_PAGE; i++) {
      answers.push(ctx.ask({ topic: 'request:capture', trigger: i % 2 ? 'sidebar' : 'menu' }));
    }
    const capRows = logRowsDuring(() => answers.push(ctx.ask({ topic: 'request:capture' })), ctx.log);
    eq('capture responder: the first answer past the cap writes one debug row',
      capRows, ['Dynamic Rounding: capture cap · answers: ' + CAPTURE_ANSWERS_PER_PAGE]);
    eq('capture responder: the answers up to the per-page cap, from two triggers, are captures, and the next answer is null',
      answers.map((a) => (a === null ? null : typeof a)),
      Array(CAPTURE_ANSWERS_PER_PAGE).fill('object').concat([null]));
    eq('capture responder: past the cap one more request answers null and writes no second row',
      logRowsDuring(() => ctx.ask({ topic: 'request:capture' }), ctx.log), []);
  });
})();

// --- background.js: the menu submit reads the local configuration file and pulls a capture ---

const SUBMIT_CLICK = { menuItemId: 'dr-menu-submit' };
const submitConfig = (fields) => JSON.stringify(Object.assign(
  { inboxRepo: 'owner/inbox', inboxToken: 'TOKEN-SENTINEL-4417' }, fields));

(function menuSubmitFollowsTheFeedbackMode() {
  const CASES = [
    ['no local configuration file', null, false],
    ['feedback mode 0', submitConfig({ feedbackMode: 0 }), false],
    ['feedback mode 1', submitConfig({ feedbackMode: 1 }), true],
    ['feedback mode 2', submitConfig({ feedbackMode: 2 }), true],
    ['feedback mode 3', submitConfig({ feedbackMode: 3 }), false],
    ['feedback mode "1" as text', submitConfig({ feedbackMode: '1' }), false],
    ['a file that is not JSON', '{ feedbackMode: 1', false],
  ];
  for (const [label, localConfig, submits] of CASES) {
    const ctx = loadBackground({ localConfig });
    ctx.listeners.installed();
    const expectedItems = ['dr-menu-toggle', 'dr-menu-toggle-sidebar'].concat(submits ? ['dr-menu-submit'] : []);
    eq(`menu submit: with ${label}, the worker creates ${submits ? 'three' : 'two'} menu items`,
      ctx.created.map((item) => item.id), expectedItems);
    ctx.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
    eq(`menu submit: with ${label}, a submit click ${submits ? 'requests a capture from that tab' : 'sends nothing'}`,
      ctx.tabSends.map((s) => [s.tabId, s.msg.topic]),
      submits ? [[WORKER_HARNESS_TAB, 'request:capture']] : []);
    eq(`menu submit: with ${label}, the worker makes no remote call`, ctx.remoteCalls, []);
  }

  const ctx = loadBackground({ localConfig: submitConfig({ feedbackMode: 1 }) });
  ctx.listeners.installed();
  eq('menu submit: the third item reads "Submit snapshot" and appears wherever the menu toggle does',
    ctx.created[2] && [ctx.created[2].title, ctx.created[2].contexts], ['Submit snapshot', ctx.created[0].contexts]);
})();

(function menuSubmitPullsWithoutToggling() {
  const answered = loadBackground({
    localConfig: submitConfig({ feedbackMode: 1 }),
    answerTab: () => ({ trigger: 'menu' }),
  });
  answered.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
  eq('menu submit: a submit click sends no toggle, so the table\'s on/off value does not change',
    answered.tabSends.filter((s) => s.msg.topic === 'intent:menuClicked').length, 0);

  for (const [label, answer] of [['a null answer from the per-page cap', null], ['no answer', undefined]]) {
    const ctx = loadBackground({ localConfig: submitConfig({ feedbackMode: 1 }), answerTab: () => answer });
    ctx.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
    eq(`menu submit: ${label} ends the pull in one no capture row, with no remote call`,
      [ctx.consoleCalls.filter((c) => c.level === 'debug').map((c) => c.text), ctx.remoteCalls],
      [['Dynamic Rounding: no capture'], []]);
  }
})();

// --- background.js: the upload to the inbox ---

const INBOX_PATH = /^https:\/\/api\.github\.com\/repos\/owner\/inbox\/contents\/captures\/\d{4}-\d{2}-\d{2}\/\d{6}-[0-9a-f]{8}\.json$/;
const workerRows = (ctx) => ctx.consoleCalls
  .filter((c) => c.level === 'debug' || c.level === 'warn').map((c) => [c.level, c.text]);
const decodedUpload = (call) => JSON.parse(Buffer.from(JSON.parse(call.init.body).content, 'base64').toString('utf8'));

(function uploadWritesOneFileToTheInbox() {
  // Text outside ASCII checks the encoding; no capture holds any today.
  const capture = { shapeVersion: 4, trigger: 'menu', probe: 'é ✓ 漢' };
  const ctx = loadBackground({
    localConfig: submitConfig({ feedbackMode: 1 }),
    answerTab: () => capture,
    remoteAnswer: () => ({ status: 201 }),
  });
  ctx.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
  eq('upload: a menu submit makes one call', ctx.remoteCalls.length, 1);
  if (ctx.remoteCalls.length !== 1) return;
  const call = ctx.remoteCalls[0];
  eq('upload: the call puts one new file under captures/<date>/<time>-<8 hex>.json in the inbox repository',
    [call.init.method, INBOX_PATH.test(call.url)], ['PUT', true]);
  eq('upload: the call carries the token in its Authorization header alone',
    [call.init.headers.Authorization, call.url.includes('TOKEN-SENTINEL-4417'),
      call.init.body.includes('TOKEN-SENTINEL-4417')],
    ['Bearer TOKEN-SENTINEL-4417', false, false]);
  eq('upload: the file holds the capture as JSON, text outside ASCII included',
    decodedUpload(call), capture);
  eq('upload: a created file ends in one debug row holding the capture\'s size',
    workerRows(ctx),
    [['debug', 'Dynamic Rounding: capture uploaded · chars: ' + JSON.stringify(capture).length.toLocaleString('en-US')]]);
  eq('upload: the token appears in no tab message and no log row',
    JSON.stringify([ctx.tabSends, ctx.consoleCalls]).includes('TOKEN-SENTINEL-4417'), false);
  eq('upload: the call stops at a time limit below the 30 seconds Chrome gives a service worker\'s fetch',
    [call.init.signal instanceof AbortSignal, ctx.uploadTimeLimits.length, ctx.uploadTimeLimits.every((ms) => ms > 0 && ms < 30000)],
    [true, 1, true]);
  ctx.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
  eq('upload: two submits in one second write two different files',
    ctx.remoteCalls.length === 2 && ctx.remoteCalls[0].url !== ctx.remoteCalls[1].url, true);

  const fault = loadBackground({
    localConfig: submitConfig({ feedbackMode: 2 }),
    answerTab: () => capture,
    remoteAnswer: () => ({ status: 201 }),
  });
  fault.listeners.message({ topic: 'state:placementFault', code: 'covered', place: 0 },
    { tab: { id: WORKER_HARNESS_TAB } }, () => {});
  eq('upload: a placement fault at feedback mode 2 makes one call to the inbox',
    fault.remoteCalls.map((c) => INBOX_PATH.test(c.url)), [true]);
})();

(function uploadFailureWritesOneWarnRowAndNoRetry() {
  const CASES = [
    ['a 401 answer', () => ({ status: 401 }), 'Dynamic Rounding: upload failed · status: 401'],
    ['a 404 answer', () => ({ status: 404 }), 'Dynamic Rounding: upload failed · status: 404'],
    ['a 422 answer', () => ({ status: 422 }), 'Dynamic Rounding: upload failed · status: 422'],
    ['a failed call', () => new TypeError('failed'), 'Dynamic Rounding: error · step: upload · error: TypeError'],
    ['a call past the time limit', () => Object.assign(new Error('timeout'), { name: 'TimeoutError' }),
      'Dynamic Rounding: error · step: upload · error: TimeoutError'],
  ];
  for (const [label, remoteAnswer, row] of CASES) {
    const ctx = loadBackground({
      localConfig: submitConfig({ feedbackMode: 1 }), answerTab: () => ({ trigger: 'menu' }), remoteAnswer,
    });
    ctx.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
    eq(`upload: ${label} makes one call and writes one warn row`,
      [ctx.remoteCalls.length, workerRows(ctx)], [1, [['warn', row]]]);
  }
})();

(function uploadWithNoInboxSendsNothing() {
  const CASES = [
    ['no inbox repository', { inboxRepo: undefined }],
    ['an inbox repository with a path in it', { inboxRepo: 'owner/inbox/../other' }],
    ['an inbox repository with no owner', { inboxRepo: 'inbox' }],
    ['an inbox repository named ..', { inboxRepo: 'owner/..' }],
    ['an inbox repository named .', { inboxRepo: 'owner/.' }],
    ['no inbox token', { inboxToken: undefined }],
    ['an empty inbox token', { inboxToken: '' }],
  ];
  for (const [label, fields] of CASES) {
    const ctx = loadBackground({
      localConfig: submitConfig(Object.assign({ feedbackMode: 1 }, fields)),
      answerTab: () => ({ trigger: 'menu' }),
      remoteAnswer: () => ({ status: 201 }),
    });
    ctx.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
    eq(`upload: with ${label}, the worker requests nothing from the tab, makes no call, and writes one upload skipped row`,
      [ctx.tabSends, ctx.remoteCalls, workerRows(ctx)],
      [[], [], [['warn', 'Dynamic Rounding: upload skipped · reason: no-inbox']]]);
  }
})();

// --- background.js: the sidebar's two requests ---

const FROM_TAB_SENDER = { tab: { id: WORKER_HARNESS_TAB } };
// The tab a sidebar submit holds, apart from the worker harness's own tab.
const SIDEBAR_SUBMIT_TAB = 31;
const SIDEBAR_SUBMIT = {
  topic: 'request:submitCapture', tabId: SIDEBAR_SUBMIT_TAB, mark: 'looks-wrong', remarks: 'It rounds 4.2M to 4M.', screenshot: null,
};

(function submitsOnFollowsTheFeedbackMode() {
  const CASES = [
    ['no local configuration file', null, false],
    ['feedback mode 0', submitConfig({ feedbackMode: 0 }), false],
    ['feedback mode 1', submitConfig({ feedbackMode: 1 }), true],
    ['feedback mode 2', submitConfig({ feedbackMode: 2 }), true],
    ['feedback mode 3', submitConfig({ feedbackMode: 3 }), false],
  ];
  for (const [label, localConfig, on] of CASES) {
    eq(`submits on: with ${label}, the worker answers the sidebar ${on}`,
      loadBackground({ localConfig }).askFromSidebar({ topic: 'request:submitsOn' }), on);
  }
  eq('submits on: at feedback mode 1, the worker answers a tab false',
    loadBackground({ localConfig: submitConfig({ feedbackMode: 1 }) })
      .askFromSidebar({ topic: 'request:submitsOn' }, FROM_TAB_SENDER), false);
})();

(function sidebarSubmitPullsAndUploads() {
  const ctx = loadBackground({
    localConfig: submitConfig({ feedbackMode: 1 }),
    answerTab: () => ({ trigger: 'sidebar' }),
    remoteAnswer: () => ({ status: 201 }),
  });
  eq('sidebar submit: a submit whose file the inbox creates answers "uploaded"',
    ctx.askFromSidebar(SIDEBAR_SUBMIT), 'uploaded');
  eq('sidebar submit: the worker requests a capture from the tab the submit holds, with the trigger sidebar, the version, the mark, and the remarks',
    ctx.tabSends.map((s) => [s.tabId, s.msg]),
    [[SIDEBAR_SUBMIT_TAB, { topic: 'request:capture', version: '1.2.3', trigger: 'sidebar',
      mark: 'looks-wrong', remarks: 'It rounds 4.2M to 4M.', screenshot: undefined }]]);
  eq('sidebar submit: the worker writes one file to the inbox', ctx.remoteCalls.map((c) => INBOX_PATH.test(c.url)), [true]);

  const CASES = [
    ['at feedback mode 0', { localConfig: submitConfig({ feedbackMode: 0 }) }, SIDEBAR_SUBMIT, {}, 'off', 0, 0],
    ['with no local configuration file', { localConfig: null }, SIDEBAR_SUBMIT, {}, 'off', 0, 0],
    ['with no inbox token', { localConfig: submitConfig({ feedbackMode: 1, inboxToken: '' }) }, SIDEBAR_SUBMIT, {}, 'no-inbox', 0, 0],
    ['when the tab answers null', { answerTab: () => null }, SIDEBAR_SUBMIT, {}, 'no-capture', 1, 0],
    ['when no tab answers', {}, SIDEBAR_SUBMIT, {}, 'no-capture', 1, 0],
    ['when the inbox answers 401', { answerTab: () => ({}), remoteAnswer: () => ({ status: 401 }) }, SIDEBAR_SUBMIT, {}, 'failed', 1, 1],
    ['when the call to the inbox fails', { answerTab: () => ({}) }, SIDEBAR_SUBMIT, {}, 'failed', 1, 1],
    ['from a tab', { answerTab: () => ({}), remoteAnswer: () => ({ status: 201 }) }, SIDEBAR_SUBMIT, FROM_TAB_SENDER, 'no-capture', 0, 0],
    ['that holds no tab', { answerTab: () => ({}), remoteAnswer: () => ({ status: 201 }) },
      Object.assign({}, SIDEBAR_SUBMIT, { tabId: null }), {}, 'no-capture', 0, 0],
  ];
  for (const [label, options, submit, sender, outcome, tabSends, remoteCalls] of CASES) {
    const worker = loadBackground(Object.assign({ localConfig: submitConfig({ feedbackMode: 1 }) }, options));
    eq(`sidebar submit: a submit ${label} answers "${outcome}", after ${tabSends} tab requests and ${remoteCalls} calls to the inbox`,
      [worker.askFromSidebar(submit, sender), worker.tabSends.length, worker.remoteCalls.length],
      [outcome, tabSends, remoteCalls]);
  }
})();

(function sidebarSubmitWithAScreenshotWritesASecondFile() {
  const record = { taken: true, format: 'jpeg', chars: CAPTURE_SHOT_DATA_URL.length };
  const withShot = (dataUrl) => Object.assign({}, SIDEBAR_SUBMIT, { screenshot: { dataUrl, record } });
  const stemOf = (call) => call.url.replace(/\.[a-z]+$/, '');
  const extensionOf = (call) => call.url.slice(call.url.lastIndexOf('.'));

  const ctx = loadBackground({
    localConfig: submitConfig({ feedbackMode: 1 }), answerTab: () => ({}), remoteAnswer: () => ({ status: 201 }),
  });
  eq('sidebar screenshot: a submit with a JPEG image whose two files the inbox creates answers "uploaded"',
    ctx.askFromSidebar(withShot(CAPTURE_SHOT_DATA_URL)), 'uploaded');
  eq('sidebar screenshot: the request to the tab holds the record of the take and no image',
    ctx.tabSends.map((s) => s.msg.screenshot), [record]);
  eq('sidebar screenshot: the worker writes the capture, then the image beside it under the same name',
    [ctx.remoteCalls.map(extensionOf), ctx.remoteCalls.length === 2 && stemOf(ctx.remoteCalls[0]) === stemOf(ctx.remoteCalls[1]),
      INBOX_PATH.test(ctx.remoteCalls[0].url)],
    [['.json', '.jpg'], true, true]);
  eq('sidebar screenshot: the two calls share one time limit',
    [ctx.uploadTimeLimits.length, ctx.remoteCalls.every((call) => call.init.signal === ctx.remoteCalls[0].init.signal)],
    [1, true]);
  eq('sidebar screenshot: the image file holds the Base64 text of the data URL',
    ctx.remoteCalls[1] && JSON.parse(ctx.remoteCalls[1].init.body).content, 'QUJDREVGRw==');
  eq('sidebar screenshot: each created file ends in one debug row holding its size',
    workerRows(ctx),
    [['debug', 'Dynamic Rounding: capture uploaded · chars: 2'],
     ['debug', 'Dynamic Rounding: screenshot uploaded · chars: 12']]);

  const CASES = [
    ['an image the inbox answers 500 for', CAPTURE_SHOT_DATA_URL, (url) => ({ status: url.endsWith('.jpg') ? 500 : 201 }), 'failed', ['.json', '.jpg']],
    ['a capture the inbox answers 500 for', CAPTURE_SHOT_DATA_URL, () => ({ status: 500 }), 'failed', ['.json']],
    ['a data URL of another image type', 'data:image/png;base64,QUJD', () => ({ status: 201 }), 'uploaded', ['.json']],
    ['a data URL with text after the image', CAPTURE_SHOT_DATA_URL + '\nZebra', () => ({ status: 201 }), 'uploaded', ['.json']],
    ['an image that is not text', 42, () => ({ status: 201 }), 'uploaded', ['.json']],
  ];
  for (const [label, dataUrl, remoteAnswer, outcome, files] of CASES) {
    const worker = loadBackground({ localConfig: submitConfig({ feedbackMode: 1 }), answerTab: () => ({}), remoteAnswer });
    eq(`sidebar screenshot: a submit with ${label} answers "${outcome}" and calls the inbox for ${files.join(' and ')}`,
      [worker.askFromSidebar(withShot(dataUrl)), worker.remoteCalls.map(extensionOf)],
      [outcome, files]);
  }
})();

// The comment beside the frame check in background.js holds the reason and
// Chrome's wording.
(function menuSubmitFromAnEmbeddedFrameSendsNothing() {
  const CASES = [
    ['no frameId', {}, true],
    ['a frameId of 0', { frameId: 0 }, true],
    ['a frameId of 3', { frameId: 3 }, false],
  ];
  for (const [label, frame, pulls] of CASES) {
    const ctx = loadBackground({ localConfig: submitConfig({ feedbackMode: 1 }) });
    ctx.listeners.menuClicked(Object.assign({}, SUBMIT_CLICK, frame), { id: WORKER_HARNESS_TAB });
    eq(`menu submit: a submit click with ${label} ${pulls ? 'requests a capture' : 'sends nothing and writes one submit dropped row'}`,
      [ctx.tabSends.map((s) => s.msg.topic),
        workerRows(ctx).filter(([, text]) => text.includes('submit dropped'))],
      pulls ? [['request:capture'], []]
        : [[], [['debug', 'Dynamic Rounding: submit dropped · reason: embedded-frame']]]);
  }
})();

// The guard comment on the local configuration file's constant in background.js
// holds the reason.
(function localConfigurationFileStaysPrivate() {
  const listed = (manifest.web_accessible_resources || [])
    .flatMap((entry) => entry.resources || []);
  eq('local configuration file: the manifest lists no web-accessible file that covers it',
    listed.filter((pattern) => pattern === 'config.local.json' || pattern.includes('*')), []);
  const gitignore = fs.readFileSync(path.join(__dirname, '..', '.gitignore'), 'utf8');
  eq('local configuration file: git ignores it',
    gitignore.split('\n').includes('chrome-extension/config.local.json'), true);
})();

// --- lib/dr-capture: the redacted seed is built by a bounded walk and copies no page string ---

// The seed's nodes as a fake page, each element a div or the tag the seed
// holds: the way a person rebuilds a regression fixture from a capture.
function rebuildSeed(nodes, kind) {
  const built = nodes.map((node) => {
    if (!('tag' in node)) return rwText(node.text.text);
    const attrs = {};
    if ('role' in node) attrs.role = node.role;
    if ('scope' in node) attrs.scope = node.scope;
    if ('colspan' in node) attrs.colspan = String(node.colspan);
    if ('rowspan' in node) attrs.rowspan = String(node.rowspan);
    if ('ariaColspan' in node) attrs['aria-colspan'] = String(node.ariaColspan);
    if ('ariaRowspan' in node) attrs['aria-rowspan'] = String(node.ariaRowspan);
    const el = rwEl(node.tag === 'other' ? 'div' : node.tag, attrs, []);
    for (const name of node.classes) el.classList.add(name);
    if (kind === 'native') {
      el.colSpan = 'colspan' in node ? node.colspan : 1;
      el.rowSpan = 'rowspan' in node ? node.rowspan : 1;
    }
    return el;
  });
  built.forEach((el, i) => {
    if ('parent' in nodes[i]) {
      const parent = built[nodes[i].parent];
      parent.childNodes.push(el);
      el.parentNode = parent;
      el.parentElement = parent;
    }
  });
  return built[0];
}

(function redactedSeedCopiesNoPageString() {
  const MARKER = 'zebra9';
  const comment = { nodeType: 8, nodeValue: MARKER, childNodes: null };
  const inner = rwEl(MARKER + '-item', {
    role: MARKER, scope: MARKER, colspan: MARKER, 'aria-rowspan': MARKER, title: MARKER, id: MARKER,
    'data-x': MARKER, class: MARKER,
  }, [rwText(MARKER), comment]);
  inner.classList.add(MARKER + '-class');
  inner.classList.add(SIMPLIFIED_CLASS);
  const root = rwEl('table', { 'aria-label': MARKER }, [inner]);
  const { nodes, cut } = readSeedNodes(root);
  const redacted = redactCapture(redactionFixtureState(), { elementChain: null, elementChainCut: null, seed: { nodes, cut } });
  const json = JSON.stringify(redacted.seed);
  eq('redacted seed: a marker string in a text, an attribute value, a class name, a tag name, and a comment appears nowhere in the seed',
    json.toLowerCase().includes(MARKER), false);
  eq('redacted seed: the seed keeps the extension\'s marker class and the placeholder tag, and the text as redacted text',
    redacted.seed.map((node) => [node.tag, node.classes, node.text && node.text.text]),
    [['table', [], null], ['other', [SIMPLIFIED_CLASS], null], [null, null, 'aaaaa9']]);
})();

(function redactedSeedReadsNoDigitsOfThePagesChoice() {
  const cell = rwEl('td', { colspan: '72101108108111', rowspan: '70000', 'aria-colspan': '2', 'aria-rowspan': '0' }, []);
  const read = readSeedNodes(cell).nodes[0];
  eq('redacted seed: a span outside the HTML limits reads as null and a span inside them stays',
    [read.colspan, read.rowspan, read.ariaColspan, read.ariaRowspan], [null, null, 2, 0]);
  eq('redacted seed: a class name the extension does not write or read is null in the shape',
    redactByShape('class', 'page-chosen'), null);
})();

(function redactedSeedStopsAtItsCaps() {
  const build = (count) => rwEl('div', {}, Array.from({ length: count }, () => rwEl('span', {}, [])));
  const atCap = readSeedNodes(build(REDACTED_SEED_ELEMENT_CAP - 1));
  eq('redacted seed: a walk over exactly the element cap holds every element',
    [atCap.nodes.length, atCap.cut], [REDACTED_SEED_ELEMENT_CAP, null]);
  eq('redacted seed: a walk over more than the element cap holds no nodes and records element-cap',
    readSeedNodes(build(REDACTED_SEED_ELEMENT_CAP)), { nodes: null, cut: 'element-cap' });
  const texts = rwEl('div', {}, Array.from({ length: REDACTED_SEED_TEXT_CAP + 1 }, () => rwText('x')));
  eq('redacted seed: a walk over more than the text piece cap holds no nodes and records text-cap',
    readSeedNodes(texts), { nodes: null, cut: 'text-cap' });
  const redacted = redactCapture(redactionFixtureState(), {
    elementChain: null, elementChainCut: null, seed: { nodes: null, cut: 'element-cap' },
  });
  eq('redacted seed: a seed past the element cap is null in the capture with its reason',
    [redacted.seed, redacted.seedCut], [null, 'element-cap']);
})();

(function redactedSeedDropsBeforeTheCells() {
  // A seed at the element cap, two text pieces to an element, each past the
  // redacted text's limit.
  const big = rwEl('div', {}, Array.from({ length: REDACTED_SEED_ELEMENT_CAP - 1 }, () =>
    rwEl('p', {}, [rwText('x'.repeat(200)), rwText('x'.repeat(200))])));
  const seed = readSeedNodes(big);
  const redacted = redactCapture(redactionFixtureState(), { elementChain: null, elementChainCut: null, seed });
  eq('redacted seed: a capture past the character cap drops its seed, keeps its cells, and records the absence',
    [redacted.seed, redacted.seedCut, redacted.subject.cells.length > 0, redacted.subject.cellsCut,
      JSON.stringify(redacted).length <= CAPTURE_CHAR_CAP],
    [null, 'char-cap', true, null, true]);
})();

(function redactedSeedLeavesOutAFieldWithNoValue() {
  const cell = rwEl('td', {}, [rwText('Zebra 4,236')]);
  const redacted = redactCapture(redactionFixtureState(), {
    elementChain: null, elementChainCut: null, seed: readSeedNodes(cell),
  });
  eq('redacted seed: an element node with no role, span, or scope and a text node each hold only the fields that have a value',
    redacted.seed.map((node) => Object.keys(node)),
    [['tag', 'ariaHidden', 'hidden', 'classes'], ['parent', 'text']]);
})();

(function captureOutsideTheSeedWritesNullForAnAbsence() {
  const redacted = redactCapture(redactionFixtureState(), {
    elementChain: [{ tag: 'div', childCount: 1 }], elementChainCut: false, seed: null,
  });
  const nullFields = (record) => Object.keys(record).filter((name) => record[name] === null);
  eq('capture: a field outside the redacted seed with no value holds null, in the capture and in a record inside it',
    [nullFields(redacted), nullFields(redacted.elementChain[0])],
    [['version', 'trigger', 'mark', 'remarks', 'screenshot', 'seed', 'seedCut'], ['role', 'display', 'box']]);
})();

(function redactedSeedOfAThousandCellTable() {
  // Prices from $4,236,100 to $4,335,190: a cell text a price table shows.
  const rows = Array.from({ length: 100 }, (_, r) =>
    Array.from({ length: 10 }, (_, c) => '$4,' + (236 + r) + ',' + (100 + c * 10)));
  withRightClickSandbox((ctx) => {
    const built = rwBuildTable('native', rows);
    ctx.contextmenuHandler({ target: built.cell(0, 0) });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('redacted seed: a capture of a native table of 100 rows of 10 cells holds its seed with every cell\'s element',
      answer && [answer.seedCut, Array.isArray(answer.seed) && answer.seed.filter((node) => node.tag === 'td').length,
        answer.subject.cellsCut],
      [null, 1000, null]);
  });
})();

(function redactedSeedRebuildsTheSameTable() {
  const rows = [['Tami', '4,236,000'], ['Ravi', '81,200']];
  const shapeOf = (answer) => answer && answer.subject && [answer.subject.kind, answer.subject.rowCount, answer.subject.columnCount];
  for (const kind of ['native', 'grid']) {
    let seed = null;
    let original = null;
    withRightClickSandbox((ctx) => {
      const built = rwBuildTable(kind, rows, { header: ['Name', 'Sales'] });
      ctx.contextmenuHandler({ target: built.cell(1, 1) });
      const answer = ctx.ask({ topic: 'request:capture' });
      seed = answer.seed;
      original = shapeOf(answer);
    });
    let rebuilt = null;
    withRightClickSandbox((ctx) => {
      const root = rebuildSeed(seed, kind);
      const cell = rwTextNodesOf(root).filter((node) => node.nodeValue === '81,200')[0].parentNode;
      ctx.contextmenuHandler({ target: cell });
      rebuilt = shapeOf(ctx.ask({ topic: 'request:capture' }));
    });
    eq(`redacted seed: a seed built from a registered ${kind} table registers as the same kind with the same row and column counts`,
      rebuilt, original);
  }
})();

(function redactedSeedSubjectForASpotWithNoRegisteredTable() {
  withRightClickSandbox((ctx) => {
    const word = rwEl('span', {}, [rwText('Zebra')]);
    const row = rwEl('div', { role: 'row' }, [word]);
    const grid = rwEl('div', { role: 'grid', class: 'page-chosen' }, [row]);
    grid.parentNode = global.document.body;
    grid.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('redacted seed: a right-click inside a grid that is no registered table gives a seed rooted at that grid',
      answer && [answer.subject, answer.seed.map((node) => [node.tag, node.role, node.parent])],
      [null, [['div', 'grid', null], ['div', 'row', 0], ['span', null, 1], [null, null, 2]]]);
  });
  withRightClickSandbox((ctx) => {
    const word = rwEl('span', {}, [rwText('Zebra')]);
    const section = rwEl('section', {}, [word]);
    section.parentNode = global.document.body;
    section.parentElement = global.document.body;
    ctx.contextmenuHandler({ target: word });
    const answer = ctx.ask({ topic: 'request:capture' });
    eq('redacted seed: a right-click with no table above it gives a null seed',
      answer && [answer.seed, answer.seedCut], [null, null]);
  });
})();

// --- Placement faults: the worker pulls at feedback mode 2 alone, and the
// responder names the faulted table ---

(function placementFaultPullsAtFeedbackModeTwoAlone() {
  const FAULT = { topic: 'state:placementFault', code: 'covered', place: 2 };
  const CASES = [
    ['no local configuration file', null, false],
    ['feedback mode 0', submitConfig({ feedbackMode: 0 }), false],
    ['feedback mode 1', submitConfig({ feedbackMode: 1 }), false],
    ['feedback mode 2', submitConfig({ feedbackMode: 2 }), true],
  ];
  for (const [label, localConfig, pulls] of CASES) {
    const ctx = loadBackground({ localConfig });
    ctx.listeners.message(FAULT, FROM_TAB_SENDER, () => {});
    eq(`placement fault: with ${label}, a fault ${pulls ? 'requests a capture holding the place, and the code as its trigger' : 'starts no request'}`,
      ctx.tabSends.map((s) => [s.tabId, s.msg]),
      pulls ? [[WORKER_HARNESS_TAB, { topic: 'request:capture', version: '1.2.3', trigger: 'covered', place: 2 }]] : []);
  }
  const noTab = loadBackground({ localConfig: submitConfig({ feedbackMode: 2 }) });
  noTab.listeners.message(FAULT, {}, () => {});
  eq('placement fault: a fault from no tab starts no request', noTab.tabSends, []);
  const menu = loadBackground({ localConfig: submitConfig({ feedbackMode: 2 }) });
  menu.listeners.menuClicked(SUBMIT_CLICK, { id: WORKER_HARNESS_TAB });
  eq('placement fault: a menu submit\'s request holds the version and the trigger menu, and no place',
    menu.tabSends.map((s) => s.msg), [{ topic: 'request:capture', version: '1.2.3', trigger: 'menu' }]);
})();

(function captureNamesTheFaultedTableAndTheTrigger() {
  for (const kind of ['native', 'grid']) {
    withRightClickSandbox((ctx) => {
      const clicked = rwBuildTable(kind, [['Tami', '4,236,000']], { header: ['Name', 'Sales'] });
      const faulted = rwBuildTable(kind, [['Ravi', '81,200'], ['Ana', '9,100'], ['Li', '700']]);
      ctx.contextmenuHandler({ target: clicked.cell(0, 1) });
      ctx.contextmenuHandler({ target: faulted.cell(0, 1) });
      ctx.contextmenuHandler({ target: clicked.cell(0, 1) });
      const place = ctx.model.getRegisteredTables().indexOf(faulted.table);
      const placed = ctx.ask({ topic: 'request:capture', place, trigger: 'covered' });
      const menu = ctx.ask({ topic: 'request:capture', trigger: 'menu' });
      eq(`placement fault: on a ${kind === 'grid' ? 'grid' : 'native table'}, the capture's subject is the faulted table and its trigger is the code, and a menu request's subject is the table under the last right-click with the trigger menu`,
        [placed.subject.rowCount, placed.trigger, menu.subject.rowCount, menu.trigger],
        [3, 'covered', 2, 'menu']);
    });
  }
})();

// --- lib/dr-capture: the ladder reads a redacted text as it reads the original ---
//
// A rounding fault is rebuilt from a capture, so the classification
// ladder must give a cell's redacted text the classification it gave the
// original. The corpus is every text with a digit in the case tables of the
// ladder tests and the number tests, so a shape those tests gain is checked
// here with no edit. A text past the redacted text limit is cut, and a
// redacted text of another length holds a letter outside the basic plane;
// both stand outside the comparison.
(function ladderReadsRedactedTextAsTheOriginal() {
  const literals = new Set();
  for (const piece of ['ladder-tests.js', 'number-tests.js']) {
    const src = fs.readFileSync(path.join(__dirname, 'tests', piece), 'utf8');
    // Each quoted literal, read as the suite reads it. A template literal is
    // left out: its substitutions hold no value outside their own scope.
    for (const match of src.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g)) {
      const text = new Function('return ' + match[0])();
      if (/\d/.test(text) && text.length <= REDACTED_TEXT_LIMIT) literals.add(text);
    }
  }
  const SWITCHES = [
    ['every switch on', { simplifyMixedCurrency: true, simplifyMixedPercent: true }],
    ['currencies and percentages off', { simplifyMixedCurrency: false, simplifyMixedPercent: false }],
  ];
  eq('redacted text agreement: the corpus holds at least 1,600 texts with a digit', literals.size >= 1600, true);
  for (const [label, switches] of SWITCHES) {
    const opts = Object.assign({}, LADDER_OPTS, { simplifyTimes: true }, switches);
    const differing = [];
    for (const text of literals) {
      const redacted = redactedText(text).text;
      if (redacted.length !== text.length) continue;
      if (JSON.stringify(classifyAt(text, opts)) !== JSON.stringify(classifyAt(redacted, opts))) differing.push([text, redacted]);
    }
    eq(`redacted text agreement: with ${label}, the ladder gives every redacted text its original's classification`,
      differing, []);
  }
})();
