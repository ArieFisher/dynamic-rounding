// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// Number reading, rounding, dates and times, and identifier shapes (the core folder's number files).

// --- Each number in a text yields its digits, value, and index ---

(function extractNumbersInText_matches() {
  const cases = [
    ['"₹615.71–623.33 crore" yields 615.71 and 623.33', '₹615.71–623.33 crore', [
      { numStr: '615.71', num: 615.71, index: 1 },
      { numStr: '623.33', num: 623.33, index: 8 },
    ]],
    ['"between 1,200 and 3,400 units" yields 1,200 and 3,400', 'between 1,200 and 3,400 units', [
      { numStr: '1,200', num: 1200, index: 8 },
      { numStr: '3,400', num: 3400, index: 18 },
    ]],
    ['"286k" yields one number', '286k', [{ numStr: '286', num: 286, index: 0 }]],
    ['text with no digits yields no numbers', 'N/A', []],
    ['"grew from 10 to 200 in 3,000 days" yields 10, 200, and 3,000', 'grew from 10 to 200 in 3,000 days', [
      { numStr: '10', num: 10, index: 10 },
      { numStr: '200', num: 200, index: 16 },
      { numStr: '3,000', num: 3000, index: 23 },
    ]],
    ['"avg 4.5, peak 9" yields 4.5 at 4 and 9 at 14', 'avg 4.5, peak 9', [
      { numStr: '4.5', num: 4.5, index: 4 },
      { numStr: '9', num: 9, index: 14 },
    ]],
    ['"a 100 b 200 c" yields each number\'s index', 'a 100 b 200 c', [
      { numStr: '100', num: 100, index: 2 },
      { numStr: '200', num: 200, index: 8 },
    ]],
    ['"range 0 to 500" yields 0 at 6 and 500 at 11', 'range 0 to 500', [
      { numStr: '0', num: 0, index: 6 },
      { numStr: '500', num: 500, index: 11 },
    ]],
  ];
  for (const [name, text, expected] of cases) {
    eq('extractNumbersInText: ' + name, extractNumbersInText(text), expected);
  }
})();

// --- Digits right after a letter yield no number, except after a currency word ---
// NUMBER_IN_TEXT_PATTERN (numbers-in-text.js) holds the reason.

(function extractNumbersInText_digitsRightAfterALetter() {
  const cases = [
    ['application number "XR47182913MKB07" yields no numbers', 'XR47182913MKB07'],
    ['zero-padded code "MKB07" yields no numbers', 'MKB07'],
    ['label "Q3" yields no numbers', 'Q3'],
    ['"abc1,200" yields no numbers', 'abc1,200'],
    ['accented letter "Ä12345" yields no numbers', 'Ä12345'],
    ['accent as its own character "É12345" yields no numbers', 'É12345'.normalize('NFD')],
    ['Devanagari vowel sign "की12345" yields no numbers', 'की12345'],
    ['Chinese "約12,345" yields no numbers', '約12,345'],
    ['minus sign after a letter "é-12345" yields a positive number', 'é-12345', ['12345']],
    ['emoji "⬆️12345" yields its number', '⬆️12345', ['12345']],
    ['emoji "ℹ️12345" yields its number', 'ℹ️12345', ['12345']],
    ['spaced run after a Chinese character "約1 234 567" yields no numbers', '約1 234 567'],
    ['spaced run after an accent as its own character "é1 034 567" yields no numbers', 'é1 034 567'.normalize('NFD')],
    ['spaced run after a letter from A to Z "A1 034 567" yields no numbers', 'A1 034 567'],
    ['spaced run after a letter currency sign inside text "Cost R1 234 567 net" yields no numbers', 'Cost R1 234 567 net'],
    ['currency word "Kč12,345" yields its number', 'Kč12,345', ['12,345']],
    ['currency word with its accent as its own character "Kč12,345" yields its number', 'Kč12,345'.normalize('NFD'), ['12,345']],
    ['currency word in upper case "KČ12,345" yields its number', 'KČ12,345', ['12,345']],
    ['currency word with a capital first letter "Руб12,345" yields its number', 'Руб12,345', ['12,345']],
    ['currency word with a dot "د.إ12,345" yields its number', 'د.إ12,345', ['12,345']],
    ['currency word before a spaced run "Kč1 234 567" yields one number', 'Kč1 234 567', ['1 234 567']],
    ['currency word ending in a vowel sign "रु12,345" yields its number', 'रु12,345', ['12,345']],
    ['longer word that ends in a currency word "公元2024" yields no numbers', '公元2024'],
    ['label "Q3" before a number "Q3 234 units" yields that number', 'Q3 234 units', ['234']],
  ];
  for (const [name, text, expected = []] of cases) {
    eq('extractNumbersInText: ' + name, numStrs(text), expected);
  }
})();

// --- A space-grouped number of three or more groups right after a joining character stays as written ---

(function joinedRuns_stayAsWritten() {
  const cases = [
    ['order_1 234 567', 'order_1 234 567'],
    ['@1 234 567', '@1 234 567'],
    ['v.1 234 567', 'v.1 234 567'],
    ['x,1 234 567', 'x,1 234 567'],
    ['order_1 234 567 890', 'order_1 234 567 890'],
    ['order_1 234 567.50', 'order_1 234 567.50'],
    ['order_1 234 567,89', 'order_1 234 567,89'],
    ['_1 234 567_', '_1 234 567_'],
    ['order_1\u00a0234\u00a0567', 'order_1\u00a0234\u00a0567'],
    ['order_1 234 567 and 98,765', 'order_1 234 567 and 100,000'],
    ['order_12 345', 'order_12 350'],
    ['ref 12, 1 234 567', 'ref 10, 1,000,000'],
    ['Kč1 234 567', 'Kč1,000,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`joined run: ${JSON.stringify(text)} becomes ${JSON.stringify(expected)}`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- A hyphen after a digit is a separator, not a minus sign ---

(function extractNumbersInText_hyphenAfterDigit() {
  const cases = [
    ['phone number yields two positive numbers', '555-1234', ['555', '1234']],
    ['ZIP+4 yields two positive numbers', '12345-6789', ['12345', '6789']],
    ['hyphen range yields two positive numbers', '10-20', ['10', '20']],
    ['hyphen range with a currency sign yields two positive numbers', '₹1,968-2,054 crore', ['1,968', '2,054']],
    ['year-month yields two positive numbers', '2022-04', ['2022', '04']],
  ];
  for (const [name, text, expected] of cases) {
    eq('extractNumbersInText: ' + name, numStrs(text), expected);
  }
})();

// --- Negatives and plain amounts yield their numbers ---

(function extractNumbersInText_negativesAndAmounts() {
  const cases = [
    ['negative after whitespace keeps its minus sign', 'down -1,200 units', ['-1,200']],
    ['leading negative keeps its minus sign', '-5.2% change', ['-5.2']],
    ['currency-prefixed amount yields its digits', '$48,090.00', ['48,090.00']],
    ['caret exponent notation yields two numbers', '10^12', ['10', '12']],
  ];
  for (const [name, text, expected] of cases) {
    eq('extractNumbersInText: ' + name, numStrs(text), expected);
  }
})();

// --- The number reader: plain, grouped, signed and bracketed text, and texts with no digits ---
(function plainText_numberReader() {
  const rows = [
    ['286', 286], ['8,584,629', 8584629], ['$1,234.56', 1234.56],
    ['(500)', -500], ['(1,234)', -1234],
    ['286k', null], ['N/A', null], ['', null], ['   ', null], ['$', null], ['€', null],
    [' $ ', null],
    // A format mark between the first digit and the last gives no number,
    // across a line break too, and a base prefix gives none beside a letter
    // sign.
    ['1 234 567', 1234567], ['1  234', 1234], ['$ 1,234', 1234], ['(12.3%)', -12.3], ['1.2E+05', 120000],
    ['1 E5', null], ['1.2 E+05', null], ['1.2E +05', null], ['1E$5', null], ['1$5', null], ['5%3', null],
    ['$5\n$6', null], ['12%\n3', null],
    ['0x1E5', null], ['kr0x1E5', null], ['R0x10', null], ['0x10kr', null], ['R0B11', null], ['0o17', null],
    ['0', 0], ['0.5', 0.5], ['1e5', 100000], ['0E07', 0],
  ];
  for (const [text, expected] of rows) {
    eq('number reader: ' + JSON.stringify(text) + ' reads as ' + (expected === null ? 'no number' : expected),
      toNumber(text), expected);
  }
})();

// --- End-to-end magnitude + rounding parity with example table ---
// 8,584,629           -> 8,500,000
// 286                 -> 300
// 8,584,629 USD       -> 8,500,000 USD
// 286k                -> 300k

(function endToEnd() {
  const cells = ['8,584,629', '286', '8,584,629 USD', '286k'];
  const infos = cells.map(text => {
    const num = toNumber(text);
    if (num !== null) return { kind: 'pure', num, text };
    const ex = extractNumbersInText(text)[0];
    if (ex) return { kind: 'extracted', num: ex.num, numStr: ex.numStr, index: ex.index, text };
    return { kind: 'skip', num: null, text };
  });

  const dataset = [infos.map(i => i.num)];
  const maxMag = findMaxMagnitude(dataset);
  eq('end to end: the max magnitude of "8,584,629", "286", "8,584,629 USD" and "286k" is 6', maxMag, 6);

  const out = infos.map(info => {
    if (info.kind === 'skip') return info.text;
    const rounded = roundValueSetAware(info.num, maxMag, -0.5, -0.5, 1);
    if (rounded === info.num) return info.text;
    if (info.kind === 'pure') return writePureCell(rounded, info.text);
    const num = formatNumber(rounded, info.numStr);
    return info.text.substring(0, info.index) + num + info.text.substring(info.index + info.numStr.length);
  });

  eq('end to end: "8,584,629", "286", "8,584,629 USD" and "286k" round to "8,500,000", "300", "8,500,000 USD" and "300k"', out,
    ['8,500,000', '300', '8,500,000 USD', '300k']);
})();

// --- Range cell: every number in the cell must round ---
(function rangeCell() {
  const text = '₹615.71–623.33 crore';
  const out = roundEveryNumberInText(text);

  eq('range cell: both numbers in "₹615.71–623.33 crore" round',
    out, '₹600–600 crore');
})();

// --- A comma that ends a number is punctuation, not a group mark ---
// The match string ends in a digit. DIGIT_RUN_PATTERN (numbers-in-text.js)
// holds the reason.
eq('extractNumbersInText: comma after a number is left out of the match',
  extractNumbersInText('See ref 12, total 9,850'),
  [
    { numStr: '12', num: 12, index: 8 },
    { numStr: '9,850', num: 9850, index: 18 }
  ]);

eq('extractNumbersInText: a list of grouped numbers keeps each number\'s own group marks',
  extractNumbersInText('1,200, 3,400, and 5,600').map(m => m.numStr),
  ['1,200', '3,400', '5,600']);

// --- Range cell with mixed magnitudes ---
(function rangeMixedMagnitudes() {
  const text = '50–5,000 range';
  const out = roundEveryNumberInText(text);

  // maxMag = 3 (from 5000). 50 is magnitude 1, far from top -> uses offset_other (=top, both -0.5),
  // so 50 rounds toward step = 10^1 * 0.5 = 5 -> 50.
  // 5000 stays as 5,000.
  eq('range cell: low end keeps its precision when far below top magnitude',
    out, '50–5,000 range');
})();

// --- Two numbers in one text, one longer once rounded, both round in place ---
(function spliceSafety() {
  // 9,876 rounds to 10,000, one character longer.
  const text = '9,876 then 1,234';
  const out = roundEveryNumberInText(text);

  // Both magnitude 3. step = 500. 9876/500=19.75->20*500=10,000. 1234/500=2.47->2*500=1,000.
  eq('two numbers in place: "9,876 then 1,234" rounds to "10,000 then 1,000"',
    out, '10,000 then 1,000');
})();

// --- Pure cell writes: common shapes, whole and fractional results ---
eq('pure cell write: pure integer keeps commas',
  writePureCell(8500000, '8,584,629'), '8,500,000');

eq('pure cell write: currency prefix preserved',
  writePureCell(8500000, '$8,584,629'), '$8,500,000');

eq('pure cell write: percent suffix preserved',
  writePureCell(12, '12.34%'), '12%');

eq('pure cell write: a bracketed number keeps its brackets',
  writePureCell(-500, '(523)'), '(500)');

eq('pure cell write: whole number 1 from "1.04" -> "1"',
  writePureCell(1, '1.04'), '1');

eq('pure cell write: whole number 2 from "1.5" -> "2"',
  writePureCell(2, '1.5'), '2');

eq('pure cell write: 0 from "0.04" -> "0"',
  writePureCell(0, '0.04'), '0');

eq('pure cell write: negative whole number -5 from "-5.2" -> "-5"',
  writePureCell(-5, '-5.2'), '-5');

// A fractional result keeps its own decimals
eq('pure cell write: 1.5 from "1.4" -> "1.5"',
  writePureCell(1.5, '1.4'), '1.5');

eq('pure cell write: 1.25 from "1.234" -> "1.25"',
  writePureCell(1.25, '1.234'), '1.25');

// A whole result keeps the cell's format marks and brackets
eq('pure cell write: whole number with percent -> "1%"',
  writePureCell(1, '1.04%'), '1%');

eq('pure cell write: whole number with currency -> "$2"',
  writePureCell(2, '$1.99'), '$2');

eq('pure cell write: a whole result from the bracketed number "(2.85)" -> "(3)"',
  writePureCell(-3, '(2.85)'), '(3)');

// --- Text holds a date when it holds a date shape, or a bare year from 1900 to 2099 ---

const FIND_DATES_CASES = [
  // [input, is a date, test name]
  ['2018', true, 'the bare year "2018" is a date'],
  ['1899', false, 'the bare year "1899" is no date'],
  ['2100', false, 'the bare year "2100" is no date'],
  ['2024-03-14', true, '"2024-03-14" is a date'],
  ['3/14/2024', true, '"3/14/2024" is a date'],
  ['3-14-2024', true, '"3-14-2024" is a date'],
  ['March 14, 2024', true, '"March 14, 2024" is a date'],
  ['14 March 2024', true, '"14 March 2024" is a date'],
  ['Mar 2024', true, '"Mar 2024" is a date'],
  ['Sept 2024', true, '"Sept 2024" is a date'],
  ['1234', false, 'plain number "1234" is no date'],
  ['hello', false, '"hello" is no date'],
  ['', false, 'empty text is no date'],
  ['2020/07/21', true, '"2020/07/21" (ISO slash) is a date'],
  ['2020 June 21', true, '"2020 June 21" (year-month-day, named month) is a date'],
  ['3/14/24', true, '"3/14/24" (two-digit year) is a date'],
  ['06/21/2020', true, '"06/21/2020" (month-day-year slash) is a date'],
  ['21 June 2020', true, '"21 June 2020" (day-month-year, named month) is a date'],
  ['2020th', true, '"2020th" (ordinal suffix on a bare year) is a date'],
  ['7/21st/2020', true, '"7/21st/2020" (ordinal suffix on a numeric part) is a date'],
  ['market 21, 2015', false, '"market 21, 2015" (word starting like a month) is no date'],
  ['Marching 4, 2015', false, '"Marching 4, 2015" is no date'],
  ['Sept. 4, 1998', true, '"Sept. 4, 1998" is a date'],
  ['MAY 4, 1998', true, '"MAY 4, 1998" is a date'],
  ['2020-03-14 sales', true, '"2020-03-14 sales" is a date'],
  ['March 14, 2024¹', true, '"March 14, 2024¹" is a date'],
  ['Jun 1st, 2020', true, '"Jun 1st, 2020" is a date'],
  ['21st June 2020', true, '"21st June 2020" is a date'],
  ['Sales: 2020', false, '"Sales: 2020" is no date'],
  ['$2,020.00', false, '"$2,020.00" is no date'],
  ['version 2020.1.3', false, '"version 2020.1.3" is no date'],
  ['March 14, 2024¹²', true, 'multiple superscripts "March 14, 2024¹²" is a date'],
  ['March 14, 2024*', true, 'footnote asterisk "March 14, 2024*" is a date'],
  ['March 14, 2024†', true, 'footnote dagger "March 14, 2024†" is a date'],
  ['Date: 2020-03-14', true, 'leading label "Date: 2020-03-14" is a date'],
  ['June 1st 2020', true, '"June 1st 2020" is a date'],
  ['Q4 2020', false, '"Q4 2020" is no date'],
  ['2020 revenue', false, '"2020 revenue" is no date'],
  ['   ', false, 'whitespace only "   " is no date'],
];

for (const [input, isDate, name] of FIND_DATES_CASES) {
  eq(`findDates: ${name}`, findDates(input) !== null, isDate);
}

// --- A text whose every non-blank line is a bare year holds one date per line ---

(function stackedBareYears() {
  const cases = [
    // [input, [start, end] of each bare year, or null for no bare year]
    ['2024\n2025', [[0, 4], [5, 9]]],
    ['2024\n\n2025', [[0, 4], [6, 10]]],
    ['1999\n2000\n2001', [[0, 4], [5, 9], [10, 14]]],
    ['2024*\n2025*', [[0, 4], [6, 10]]],
    ['2024\n*', [[0, 4]]],
    ['Units\n2020', null],
    ['2024\n2100', null],
    ['FY 2024', null],
    ['2024-2025', null],
    ['2024\u2013\n2025', null],
  ];
  for (const [input, spans] of cases) {
    const dates = findDates(input);
    eq(`stacked bare years: ${JSON.stringify(input)}`,
      dates && dates.map((d) => [d.start, d.end]), spans);
  }
})();

// --- A cell's position and the first-row and first-column switches determine its exclusion ---

(function exclusionByPosition() {
  const bothOff = { simplifyFirstRow: false, simplifyFirstColumn: false };
  const cases = [
    ['column 0 with the first-column switch off -> "first-column"', undefined, 0, { simplifyFirstColumn: false }, 'first-column'],
    ['column 1 with the first-column switch off -> no exclusion', undefined, 1, { simplifyFirstColumn: false }, null],
    ['row 0 with the first-row switch off -> "first-row"', 0, 1, { simplifyFirstRow: false }, 'first-row'],
    ['row 1 with the first-row switch off -> no exclusion', 1, 1, { simplifyFirstRow: false }, null],
    ['row 0 with the first-row switch on -> no exclusion', 0, 1, { simplifyFirstRow: true }, null],
    ['row 0 with the first-row switch unset -> "first-row"', 0, 1, {}, 'first-row'],
    ['row 0, column 0 with both switches off -> "first-row"', 0, 0, bothOff, 'first-row'],
    ['row 1, column 0 with both switches off -> "first-column"', 1, 0, bothOff, 'first-column'],
    ['row 1, column 1 with both switches off -> no exclusion', 1, 1, bothOff, null],
    ['row 1, column 0 with both switches on -> no exclusion', 1, 0, { simplifyFirstRow: true, simplifyFirstColumn: true }, null],
    ['row 1, column 0 with the first-column switch unset -> "first-column"', 1, 0, { simplifyFirstRow: true }, 'first-column'],
  ];
  for (const [name, rowIndex, columnIndex, options, expected] of cases) {
    eq('exclusion: ' + name, getExclusionReason(rowIndex, columnIndex, options), expected);
  }
})();

// --- Per-type granularity ---

// Date granularity: a date in a cell drops its parts finer than the
// granularity, and the words around it stay. Text with no date stays as
// written.
(function dateTextGranularity() {
  const cases = [
    ['2018',                             'year',    '2018'],
    ['2018',                             'decade',  '2010'],
    ['2018',                             'century', '2000'],
    ['March 14, 2024',                   'decade',  '2020'],
    ['March 14, 2024',                   'century', '2000'],
    ['2024-03-14',                       'decade',  '2020'],
    ['hello world',                      'decade',  'hello world'],
    ['2020',                             'decade',  '2020'],
    ['Payment Disbursed on: 2025-04-02', 'decade',  'Payment Disbursed on: 2020'],
    ['Due date: 2024-11-15',             'year',    'Due date: 2024'],
    ['Filed: March 14, 2024',            'decade',  'Filed: 2020'],
    ['2024-03-14 (estimated)',           'decade',  '2020 (estimated)'],
    ['Paid on 2025-04-02',               'month',   'Paid on 2025-04'],
  ];
  for (const [input, granularity, expected] of cases) {
    eq(`roundDateText: "${input}" at ${granularity} -> "${expected}"`,
      roundDateText(input, granularity), expected);
  }
})();

// Month granularity removes the day and keeps the date's own style.
(function dateMonthGranularity() {
  const cases = [
    ['December 13, 2096',   'December 2096'],
    ['Dec 13, 2096',        'Dec 2096'],
    ['Sept. 4, 1998',       'Sept. 1998'],
    ['June 21st, 2020',     'June 2020'],
    ['21 June 2020',        'June 2020'],
    ['21st June 2020',      'June 2020'],
    ['2020 June 21',        '2020 June'],
    ['2096-12-13',          '2096-12'],
    ['2096/12/13',          '2096/12'],
    ['Jun 2020',            'Jun 2020'],
    ['2096',                '2096'],
  ];
  for (const [input, expected] of cases) {
    eq(`roundDateText: "${input}" at month -> "${expected}"`, roundDateText(input, 'month'), expected);
  }
})();

// At quarter a date becomes its quarter and full year, on the side of the
// year where the month stood. A date with no month stays as written.
(function quarterCases() {
  const cases = [
    ['Feb 15, 2025',        'Q1 2025'],
    ['Sept. 4, 1998',       'Q3 1998'],
    ['June 21st, 2020',     'Q2 2020'],
    ['15 Feb 2025',         'Q1 2025'],
    ['2025 Feb 15',         '2025 Q1'],
    ['2025-02-15',          '2025 Q1'],
    ['2025/12/15',          '2025 Q4'],
    ['August 2025',         'Q3 2025'],
    ['MAY 2025',            'Q2 2025'],
    ['2025-04-01',          '2025 Q2'],
    ['2025-03-31',          '2025 Q1'],
    ['2025',                '2025'],
    ['Paid on 2025-04-02',  'Paid on 2025 Q2'],
    ['Jun 2020 - Dec 2020', 'Q2 2020 - Q4 2020'],
  ];
  for (const [input, expected] of cases) {
    eq(`roundDateText: "${input}" at quarter -> "${expected}"`, roundDateText(input, 'quarter'), expected);
  }
})();

// An ordinal suffix on a date part its shape accepts keeps the cell a date,
// and the suffix goes with the part it follows.
eq('roundDateText: "Jun 2015th" at decade -> "2010"', roundDateText('Jun 2015th', 'decade'), '2010');
eq('roundDateText: "2015-07-21st" at month -> "2015-07"', roundDateText('2015-07-21st', 'month'), '2015-07');
eq('roundDateText: "2015-07-21st" at year -> "2015"', roundDateText('2015-07-21st', 'year'), '2015');
eq('roundDateText: "2015-07-21st" at quarter -> "2015 Q3"', roundDateText('2015-07-21st', 'quarter'), '2015 Q3');
eq('roundDateText: "Jun 2015th" at quarter -> "Q2 2015"', roundDateText('Jun 2015th', 'quarter'), 'Q2 2015');

// Every date in a cell changes; the words and any time of day stay.
eq('roundDateText: "Jun 2020 - Dec 2020" at year -> "2020 - 2020"',
  roundDateText('Jun 2020 - Dec 2020', 'year'), '2020 - 2020');
eq('roundDateText: "June 3, 2021 to Dec 13, 2096" at month -> "June 2021 to Dec 2096"',
  roundDateText('June 3, 2021 to Dec 13, 2096', 'month'), 'June 2021 to Dec 2096');
eq('roundDateText: "2019-03-02 and 2096-12-13" at decade -> "2010 and 2090"',
  roundDateText('2019-03-02 and 2096-12-13', 'decade'), '2010 and 2090');

// A named-month date written with one punctuation mark twice: both orders, a
// four-digit or a two-digit year. Mixed marks, a month and year alone, and a
// spaced two-digit year are no date.
const PUNCTUATED_DATE_CASES = [
  ['8-Dec-2026', 2026, 12], ['8/Dec/2026', 2026, 12], ['8.Dec.2026', 2026, 12],
  ['Dec-8-2026', 2026, 12], ['Dec/8/2026', 2026, 12], ['Dec.8.2026', 2026, 12],
  ['8-Dec-26', 2026, 12], ['Dec-8-26', 2026, 12], ['8-Dec-50', 1950, 12],
  ['8-Dec-2026 9:00:00 AM', 2026, 12],
];
for (const [input, year, month] of PUNCTUATED_DATE_CASES) {
  const date = (findDates(input) || [{}])[0];
  eq(`findDates: "${input}" reads year ${year}, month ${month}`, [date.year, date.month], [year, month]);
}
for (const input of ['8-Dec/2026', 'Dec-2026', '8 Dec 26', '8-Dec.2026']) {
  eq(`findDates: "${input}" is no date`, findDates(input), null);
}
eq('findDates: "45-Dec-2026" is impossible', findDates('45-Dec-2026')[0].impossible, true);
for (const [input, granularity, expected] of [
  ['8-Dec-2026', 'month', 'Dec-2026'], ['8-Dec-2026', 'quarter', 'Q4 2026'], ['8-Dec-2026', 'year', '2026'],
  ['8-Dec-26', 'year', '2026'], ['Dec-8-1999', 'month', 'Dec-1999'], ['Dec.8.2026', 'month', 'Dec.2026'],
  ['8-Dec-2026 9:00:00 AM', 'year', '2026 9:00:00 AM'],
]) {
  eq(`roundDateText: "${input}" at ${granularity} -> "${expected}"`, roundDateText(input, granularity), expected);
}

// A date that cannot exist is found, and marked so the date stays as written.
for (const input of ['2020-13-45', 'June 45, 2020', '45/12/2020', '13/13/2020']) {
  eq(`findDates: "${input}" is impossible`, findDates(input)[0].impossible, true);
}
eq('roundDateText: "2020-13-45" stays as written', roundDateText('2020-13-45', 'year'), '2020-13-45');

// --- A month name stands for its quarter at quarter granularity ---

(function monthNameQuarter() {
  const cases = [
    ['January 15, 2025',   'Q1 2025'],
    ['February 15, 2025',  'Q1 2025'],
    ['March 15, 2025',     'Q1 2025'],
    ['April 15, 2025',     'Q2 2025'],
    ['May 15, 2025',       'Q2 2025'],
    ['June 15, 2025',      'Q2 2025'],
    ['July 15, 2025',      'Q3 2025'],
    ['August 15, 2025',    'Q3 2025'],
    ['September 15, 2025', 'Q3 2025'],
    ['October 15, 2025',   'Q4 2025'],
    ['November 15, 2025',  'Q4 2025'],
    ['December 15, 2025',  'Q4 2025'],
    ['Jan 15, 2025',       'Q1 2025'],
    ['Feb 15, 2025',       'Q1 2025'],
    ['Mar 15, 2025',       'Q1 2025'],
    ['Apr 15, 2025',       'Q2 2025'],
    ['Jun 15, 2025',       'Q2 2025'],
    ['Jul 15, 2025',       'Q3 2025'],
    ['Aug 15, 2025',       'Q3 2025'],
    ['Sep 15, 2025',       'Q3 2025'],
    ['Sept 15, 2025',      'Q3 2025'],
    ['Oct 15, 2025',       'Q4 2025'],
    ['Nov 15, 2025',       'Q4 2025'],
    ['Dec 15, 2025',       'Q4 2025'],
    ['Aug. 15, 2025',      'Q3 2025'],
  ];
  for (const [text, expected] of cases) {
    eq(`month name: "${text}" at quarter becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'quarter' }), [expected]);
  }
})();

// --- A date shape holds more than one space between its parts and an ordinal suffix on its day ---

(function dateShapeGapsAndSuffixes() {
  const cases = [
    ['Jun  21, 2020',    'Q2 2020'],
    ['Jun 21,  2020',    'Q2 2020'],
    ['21  Jun 2020',     'Q2 2020'],
    ['21 Jun  2020',     'Q2 2020'],
    ['2020  Jun 21',     '2020 Q2'],
    ['2020 Jun  21',     '2020 Q2'],
    ['Jun  2020',        'Q2 2020'],
    ['Jun 2nd, 2020',    'Q2 2020'],
    ['Jun 3rd, 2020',    'Q2 2020'],
    ['2nd Jun 2020',     'Q2 2020'],
    ['3rd Jun 2020',     'Q2 2020'],
    ['2020-06-02nd',     '2020 Q2'],
    ['2020-06-03rd',     '2020 Q2'],
  ];
  for (const [text, expected] of cases) {
    eq(`date shape: "${text}" at quarter becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'quarter' }), [expected]);
  }
})();

// --- A day from 1 to 31 and a month from 1 to 12 make a date; any other day or month leaves the text as written ---

(function dateWithAPartOutOfRange() {
  const cases = [
    ['Jun 31, 2020',  'Q2 2020'],
    ['31 Jun 2020',   'Q2 2020'],
    ['2020 Jun 31',   '2020 Q2'],
    ['2020-12-31',    '2020 Q4'],
    ['12/31/2020',    'Q4 2020'],
    ['Jun 32, 2020',  'Jun 32, 2020'],
    ['32 Jun 2020',   '32 Jun 2020'],
    ['2020 Jun 32',   '2020 Jun 32'],
    ['2020-12-32',    '2020-12-32'],
    ['2020-13-15',    '2020-13-15'],
    ['2020-00-15',    '2020-00-15'],
    ['13/13/2020',    '13/13/2020'],
  ];
  for (const [text, expected] of cases) {
    eq(`date part range: "${text}" at quarter becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'quarter' }), [expected]);
  }
})();

// --- In an all-numeric date with a day above 12, the other part stands for the month, whichever part comes first ---

(function allNumericDateWithADayAbove12() {
  const cases = [
    ['25/12/2020', 'Q4 2020'],
    ['30/12/2020', 'Q4 2020'],
    ['12/25/2020', 'Q4 2020'],
    ['12/30/2020', 'Q4 2020'],
    ['25/11/2020', 'Q4 2020'],
    ['25/10/2020', 'Q4 2020'],
  ];
  for (const [text, expected] of cases) {
    eq(`all-numeric date: "${text}" at quarter becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'quarter' }), [expected]);
  }
})();

// --- A date that a letter or a digit follows is no date ---

(function dateFollowedByAWordCharacter() {
  const cases = [
    ['Jun 21, 2020x',  'Jun 21, 2,000x'],
    ['2020-07-215',    '2,000-07-200'],
    ['Jun 21, 2020 sold', 'Q2 2020 sold'],
  ];
  for (const [text, expected] of cases) {
    eq(`date end: "${text}" at quarter becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'quarter' }), [expected]);
  }
})();

// --- A two-digit year before 50 is in the 2000s and from 50 on is in the 1900s ---

(function twoDigitYearPivot() {
  const cases = [
    ['3/14/49', 'Q1 2049'],
    ['3/14/50', 'Q1 1950'],
    ['3/14/99', 'Q1 1999'],
    ['3/14/00', 'Q1 2000'],
  ];
  for (const [text, expected] of cases) {
    eq(`two-digit year: "${text}" at quarter becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'quarter' }), [expected]);
  }
})();

// --- A bare year from 1900 to 2099 is a date, alone or on every non-blank line, and a pure cell whose number is outside that span rounds ---

(function bareYearBounds() {
  const cases = [
    ['1900', '1900'],
    ['1899', '2,000'],
    ['2099', '2090'],
    ['2100', '2,000'],
    ['2024\n2025', '2020\n2020'],
  ];
  for (const [text, expected] of cases) {
    eq(`bare year: "${text}" at decade becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'decade' }), [expected]);
  }
})();

// Time granularity: one rule for a clock time and an ISO date-time. A time
// rounds to the nearest hour or minute; a time in the last hour or the last
// minute of the clock goes down, so no time passes midnight; seconds drop.
const CLOCK_TIME_CASES = [
  // [input, granularity, expected, what the case covers]
  ['14:29:30', 'hour', '14:00', 'below the half hour rounds down, with seconds'],
  ['14:30:00', 'hour', '15:00', 'the half hour rounds up'],
  ['14:30', 'hour', '15:00', 'the half hour rounds up with no seconds'],
  ['14:31', 'hour', '15:00', 'past the half hour rounds up'],
  ['14:29', 'hour', '14:00', 'below the half hour rounds down'],
  ['3:45 PM', 'hour', '4:00 PM', 'a twelve-hour time keeps its AM/PM'],
  ['2:45pm', 'hour', '3:00pm', 'a lowercase AM/PM keeps its case'],
  ['11:45 AM', 'hour', '12:00 PM', 'the morning rounds up across noon'],
  ['12:45 PM', 'hour', '1:00 PM', 'noon hour rounds up to one'],
  ['12:45 AM', 'hour', '1:00 AM', 'midnight hour rounds up to one'],
  ['09:05', 'hour', '09:00', 'a padded hour keeps its padding'],
  ['02:30', 'hour', '03:00', 'a padded hour keeps its padding when it rounds up'],
  ['22:45', 'hour', '23:00', 'the hour before the last hour rounds up'],
  ['10:45 PM', 'hour', '11:00 PM', 'the hour before the last twelve-hour hour rounds up'],
  ['23:45', 'hour', '23:00', 'the last hour goes down'],
  ['23:30', 'hour', '23:00', 'the last hour goes down at the half hour'],
  ['11:45 PM', 'hour', '11:00 PM', 'the last hour goes down with PM'],
  ['11:58 p.m.', 'hour', '11:00 p.m.', 'the last hour goes down with a dotted AM/PM'],
  ['11:45', 'hour', '11:00', 'an hour of 11 with no AM/PM goes down'],
  ['23:59:45', 'hour', '23:00', 'the last minute goes down at hour'],
  ['14:29:30', 'minute', '14:30', 'thirty seconds rounds up'],
  ['14:29:29', 'minute', '14:29', 'below thirty seconds rounds down'],
  ['14:59:30', 'minute', '15:00', 'the minute carries into the hour'],
  ['11:59:30 AM', 'minute', '12:00 PM', 'the minute carries across noon'],
  ['12:59:30 AM', 'minute', '1:00 AM', 'the minute carries out of the midnight hour'],
  ['23:58:45', 'minute', '23:59', 'the last hour still rounds up to its last minute'],
  ['23:59:45', 'minute', '23:59', 'the last minute goes down'],
  ['11:59:45 PM', 'minute', '11:59 PM', 'the last minute goes down with PM'],
  ['11:59:45', 'minute', '11:59', 'the last minute of an hour of 11 with no AM/PM goes down'],
  ['09:05:40', 'minute', '09:06', 'a padded hour keeps its padding at minute'],
];

for (const [input, granularity, expected, covers] of CLOCK_TIME_CASES) {
  eq(`roundTimeCell: ${input} at ${granularity} -> ${expected} (${covers})`,
    roundTimeCell(input, granularity), expected);
}

// --- A time already at the granularity, an impossible time, a time that continues a number, and text with no time stay as written ---

(function timeStaysAsWritten() {
  const cases = [
    // [input, granularity, what the case covers]
    ['14:30', 'minute', 'a time with no seconds'],
    ['3:45 PM', 'minute', 'a twelve-hour time with no seconds'],
    ['14:00', 'hour', 'a time already on the hour'],
    ['2025-11-26 16:16', 'minute', 'an ISO date-time already in the result form'],
    ['not a time', 'hour', 'no time'],
    ['24:00', 'hour', 'an hour of 24'],
    ['25:30', 'hour', 'an hour past 23'],
    ['14:75', 'hour', 'a minute past 59'],
    ['10:00:75', 'hour', 'a second past 59 at hour'],
    ['14:29:75', 'minute', 'a second past 59 at minute'],
    ['0:15 AM', 'hour', 'a twelve-hour hour of 0'],
    ['13:00 PM', 'hour', 'a twelve-hour hour of 13'],
    ['13:15 PM', 'hour', 'a twelve-hour hour past 12'],
    ['2025-11-26T24:00', 'hour', 'an ISO date-time with an hour of 24'],
    ['2025-01-01T10:00:60', 'hour', 'an ISO date-time with a second of 60'],
    ['2026-01-01T14:29:75', 'minute', 'an ISO date-time with a second past 59'],
    ['2025-11-26 09:30.5', 'hour', 'a date and a time with a fraction after the minutes'],
  ];
  for (const [input, granularity, covers] of cases) {
    eq(`roundTimeCell: "${input}" at ${granularity} stays as written (${covers})`,
      roundTimeCell(input, granularity), null);
  }
})();

// No time passes midnight: every second of the last hour, at either
// granularity, stays inside it.
(function noTimePassesMidnight() {
  const pad = (n) => String(n).padStart(2, '0');
  const crossed = [];
  for (const granularity of ['hour', 'minute']) {
    for (let minute = 0; minute < 60; minute++) {
      for (let second = 0; second < 60; second++) {
        const text = `23:${pad(minute)}:${pad(second)}`;
        const twelve = `11:${pad(minute)}:${pad(second)} PM`;
        const iso = `2026-11-09T23:${pad(minute)}:${pad(second)}`;
        const out24 = roundTimeCell(text, granularity) || text;
        const out12 = roundTimeCell(twelve, granularity) || twelve;
        const outIso = roundTimeCell(iso, granularity) || iso;
        if (!out24.startsWith('23:')) crossed.push(text + ' ' + granularity + ' -> ' + out24);
        if (!/^11:\d\d PM$/.test(out12)) crossed.push(twelve + ' ' + granularity + ' -> ' + out12);
        if (!outIso.startsWith('2026-11-09 23:')) crossed.push(iso + ' ' + granularity + ' -> ' + outIso);
      }
    }
  }
  eq('roundTimeCell: no time in the last hour passes midnight', crossed, []);
})();

// --- roundClockTime returns the rounded time in the convention it took, or null when it cannot round ---
(function roundClockTimeCases() {
  const cases = [
    // [name, time, granularity, expected]
    ['14:29:30 with no AM/PM at hour -> 14:00',
      { hour: 14, minute: 29, second: 30 }, 'hour', { hour: 14, minute: 0, isPm: null }],
    ['11:59:30 AM at minute -> 12:00 PM',
      { hour: 11, minute: 59, second: 30, isPm: false }, 'minute', { hour: 12, minute: 0, isPm: true }],
    ['an unknown granularity -> null',
      { hour: 14, minute: 29, second: 30 }, 'second', null],
    ['a twelve-hour hour of 0 -> null',
      { hour: 0, minute: 15, second: 0, isPm: false }, 'hour', null],
    ['an hour of 11 with no AM/PM goes down',
      { hour: 11, minute: 45, second: 0 }, 'hour', { hour: 11, minute: 0, isPm: null }],
    ['an hour of 11 on the 24-hour clock rounds up',
      { hour: 11, minute: 45, second: 0, isTwentyFourHour: true }, 'hour', { hour: 12, minute: 0, isPm: null }],
    ['hour 23 on the 24-hour clock goes down',
      { hour: 23, minute: 45, second: 0, isTwentyFourHour: true }, 'hour', { hour: 23, minute: 0, isPm: null }],
  ];
  for (const [name, time, granularity, expected] of cases) {
    eq(`roundClockTime: ${name}`, roundClockTime(time, granularity), expected);
  }
})();

// --- An ISO date-time's time rounds on the 24-hour clock, and its date stays with the dates switch off ---
// The time part is the one clock-time shape, so a one-digit hour reads the
// same as a two-digit hour.
eq('roundTimeCell: one-digit-hour date-time rounds like a two-digit one',
  [roundTimeCell('2025-11-26 9:30', 'hour'), roundTimeCell('2025-11-26 09:30', 'hour')],
  ['2025-11-26 10:00', '2025-11-26 10:00']);

const ISO_DATE_TIME_CASES = [
  // [input, granularity, expected, what the case covers]
  ['2026-01-01T14:29:30', 'hour', '2026-01-01 14:00', 'below the half hour rounds down'],
  ['2026-01-01T14:29:30', 'minute', '2026-01-01 14:30', 'thirty seconds rounds up'],
  ['2026-01-01T14:29:29', 'minute', '2026-01-01 14:29', 'below thirty seconds rounds down'],
  ['2026-11-09T23:45', 'hour', '2026-11-09 23:00', 'the last hour goes down'],
  ['2026-11-09T23:59:45', 'minute', '2026-11-09 23:59', 'the last minute goes down'],
  ['2026-11-09T23:59:45', 'hour', '2026-11-09 23:00', 'the last minute goes down at hour'],
  ['2026-11-09T22:45', 'hour', '2026-11-09 23:00', 'the hour before the last hour rounds up'],
  ['2026-11-09T11:45', 'hour', '2026-11-09 12:00', 'an hour of 11 rounds up on the 24-hour clock'],
  ['2026-11-09T11:30', 'hour', '2026-11-09 12:00', 'an hour of 11 rounds up at the half hour'],
  ['2026-11-09T11:59:45', 'minute', '2026-11-09 12:00', 'minute 11:59 carries into 12:00 on the 24-hour clock'],
  ['2026-11-09T14:59:30', 'minute', '2026-11-09 15:00', 'the minute carries into the hour'],
  ['2025-11-26T16:16:00.000-05:00', 'minute', '2025-11-26 16:16', 'the fraction and time zone drop'],
  ['2025-11-26T16:16:00.000-05:00', 'hour', '2025-11-26 16:00', 'below the half hour rounds down'],
  ['2025-11-26T16:30:00Z', 'hour', '2025-11-26 17:00', 'the half hour rounds up'],
  ['2025-11-26T23:15:00Z', 'hour', '2025-11-26 23:00', 'the last hour goes down below the half hour'],
  ['2024-11-03T08:15:29.999-05:00', 'minute', '2024-11-03 08:15', 'a fraction of a second never rounds up'],
  ['2024-11-03T08:15:30.250-05:00', 'hour', '2024-11-03 08:00', 'the fraction and time zone drop at hour'],
  ['2026-01-01T14:29:30+05:30', 'hour', '2026-01-01 14:00', 'a positive time zone with a colon drops'],
  ['2026-01-01T14:29:30+0530', 'hour', '2026-01-01 14:00', 'a positive time zone with no colon drops'],
  ['2026-01-01T14:29:30-0530', 'minute', '2026-01-01 14:30', 'a negative time zone with no colon drops'],
  ['2026-01-01 14:29:30', 'minute', '2026-01-01 14:30', 'a space separates the date and the time'],
  ['2026-01-01T00:15:40', 'hour', '2026-01-01 00:00', 'hour 0 rounds down'],
  ['2026-01-01T00:45', 'hour', '2026-01-01 01:00', 'hour 0 rounds up'],
];

for (const [input, granularity, expected, covers] of ISO_DATE_TIME_CASES) {
  eq(`roundTimeCell: ${input} at ${granularity} -> ${expected} (${covers})`,
    roundTimeCell(input, granularity), expected);
}

// --- A time with an AM/PM in any case, dotted or not, with or without a space, keeps its AM/PM style ---

(function clockTimeMeridiemStyles() {
  const cases = [
    ['11:45am',     'hour', '12:00pm'],
    ['11:45 am',    'hour', '12:00 pm'],
    ['11:45AM',     'hour', '12:00PM'],
    ['11:45 AM',    'hour', '12:00 PM'],
    ['11:45a.m.',   'hour', '12:00p.m.'],
    ['11:45 a.m.',  'hour', '12:00 p.m.'],
    ['11:45 A.M.',  'hour', '12:00 P.M.'],
    ['11:45 a.m',   'hour', '12:00 p.m'],
    ['3:45pm',      'hour', '4:00pm'],
    ['3:45 pm',     'hour', '4:00 pm'],
    ['3:45PM',      'hour', '4:00PM'],
    ['3:45 P.M.',   'hour', '4:00 P.M.'],
    ['3:45 p.m',    'hour', '4:00 p.m'],
    ['11:59:30 am', 'minute', '12:00 pm'],
  ];
  for (const [text, granularity, expected] of cases) {
    eq(`clock time: "${text}" at ${granularity} becomes "${expected}"`,
      roundTimeCell(text, granularity), expected);
  }
})();

// --- A letter after the AM/PM makes it part of a word, so the time has no AM/PM ---

(function clockTimeMeridiemInsideAWord() {
  const cases = [
    ['11:45 AMD',    '11:00 AMD'],
    ['11:45 Amazon', '11:00 Amazon'],
    ['11:45 PMX',    '11:00 PMX'],
  ];
  for (const [text, expected] of cases) {
    eq(`clock time: "${text}" at hour becomes "${expected}"`, roundTimeCell(text, 'hour'), expected);
  }
})();

// --- A clock time holds hour 0 to 23 on the 24-hour clock, minutes to 59, and seconds to 59, and any other time stays as written ---

(function clockTimePartsInRange() {
  const cases = [
    ['00:15:40',  'hour',   '00:00'],
    ['00:15:40',  'minute', '00:16'],
    ['0:45',      'hour',   '1:00'],
    ['14:29:59',  'minute', '14:30'],
    ['14:59',     'hour',   '15:00'],
    ['14:60',     'hour',   null],
    ['14:60',     'minute', null],
    ['11:60',     'hour',   null],
    ['23:60:00',  'minute', null],
  ];
  for (const [text, granularity, expected] of cases) {
    eq(`clock time: "${text}" at ${granularity} ${expected === null ? 'stays as written' : `becomes "${expected}"`}`,
      roundTimeCell(text, granularity), expected);
  }
})();

// --- Digits joined by colons stay as written, and a clock time among them follows the times switch ---

(function colonJoinedDigits() {
  const cases = [
    ['12:345', {}, '12:345'],
    ['9:456 units', {}, '9:456 units'],
    ['John 3:16', { simplifyTimes: false }, 'John 3:16'],
    ['John 3:16', {}, 'John 3:00'],
    ['Total:12345', {}, 'Total:10,000'],
    ['Grade B:8512', {}, 'Grade B:8,500'],
    ['Face:12345', {}, 'Face:10,000'],
    ['Score 3:1,234 fans', {}, 'Score 3:1,234 fans'],
    ['Total 12,345:6', {}, 'Total 12,345:6'],
    ['2024:1,234,567', {}, '2024:1,234,567'],
    ['Scale 1:50,000 and 12,345 roads', {}, 'Scale 1:50,000 and 10,000 roads'],
    ['Won 21:19, 12,345 fans', { simplifyTimes: false }, 'Won 21:19, 10,000 fans'],
  ];
  for (const [text, settingsPatch, expected] of cases) {
    const named = Object.keys(settingsPatch).length > 0 ? ` with ${JSON.stringify(settingsPatch)}` : '';
    eq(`digits joined by colons: "${text}"${named} becomes "${expected}"`, simplifyColumn([text], settingsPatch), [expected]);
  }
})();

// --- A decimal fraction or a comma and a three-digit group directly after a clock time keeps the time as written ---

(function clockTimeFollowedByANumberContinuation() {
  const cases = [
    ['Lap 3:43.13',    'hour',   null],
    ['Lap 3:43.13',    'minute', null],
    ['14:30 and 2.5',  'hour',   '15:00 and 2.5'],
    ['Scale 1:50,000', 'hour',   null],
    ['Slots 9:45,10:30,11:15', 'hour', 'Slots 10:00,11:00,11:00'],
    ['3:45 PM,4:00 PM', 'hour', '4:00 PM,4:00 PM'],
    ['Doors 18:30,2,734 seats', 'hour', 'Doors 19:00,2,734 seats'],
  ];
  for (const [text, granularity, expected] of cases) {
    eq(`clock time: "${text}" at ${granularity} ${expected === null ? 'stays as written' : `becomes "${expected}"`}`,
      roundTimeCell(text, granularity), expected);
  }
})();

// --- A clock time after a dotted number is read, and the last group and port number of an IPv4 address stay as written ---

(function clockTimeAfterADottedNumber() {
  const cases = [
    ['Duration 3.04:15:00', { simplifyTimes: false }, 'Duration 3.04:15:00'],
    ['Uptime 12.05:44:10, 1,234 users', { simplifyTimes: false }, 'Uptime 12.05:44:10, 1,000 users'],
    ['Duration 3.04:15:00', {}, 'Duration 3.04:00'],
    ['Uptime 12.05:44:10, 1,234 users', {}, 'Uptime 12.06:00, 1,000 users'],
    ['Host 192.168.1.1:53, 1,234 users', {}, 'Host 192.168.1.1:53, 1,000 users'],
  ];
  for (const [text, settingsPatch, expected] of cases) {
    const named = Object.keys(settingsPatch).length > 0 ? ` with ${JSON.stringify(settingsPatch)}` : '';
    eq(`clock time after a dotted number: "${text}"${named} becomes "${expected}"`,
      simplifyColumn([text], settingsPatch), [expected]);
  }
})();

// --- A letter after an ISO date-time makes it no ISO date-time ---

(function isoDateTimeFollowedByALetter() {
  const cases = [
    ['2026-01-01T14:29:30x',    '2,000-01-1T14:00x'],
    ['2026-01-01T14:29:30Zulu', '2,000-01-1T14:00Zulu'],
  ];
  for (const [text, expected] of cases) {
    eq(`ISO date-time: "${text}" at hour becomes "${expected}"`, roundTimeCell(text, 'hour'), expected);
  }
})();

// --- A time at a granularity other than hour or minute stays as written ---

(function clockTimeAtAnUnknownGranularity() {
  const cases = [
    ['14:29:30', '14:29:30'],
    ['2:45:10 PM', '2:45:10 PM'],
    ['Meeting at 14:29:30', 'Meeting at 14:29:30'],
  ];
  for (const [text, expected] of cases) {
    eq(`clock time: "${text}" at second becomes "${expected}"`,
      simplifyColumn([text], { timeGranularity: 'second' }), [expected]);
  }
})();

// --- An ISO date-time whose date has a month or a day out of range holds its date and rounds its time ---

(function isoDateTimeWithAnImpossibleDate() {
  const cases = [
    ['2026-12-31T14:29:30', '2026 14:00'],
    ['2026-13-01T14:29:30', '2026-13-01 14:00'],
    ['2026-00-10T14:29:30', '2026-00-10 14:00'],
    ['2026-01-32T14:29:30', '2026-01-32 14:00'],
    ['2026-01-00T14:29:30', '2026-01-00 14:00'],
  ];
  for (const [text, expected] of cases) {
    eq(`ISO date-time: "${text}" at year and hour becomes "${expected}"`,
      simplifyColumn([text], { dateGranularity: 'year', timeGranularity: 'hour' }), [expected]);
  }
})();

// --- The offset is the setting value when it lies from -20 to 20, else the fallback ---

(function resolveOffset_readsEachValue() {
  const fallback = -0.5;
  const cases = [
    [null, fallback],
    [undefined, fallback],
    ['', fallback],
    ['-1.5', -1.5],
    [-2, -2],
    ['abc', fallback],
    ['-99', fallback],
    ['99', fallback],
    ['-20', -20],
    ['20', 20],
  ];
  for (const [value, expected] of cases) {
    eq(`resolveOffset: ${JSON.stringify(value)} -> ${expected === fallback ? 'fallback' : expected}`,
      resolveOffset(value, fallback), expected);
  }
})();

// --- num_top is the setting value rounded down when it is 1 or more, else the fallback ---

(function resolveNumTop_readsEachValue() {
  const fallback = 1;
  const cases = [
    [null, fallback],
    ['', fallback],
    ['3', 3],
    [0, fallback],
    ['-2', fallback],
    ['2.7', 2],
  ];
  for (const [value, expected] of cases) {
    eq(`resolveNumTop: ${JSON.stringify(value)} -> ${expected === fallback ? 'fallback' : expected}`,
      resolveNumTop(value, fallback), expected);
  }
})();

// --- With every setting value blank, the offsets and num_top hold the DR_DEFAULTS values ---

// A blank offset or num_top falls back to DR_DEFAULTS, the one
// defaults record, so an edit there reaches every table.
(function roundingSettingsReadDefaultsRecord() {
  const saved = { offsetTop: DR_DEFAULTS.offsetTop, numTop: DR_DEFAULTS.numTop };
  try {
    DR_DEFAULTS.offsetTop = -1.5;
    DR_DEFAULTS.numTop = 3;
    eq('rounding settings with every value blank: the offsets and num_top hold the DR_DEFAULTS values',
      resolveRoundingSettings({}), { offsetTop: -1.5, offsetOther: -1.5, numTop: 3 });
  } finally {
    Object.assign(DR_DEFAULTS, saved);
  }
})();

// --- Steps and their labels ---

(function formatStep_labelsEachStep() {
  const cases = [
    [5000, '5k'],
    [500, '500'],
    [2500000, '2.5M'],
    [1e9, '1B'],
    [2.5, '2.5'],
    [0.25, '0.25'],
    [0.0025, '0.0025'],
    [0.00005, '0.00005'],
    [5e-7, '5e-7'],
    [1, '1'],
    [0, '0'],
  ];
  for (const [step, expected] of cases) {
    eq(`formatStep: ${step} -> "${expected}"`, formatStep(step), expected);
  }
})();

(function stepForOffset_stepOfEachOffset() {
  const cases = [
    [27136, 0, 10000],
    [27136, -0.5, 5000],
    [27136, -1, 1000],
    [0, -0.5, 0],
  ];
  for (const [num, offset, expected] of cases) {
    eq(`stepForOffset(${num}, ${offset}) = ${expected}`, stepForOffset(num, offset), expected);
  }
})();

// --- Column letters stand for a zero-based column index, and text holding a character other than a letter for null ---

(function lettersToColIndex_readsEachValue() {
  const cases = [
    ['A', 0],
    ['B', 1],
    ['Z', 25],
    ['AA', 26],
    ['AB', 27],
    ['a', 0],
    ['A1', null],
  ];
  for (const [letters, expected] of cases) {
    eq(`lettersToColIndex: ${letters} -> ${expected}`, lettersToColIndex(letters), expected);
  }
})();

// --- Each range expression stands for its row and column bounds, and a blank one for no ranges ---

// Row numbers in these names are literal row numbers, as the range
// expression writes them; the bounds hold zero-based indexes.
(function parseRangeExpr_readsBounds() {
  const cases = [
    ['', 'no ranges (whole table)', { ranges: null }],
    ['   ', 'no ranges (whole table)', { ranges: null }],
    ['A', 'whole column A',
      { ranges: [{ colMin: 0, colMax: 0, rowMin: 0, rowMax: Infinity }] }],
    ['A:D', 'columns A to D, every row',
      { ranges: [{ colMin: 0, colMax: 3, rowMin: 0, rowMax: Infinity }] }],
    ['1:10', 'rows 1 to 10, every column',
      { ranges: [{ colMin: 0, colMax: Infinity, rowMin: 0, rowMax: 9 }] }],
    ['B2:E8', 'rows 2 to 8 of columns B to E',
      { ranges: [{ colMin: 1, colMax: 4, rowMin: 1, rowMax: 7 }] }],
    ['G3:G', 'column G from row 3 down',
      { ranges: [{ colMin: 6, colMax: 6, rowMin: 2, rowMax: Infinity }] }],
    ['G:G3', 'column G up to row 3',
      { ranges: [{ colMin: 6, colMax: 6, rowMin: 0, rowMax: 2 }] }],
    ['B2:D', 'columns B to D from row 2 down',
      { ranges: [{ colMin: 1, colMax: 3, rowMin: 1, rowMax: Infinity }] }],
    ['B:D5', 'columns B to D up to row 5',
      { ranges: [{ colMin: 1, colMax: 3, rowMin: 0, rowMax: 4 }] }],
    ['C5', 'the single cell at row 5 of column C',
      { ranges: [{ colMin: 2, colMax: 2, rowMin: 4, rowMax: 4 }] }],
    ['A5:A2', 'rows 2 to 5 of column A',
      { ranges: [{ colMin: 0, colMax: 0, rowMin: 1, rowMax: 4 }] }],
  ];
  for (const [expr, readsAs, expected] of cases) {
    eq(`parseRangeExpr: "${expr}" -> ${readsAs}`, parseRangeExpr(expr), expected);
  }
})();

// --- A range expression holds one range per part between commas or semicolons ---

(function parseRangeExpr_countsRanges() {
  const cases = [
    ['{A1:E8, G3:G, I4:K5}', 3],
    ['{A1:E8, G3:G}', 2],
    ['A1:B2, D:D', 2],
    ['A; B; C', 3],
  ];
  for (const [expr, expected] of cases) {
    eq(`parseRangeExpr: "${expr}" -> ${expected} ranges`, parseRangeExpr(expr).ranges.length, expected);
  }
})();

// --- The result for a range expression with a part that does not parse holds an error ---

(function parseRangeExpr_errors() {
  for (const expr of ['A:B:C', '1A', '@#$']) {
    eq(`parseRangeExpr: "${expr}" -> error`, typeof parseRangeExpr(expr).error, 'string');
  }
})();

// --- A cell inside any range is in range, and every cell is when there are no ranges ---

(function isInRanges_readsEachCell() {
  const b2ToD6 = [{ colMin: 1, colMax: 3, rowMin: 1, rowMax: 5 }];
  const a1ToB2OrF3Down = [
    { colMin: 0, colMax: 1, rowMin: 0, rowMax: 1 },
    { colMin: 5, colMax: 5, rowMin: 2, rowMax: Infinity }
  ];
  const cases = [
    // [rowIndex, columnIndex, ranges, where, expected]
    [5, 5, null, 'with null ranges', true],
    [2, 2, b2ToD6, 'in B2:D6', true],
    [1, 1, b2ToD6, 'in B2:D6', true],
    [2, 0, b2ToD6, 'in B2:D6', false],
    [0, 2, b2ToD6, 'in B2:D6', false],
    [0, 0, a1ToB2OrF3Down, 'in A1:B2 or F3:F', true],
    [100, 5, a1ToB2OrF3Down, 'in A1:B2 or F3:F', true],
    [2, 2, a1ToB2OrF3Down, 'in A1:B2 or F3:F', false],
  ];
  for (const [rowIndex, columnIndex, ranges, where, expected] of cases) {
    eq(`isInRanges: (${rowIndex},${columnIndex}) ${where} -> ${expected}`,
      isInRanges(rowIndex, columnIndex, ranges), expected);
  }
})();

// --- Column letters in a range expression stand for the same column in either case ---

(function parseRangeExpr_readsEitherCase() {
  for (const expr of ['f4:g8', 'F4:G8']) {
    eq(`parseRangeExpr: "${expr}" -> columns F to G, rows 4 to 8`, parseRangeExpr(expr),
      { ranges: [{ colMin: 5, colMax: 6, rowMin: 3, rowMax: 7 }] });
  }
})();

// --- A percent cell with the percent switch off ---
// toNumber reads "+2.3%" as 2.3, but with the percent switch off its percent
// sign holds the number.
(function percentCellHeldWithThePercentSwitchUnset() {
  eq('percent cell "+2.3%" held with the percent switch unset',
    classifyAt('+2.3%', {}).stretches, []);
})();

// ---------------------------------------------------------------------------
// Numbers inside quotes
// ---------------------------------------------------------------------------

// --- Each balanced ASCII double-quoted span is one masked range ---

(function quoteMaskedRangesUnit() {
  const cases = [
    ['"3 musketeers" in quotes yields one range, 0 to 14', '"3 musketeers"', [{ start: 0, end: 14 }]],
    ['a mid-string span yields one range, 8 to 26', 'He said "the answer is 42", but 7 disagreed.',
      [{ start: 8, end: 26 }]],
    ['two spans yield two ranges, 2 to 5 and 10 to 13, not merged', 'a "1" and "2" b',
      [{ start: 2, end: 5 }, { start: 10, end: 13 }]],
    ['unbalanced "hi yields no range', 'He said "hi', []],
    ['empty string yields no range', '', []],
  ];
  for (const [name, text, expected] of cases) {
    eq('quoteMasked: ' + name, getQuoteMaskedRanges(text), expected);
  }
})();

// --- A number inside double quotes is masked, and one outside is not ---

(function quoteInlineFilter() {
  const text = 'He said "the answer is 42", but 7 disagreed.';
  const matches = extractNumbersInText(text);
  const quoteRanges = getQuoteMaskedRanges(text);
  const filtered = matches.filter(m =>
    !overlapsMaskedRange(quoteRanges, m.index, m.index + m.numStr.length)
  );
  eq('quoted number: the text holds 42 as a number',
    matches.some(m => m.num === 42), true);
  eq('quoted number: 42 inside the quotes is masked',
    filtered.some(m => m.num === 42), false);
  eq('quoted number: 7 outside the quotes is not masked',
    filtered.some(m => m.num === 7), true);
  eq('quoted number: only 7 stays unmasked',
    filtered.length, 1);
})();

// --- Only ASCII double quotes mask a number ---

(function quoteScopeGuards() {
  const singleQuote = "He said '42' and 7.";
  const sqMatches = extractNumbersInText(singleQuote);
  const sqRanges = getQuoteMaskedRanges(singleQuote);
  eq('quoted number: "He said \'42\' and 7." holds no masked range',
    sqRanges.length, 0);
  eq('quoted number: 42 inside single quotes is not masked',
    sqMatches.filter(m => !overlapsMaskedRange(sqRanges, m.index, m.index + m.numStr.length))
      .some(m => m.num === 42), true);

  const typoQuote = '“the answer is 42” but 7.';
  const tqRanges = getQuoteMaskedRanges(typoQuote);
  eq('quoted number: "“the answer is 42” but 7." holds no masked range',
    tqRanges.length, 0);
  const tqMatches = extractNumbersInText(typoQuote);
  const tqFiltered = tqMatches.filter(m => !overlapsMaskedRange(tqRanges, m.index, m.index + m.numStr.length));
  eq('quoted number: 42 inside typographic quotes is not masked',
    tqFiltered.some(m => m.num === 42), true);

  const mixed = 'he said "foo 5" and 10';
  const mxRanges = getQuoteMaskedRanges(mixed);
  const mxMatches = extractNumbersInText(mixed);
  const mxFiltered = mxMatches.filter(m => !overlapsMaskedRange(mxRanges, m.index, m.index + m.numStr.length));
  eq('quoted number: 5 inside ASCII quotes is masked',
    mxFiltered.some(m => m.num === 5), false);
  eq('quoted number: 10 outside ASCII quotes is not masked',
    mxFiltered.some(m => m.num === 10), true);
})();

// ---------------------------------------------------------------------------
// A number bound to an era marker in either order is an era year; a decimal,
// a number with no marker, and a number beside an undotted lowercase marker
// or marker letters inside a word are not.
// ---------------------------------------------------------------------------
(function eraYearMaskedRanges() {
  const cases = [
    // [text, the number, is an era year]
    ['Kalki 2898 AD', '2898', true],
    ['500 BC', '500', true],
    ['AD 79', '79', true],
    ['AD79', '79', true],
    ['2898AD', '2898', true],
    ['1200 CE', '1200', true],
    ['2,898 BCE', '2,898', true],
    ['Founded AD 79.', '79', true],
    ['79 a.d.', '79', true],
    ['AD 79.5', '79.5', false],
    ['1.2898 AD', '1.2898', false],
    ['Revenue 3,000,000', '3,000,000', false],
    ['2898', '2898', false],
    ['ADELAIDE 12', '12', false],
    ['3,420 ad hoc', '3,420', false],
    ['120 bp', '120', false],
    ['5 ah', '5', false],
  ];
  for (const [text, numStr, expected] of cases) {
    const index = text.indexOf(numStr);
    eq(`era: "${text}" -> ${numStr} ${expected ? 'is' : 'is not'} an era year`,
      overlapsMaskedRange(getEraYearMaskedRanges(text), index, index + numStr.length), expected);
  }
})();

// ---------------------------------------------------------------------------
// A month name beside a day number with no year is a month-day; a date with a
// year, a month and year, a punctuated date, and a bare day are not.
// ---------------------------------------------------------------------------
(function monthDayMaskedRanges() {
  const cases = [
    // [text, spans of each month-day]
    ['Nov 29', [[0, 6]]],
    ['29 Nov', [[0, 6]]],
    ['November 29', [[0, 11]]],
    ['Nov 29th', [[0, 8]]],
    ['Sept 3', [[0, 6]]],
    ['Due Nov 29, 12,345 units', [[4, 10]]],
    ['Nov 29, 2026', []],
    ['29 Nov 2026', []],
    ['2026 Nov 29', []],
    ['Nov 2026', []],
    ['Dec-8', []],
    ['29', []],
    ['Nov 45', []],
  ];
  for (const [text, spans] of cases) {
    const named = spans.length === 0 ? 'no month-day' : `one month-day at ${spans[0][0]} to ${spans[0][1]}`;
    eq(`month-day: "${text}" reads ${named}`,
      getMonthDayMaskedRanges(text).map(({ start, end }) => [start, end]), spans);
  }
})();

// --- An era marker binds the year beside it, and the cell's other numbers round ---

// Each cell holds a second number, so a year that loses its mask shows as a
// rounded year.
(function eraMarkedYearStaysAsWritten() {
  const cases = [
    ['1066 A.D. and 12,345',   '1066 A.D. and 10,000'],
    ['1066 B.C.E. and 12,345', '1066 B.C.E. and 10,000'],
    ['1066 B.C. and 12,345',   '1066 B.C. and 10,000'],
    ['1066 C.E. and 12,345',   '1066 C.E. and 10,000'],
    ['1066 A.H. and 12,345',   '1066 A.H. and 10,000'],
    ['1066 B.P. and 12,345',   '1066 B.P. and 10,000'],
    ['1066 A.D and 12,345',    '1066 A.D and 10,000'],
    ['1066 B.C.E and 12,345',  '1066 B.C.E and 10,000'],
    ['1066 B.C and 12,345',    '1066 B.C and 10,000'],
    ['1066 C.E and 12,345',    '1066 C.E and 10,000'],
    ['1066 A.H and 12,345',    '1066 A.H and 10,000'],
    ['1066 B.P and 12,345',    '1066 B.P and 10,000'],
    ['1066 a.d. and 12,345',   '1066 a.d. and 10,000'],
    ['1066 b.c.e. and 12,345', '1066 b.c.e. and 10,000'],
    ['1066 b.c. and 12,345',   '1066 b.c. and 10,000'],
    ['1066 c.e. and 12,345',   '1066 c.e. and 10,000'],
    ['1066 a.h. and 12,345',   '1066 a.h. and 10,000'],
    ['1066 b.p. and 12,345',   '1066 b.p. and 10,000'],
    ['1066 a.d and 12,345',    '1066 a.d and 10,000'],
    ['1066 b.c.e and 12,345',  '1066 b.c.e and 10,000'],
    ['1066 b.c and 12,345',    '1066 b.c and 10,000'],
    ['1066 c.e and 12,345',    '1066 c.e and 10,000'],
    ['1066 a.h and 12,345',    '1066 a.h and 10,000'],
    ['1066 b.p and 12,345',    '1066 b.p and 10,000'],
    ['1066 AD and 12,345',     '1066 AD and 10,000'],
    ['1066 BCE and 12,345',    '1066 BCE and 10,000'],
    ['1066 BC and 12,345',     '1066 BC and 10,000'],
    ['1066 CE and 12,345',     '1066 CE and 10,000'],
    ['1066 AH and 12,345',     '1066 AH and 10,000'],
    ['1066 BP and 12,345',     '1066 BP and 10,000'],
    ['A.D. 1066 and 12,345',   'A.D. 1066 and 10,000'],
    ['B.C.E. 1066 and 12,345', 'B.C.E. 1066 and 10,000'],
    ['B.C. 1066 and 12,345',   'B.C. 1066 and 10,000'],
    ['C.E. 1066 and 12,345',   'C.E. 1066 and 10,000'],
    ['A.H. 1066 and 12,345',   'A.H. 1066 and 10,000'],
    ['B.P. 1066 and 12,345',   'B.P. 1066 and 10,000'],
    ['AH 1066 and 12,345',     'AH 1066 and 10,000'],
    ['BP 1066 and 12,345',     'BP 1066 and 10,000'],
    ['1,066 B.C. and 12,345',  '1,066 B.C. and 10,000'],
    ['1066B.C. and 12,345',    '1066B.C. and 10,000'],
    ['B.C.1066 and 12,345',    'B.C.1066 and 10,000'],
    ['10,000 B.P. and 12,345', '10,000 B.P. and 10,000'],
    ['1400 A.H. and 12,345',   '1400 A.H. and 10,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`era-marked year: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- At offset 1, a one-digit era year stays as written and the cell's other numbers round ---

(function oneDigitEraYearAtPositiveOffset() {
  const cases = [
    ['5 BC and 12,345',   '5 BC and 10,000'],
    ['9 B.C. and 12,345', '9 B.C. and 10,000'],
    ['AD 7 and 12,345',   'AD 7 and 10,000'],
    ['A.D. 5 and 12,345', 'A.D. 5 and 10,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`era-marked year at offset 1: "${text}" becomes "${expected}"`,
      simplifyColumn([text], { offsetTop: 1, offsetOther: 1 }), [expected]);
  }
})();

// --- A letter after an uppercase marker makes it part of a word, so the year before it rounds ---

(function eraMarkerInsideAWordLeavesTheYear() {
  const cases = [
    ['1066 ADD and 12,345', '1,000 ADD and 10,000'],
    ['1066 BCD and 12,345', '1,000 BCD and 10,000'],
    ['1066 ADX and 12,345', '1,000 ADX and 10,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`era-marked year: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// =============================================================================
// A date at year, decade, or century becomes its year, decade, or century
// =============================================================================

// ---------------------------------------------------------------------------
// A named-month date and a bare year at year, decade, and century
// ---------------------------------------------------------------------------
(function dateRoundWorkedExamples() {
  const cases = [
    // input              granularity  expected
    ['Jun 21, 2020',      'year',      '2020'],
    ['Jun 21, 2020',      'decade',    '2020'],
    ['Jun 21, 2020',      'century',   '2000'],
    ['Dec 21, 2020',      'year',      '2020'],
    ['Dec 21, 2020',      'decade',    '2020'],
    ['Dec 21, 2020',      'century',   '2000'],
    ['Jun 21, 2025',      'year',      '2025'],
    ['Jun 21, 2025',      'decade',    '2020'],
    ['Jun 21, 2025',      'century',   '2000'],
    ['Apr 11, 2026',      'year',      '2026'],
    ['Apr 11, 2026',      'decade',    '2020'],
    ['Apr 11, 2026',      'century',   '2000'],
    ['May 9, 2026',       'year',      '2026'],
    ['May 9, 2026',       'decade',    '2020'],
    ['May 9, 2026',       'century',   '2000'],
    ['Jun 30, 2024',      'year',      '2024'],
    ['Jun 30, 2024',      'decade',    '2020'],
    ['Jun 30, 2024',      'century',   '2000'],
    ['Jul 1, 2024',       'year',      '2024'],
    ['Jul 1, 2024',       'decade',    '2020'],
    ['Jul 1, 2024',       'century',   '2000'],
    ['December 13, 2096', 'year',      '2096'],
    ['December 13, 2096', 'decade',    '2090'],
    ['December 13, 2096', 'century',   '2000'],
    ['Dec 31, 2029',      'decade',    '2020'],
    ['Jan 1, 2030',       'decade',    '2030'],
    ['Dec 31, 2099',      'century',   '2000'],
    ['1975',              'year',      '1975'],
    ['1975',              'decade',    '1970'],
    ['1975',              'century',   '1900'],
  ];

  for (const [input, gran, expected] of cases) {
    eq(`worked-example: "${input}" at ${gran} -> "${expected}"`,
      roundDateText(input, gran), expected);
  }
})();

// ---------------------------------------------------------------------------
// Shape equivalence — same logical date, different textual forms
// All forms of Jun 21, 2020 must round identically.
// ---------------------------------------------------------------------------
(function dateRoundShapeEquivalence() {
  const shapes = [
    'Jun 21, 2020',
    '2020/06/21',
    '2020-06-21',
    '2020 June 21',
    '21 June 2020',
  ];
  // '06-21-2020' is an all-numeric date, which the column post-pass reads and
  // roundDateText holds. The roundTable check below covers it: in a one-row
  // column, a second part above 12 makes the format hint month-first, so the
  // date reads as June 21 and rounds like the other shapes.

  for (const shape of shapes) {
    eq(`shape-equiv: "${shape}" year -> "2020"`,   roundDateText(shape, 'year'),    '2020');
    eq(`shape-equiv: "${shape}" decade -> "2020"`, roundDateText(shape, 'decade'),  '2020');
    eq(`shape-equiv: "${shape}" century -> "2000"`,roundDateText(shape, 'century'), '2000');
  }

  // The all-numeric form '06-21-2020' through roundTable.
  withCreateTreeWalker(function() {
    function runDateCell(text, gran) {
      const tbl = makeMockTable([[{ tag: 'td', text }]]);
      tbl.rows[0].cells[0].querySelectorAll = () => [];
      roundTable(tbl, roundTableOpts({ simplifyDates: true, dateGranularity: gran }));
      return tbl.rows[0].cells[0].innerText;
    }
    eq('shape-equiv (table cell): "06-21-2020" year -> "2020"',    runDateCell('06-21-2020', 'year'),    '2020');
    eq('shape-equiv (table cell): "06-21-2020" decade -> "2020"',  runDateCell('06-21-2020', 'decade'),  '2020');
    eq('shape-equiv (table cell): "06-21-2020" century -> "2000"', runDateCell('06-21-2020', 'century'), '2000');
  });
})();

// ---------------------------------------------------------------------------
// A date passed in at year, decade, or century becomes a four-digit year
// ---------------------------------------------------------------------------
(function dateRoundReturnType() {
  for (const year of [2020, 1975, 2000, 2099]) {
    const d = { year, start: 0, end: 10, dayCut: { start: 7, end: 10 } };
    for (const gran of ['year', 'decade', 'century']) {
      const result = roundDateText(`${year}-12-31`, gran, [d]);
      eq(`roundDateText: a passed date ${year}-12-31 at ${gran} returns a four-digit year`,
        typeof result === 'string' && /^\d{4}$/.test(result), true);
    }
  }
})();

// ---------------------------------------------------------------------------
// A bare year already on its decade — "2020" at decade granularity — keeps
// its text, and roundTable leaves the cell unmarked.
// ---------------------------------------------------------------------------
(function dateRoundBareYearNoOp() {
  // Via roundTable: the cell should NOT get the rounded class.
  withCreateTreeWalker(function() {
    const tbl = makeMockTable([[{ tag: 'td', text: '2020' }]]);
    tbl.rows[0].cells[0].querySelectorAll = () => [];
    roundTable(tbl, roundTableOpts({ simplifyDates: true, dateGranularity: 'decade' }));
    eq('bare-year no-op: "2020" at decade not marked as rounded',
      tbl.rows[0].cells[0].classList.contains('dr-ext-rounded'), false);
  });
})();

// --- Each switch holds its default value ---

(function switchDefaults() {
  eq('DR_DEFAULTS: simplifyMixedCurrency = true',
    DR_DEFAULTS.simplifyMixedCurrency, true);
  eq('DR_DEFAULTS: simplifyMixedPercent = true',
    DR_DEFAULTS.simplifyMixedPercent, true);
  eq('DR_DEFAULTS: simplifyDates = true',
    DR_DEFAULTS.simplifyDates, true);
  eq('DR_DEFAULTS: simplifyTimes = false',
    DR_DEFAULTS.simplifyTimes, false);
  eq('DR_DEFAULTS: simplifyFirstRow = false',
    DR_DEFAULTS.simplifyFirstRow, false);
  eq('DR_DEFAULTS: simplifyFirstColumn = false',
    DR_DEFAULTS.simplifyFirstColumn, false);
})();

// --- A unit number reads as one number ---

(function matchUnitNumber_shapes() {
  if (typeof matchUnitNumber !== 'function') {
    eq('matchUnitNumber: the function exists', false, true);
    return;
  }
  const m = (text) => {
    const found = matchUnitNumber(text);
    return found && { numStr: found.numStr, index: found.index };
  };
  const cases = [
    ['a magnitude suffix directly after the number', '4.91tn', '4.91', 0],
    ['a one-letter magnitude suffix', '41.31m', '41.31', 0],
    ['a magnitude suffix after one space, any case', '5.2 Bn', '5.2', 0],
    ['an upper-case magnitude suffix', '10K', '10', 0],
    ['a currency code before the number', 'CAD45.67', '45.67', 3],
    ['a currency code then a currency sign', 'CAD$45.67', '45.67', 4],
    ['a currency sign then a currency code', '$CAD45.67', '45.67', 4],
    ['a currency code and one space', 'CAD 45.67', '45.67', 4],
    ['a currency code and a magnitude suffix', 'CAD45.67m', '45.67', 3],
    ['a currency code after the number', '45.67 CAD', '45.67', 0],
    ['a grouped number with a currency code after it', '1,234 USD', '1,234', 0],
    ['a currency sign and a magnitude suffix', '$4.91tn', '4.91', 1],
    ['a negative number with a magnitude suffix', '-2.5bn', '-2.5', 0],
    ['the index counts the text\'s own whitespace', ' 41.31m ', '41.31', 1],
  ];
  for (const [name, text, numStr, index] of cases) {
    eq('matchUnitNumber: ' + name, m(text), { numStr, index });
  }
  eq('matchUnitNumber: the match carries the number\'s value', matchUnitNumber('41.31m').num, 41.31);

  for (const text of ['DT1234', 'cust15', 'XYZ45.67', '45.67kg', '4.91tnx', 'm45', '45.67', '$45.67',
    'CAD', '12 of 40', 'usd45', 'CAD45.67 USD', '4.91  tn', 'Revenue 500m']) {
    eq('matchUnitNumber: "' + text + '" is not a unit number', matchUnitNumber(text), null);
  }
})();

// --- With the currency switch off, a listed currency code holds the number it touches ---

(function currencyCodes_holdANumberWithCurrencyOff() {
  eq('currency code: "CAD45.67m" holds its number with currency off',
    classifyAt('CAD45.67m', LADDER_OPTS_CURRENCY_OFF).stretches, []);
  eq('currency code: "CADENCE 12" rounds its number with currency off',
    stretchTexts('CADENCE 12', classifyAt('CADENCE 12', LADDER_OPTS_CURRENCY_OFF)), ['12']);
  eq('currency code: "usd 12" rounds its number with currency off',
    stretchTexts('usd 12', classifyAt('usd 12', LADDER_OPTS_CURRENCY_OFF)), ['12']);
})();

// --- A long text with many near starts takes time linear in its length ---
// The header of core/identifiers.js holds the reason.

(function identifierSpans_runInLinearTime() {
  const texts = [
    '-a'.repeat(50000),
    '1-'.repeat(50000),
    '1.'.repeat(50000),
    'a:'.repeat(50000),
    'x@'.repeat(50000),
    'ISBN 9'.repeat(20000),
    'A1'.repeat(50000),
    'ISBN' + ' '.repeat(100000) + 'x',
    '1 '.repeat(50000) + 'x',
    '416-555-1234' + ' '.repeat(100000) + 'x',
    '0'.repeat(100000) + '.1',
    'ab.'.repeat(50000),
    '1:'.repeat(50000) + '192.0.2.1',
    ' a.co:80/'.repeat(20000),
  ];
  const started = Date.now();
  for (const text of texts) getIdentifierMaskedRanges(text);
  eq('identifier shape inside text: fourteen texts of at least 100,000 characters scan in under a second',
    Date.now() - started < 1000, true);
  const wholeCellStarted = Date.now();
  matchIdentifierShape('ISBN' + ' '.repeat(100000) + 'x');
  eq('identifier shape: a 100,000-character cell after "ISBN" tests in under a second',
    Date.now() - wholeCellStarted < 1000, true);
})();

(function numbersInText_runInLinearTime() {
  const text = 'e' + '\u0301'.repeat(20000) + ' 12';
  const started = Date.now();
  eq('numbers in text: a number after 20,000 combining marks is found', extractNumbersInText(text).map(m => m.numStr), ['12']);
  eq('numbers in text: a text with 20,000 combining marks scans in under a second', Date.now() - started < 1000, true);
})();

// --- A cell of 100,000 digits and then an underscore holds no number, and the scan ends within 100 ms ---

(function extractNumbersInText_longDigitRunBeforeAnUnderscore() {
  const text = '1'.repeat(100000) + '_';
  const started = Date.now();
  eq('extractNumbersInText: 100,000 digits and then an underscore hold no number', extractNumbersInText(text), []);
  eq('extractNumbersInText: 100,000 digits and then an underscore scan within 100 ms', Date.now() - started <= 100, true);
})();

// --- "x_1" and then 20,000 groups of " 234" hold no number, and the scan ends within 100 ms ---

(function extractNumbersInText_longJoinedRun() {
  const text = 'x_1' + ' 234'.repeat(20000);
  const started = Date.now();
  eq('extractNumbersInText: "x_1" and 20,000 groups of " 234" hold no number', extractNumbersInText(text), []);
  eq('extractNumbersInText: "x_1" and 20,000 groups of " 234" scan within 100 ms', Date.now() - started <= 100, true);
})();

// --- In a cell of many numbers, a leading-zero run that stands alone is an identifier, and one that is a group of a longer number is not ---

(function leadingZeroRuns_inALongCell() {
  eq('identifier shape inside text: "a 1,034 b 007 c 1 034 567 d 0012 " three times keeps each "007" and "0012"',
    getIdentifierMaskedRanges('a 1,034 b 007 c 1 034 567 d 0012 '.repeat(3)),
    [0, 33, 66].flatMap((at) => [{ start: at + 10, end: at + 13 }, { start: at + 28, end: at + 32 }]));
  eq('identifier shape inside text: a cell of 9,000 dates holds 18,000 leading-zero runs',
    getIdentifierMaskedRanges('2021-06-03 '.repeat(9000)).length, 18000);
})();

// --- The search for leading-zero runs takes time in step with the cell's length ---

(function leadingZeroRuns_scanTime() {
  const text = '2021-06-03 '.repeat(9000);
  const started = Date.now();
  getIdentifierMaskedRanges(text);
  eq('identifier shape inside text: a 99,000-character cell of 9,000 dates scans in under a second',
    Date.now() - started < 1000, true);
})();

// --- An identifier stays as written, alone in a cell and among words, while the numbers around it round ---

(function identifierShapes_stayAsWritten() {
  const identifiers = [
    ['IPv4 address', '0.0.0.0'],
    ['IPv4 address', '9.9.9.9'],
    ['IPv4 address', '10.10.10.10'],
    ['IPv4 address', '99.99.99.99'],
    ['IPv4 address', '100.100.100.100'],
    ['IPv4 address', '199.199.199.199'],
    ['IPv4 address', '200.200.200.200'],
    ['IPv4 address', '249.249.249.249'],
    ['IPv4 address', '250.250.250.250'],
    ['IPv4 address', '255.255.255.255'],
    ['IPv4 address', '192.168.0.1'],
    ['IPv4 address', '255.249.199.99'],
    ['IPv4 address', '10.99.250.100'],
    ['IPv4 address with a port number', '0.0.0.0:8080'],
    ['IPv4 address with a port number', '192.168.0.1:443'],
    ['IPv4 address with a port number', '10.0.0.1:65535'],
    ['IPv4 address with a port number', '192.168.1.1:53'],
    ['IPv4 address with a port number', '10.0.0.12:53'],
    ['host name with a port number', 'localhost:8080'],
    ['host name with a port number', 'LOCALHOST:3000'],
    ['host name with a port number', 'example.com:8080'],
    ['host name with a port number', 'db-1.prod.example.com:5432'],
    ['host name with a port number', 'API.Example.COM:443'],
    ['file name with a line number', 'entry.js:148'],
    ['IPv6 address', '1020:3040:5060:7080:9010:2030:4050:6070'],
    ['IPv6 address', '0:1020:0:3040:0:5060:0:7080'],
    ['IPv6 address', '1020:0:3040:0:5060:0:7080:0'],
    ['IPv6 address', '1020:3040:5060:7080:9010:2030:4050::'],
    ['IPv6 address', '1020:3040:5060:7080:9010:2030::4050'],
    ['IPv6 address', '1020:3040:5060:7080:9010::2030'],
    ['IPv6 address', '1020:3040:5060:7080::9010'],
    ['IPv6 address', '1020:3040:5060::7080'],
    ['IPv6 address', '1020:3040::5060'],
    ['IPv6 address', '1020::3040'],
    ['IPv6 address', '::1020:3040:5060:7080:9010:2030:4050'],
    ['IPv6 address', '0:0:0:0:0:0:0::'],
    ['IPv6 address', '0:0:0:0:0:0::1020'],
    ['IPv6 address', '0:0:0:0:0::1020'],
    ['IPv6 address', '0:0:0:0::1020'],
    ['IPv6 address', '0:0:0::1020'],
    ['IPv6 address', '0:0::1020'],
    ['IPv6 address', '0::1020'],
    ['IPv6 address', '::0:1020:3040:5060:7080:9010:2030'],
    ['IPv6 address', '::1020'],
    ['IPv6 address', '::0'],
    ['IPv6 address', '1020::'],
    ['IPv6 address', '0::'],
    ['IPv6 address', '::'],
    ['IPv6 address', '1020::3040:5060'],
    ['IPv6 address', '1020:3040::5060:7080'],
    ['IPv6 address', '1020::3040:5060:7080:9010:2030:4050'],
    ['IPv6 address', '2001:db8::8a2e:370:7334'],
    ['IPv6 address after a label', 'IPv6:2001:db8::1'],
    ['IPv6 address ending in an IPv4 address', '64:ff9b::192.0.2.33'],
    ['IPv6 address ending in an IPv4 address', '::ffff:192.0.2.128'],
    ['IPv6 address ending in an IPv4 address', '2001:db8:1:2:3:4:192.0.2.1'],
    ['IPv6 address ending in an IPv4 address', '1::2:192.0.2.1'],
    ['IPv6 address ending in an IPv4 address, in brackets with a port number', '[64:ff9b::192.0.2.33]:8080'],
    ['host name', 'db-12.prod.example.com'],
    ['host name', '1234.co'],
    ['file name', 'report-2024.pdf'],
    ['host name with a path', 'example.com/users/4217'],
    ['host name with a fragment', 'example.com#sec-12'],
    ['host name with a port number and a path', 'localhost:3000/api/users/4217'],
    ['host name with a port number and a query', 'localhost:3000?q=12'],
    ['IPv4 address with a port number and a path', '10.0.0.1:8080/item/123'],
    ['IPv6 address in brackets with a port number and a path', '[2001:db8::1]:8080/item/123'],
    ['IPv4 address with a prefix length', '10.0.0.0/8'],
    ['IPv6 address with a prefix length', 'fe80::1/64'],
    ['IPv6 address with a prefix length', '2001:db8::/32'],
    ['IPv6 address ending in an IPv4 address, with a prefix length', '::ffff:192.0.2.128/96'],
    ['IPv6 address with a query', '2001:db8::1?x=12'],
    ['colon-joined run', '16:9:4'],
    ['colon-joined run', '100:250:375'],
    ['colon-joined run', '12345:678:9'],
    ['colon-joined run', '125:30:00'],
    ['colon-joined run', '1250:300'],
    ['key fingerprint', 'MD5:43:51:43:a1:b5:fc:8b:b7:0a:3a:a9:b1:0f:66:73:a8'],
    ['key fingerprint', '12:34:56:78:90:12:34:56:78'],
    ['key fingerprint', 'fc:12:ab:cd'],
    ['IPv6 address in brackets', '[2001:db8::1]'],
    ['IPv6 address in brackets with a port number', '[2001:db8::1]:8080'],
    ['IPv6 address in brackets with a port number', '[::]:8080'],
    ['IPv6 address with a port number, netstat style', ':::8080'],
    ['IPv6 address in brackets with a port number', '[2001:db8::8a2e:370:7334]:443'],
    ['phone number', '416-555-1234'],
    ['phone number', '416.555.1234'],
    ['phone number', '416 555-1234'],
    ['phone number', '416-555.1234'],
    ['phone number', '1-800-555-0199'],
    ['phone number', '1.800.555.0199'],
    ['phone number', '1800-555-0199'],
    ['phone number', '1 800 555-0199'],
    ['phone number', '+1-416-555-1234'],
    ['phone number', '+1.416.555.1234'],
    ['phone number', '+1416-555-1234'],
    ['phone number', '+416-555-1234'],
    ['phone number', '(416) 555-1234'],
    ['phone number', '(416)555-1234'],
    ['phone number', '(416) 555 1234'],
    ['phone number', '(416) 555.1234'],
    ['phone number', '(416)555 1234'],
    ['phone number', '1 (416) 555-1234'],
    ['phone number', '1(416)555-1234'],
    ['phone number', '1-(416) 555-1234'],
    ['phone number', '1.(416) 555-1234'],
    ['phone number', '1(416) 555-1234'],
    ['phone number', '+1 (416) 555-1234'],
    ['phone number', '+1(416)555-1234'],
    ['phone number', '+1-(416)555-1234'],
    ['phone number', '+1.(416)555-1234'],
    ['email address', 'a@b.c'],
    ['email address', 'x@y.co'],
    ['email address', 'name@domain.org'],
    ['email address', 'first.last@mail.example.co.uk'],
    ['email address', 'a@b.c.d'],
    ['email address', '1234@b.co'],
    ['email address', '1234@b.c.d'],
    ['email address', '1234@mail.example.co.uk'],
    ['web address', 'http://a.co/1,234'],
    ['web address', 'https://a.co/1,234'],
    ['web address', 'www.a.co/1,234'],
    ['web address', 'HTTPS://A.CO/1,234'],
    ['web address', 'http://1,234'],
    ['ISBN with the word', 'ISBN 0-306-40615-2'],
    ['ISBN with the word', 'ISBN:0306406152'],
    ['ISBN with the word', 'ISBN: 0306406152'],
    ['ISBN with the word', 'ISBN : 0306406152'],
    ['ISBN with the word', 'ISBN 0306406152'],
    ['ISBN with the word', 'ISBN 0 306 40615 2'],
    ['ISBN with the word', 'ISBN-10 0-306-40615-2'],
    ['ISBN with the word', 'ISBN-10: 0-306-40615-2'],
    ['ISBN with the word', 'ISBN-13: 978-0-306-40615-7'],
    ['ISBN with the word', 'ISBN0-306-40615-2'],
    ['ISBN with the word', 'ISBN-10:0-306-40615-2'],
    ['ISBN with the word', 'ISBN 978 0 306 40615 7'],
    ['ISBN with the word', 'ISBN 9780306406157'],
    ['ISBN with the word', 'isbn 979-10-90636-07-1'],
    ['ISBN with the word', 'ISBN 0-8044-2957-X'],
    ['ISBN with the word', 'ISBN 080442957X'],
    ['postal code', 'M5V 2T6'],
    ['postal code', 'M5V2T6'],
    ['postal code', 'K1A 0B1'],
    ['postal code', 'SW1A 1AA'],
    ['postal code', 'SW1A1AA'],
    ['postal code', 'M1 1AE'],
    ['postal code', 'M11AE'],
    ['postal code', 'W1A 0AX'],
    ['postal code', 'EC1A 1BB'],
    ['postal code', 'B33 8TH'],
    ['postal code', '90210-1234'],
    ['leading-zero run', '007'],
    ['leading-zero run', '01234'],
    ['leading-zero run', '0012345678'],
    ['leading-zero run', '00'],
    ['leading-zero run', '02134'],
    ['number with a base prefix', '0x1E5'],
    ['number with a base prefix', '0o17'],
    ['number with a base prefix', '0b101'],
  ];
  for (const [shape, identifier] of identifiers) {
    eq(`${shape}: "${identifier}" alone stays as written`, simplifyColumn([identifier], {}), [identifier]);
    eq(`${shape}: "Ref ${identifier} with 12,345 units" becomes "Ref ${identifier} with 10,000 units"`,
      simplifyColumn([`Ref ${identifier} with 12,345 units`], {}), [`Ref ${identifier} with 10,000 units`]);
  }
})();

// --- An identifier after a lone digit group or a minus sign stays as written ---

(function identifierAfterANumberOrSign_staysAsWritten() {
  const cases = [
    ['Rack 4 250.200.10.1', 'Rack 4 250.200.10.1'],
    ['Rack 4 250.200.10.1 with 12,345 units', 'Rack 4 250.200.10.1 with 10,000 units'],
    ['Range -::2000:2000:2000:2000:2000:2000:2000', 'Range -::2000:2000:2000:2000:2000:2000:2000'],
    ['Range -::2000:2000:2000:2000:2000:2000:2000 with 12,345 units', 'Range -::2000:2000:2000:2000:2000:2000:2000 with 10,000 units'],
    ['Ext 2 416 555.1234', 'Ext 2 416 555.1234'],
    ['Ext 2 416 555.1234 with 12,345 units', 'Ext 2 416 555.1234 with 10,000 units'],
  ];
  for (const [text, expected] of cases) {
    eq(`identifier after a number or sign: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- An identifier shape followed by a letter, a digit, an underscore, or a period and a word character holds no identifier ---
// The comment above SPAN_START and SPAN_END in core/identifiers.js holds the reason.

(function identifierEnd_aWordCharacterAfterAShapeHoldsNoIdentifier() {
  const cases = [
    ['Rate 416-555-1234.5 and 12,345', 'Rate 400-550-1,000 and 10,000'],
    ['Rate 416-555-1234.a and 12,345', 'Rate 400-550-1,000.a and 10,000'],
    ['Rate 416-555-1234x and 12,345', 'Rate 400-550-1,000x and 10,000'],
    ['Rate 416-555-1234_ and 12,345', 'Rate 400-550-1234_ and 10,000'],
    ['416-555-12345', '400-550-10,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`identifier end: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- A sentence's period or comma after an identifier shape still ends it ---

(function identifierEnd_aSentencePunctuationMarkAfterAShapeEndsIt() {
  const cases = [
    ['Call 416-555-1234. Then 12,345', 'Call 416-555-1234. Then 10,000'],
    ['Call 416-555-1234, then 12,345', 'Call 416-555-1234, then 10,000'],
    ['Host 192.168.0.1. Then 12,345', 'Host 192.168.0.1. Then 10,000'],
    ['Ship 0123. And 12,345', 'Ship 0123. And 10,000'],
    ['416-555-1234.', '416-555-1234.'],
  ];
  for (const [text, expected] of cases) {
    eq(`identifier end: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- Digit groups split by whitespace stay as written only when they fill the cell ---

(function digitGroups_fillingTheCellStayAsWritten() {
  const cases = [
    ['12  345  6789', '12  345  6789'],
    ['1   2345', '1   2345'],
    ['12 345 6789', '12 345 6789'],
    ['416 555 1234', '416 555 1234'],
    ['1 800 555 0199', '1 800 555 0199'],
    ['1800 555 0199', '1800 555 0199'],
    ['+1 416 555 1234', '+1 416 555 1234'],
    ['+416 555 1234', '+416 555 1234'],
    ['1 2345', '1 2345'],
    ['$ 4165 5512', '$ 4165 5512'],
    ['(4165 5512)', '(4165 5512)'],
    ['12  55.1234', '12  55.1234'],
    ['1 2345.678', '1 2345.678'],
    ['x 416 555 1234', 'x 400 550 1,000'],
    ['Ref 416 555 1234 with 12,345 units', 'Ref 400 550 1,000 with 10,000 units'],
    ['Ref 12  345  6789 with 12,345 units', 'Ref 10  350  7,000 with 10,000 units'],
  ];
  for (const [text, expected] of cases) {
    eq(`digit groups split by whitespace: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- A number after an email address, or after an "@" with no dot after it, rounds ---

(function emailAddresses_aNumberAfterOneRounds() {
  const cases = [
    ['a@b 1234', 'a@b 1,000'],
    ['Mail a@b.co 1234 now', 'Mail a@b.co 1,000 now'],
  ];
  for (const [text, expected] of cases) {
    eq(`email address: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

(function isbns_withoutTheWordStayAsWrittenOnlyWhenTheyFillTheCell() {
  const cases = [
    ['978-0-306-40615-7', '978-0-306-40615-7'],
    ['978 0 306 40615 7', '978 0 306 40615 7'],
    ['0-306-40615-2', '0-306-40615-2'],
    ['0 306 40615 2', '0 306 40615 2'],
    ['0-8044-2957-X', '0-8044-2957-X'],
    ['Ref 0-306-40615-2 with 12,345 units', 'Ref 0-300-40,000-2 with 10,000 units'],
  ];
  for (const [text, expected] of cases) {
    eq(`ISBN without the word: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- An address keeps a date or a time inside it, alone in a cell or among words; a date or a time outside it changes ---

(function addresses_aDateOrTimeInsideOneStaysAsWritten() {
  const cases = [
    ['https://example.com/2020-07-21/post', 'https://example.com/2020-07-21/post'],
    ['www.example.com/2020-07-21/post', 'www.example.com/2020-07-21/post'],
    ['example.com:8080/2020-07-21/post', 'example.com:8080/2020-07-21/post'],
    ['See example.com:8080/2020-07-21/post for 12,345', 'See example.com:8080/2020-07-21/post for 10,000'],
    ['See https://example.com/2020-07-21/post for 12,345', 'See https://example.com/2020-07-21/post for 10,000'],
    ['Mail ops-2024-07-21@example.com about 12,345', 'Mail ops-2024-07-21@example.com about 10,000'],
    ['Log https://example.com/log?at=2025-03-14T16:38:00Z at 19:54', 'Log https://example.com/log?at=2025-03-14T16:38:00Z at 20:00'],
    ['Host 192.168.1.1:22 at 19:54', 'Host 192.168.1.1:22 at 20:00'],
    ['Posted 2020-07-21 at https://example.com/post', 'Posted 2020 at https://example.com/post'],
  ];
  for (const [text, expected] of cases) {
    eq(`address: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- A number outside a host name rounds: after a dot and a space, before a last label that is not letters alone, or after the comma that ends a host name ---

(function hostNames_aNumberOutsideOneRounds() {
  const cases = [
    ['approx. 12.5m', 'approx. 15m'],
    ['Total 12.5k', 'Total 15k'],
    ['12.5km', '15km'],
    ['Visit example.com, then 12,345', 'Visit example.com, then 10,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`host name: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- A leading-zero run that is one group of a longer number rounds with it ---

(function leadingZeroRuns_aGroupOfALongerNumberRoundsWithIt() {
  const cases = [
    ['Revenue 1,034 and 12,345', 'Revenue 1,000 and 10,000'],
    ['Revenue 1 034 567 and 12,345', 'Revenue 1,000,000 and 10,000'],
    ['Revenue 1,034,567 and 12,345', 'Revenue 1,000,000 and 10,000'],
    ['Revenue 034 567 and 12,345', 'Revenue 35,000 and 10,000'],
    ['Revenue -034 567 and 12,345', 'Revenue -35,000 and 10,000'],
    ['1,034', '1,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`leading-zero run in a number: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- A leading-zero run followed by a decimal part rounds as a number ---

(function leadingZeroRuns_followedByADecimalPartRoundAsANumber() {
  eq('leading-zero run: "Revenue 0123.45 and 12,345" becomes "Revenue 100 and 10,000"',
    simplifyColumn(['Revenue 0123.45 and 12,345'], {}), ['Revenue 100 and 10,000']);
})();

// --- A leading-zero run after a minus sign or beside a lone zero is an identifier ---

(function leadingZeroRuns_afterAMinusSignOrBesideAZero() {
  const cases = [
    ['-0123', '-0123'],
    ['Note -0123 and 12,345', 'Note -0123 and 10,000'],
    ['0123', '0123'],
    ['Note 0 and 0123 and 12,345', 'Note 0 and 0123 and 10,000'],
  ];
  for (const [text, expected] of cases) {
    eq(`leading-zero run: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- An empty cell stays empty ---

eq('empty cell: "" stays empty', simplifyColumn([''], {}), ['']);

// --- With the currency switch off, a cell of many numbers classifies in time in step with its length ---

(function currencySign_classifyTime() {
  const started = Date.now();
  classifyAt('$1 - '.repeat(10000), LADDER_OPTS_CURRENCY_OFF);
  eq('currency sign: a 50,000-character cell of 10,000 "$1 - " reads in under a second with currency off',
    Date.now() - started < 1000, true);
})();

// --- With the currency switch off, a sign holds a number only within 24 characters before it ---

(function currencySign_inALongCell() {
  const roundedTexts = (text) => stretchTexts(text, classifyAt(text, LADDER_OPTS_CURRENCY_OFF));
  eq('currency sign: a cell of 10,000 "$1 - " holds every number with currency off',
    classifyAt('$1 - '.repeat(10000), LADDER_OPTS_CURRENCY_OFF).stretches, []);
  eq('currency sign: "$" and 23 spaces before "12" holds the number with currency off',
    classifyAt('$' + ' '.repeat(23) + '12', LADDER_OPTS_CURRENCY_OFF).stretches, []);
  eq('currency sign: "$" and 24 spaces before "12" rounds the number with currency off',
    roundedTexts('$' + ' '.repeat(24) + '12'), ['12']);
  eq('currency sign: "YEAR" and 23 spaces before "12" rounds the number with currency off',
    roundedTexts('YEAR' + ' '.repeat(23) + '12'), ['12']);
  eq('currency sign: "COUNTRY" and 21 spaces before "12" rounds the number with currency off',
    roundedTexts('COUNTRY' + ' '.repeat(21) + '12'), ['12']);
  eq('currency sign: "ZUSD" and 21 spaces before "12" rounds the number with currency off',
    roundedTexts('ZUSD' + ' '.repeat(21) + '12'), ['12']);
  eq('currency sign: "INDUSTRY 1,234,567,890.123 – 15" rounds both numbers with currency off',
    roundedTexts('INDUSTRY 1,234,567,890.123 – 15'), ['1,234,567,890.123', '15']);
  eq('currency sign: "12 - 18,000,000,000,000 USD" holds both numbers with currency off',
    roundedTexts('12 - 18,000,000,000,000 USD'), []);
  eq('currency sign: "12", 30 spaces, and "- 18 USD" holds both numbers with currency off',
    roundedTexts('12' + ' '.repeat(30) + '- 18 USD'), []);
})();

// --- With the percent switch off, a percent sign holds a number only within 24 characters before it ---

(function percentSign_inALongCell() {
  const percentOff = Object.assign({}, LADDER_OPTS, { simplifyMixedPercent: false });
  const roundedTexts = (text) => stretchTexts(text, classifyAt(text, percentOff));
  eq('percent sign: "12%" and 20 spaces then "to 18" holds both numbers with the percent switch off',
    roundedTexts('12%' + ' '.repeat(20) + 'to 18'), []);
  eq('percent sign: "12%" and 21 spaces then "to 18" rounds "18" with the percent switch off',
    roundedTexts('12%' + ' '.repeat(21) + 'to 18'), ['18']);
})();

// ---------------------------------------------------------------------------
// Sign-aware half-step, the order of magnitude floor, and the integer offset floor
// ---------------------------------------------------------------------------
(function halfStepFloorCases() {
  const cases = [
    { v: 87054321, expected: { '2': 10000000, '1.5': 100000000, '1': 100000000,
      '0.5': 100000000, '0': 90000000, '-0.5': 85000000, '-1': 87000000,
      '-1.5': 87000000, '-2': 87100000 } },
    { v: 47054321, expected: { '2': 10000000, '1.5': 10000000, '1': 10000000,
      '0.5': 50000000, '0': 50000000, '-0.5': 45000000, '-1': 47000000,
      '-1.5': 47000000, '-2': 47100000 } },
    { v: 17054321, expected: { '2': 10000000, '1.5': 10000000, '1': 10000000,
      '0.5': 10000000, '0': 20000000, '-0.5': 15000000, '-1': 17000000,
      '-1.5': 17000000, '-2': 17100000 } },
  ];
  const offsets = [2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5, -2];
  const rows = [];
  for (const row of cases) {
    for (const off of offsets) rows.push([row.v, off, row.expected[String(off)]]);
  }
  rows.push(
    [-87054321, -0.5, -85000000],
    [0, 1.5, 0],
  );
  for (const [v, off, expected] of rows) {
    eq(`offset cases: roundWithOffset(${v}, ${off}) returns ${expected}`,
      roundWithOffset(v, off), expected);
  }
})();

(function quarterStepCases() {
  const cases = [
    [87054321,  0.25,  75000000],
    [87054321, -0.25,  87500000],
    [47054321,  0.25,  50000000],
    [47054321, -0.25,  47500000],
    [17054321,  0.25,  25000000],
    [17054321, -0.25,  17500000],
    // A fractional offset above 1 in size also gets the integer offset floor.
    [87054321,  1.25, 100000000],  // integer offset floor: 87M at 1 is 100M
    [87054321, -1.25,  87000000],  // integer offset floor: 87M at -1 is 87M
  ];
  for (const [v, off, expected] of cases) {
    eq(`quarter-step cases: roundWithOffset(${v}, ${off}) returns ${expected}`,
      roundWithOffset(v, off), expected);
  }
})();

(function halfStepMonotonicity() {
  const values = [73, 4591, 63538, 162583, 400000];
  for (const off of [1, 0.5]) {
    const out = values.map(v => roundWithOffset(v, off));
    let monotonic = true;
    for (let i = 1; i < out.length; i++) {
      if (out[i] < out[i - 1]) { monotonic = false; break; }
    }
    eq(`${values.join(', ')} at offset ${off} round to a non-decreasing list`,
      monotonic, true);
  }
})();

// --- Shared case table (js/round-dynamic-cases.json) ---
// js/tests.js and python/tests/ run the same table; docs/design.md "Python
// runs its own copy, held to one case table" holds the reason.
(function sharedCaseTable() {
  const sharedCaseGroups = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'js', 'round-dynamic-cases.json'), 'utf8')
  );

  // A case with no offset or num_top runs at the extension's own
  // defaults, so the table also checks that those match the other copies.
  const SHARED_DEFAULT_OFFSET = DR_DEFAULTS.offsetTop;
  const SHARED_DEFAULT_NUM_TOP = DR_DEFAULTS.numTop;

  for (const group of sharedCaseGroups) {
    for (const c of group.cases) {
      const { input, params, expected } = c;
      const name = `[shared] ${group.description}: ${JSON.stringify(input)}`;
      if (Array.isArray(input)) {
        const oTop = params.offset_top === undefined ? SHARED_DEFAULT_OFFSET : params.offset_top;
        const oOther = params.offset_other === undefined ? oTop : params.offset_other;
        const nTop = params.num_top === undefined ? SHARED_DEFAULT_NUM_TOP : params.num_top;
        const nums = input.map((v) => toNumber(v));
        const maxMag = findMaxMagnitude([nums]);
        const actual = input.map((v, i) => (nums[i] === null ? v : roundValueSetAware(nums[i], maxMag, oTop, oOther, nTop)));
        eq(name, actual, expected);
      } else {
        const offset = params.offset_top === undefined ? SHARED_DEFAULT_OFFSET : params.offset_top;
        const num = toNumber(input);
        const actual = num === null ? input : roundWithOffset(num, offset);
        eq(name, actual, expected);
      }
    }
  }
})();

// --- Lens metrics case table (js/lens-metrics-cases.json) ---
(function lensMetricsCaseTable() {
  const lensMetricsCases = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'js', 'lens-metrics-cases.json'), 'utf8')
  );
  if (!(lensMetricsCases.metrics?.length > 0 && lensMetricsCases.lensChoice?.length > 0)) {
    eq('[lens metrics] the case table holds metrics cases and lens choice cases', false, true);
    return;
  }

  // Twelve significant digits hold every figure the table states, and leave
  // out the floating-point error a sum in another order can carry.
  const toTwelveDigits = (figure) => (figure === null ? null : Number(figure.toPrecision(12)));
  const comparable = (record) => ({
    roundingError: toTwelveDigits(record.roundingError),
    distinctValues: record.distinctValues,
    significantDigits: {
      original: toTwelveDigits(record.significantDigits.original),
      simplified: toTwelveDigits(record.significantDigits.simplified),
    },
  });

  for (const c of lensMetricsCases.metrics) {
    const pairs = c.originals.map((original, i) => ({ original, simplified: c.simplified[i] }));
    eq(`[lens metrics] ${c.description}`, comparable(lensMetrics(pairs)), comparable(c.expected));
  }
  for (const c of lensMetricsCases.lensChoice) {
    eq(`[lens choice] ${c.description}`, lensChoice(c.coarse, c.fine), c.expected);
  }
})();

// =============================================================================
// One currency list
// =============================================================================
// Every currency rule reads CURRENCIES in core/reader.js. These
// assertions loop over that list, so a currency added there is covered here
// without a second list to keep in step.

(function currencies_oneListDrivesEveryRule() {
  if (!Array.isArray(CURRENCIES) || CURRENCIES.length === 0) {
    eq('currencies: the one currency list is present and not empty', false, true);
    return;
  }

  // Every sign the list holds reads as a sign: the digits beside it parse.
  for (const { name, signs } of CURRENCIES) {
    for (const sign of signs) {
      eq('currencies: "' + sign + '" (' + name + ') before the digits reads as a number',
        toNumber(sign + '450'), 450);
    }
  }

  // The currency switch reads every currency code the list holds.
  for (const { name, code } of CURRENCIES) {
    eq('currencies: the currency code ' + code + ' (' + name + ') holds "450 ' + code + '" with the currency switch off',
      classifyAt('450 ' + code, LADDER_OPTS_CURRENCY_OFF).stretches, []);
  }

  // The data test reads a cell through the number reader, so a table whose
  // only number carries any sign the reader strips is a data table.
  for (const sign of CURRENCY_SIGNS) {
    eq('currencies: the data test passes a table whose only number is "' + sign + '450"',
      isDataTable(makeIsDataTable([['Item', 'Price'], ['Box', sign + '450']])), true);
  }

  // The code that finds the number span steps past every sign, so a cell that
  // draws its sign in one piece and its digits in another still simplifies.
  for (const sign of CURRENCY_SIGNS) {
    const classification = classifyCell({ text: sign + '450', rowIndex: 1, columnIndex: 1, ranges: null }, LADDER_OPTS);
    eq('currencies: a cell drawn as "' + sign + '" beside "450" keeps its number',
      placeClassification(classification, { original: [sign, '450'], toFlat: null }).stretches,
      [expectedCurrencyStretch(sign.length, '450', 450)]);
  }
})();

(function currencies_roundingKeepsTheSign() {
  // The code that finds the number span steps past every sign the one
  // list holds, so a cell marked with any listed currency keeps its sign.
  for (const { name, signs } of CURRENCIES) {
    for (const sign of signs) {
      eq('currencies: rounding keeps "' + sign + '" (' + name + ')',
        writePureCell(500, sign + '450'), sign + '500');
    }
  }
  eq('currencies: a sign after the digits stays after them',
    writePureCell(500, '450 kr'), '500 kr');
  eq('currencies: a sign before the digits keeps its space',
    writePureCell(500, '\u20b9 450'), '\u20b9 500');
  eq('currencies: a letter that only looks like a sign stays inside the span',
    writePureCell(500, 'Revenue 450'), '500');
  eq('currencies: an accounting negative keeps its brackets and its sign',
    writePureCell(-500, '($450)'), '($500)');
})();

(function currencies_letterSignsTakeTheTokenRule() {
  for (const text of ['Revenue', 'Rate', 'Region', 'Fresh', 'Free', 'From', 'krona', 'Crop',
    'R2D2', 'Form 10-K', 'Q4 2024', 'DT1234']) {
    eq('currencies: "' + text + '" does not read as a number',
      toNumber(text), null);
  }
  eq('currencies: "R45" reads as 45', toNumber('R45'), 45);
  eq('currencies: "kr 45" reads as 45', toNumber('kr 45'), 45);
  eq('currencies: "Fr45" reads as 45', toNumber('Fr45'), 45);
  eq('currencies: "EC$45" reads as 45', toNumber('EC$45'), 45);
  eq('currencies: a picture sign after the digits reads ("45€")', toNumber('45€'), 45);
  eq('currencies: a picture sign with a letter left beside it does not read ("a€45")',
    toNumber('a€45'), null);

  // A capital R inside a word is no currency sign, so with the setting off
  // the number beside it still rounds.
  eq('currencies: "Revenue 45" rounds its number with currency off',
    stretchTexts('Revenue 45', classifyAt('Revenue 45', LADDER_OPTS_CURRENCY_OFF)), ['45']);
  eq('currencies: "Fresh 45" rounds its number with currency off',
    stretchTexts('Fresh 45', classifyAt('Fresh 45', LADDER_OPTS_CURRENCY_OFF)), ['45']);
  eq('currencies: "R 45" holds its number with currency off',
    classifyAt('R 45', LADDER_OPTS_CURRENCY_OFF).stretches, []);
})();

// --- A bracket pair around a number reads as its minus sign ---

(function extractNumbersInText_bracketedNumber() {
  const cases = [
    ['a bracket pair reads as a minus sign', '(1,234)', [{ numStr: '1,234', num: -1234, index: 1 }]],
    ['a currency sign inside the brackets keeps the minus sign', '($1,234)', [{ numStr: '1,234', num: -1234, index: 2 }]],
    ['a currency sign outside the brackets keeps the minus sign', '$(1,234)', [{ numStr: '1,234', num: -1234, index: 2 }]],
    ['a percent sign inside the brackets keeps the minus sign', '(12.3%)', [{ numStr: '12.3', num: -12.3, index: 1 }]],
    ['a space between the bracket and the number keeps the minus sign', '( 1,234 )',
      [{ numStr: '1,234', num: -1234, index: 2 }]],
    ['brackets around a number among words read as a minus sign', 'Net loss (1,234) for the year',
      [{ numStr: '1,234', num: -1234, index: 10 }]],
    ['a written minus sign inside brackets is not doubled', '(-1,234)', [{ numStr: '-1,234', num: -1234, index: 1 }]],
    ['brackets holding words leave the number positive', '(see note 4)', [{ numStr: '4', num: 4, index: 10 }]],
    ['a bracket pair followed by digits is an area code, not a minus sign', '(416) 555-1234', [
      { numStr: '416', num: 416, index: 1 },
      { numStr: '555', num: 555, index: 6 },
      { numStr: '1234', num: 1234, index: 10 },
    ]],
    ['an unclosed bracket leaves the number positive', '(1,234', [{ numStr: '1,234', num: 1234, index: 1 }]],
    ['an unopened bracket leaves the number positive', '1,234)', [{ numStr: '1,234', num: 1234, index: 0 }]],
    ['"1) Revenue (2,500)" reads 1 as positive and 2,500 as negative', '1) Revenue (2,500)', [
      { numStr: '1', num: 1, index: 0 },
      { numStr: '2,500', num: -2500, index: 12 },
    ]],
    ['"(kr 1,234)" reads as -1,234', '(kr 1,234)', [{ numStr: '1,234', num: -1234, index: 4 }]],
    ['"(EC$1,234)" reads as -1,234', '(EC$1,234)', [{ numStr: '1,234', num: -1234, index: 4 }]],
    ['"(F.CFA 1,234)" reads as -1,234', '(F.CFA 1,234)', [{ numStr: '1,234', num: -1234, index: 7 }]],
  ];
  for (const [name, text, expected] of cases) {
    eq('bracketed: ' + name, extractNumbersInText(text), expected);
  }
})();

eq('bracketed: the bracket span of "($ 1,234 %)" covers both brackets and the format marks',
  bracketSignSpan('Loss ($ 1,234 %) net', 8, '1,234'), { start: 5, end: 16 });

// A cell that holds many opening brackets reads in time that grows in step
// with its length, and a bracket pair in it still stands as a minus sign.
(function bracketsInALongCell() {
  const text = '(a 1 '.repeat(40000) + '(2)';
  const started = Date.now();
  const numbers = extractNumbersInText(text);
  eq('bracketed: a 200,000-character cell of 40,000 opening brackets reads in under a second',
    Date.now() - started < 1000, true);
  eq('bracketed: in that cell the last number alone is negative',
    [numbers.length, numbers.filter((m) => m.num < 0).map((m) => m.numStr)], [40001, ['2']]);
})();

// --- The whole-text match ---

eq('bracketed: "(see note 4)", "(1,234) (5,678)" and "USD (1,234)" are not whole-text matches',
  [
    matchBracketedNumber('(see note 4)'),
    matchBracketedNumber('(1,234) (5,678)'),
    matchBracketedNumber('USD (1,234)'),
  ],
  [null, null, null]);

// --- Decimal comma: strict US reading ---

eq('number format function: returns the US marks',
  numberFormat(), { group: ',', decimal: '.' });

(function decimalComma_numberShapeTest() {
  const marks = numberFormat();
  const rows = [
    ['1,234', true], ['1,234.56', true], ['1234.5', true], ['0.125', true],
    ['12,345,678', true], ['-1,234', true], ['+1,234', true], ['1234', true],
    ['13,63', false], ['987,5', false], ['1,0845', false], ['1,234,56', false],
    ['1.234,56', false], ['12,34,567', false], [',123', false], ['1,234.5,6', false],
    ['-13,63', false],
  ];
  for (const [run, expected] of rows) {
    eq('number shape test: "' + run + '" ' + (expected ? 'passes' : 'fails'),
      isNumberShape(run, marks), expected);
  }
})();

(function decimalComma_numberReaderTable() {
  const rows = [
    ['1,234', 1234], ['1,234.56', 1234.56], ['1234.5', 1234.5], ['0.125', 0.125],
    ['13,63', null], ['987,5', null], ['1,0845', null], ['1,234,56', null],
    ['1.234,56', null], ['1.234.567', null], ['12.03.2024', null],
    ['-1,234', -1234], ['−1,234', -1234], ['-13,63', null],
    ['(13,63)', null],
    ['1,234%', 1234], ['12.5%', 12.5], ['13,63%', null],
  ];
  for (const [text, expected] of rows) {
    eq('number reader: "' + text + '" reads as ' + (expected === null ? 'no number' : expected),
      toNumber(text), expected);
  }
})();

eq('number reader: European-style values such as "13,63€" and "1.234,56 €" read as no number',
  ['13,63€', '5,16€', '2,37€', '1.234,56 €'].map(toNumber),
  [null, null, null, null]);

// The comment above DIGIT_RUN_PATTERN in core/numbers-in-text.js
// gives the reason the digit run takes every comma and dot between digits.
(function extractNumbersInText_decimalComma() {
  const cases = [
    ['"13,63€ (includes 2,37€ VAT)" holds no number', '13,63€ (includes 2,37€ VAT)', []],
    ['"Total: 1.234,56 €" holds no number', 'Total: 1.234,56 €', []],
    ['a dotted date "on 12.03.2024 we" holds no number', 'on 12.03.2024 we', []],
    ['a dotted version "1.2.3" holds no number', 'version 1.2.3 ships', []],
    ['"up 1,234.56 units" holds the number 1,234.56', 'up 1,234.56 units', [{ numStr: '1,234.56', num: 1234.56, index: 3 }]],
    ['"total 9,850." holds the number 9,850', 'total 9,850.', [{ numStr: '9,850', num: 9850, index: 6 }]],
  ];
  for (const [name, text, expected] of cases) {
    eq('decimal comma in text: ' + name, extractNumbersInText(text), expected);
  }
})();

eq('decimal comma: "1.234,56 EUR" is not a unit number',
  matchUnitNumber('1.234,56 EUR'), null);

eq('decimal comma: "1,234.56 EUR" is a unit number',
  matchUnitNumber('1,234.56 EUR'), { numStr: '1,234.56', num: 1234.56, index: 0 });

(function decimalComma_ladderLeavesTheCellAsWritten() {
  const opts = Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true, simplifyFirstColumn: true });
  eq('decimal comma: every European-style cell holds no stretch',
    ['13,63€', '5,16 €', '1.234,56 €', '0,75', '987,5',
      '14,37€ (includes 2,49€ VAT)'].map((text) => classifyAt(text, opts).stretches),
    [[], [], [], [], [], []]);
  eq('decimal comma: "1,234.56" and "0.125" each hold one number stretch',
    ['1,234.56', '0.125'].map((text) => classifyAt(text, opts).stretches),
    [[expectedNumberStretch(0, '1,234.56', 1234.56)], [expectedNumberStretch(0, '0.125', 0.125)]]);
})();

// --- Whitespace as a group mark ---
// The comments above SPACED_DIGIT_RUN_PATTERN (numbers-in-text.js) and above
// GROUP_SPACE_CLASS and CLEAN_REGEX (reader.js) hold the reasons.

(function groupSpace_numberShapeTest() {
  const marks = numberFormat();
  const rows = [
    ['1 234', true], ['1 034 567', true], ['1 234 567 890', true], ['1 234.56', true],
    ['-1 234', true],
    ['12 34', false], ['1 2345', false], ['1234 567', false], ['1 234,56', false],
    ['1,234 567', false], ['1 234.5 6', false],
  ];
  for (const [run, expected] of rows) {
    eq('number shape test: "' + run + '" ' + (expected ? 'passes' : 'fails'),
      isNumberShape(run, marks), expected);
  }
})();

(function groupSpace_numberReader() {
  const rows = [
    ['1 034 567', 1034567], ['1 234.56', 1234.56], ['$ 1 234', 1234], ['(1 234)', -1234],
    ['1 234 %', 1234], ['-1 234', -1234], ['−1 234', -1234],
    ['12 34', null], ['1 2345', null], ['2024 12', null], ['1 234,56', null],
  ];
  for (const [text, expected] of rows) {
    eq('number reader: "' + text + '" reads as ' + (expected === null ? 'no number' : expected),
      toNumber(text), expected);
  }
  eq('number reader: "1 034 567" with narrow no-break spaces reads as 1034567',
    toNumber('1\u202f034\u202f567'), 1034567);
  eq('number reader: "1 234" with a no-break space reads as 1234',
    toNumber('1\u00a0234'), 1234);
})();

eq('number reader: "125" above "126", and "1" above "234", read as no number',
  ['125\n126', '1\n234'].map(toNumber), [null, null]);

(function extractNumbersInText_groupSpace() {
  const match = (numStr, num, index) => ({ numStr, num, index });
  const cases = [
    ['a space-grouped number is one run', 'Revenue 1 034 567 units', [match('1 034 567', 1034567, 8)]],
    ['a short pair in the group shape is one run', 'sold 12 345 units', [match('12 345', 12345, 5)]],
    ['a decimal part stays with the run', 'Budget 1 234 567.50 total', [match('1 234 567.50', 1234567.5, 7)]],
    ['a negative keeps its sign', 'down -1 200 units', [match('-1 200', -1200, 5)]],
    ['narrow no-break spaces group the run', 'Budget 1 034 567 total', [match('1 034 567', 1034567, 7)]],
    ['a chain outside the group shape stays several numbers', 'Call 416 555 1234 now',
      [match('416', 416, 5), match('555', 555, 9), match('1234', 1234, 13)]],
    ['a year before a count stays two numbers', 'In 2024 12 stores opened', [match('2024', 2024, 3), match('12', 12, 8)]],
    ['a last group of four digits breaks the chain', '1 234 5678', [match('1', 1, 0), match('234', 234, 2), match('5678', 5678, 6)]],
    ['a first group of four digits breaks the chain', 'In 2024 12 345 stores',
      [match('2024', 2024, 3), match('12', 12, 8), match('345', 345, 11)]],
    ['a middle group of two digits breaks the chain', '12 34 567', [match('12', 12, 0), match('34', 34, 3), match('567', 567, 6)]],
    ['a decimal comma after a spaced run holds no number', 'Total 1 234,56 €', []],
  ];
  for (const [name, text, expected] of cases) {
    eq('group space in text: ' + name, extractNumbersInText(text), expected);
  }
})();

// SPACED_DIGIT_RUN_PATTERN (numbers-in-text.js) holds the reason (#491).
eq('group space: "12 345,67 €" holds no number, alone and inside words',
  [extractNumbersInText('12 345,67 €'), extractNumbersInText('Total: 12 345,67 €'), toNumber('12 345,67 €')],
  [[], [], null]);

eq('group space: "1 234 USD" is a unit number',
  matchUnitNumber('1 234 USD'), { numStr: '1 234', num: 1234, index: 0 });

(function groupSpace_cellReadsAlikeAloneAndInsideWords() {
  const opts = Object.assign({}, DR_DEFAULTS, { simplifyFirstRow: true, simplifyFirstColumn: true });
  const texts = (text) => stretchTexts(text, classifyAt(text, opts));
  eq('group space: a pure cell "1 034 567" reads as one number',
    classifyAt('1 034 567', opts), { stretches: [expectedNumberStretch(0, '1 034 567', 1034567)] });
  eq('group space: "Revenue 1 034 567 units" rounds the same one number',
    classifyAt('Revenue 1 034 567 units', opts).stretches.map((s) => s.num), [1034567]);
  eq('group space: a three-digit group with a leading zero is a group, not an identifier',
    texts('Revenue 1 034 567 units'), ['1 034 567']);
  eq('group space: a leading-zero run after a lone digit is still an identifier',
    texts('Form 1 0345 holds 918,554 units'), ['1', '918,554']);
  eq('group space: a leading-zero identifier alone in text still holds',
    texts('Ship to 02134, 440,193 parcels'), ['440,193']);
})();

// The comment above GROUP_SPACE_CLASS in core/reader.js gives the
// reason a line break is no group mark. The same reader serves the Sheets
// library.
(function groupSpace_aLineBreakSeparatesTwoNumbers() {
  const matchesOf = (text) => extractNumbersInText(text).map((m) => m.numStr);
  eq('line break: "Revenue 1 234\\n567 units" holds two numbers', matchesOf('Revenue 1 234\n567 units'), ['1 234', '567']);
  eq('line break: "125\\n126" holds two numbers', matchesOf('125\n126'), ['125', '126']);
  eq('line break: "1500\\n1600" holds two numbers', matchesOf('1500\n1600'), ['1500', '1600']);
})();

// --- The write-back: a rounded value comes back grouped, with its own decimals ---
(function writeBack_aRoundedValueComesBackGroupedWithItsOwnDecimals() {
  const rows = [
    [8500000, '8,584,629', '8,500,000'],
    [300, '286', '300'],
    [1500, '1.234', '1,500'],
    [10000, '12345', '10,000'],
    [1000000, '1 234 567', '1,000,000'],
    [35, '35.0', '35'],
    [12, '12', '12'],
    [1.5, '1.234', '1.5'],
    [1.75, '1.72', '1.75'],
  ];
  for (const [rounded, original, expected] of rows) {
    eq(`write-back: ${rounded} from "${original}" writes "${expected}"`,
      formatNumber(rounded, original), expected);
  }
})();

// --- Currency padding: a result that keeps a fraction shows at least two decimals, and a whole result shows none ---
(function currencyPadding_aFractionShowsAtLeastTwoDecimalsAndAWholeResultShowsNone() {
  const rows = [
    [0.1, '0.101', '0.10'],
    [5, '4.80', '5'],
    [1234.5, '1,234.4', '1,234.50'],
    [0.035, '0.037', '0.035'],
    [-0.1, '-0.101', '-0.10'],
  ];
  for (const [rounded, original, expected] of rows) {
    eq(`currency padding: ${rounded} from "${original}" writes "${expected}"`,
      formatNumber(rounded, original, true), expected);
  }
})();

// --- The write-back: a minus sign is written only when the original holds one ---
(function writeBack_aMinusSignIsWrittenOnlyWhenTheOriginalHoldsOne() {
  const rows = [
    [-1000, '1,234', '1,000'],
    [-1000, '-1,234', '-1,000'],
  ];
  for (const [rounded, original, expected] of rows) {
    eq(`write-back: ${rounded} from "${original}" writes "${expected}"`,
      formatNumber(rounded, original), expected);
  }
})();

// --- The number span: a pure cell's digits, without its signs and format marks ---

(function pureNumberSpan_cases() {
  const cases = [
    ['a currency sign stays outside the span', '$12345', { numStr: '12345', index: 1 }],
    ['a currency sign, its gap, and the cell\'s whitespace stay outside', '  $ 1,234 ', { numStr: '1,234', index: 4 }],
    ['a plus and a percent sign stay outside', '+5%', { numStr: '5', index: 1 }],
    ['a dash minus sign stays outside', '−1,234', { numStr: '1,234', index: 1 }],
    ['a bracket pair stays outside', '(1 234)', { numStr: '1 234', index: 1 }],
    ['a sign after the digits stays outside', '450 kr', { numStr: '450', index: 0 }],
    ['space-grouped digits form one span', '1 234 567', { numStr: '1 234 567', index: 0 }],
    ['a final period and the percent sign before it stay outside', '45%.', { numStr: '45', index: 0 }],
    ['a final period and the currency sign before it stay outside', '1,234 kr.', { numStr: '1,234', index: 0 }],
    ['a final period and the euro sign before it stay outside', '1,234 €.', { numStr: '1,234', index: 0 }],
    ['a final period after a leading currency sign stays outside', '$1,234.', { numStr: '1,234', index: 1 }],
    ['a final period stays outside', '1,234.', { numStr: '1,234', index: 0 }],
    ['a final period inside a closing bracket stays outside', '(45%.)', { numStr: '45', index: 1 }],
    ['a final period before a closing bracket stays outside', '(1,234).', { numStr: '1,234', index: 1 }],
    ['a final period after a bracketed currency sign stays outside', '(1,234 kr.)', { numStr: '1,234', index: 1 }],
    ['a minus sign and a final period stay outside', '-45%.', { numStr: '45', index: 1 }],
    ['whitespace around a final period stays outside', ' 45%. ', { numStr: '45', index: 1 }],
  ];
  for (const [name, text, expected] of cases) {
    eq('number span: ' + name, pureNumberSpan(text), expected);
  }
})();
