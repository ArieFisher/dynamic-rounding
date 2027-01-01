// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
// The per-cell classification ladder (core/ladder.js).

(function classifyCell_outOfRange() {
  const ranges = [{ colMin: 5, colMax: 10, rowMin: 0, rowMax: 100 }];
  eq('classifyCell: "100" outside the range expression holds no stretch',
    classifyCell({ text: '100', rowIndex: 1, columnIndex: 0, ranges }, LADDER_OPTS),
    { stretches: [] });
  eq('classifyCell: "100" inside the range expression holds one number stretch',
    classifyCell({ text: '100', rowIndex: 1, columnIndex: 6, ranges }, LADDER_OPTS),
    { stretches: [expectedNumberStretch(0, '100', 100)] });
})();

(function classifyCell_firstRow() {
  eq('classifyCell: "100" in the first row holds no stretch when simplifyFirstRow is false',
    classifyCell({ text: '100', rowIndex: 0, columnIndex: 1, ranges: null }, LADDER_OPTS),
    { stretches: [] });
  eq('classifyCell: "100" in the first row holds one number stretch when simplifyFirstRow is true',
    classifyCell({ text: '100', rowIndex: 0, columnIndex: 1, ranges: null },
      Object.assign({}, LADDER_OPTS, { simplifyFirstRow: true })),
    { stretches: [expectedNumberStretch(0, '100', 100)] });
})();

(function classifyCell_firstColumn() {
  eq('classifyCell: "100" in the first column holds no stretch when simplifyFirstColumn is false',
    classifyCell({ text: '100', rowIndex: 1, columnIndex: 0, ranges: null }, LADDER_OPTS),
    { stretches: [] });
  eq('classifyCell: "100" in the first column holds one number stretch when simplifyFirstColumn is true',
    classifyCell({ text: '100', rowIndex: 1, columnIndex: 0, ranges: null },
      Object.assign({}, LADDER_OPTS, { simplifyFirstColumn: true })),
    { stretches: [expectedNumberStretch(0, '100', 100)] });
})();

(function classifyCell_percent() {
  eq('classifyCell: "50%" holds one number stretch over "50" when simplifyMixedPercent is true',
    classifyAt('50%', LADDER_OPTS),
    { stretches: [expectedNumberStretch(0, '50', 50)] });
  eq('classifyCell: "50%" holds no stretch when simplifyMixedPercent is false',
    classifyAt('50%',
      Object.assign({}, LADDER_OPTS, { simplifyMixedPercent: false })),
    { stretches: [] });
})();

(function classifyCell_currency() {
  eq('classifyCell: "$100" holds one number stretch over "100" when simplifyMixedCurrency is true',
    classifyAt('$100', LADDER_OPTS),
    { stretches: [expectedCurrencyStretch(1, '100', 100)] });
  eq('classifyCell: "$100" holds no stretch when simplifyMixedCurrency is false',
    classifyAt('$100',
      LADDER_OPTS_CURRENCY_OFF),
    { stretches: [] });
})();

(function classifyCell_unknownExclusionFailsClosed() {
  // getExclusionReason today only ever returns 'first-row' | 'first-column' |
  // null, but classifyCell's ladder must fail
  // closed (no stretch) on any other non-null value a future exclusion rule
  // returns, instead of silently falling through and simplifying the cell.
  const saved = DR_NUMBERS_IN_TEXT.getExclusionReason;
  DR_NUMBERS_IN_TEXT.getExclusionReason = () => 'someFutureReason';
  try {
    eq('classifyCell: "100" under an unrecognized exclusion holds no stretch',
      classifyAt('100', LADDER_OPTS), { stretches: [] });
  } finally {
    DR_NUMBERS_IN_TEXT.getExclusionReason = saved;
  }
})();

(function classifyCell_quoted() {
  eq('classifyCell: "\\"12345\\"" holds no stretch',
    classifyAt('"12345"', LADDER_OPTS),
    { stretches: [] });
  eq('classifyCell: "12345" with no quotes holds one number stretch',
    classifyAt('12345', LADDER_OPTS),
    { stretches: [expectedNumberStretch(0, '12345', 12345)] });
})();

(function classifyCell_dates() {
  eq('classifyCell: "2020-01-01" holds no stretch when simplifyDates is false',
    classifyAt('2020-01-01',
      Object.assign({}, LADDER_OPTS, { simplifyDates: false })),
    { stretches: [] });
  eq('classifyCell: "2020-01-01" holds one date stretch with its month and day when simplifyDates is true',
    classifyAt('2020-01-01', LADDER_OPTS),
    { stretches: [{
      kind: 'date', year: 2020, month: 1, monthBeforeYear: false, start: 0, end: 10, dayCut: { start: 7, end: 10 } }] });
  eq('classifyCell: "03/04/2020" holds one ambiguous date stretch with both numbers unread',
    classifyAt('03/04/2020', LADDER_OPTS),
    { stretches: [{
      kind: 'date', year: 2020, n1: 3, n2: 4, start: 0, end: 10, n1Cut: { start: 0, end: 3 }, n2Cut: { start: 3, end: 6 } }] });
  eq('classifyCell: "2020-13-45", an impossible date, holds no stretch',
    classifyAt('2020-13-45', LADDER_OPTS),
    { stretches: [] });
})();

(function classifyCell_times() {
  eq('classifyCell: "3:45 PM" holds no stretch when simplifyTimes is false',
    classifyAt('3:45 PM', LADDER_OPTS),
    { stretches: [] });
  eq('classifyCell: "3:45 PM" holds one time stretch over the whole text when simplifyTimes is true',
    classifyAt('3:45 PM',
      Object.assign({}, LADDER_OPTS, { simplifyTimes: true })),
    { stretches: [{
      kind: 'time', start: 0, end: 7, hourText: '3', hour: 3, minute: 45, second: 0, meridiem: ' PM' }] });
  // An impossible time stays as written, like an impossible date, so a
  // timestamp's digits never round as plain numbers. Its date still follows
  // the Dates switch.
  const timesOn = Object.assign({}, LADDER_OPTS, { simplifyTimes: true });
  eq('classifyCell: a cell holding an impossible time holds no time or number stretch',
    ['24:00', '10:00:75', '0:30 AM', '2025-01-01T10:00:60', '2025-11-26T24:00'].map((text) =>
      classifyAt(text, timesOn).stretches.map((s) => s.kind)),
    [[], [], [], ['date'], ['date']]);
  eq('classifyCell: "2025-11-26T24:00" holds one date stretch over the date and the "T" when simplifyTimes is false',
    classifyAt('2025-11-26T24:00', LADDER_OPTS),
    { stretches: [{ kind: 'date', year: 2025, month: 11, monthBeforeYear: false, start: 0, end: 11,
      dayCut: { start: 7, end: 10 }, separator: { start: 10, end: 11 } }] });
})();

(function classifyCell_markup() {
  const whole = [{ start: 0, end: 2 }];
  eq('classifyCell: "42" whose number is a markup range holds no stretch',
    classifyAt('42', LADDER_OPTS, { markupRanges: whole }),
    { stretches: [] });
  const twoNumbers = 'see 9,876,543 and 4,236,000';
  eq('classifyCell: "see 9,876,543 and 4,236,000" with the first number in a markup range holds a stretch over the second alone',
    stretchTexts(twoNumbers, classifyAt(twoNumbers, LADDER_OPTS, { markupRanges: [{ start: 4, end: 13 }] })),
    ['4,236,000']);
  eq('classifyCell: a cell whose every number sits in markup ranges holds no stretch',
    classifyAt('[1,234,567](https://x.test)', LADDER_OPTS, { markupRanges: [{ start: 0, end: 27 }] }),
    { stretches: [] });
  const dateOpts = Object.assign({}, LADDER_OPTS, { simplifyDates: true, simplifyTimes: true });
  eq('classifyCell: "2024-01-15" inside a markup range holds no stretch',
    classifyAt('2024-01-15', dateOpts, { markupRanges: [{ start: 0, end: 10 }] }), { stretches: [] });
  eq('classifyCell: " 14:30 " with the time inside a markup range holds no stretch',
    classifyAt(' 14:30 ', dateOpts, { markupRanges: [{ start: 1, end: 6 }] }), { stretches: [] });
  eq('classifyCell: " x 2023-01-01 then 2024-03-15" with the first date in a markup range holds one date stretch at 19 to 29',
    classifyAt(' x 2023-01-01 then 2024-03-15', dateOpts,
      { markupRanges: [{ start: 3, end: 13 }] }).stretches.map((s) => [s.kind, s.start, s.end]),
    [['date', 19, 29]]);
  eq('classifyCell: "Jan 15, 2024" with "Jan 15" in a markup range holds no stretch',
    classifyAt('Jan 15, 2024', dateOpts, { markupRanges: [{ start: 0, end: 6 }] }), { stretches: [] });
  eq('classifyCell: "2023-01-01 2024" with the first date in a markup range holds one date stretch over the year 2024',
    classifyAt('2023-01-01 2024', dateOpts,
      { markupRanges: [{ start: 0, end: 10 }] }).stretches.map((s) => [s.kind, s.year, s.start]),
    [['date', 2024, 11]]);
  eq('classifyCell: a superscript cell inside a markup range holds no stretch',
    classifyAt('1012', LADDER_OPTS,
      { hasSuperscript: true, superscriptRanges: [{ start: 2, end: 4 }], markupRanges: [{ start: 0, end: 4 }] }),
    { stretches: [] });
})();

(function classifyCell_superscript() {
  // "10<sup>12</sup>" flattens to "1012", whose sole match overlaps the
  // superscript's masked range.
  eq('classifyCell: "1012" with "12" in a superscript holds no stretch',
    classifyAt('1012', LADDER_OPTS,
      { hasSuperscript: true, superscriptRanges: [{ start: 2, end: 4 }] }),
    { stretches: [] });

  // "20 <sup>15</sup>" flattens to "20 1015": the "1015" match overlaps the
  // superscript's masked range, and the standalone "20" does not. "20 1015" is
  // not one number, since its spaced groups are outside the group shape.
  eq('classifyCell: "20 1015" with "15" in a superscript holds one number stretch over "20"',
    classifyAt('20 1015', LADDER_OPTS,
      { hasSuperscript: true, superscriptRanges: [{ start: 5, end: 7 }] }),
    { stretches: [expectedNumberStretch(0, '20', 20)] });

  // "5 %<sup>1</sup>" flattens to "5 %1": the "1" match overlaps the
  // superscript's masked range, and the "5" does not.
  eq('classifyCell: "5 %1" with "1" in a superscript holds one number stretch over "5"',
    classifyAt('5 %1', LADDER_OPTS,
      { hasSuperscript: true, superscriptRanges: [{ start: 3, end: 4 }] }),
    { stretches: [expectedNumberStretch(0, '5', 5)] });
})();

(function classifyCell_mixedText() {
  const rows = [
    ['Revenue 500 units', [expectedNumberStretch(8, '500', 500)]],
    ['Kalki 2898 AD and 500 more', [expectedNumberStretch(18, '500', 500)]],
    ['Product "42" ships in 10 days', [expectedNumberStretch(22, '10', 10)]],
    ['hello world', []],
  ];
  for (const [text, stretches] of rows) {
    const result = stretches.length === 0 ? 'no stretch' : `one number stretch over "${stretchTexts(text, { stretches })[0]}"`;
    eq(`classifyCell: ${JSON.stringify(text)} holds ${result}`, classifyAt(text, LADDER_OPTS), { stretches });
  }
})();

(function classifyCell_unitNumbers() {
  const rows = [
    ['4.91tn', expectedNumberStretch(0, '4.91', 4.91)],
    ['CAD45.67', expectedCurrencyStretch(3, '45.67', 45.67)],
    ['45.67 USD', expectedCurrencyStretch(0, '45.67', 45.67)],
    ['7.5m', expectedNumberStretch(0, '7.5', 7.5)],
    ['$45.67', expectedCurrencyStretch(1, '45.67', 45.67)],
  ];
  for (const [text, stretch] of rows) {
    eq(`classifyCell: "${text}" holds one number stretch over "${stretchTexts(text, { stretches: [stretch] })[0]}"`,
      classifyAt(text, LADDER_OPTS), { stretches: [stretch] });
  }
  eq('classifyCell: "CAD45.67" holds no stretch with the currency switch off',
    classifyAt('CAD45.67', LADDER_OPTS_CURRENCY_OFF), { stretches: [] });
  eq('classifyCell: "45.67 USD" holds no stretch with the currency switch off',
    classifyAt('45.67 USD', LADDER_OPTS_CURRENCY_OFF), { stretches: [] });
  eq('classifyCell: "7.5m" inside a markup range holds no stretch',
    classifyAt('7.5m', LADDER_OPTS, { markupRanges: [{ start: 0, end: 4 }] }), { stretches: [] });
  // "4.91<sup>1</sup>tn" flattens to "4.911tn": the footnote digit must not
  // join the unit number.
  eq('classifyCell: "4.911tn" with "1" in a superscript holds no stretch',
    classifyAt('4.911tn', LADDER_OPTS, { hasSuperscript: true, superscriptRanges: [{ start: 4, end: 5 }] }),
    { stretches: [] });
})();

// --- Stretch positions and order ---
//
// Each stretch's start and end index the classified text, leading whitespace
// included, and the stretches come back in text order.

(function classifyCell_stretchesIndexTheUntrimmedText() {
  const dateTimeOpts = Object.assign({}, LADDER_OPTS, { simplifyTimes: true });
  eq('stretch positions: "  12,345" holds one number stretch at 2 to 8',
    classifyAt('  12,345', LADDER_OPTS), { stretches: [expectedNumberStretch(2, '12,345', 12345)] });
  eq('stretch positions: "  Jun 2020" holds one date stretch at 2 to 10',
    classifyAt('  Jun 2020', LADDER_OPTS).stretches.map((s) => [s.kind, s.start, s.end, s.year, s.month]),
    [['date', 2, 10, 2020, 6]]);
  eq('stretch positions: "  14:29" holds one time stretch at 2 to 7',
    classifyAt('  14:29', dateTimeOpts).stretches.map((s) => [s.kind, s.start, s.end]),
    [['time', 2, 7]]);
  eq('stretch positions: " 14:29 " holds one time stretch over "14:29", the trimmed text',
    stretchTexts(' 14:29 ', classifyAt(' 14:29 ', dateTimeOpts)), ['14:29']);
  eq('stretch positions: "  03/04/2020" holds one date stretch whose two number cuts sit after the leading spaces',
    classifyAt('  03/04/2020', LADDER_OPTS).stretches.map((s) => [s.kind, s.start, s.end, s.n1Cut, s.n2Cut]),
    [['date', 2, 12, { start: 2, end: 5 }, { start: 5, end: 8 }]]);
})();

(function classifyCell_stretchesComeInTextOrder() {
  const numbers = '  9 then 1,234 and 56.7 and 8';
  eq('stretch order: "  9 then 1,234 and 56.7 and 8" holds four number stretches in text order',
    classifyAt(numbers, LADDER_OPTS).stretches.map((s) => [s.kind, numbers.slice(s.start, s.end), s.num]),
    [['number', '9', 9], ['number', '1,234', 1234], ['number', '56.7', 56.7], ['number', '8', 8]]);
  const dates = ' 2021-06-30, then 2020-01-15 and Mar 2019';
  eq('stretch order: " 2021-06-30, then 2020-01-15 and Mar 2019" holds three date stretches in text order',
    classifyAt(dates, LADDER_OPTS).stretches.map((s) => [s.kind, dates.slice(s.start, s.end), s.year]),
    [['date', '2021-06-30', 2021], ['date', '2020-01-15', 2020], ['date', 'Mar 2019', 2019]]);
})();

// --- A cell that is an identifier shape stays as written, and the ladder reads a cell that matches no shape as any other cell ---
//
// The "still rounds" rows hold near misses: texts close to a shape that keep
// rounding.
const IDENTIFIER_SHAPE_CELLS = [
  ['416 555 1234', 'phone-number'],
  ['+1 416 555 1234', 'phone-number'],
  ['4165 5512', 'grouped-digits'],
  ['44 20 7946 0958', 'grouped-digits'],
  ['416-555-1234', 'phone-number'],
  ['416 555-1234', 'phone-number'],
  ['(416) 555-1234', 'phone-number'],
  ['(416) 555 1234', 'phone-number'],
  ['(416)555-1234', 'phone-number'],
  ['+1 (416) 555-1234', 'phone-number'],
  ['416.555.1234', 'phone-number'],
  ['1-800-555-0199', 'phone-number'],
  ['192.168.0.1', 'address'],
  ['2001:db8::1', 'address'],
  ['64:ff9b::192.0.2.33', 'address'],
  ['0.0.0.0:8080', 'address'],
  ['[2001:db8::1]:8080', 'address'],
  ['localhost:8080', 'address'],
  ['example.com:8080', 'address'],
  ['(example.com:8080)', 'address'],
  ['db-12.prod.example.com', 'address'],
  ['example.com/users/4217', 'address'],
  ['localhost:3000?q=12', 'address'],
  ['100:250:375', 'colon-joined-run'],
  ['12345:678:9', 'colon-joined-run'],
  ['00:1A:2B:3C:4D:5E', 'colon-joined-run'],
  ['https://example.com/item/123', 'address'],
  ['www.example.com/p/12', 'address'],
  ['sales@example.com', 'address'],
  ['311@example.com', 'address'],
  ['ISBN 978-0-306-40615-7', 'isbn'],
  ['978-0-306-40615-7', 'isbn'],
  ['ISBN: 0-306-40615-2', 'isbn'],
  ['ISBN 9780306406157', 'isbn'],
  ['M5V 2T6', 'postal-code'],
  ['SW1A 1AA', 'postal-code'],
  ['M1 1AE', 'postal-code'],
  ['90210-1234', 'postal-code'],
  ['$ 4165 5512', 'grouped-digits'],
  ['(978 0 306 40615 7)', 'grouped-digits'],
  ['$978-0-306-40615-7', 'isbn'],
  ['(416-555-1234)', 'phone-number'],
  ['$192.168.0.1', 'address'],
  ['01234', 'leading-zero'],
  ['0012345678', 'leading-zero'],
  ['-0123', 'leading-zero'],
  ['+007', 'leading-zero'],
  ['\u22120123', 'leading-zero'],
  ['(0123)', 'leading-zero'],
  ['$0123', 'leading-zero'],
  ['0x1E5', 'base-prefix-number'],
  ['0X1e5', 'base-prefix-number'],
  ['0o17', 'base-prefix-number'],
  ['0b101', 'base-prefix-number'],
  ['-0x1E5', 'base-prefix-number'],
  ['$0x10', 'base-prefix-number'],
  ['(0x1F)', 'base-prefix-number'],
];

const IDENTIFIER_NEAR_MISSES = [
  '1 234 567', '12 345.67', '1 234 567', '1 234 567',
  '1 234 567 890', '9 780 306 406 157',
  '100-200', '192.5', '90210', '1234567890', '9780306406157',
  '$1,613,245', '4.91tn', 'About 1,613,245 people',
  '$ 1234567890', '(1 234 567)', '$1 234 567', '-1 234 567',
  '0', '0.5', '0.0625', '0123.45', '012,345', '-0.5',
  'Total:12345', 'example.com: 8080', 'example.c:8080', 'U.S:12',
  'mylocalhost:8080', 'example.com:123456', 'example.com:12,345', '10.0.0.1:123456', 'Face:12345', 'Grade B:8512',
  '0x', '0b2', '0o8', '0x1G', '10x20', '0b101.5',
];

(function identifierShapes_matchTheWholeCell() {
  for (const [text, name] of IDENTIFIER_SHAPE_CELLS) {
    eq(`identifier shape: "${text}" matches ${name}`, matchIdentifierShape(text), name);
    eq(`identifier shape: "${text}" holds no stretch`,
      classifyAt(text, LADDER_OPTS),
      { stretches: [] });
  }
  for (const text of IDENTIFIER_NEAR_MISSES) {
    eq(`identifier shape: "${text}" matches no shape`, matchIdentifierShape(text), null);
    eq(`identifier shape: "${text}" still rounds`,
      classifyAt(text, LADDER_OPTS).stretches.length > 0, true);
  }
  eq('identifier shape: "DT1234" matches no shape and holds no stretch',
    [matchIdentifierShape('DT1234'), classifyAt('DT1234', LADDER_OPTS)],
    [null, { stretches: [] }]);
  // The redaction tests compare each of these with its redacted text.
  for (const [text, kinds] of [['ที่416-555-1234', []], ['สี16:9', []], ['ที่2024-03-15', ['date']]]) {
    eq(`identifier shape: "${text}", a shape right after a combining mark, holds ${kinds.length} stretches`,
      classifyAt(text, LADDER_OPTS).stretches.map((s) => s.kind), kinds);
  }
  eq('identifier shape: "21 June 2020" holds one date stretch',
    classifyAt('21 June 2020', LADDER_OPTS)
      .stretches.map((s) => s.kind), ['date']);
})();

// --- Inside text, an identifier shape, an at-name, or a clock time keeps its digits and the other numbers round, and a scientific-notation exponent is an identifier among words and in a cell with a superscript ---
//
// Some shapes count only when they fill the cell; the header of
// core/identifiers.js holds the reason.
const IDENTIFIER_SPAN_CELLS = [
  ['Ref 0x1E5 for 918,554 units', ['918,554']],
  ['Call 416-555-1234 about 1,613,245 units', ['1,613,245']],
  ['(416) 555-1234 ordered 918,554', ['918,554']],
  ['Dial +1 (416) 555-1234 for 263,114 refunds', ['263,114']],
  ['Fax 416.555.1234, 427,808 pages', ['427,808']],
  ['Call 416 555-1234 about 612,027 units', ['612,027']],
  ['Dial 1-800-555-0199 for 88,209 refunds', ['88,209']],
  ['Host 192.168.0.1 served 1,482,391 requests', ['1,482,391']],
  ['Host 2001:db8::1 served 947,310 requests', ['947,310']],
  ['See https://example.com/item/123 for 431,552 rows', ['431,552']],
  ['See (www.example.com/p/12) for 431,552 rows', ['431,552']],
  ['Mail 311@example.com about 270,987 orders', ['270,987']],
  ['ISBN 978-0-306-40615-7 sold 90,114 copies', ['90,114']],
  ['ISBN: 0-306-40615-2 sold 90,114 copies', ['90,114']],
  ['Ship to M5V 2T6, 1,506,220 parcels', ['1,506,220']],
  ['Ship to SW1A 1AA, 1,002,466 parcels', ['1,002,466']],
  ['Ship to 90210-1234, 440,193 parcels', ['440,193']],
  ['Account 00012345 holds 1,613,245', ['1,613,245']],
  ['Ref #007 for 918,554 units', ['918,554']],
  ['Ship to 02134, 440,193 parcels', ['440,193']],
  ['Part -0123 for 918,554 units', ['918,554']],
  ['Employee ID 0000123, late again, owes 918,554', ['918,554']],
];

const IDENTIFIER_SPAN_NEAR_MISSES = [
  ['Call 416 555 1234 about 281,745 units', ['416', '555', '1234', '281,745']],
  ['+1 416 555 1234 ordered 281,745', ['1', '416', '555', '1234', '281,745']],
  ['In 2024 12 stores opened', ['2024', '12']],
  ['978-0-306-40615-7 sold 90,114 copies', ['978', '0', '306', '40615', '7', '90,114']],
  ['Call 416-555-12345 about 281,745 units', ['416', '555', '12345', '281,745']],
  ['Range 100-200 of 1,613,245', ['100', '200', '1,613,245']],
  ['Zip 90210 has 93,662 people', ['90210', '93,662']],
  ['Host 192.168.0.1.5 served 12 requests', ['12']],
  ['Sold 1,034,567 units at 0.5 each', ['1,034,567', '0.5']],
  ['Price 0123.45 for 4,567 units', ['0123.45', '4,567']],
  ['Revenue 1 034 567 units', ['1 034 567']],
  ['Sold 12 345 units', ['12 345']],
];

(function identifierShapes_holdTheirDigitsInsideText() {
  const extractedNumbers = (text) => {
    const classification = classifyAt(text, LADDER_OPTS);
    return classification.stretches.every((s) => s.kind === 'number') ? stretchTexts(text, classification) : classification;
  };
  for (const [text, expected] of IDENTIFIER_SPAN_CELLS) {
    eq(`identifier shape inside text: "${text}" rounds only its quantity`, extractedNumbers(text), expected);
  }
  for (const [text, expected] of IDENTIFIER_SPAN_NEAR_MISSES) {
    eq(`identifier shape inside text: "${text}" rounds every number`, extractedNumbers(text), expected);
  }
  eq('identifier shape inside text: "Call 416-555-1234" matches no whole-cell shape',
    matchIdentifierShape('Call 416-555-1234'), null);
  eq('identifier shape inside text: "Call 416-555-1234" holds no stretch',
    classifyAt('Call 416-555-1234', LADDER_OPTS),
    { stretches: [] });
  const footnotedNumbers = (text, superscriptRanges) =>
    stretchTexts(text, classifyAt(text, LADDER_OPTS, { superscriptRanges, hasSuperscript: true }));
  eq('identifier shape inside text: a footnote cell holds its phone number and rounds its quantity',
    footnotedNumbers('Call 416-555-1234 about 1,613,245 units1', [{ start: 39, end: 40 }]),
    ['1,613,245']);
  eq('identifier shape inside text: a footnote marker right after a phone number leaves the phone number whole',
    footnotedNumbers('416-555-12341 about 1,613,245 units', [{ start: 12, end: 13 }]),
    ['1,613,245']);
  eq('identifier shape inside text: "Call 416-555-1234 or sales@example.com" holds a masked range over the phone number and one over the email address',
    getIdentifierMaskedRanges('Call 416-555-1234 or sales@example.com'),
    [{ start: 5, end: 17 }, { start: 21, end: 38 }]);
  eq('identifier shape inside text: "About 1,613,245 people" holds no masked range',
    getIdentifierMaskedRanges('About 1,613,245 people'), []);
})();

// --- A postal address stays as written, and the cell's other numbers round ---
//
// "/" stands for a line break. The synthetic copy of the capture holds no
// street word, so only its two lines and their shape keep it as written.
const POSTAL_ADDRESS_CASES = [
  ['Aaaaaaaa aaaaaaa/Aaaa Aaaaaa/742 aaaaa aaaa/60614 Aaaaaaaaa/Aaaaaaaa/Aaaaaa Aaaaaa', 'Aaaaaaaa aaaaaaa/Aaaa Aaaaaa/742 aaaaa aaaa/60614 Aaaaaaaaa/Aaaaaaaa/Aaaaaa Aaaaaa'],
  ['742 maple hill,/60614 Springfield', '742 maple hill,/60614 Springfield'],
  ['125 rue de Rivoli/75001 Paris', '125 rue de Rivoli/75001 Paris'],
  ['742 maple road', '742 maple road'],
  ['742 Maple Rd.', '742 Maple Rd.'],
  ['1255A Baker Street', '1255A Baker Street'],
  ['1255 St. James Place', '1255 St. James Place'],
  ["1255 O'Connor Dr", "1255 O'Connor Dr"],
  ['1255 Martin Luther King Jr Blvd', '1255 Martin Luther King Jr Blvd'],
  ['1250 W 42nd St', '1250 W 42nd St'],
  ['10-1255 Bloor St W, Toronto, ON M5V 2T6', '10-1255 Bloor St W, Toronto, ON M5V 2T6'],
  ['1250 5th Ave, Apt 1205, New York, NY 10036', '1250 5th Ave, Apt 1205, New York, NY 10036'],
  ['1250 5th Ave/Apt 1205/New York, NY 10036', '1250 5th Ave/Apt 1205/New York, NY 10036'],
  ['1250 Main Street Suite 1400, Springfield, IL 62704-1234', '1250 Main Street Suite 1400, Springfield, IL 62704-1234'],
  ['1250 Main St/Springfield, IL 62704', '1250 Main St/Springfield, IL 62704'],
  ['1250 Main St, Springfield IL 62704', '1250 Main St, Springfield IL 62704'],
  ['1250 Main St Springfield IL 62704', '1250 Main St Springfield IL 62704'],
  ['1250 Main St/Apt 1205', '1250 Main St/Apt 1205'],
  ['1250 Main St/60614', '1250 Main St/60614'],
  ['1250 Main St,/Apt 1205', '1250 Main St,/Apt 1205'],
  ['1250 Main St,/60614', '1250 Main St,/60614'],
  ['1250 Main St, 1375 Oak Ave', '1250 Main St, 1375 Oak Ave'],
  ['1250 main st 60614', '1250 main st 60614'],
  ['PO Box 12345', 'PO Box 12345'],
  ['P.O. Box 12345', 'P.O. Box 12345'],
  ['PO Box 12345, Reno, NV 89501', 'PO Box 12345, Reno, NV 89501'],
  ['Springfield, IL 62704', 'Springfield, IL 62704'],
  ['1255 Broadway, New York, NY 10001', '1255 Broadway, New York, NY 10001'],
  ['1255 Broadway/New York, NY 10001', '1255 Broadway/New York, NY 10001'],
  ['1255A Broadway, New York, NY 10001', '1255A Broadway, New York, NY 10001'],
  ['1255 Broadway, Apt 1205, New York, NY 10001', '1255 Broadway, Apt 1205, New York, NY 10001'],
  ['1255 Broadway, #1205, New York, NY 10001', '1255 Broadway, #1205, New York, NY 10001'],
  ['Ship to 1255 Broadway, New York, NY 10001', 'Ship to 1255 Broadway, New York, NY 10001'],
  ['1255 The Esplanade, Toronto, ON M5V 2T6', '1255 The Esplanade, Toronto, ON M5V 2T6'],
  ['1255 Piccadilly, London W1J 9LL', '1255 Piccadilly, London W1J 9LL'],
  ['Sold 1250 units in Springfield, IL 62704', 'Sold 1250 units in Springfield, IL 62704'],
  ['2024 May Street, Reno', '2024 May Street, Reno'],
  ['Ship to 1250 Main St, Springfield. Total $12,345', 'Ship to 1250 Main St, Springfield. Total $10,000'],
  ['742 maple road/60614 Springfield/$12,345', '742 maple road/60614 Springfield/$10,000'],
  ['Shipping address/742 maple/60614 Springfield', 'Shipping address/750 maple/60,000 Springfield'],
  ['1250 units sold/12345 views', '1,500 units sold/10,000 views'],
  ['1250 likes/12345 Views', '1,500 likes/10,000 Views'],
  ['1,250 units sold/12345 Views', '1,500 units sold/10,000 Views'],
  ['Springfield, IL 62704 sold 12,345 units', 'Springfield, IL 62704 sold 10,000 units'],
  ['1250 Main St, 2,450 sq ft, $1,234,567', '1250 Main St, 2,500 sq ft, $1,000,000'],
  ['12,345 sold at 1255 Broadway, New York, NY 10001', '10,000 sold at 1255 Broadway, New York, NY 10001'],
  ['1,250 units in Springfield, IL 62704', '1,500 units in Springfield, IL 62704'],
  ['$1250 in Springfield, IL 62704', '$1,500 in Springfield, IL 62704'],
  ['1250 packs of A4 5mm paper', '1,500 packs of A4 5mm paper'],
  ['1,250 people on the road', '1,500 people on the road'],
  ['$1250 per court', '$1,500 per court'],
  ['$ 1250 per court', '$ 1,500 per court'],
  ['€ 1250 per court', '€ 1,500 per court'],
  ['1250 square feet', '1,500 square feet'],
  ['90210', '90,000'],
  ['1255 Broadway', '1,500 Broadway'],
  ['742 Curé-Labelle Blvd', '742 Curé-Labelle Blvd'],
  ['742 Cure\u0301-Labelle Blvd', '742 Cure\u0301-Labelle Blvd'],
  ['742 Élysée Road', '742 Élysée Road'],
  ['742 Élysée hill/60614 Évreux', '742 Élysée hill/60614 Évreux'],
  ['1250 Main St, Springfield 62704', '1250 Main St, Springfield 62704'],
  ['1250 Main St Springfield 62704', '1250 Main St Springfield 62704'],
  ['742 maple road/Springfield 60614', '742 maple road/Springfield 60614'],
  ['1250 Main St, St. Louis 63101-1234', '1250 Main St, St. Louis 63101-1234'],
  ['1250 Main St, Apt 1205, Springfield, Illinois 62704', '1250 Main St, Apt 1205, Springfield, Illinois 62704'],
  ['1250 Main St N, Springfield 62704', '1250 Main St N, Springfield 62704'],
  ['1250 Main St, sold 12345 units', '1250 Main St, sold 10,000 units'],
  ['1250 Main St, Total $12345', '1250 Main St, Total $10,000'],
  ['1250 Main St, Total 12,345', '1250 Main St, Total 10,000'],
  ['1250 Main St (rear)', '1250 Main St (rear)'],
  ['1250 Main St N', '1250 Main St N'],
  ['1250 Main St Northwest', '1250 Main St Northwest'],
  ['1255, rue Sainte-Catherine, Montréal, QC H3B 1A1', '1255, rue Sainte-Catherine, Montréal, QC H3B 1A1'],
  ['1250 F St NW', '1250 F St NW'],
  ['1250 100 Ave', '1250 100 Ave'],
  ['1250 Broadway Ave. 12,345 sold', '1250 Broadway Ave. 10,000 sold'],
  ['742 Maple Road Springfield', '742 Maple Road Springfield'],
  ['742 Maple Road north of the river', '742 Maple Road north of the river'],
  ['1250 Main St and 1375 Oak Ave', '1250 Main St and 1375 Oak Ave'],
  ['1250 Main St 2nd floor', '1250 Main St 2nd floor'],
  ['742 maple road north of the river', '750 maple road north of the river'],
  ['742 MAPLE ROAD SPRINGFIELD', '742 MAPLE ROAD SPRINGFIELD'],
  ['1250 Park Row', '1250 Park Row'],
  ['1250 Regent Park', '1250 Regent Park'],
  ['1250 OCEAN WALK', '1250 OCEAN WALK'],
  ['1250 cars per lane', '1250 cars per lane'],
  ['1250 people walk to work', '1,500 people walk to work'],
  ['1250 tests run per day', '1,500 tests run per day'],
  ['1250 users way above 4500', '1,500 users way above 4,500'],
  ['1250 cars drive 4500 km', '1,500 cars drive 4,500 km'],
  ['1250 patients seen by Dr Smith', '1,500 patients seen by Dr Smith'],
  ['1250 units sold in Park Ridge stores', '1,500 units sold in Park Ridge stores'],
  ['2450 finished sq ft', '2,500 finished sq ft'],
  ['2450 Living Sq Ft', '2,500 Living Sq Ft'],
  ['2450 Rentable Square Feet', '2,500 Rentable Square Feet'],
  ['1250 shares at close', '1,500 shares at close'],
  ['1250 points per row', '1,500 points per row'],
  ['1250 visitors to the park', '1,500 visitors to the park'],
  ['1250 sold 4500 left per row', '1,500 sold 4,500 left per row'],
  ['USD 1250 per court', 'USD 1,500 per court'],
  ['1250 USD per court', '1,500 USD per court'],
  ['USD 1250 in Springfield, IL 62704', 'USD 1,500 in Springfield, IL 62704'],
  ['1250 USD in Springfield, IL 62704', '1,500 USD in Springfield, IL 62704'],
  ['1250 € in Springfield, IL 62704', '1,500 € in Springfield, IL 62704'],
  ['1250% growth in Springfield, IL 62704', '1,500% growth in Springfield, IL 62704'],
  ['10250 72A Ave, Surrey', '10250 72A Ave, Surrey'],
  ['15255 102A Ave, Surrey, BC V3R 7X1', '15255 102A Ave, Surrey, BC V3R 7X1'],
  ['1255 5e Avenue', '1255 5e Avenue'],
  ['1255 1000th St', '1255 1000th St'],
  ['1255 12-Mile Rd', '1255 12-Mile Rd'],
  ['1255 Union Sq W', '1255 Union Sq W'],
  ['1255 Washington Square South', '1255 Washington Square South'],
  ['1255 Kenmore Square Suite B', '1255 Kenmore Square Suite B'],
  ['1255 Times Square New York', '1255 Times Square New York'],
  ['1255 king st w, toronto', '1255 king st w, toronto'],
  ['1255 main st ne', '1255 main st ne'],
  ['1255 Isle of Palms Dr N', '1255 Isle of Palms Dr N'],
  ['1250 to 1300 per court', '1250 to 1300 per court'],
  ['1250-A Main St, Springfield, IL 62704', '1250-A Main St, Springfield, IL 62704'],
  ['1250bis Main St, Springfield, IL 62704', '1250bis Main St, Springfield, IL 62704'],
  ['1250½ Main St, Springfield, IL 62704', '1250½ Main St, Springfield, IL 62704'],
  ['1255 #4 Broadway, New York, NY 10001', '1255 #4 Broadway, New York, NY 10001'],
  ['Fare $45 to 1250 Main St', 'Fare $45 to 1250 Main St'],
  ['PO Box 12345 to 1250 Main St', 'PO Box 12345 to 1250 Main St'],
  ['Sent 12345 to 1255 Broadway, New York, NY 10001', 'Sent 10,000 to 1255 Broadway, New York, NY 10001'],
  ['2450 Living Sq Km', '2,500 Living Sq Km'],
  ['2450 Living Square Meter', '2,500 Living Square Meter'],
  ['2450 Total Sq Yd', '2,500 Total Sq Yd'],
  ['USD 1250-1300 per court', 'USD 1,500-1,500 per court'],
  ['1250 of 1300 cars per lane', '1250 of 1300 cars per lane'],
  ['1250 and 1300 per court', '1250 and 1300 per court'],
  ['USD 1250 to 1300 per court', 'USD 1,500 to 1,500 per court'],
  ['1250 USD to 1300 per court', '1,500 USD to 1,500 per court'],
  ['1250 to 1300 USD per court', '1,500 to 1,500 USD per court'],
  ['1255, rue Peel, Montréal, QC H3A 1X1', '1255, rue Peel, Montréal, QC H3A 1X1'],
  ['1250 Main St, USD 12345', '1250 Main St, USD 10,000'],
  ['1250 Main St, Total 12345 USD', '1250 Main St, Total 10,000 USD'],
  ['1250 Main St, Total 12345%', '1250 Main St, Total 10,000%'],
  ['1250 Main St, Total 12345 €', '1250 Main St, Total 10,000 €'],
  ['1250 zł per court', '1,500 zł per court'],
  ['1250 元 per court', '1,500 元 per court'],
  ['2450 finished sq. ft.', '2,500 finished sq. ft.'],
  ['2450 Gross Sq. Ft.', '2,500 Gross Sq. Ft.'],
  ['2450 total sq m', '2,500 total sq m'],
  ['1250 patients seen by Dr. Smith', '1,500 patients seen by Dr. Smith'],
  ['1250 visitors to St. Louis', '1,500 visitors to St. Louis'],
  ['1250USD in Springfield, IL 62704', '1,500USD in Springfield, IL 62704'],
];

(function postalAddresses_stayAsWrittenAndTheirOtherNumbersRound() {
  for (const [name, lineBreak] of [['a line feed', '\n'], ['a carriage return and a line feed', '\r\n']]) {
    for (const [text, expected] of POSTAL_ADDRESS_CASES) {
      const input = text.replaceAll('/', lineBreak);
      const want = expected.replaceAll('/', lineBreak);
      eq(`postal address: "${text}", with ${name} for each "/", returns "${expected}"`,
        simplifyColumn([input], {}), [want]);
    }
  }
})();

// A digit run with a leading zero is an identifier in any cell where no letter
// or digit touches it, and the exponent of scientific notation is an
// identifier among words and in a cell with a superscript.
(function leadingZeroIdentifiersAndExponents() {
  eq('leading zero: "0012 USD" holds no stretch',
    classifyAt('0012 USD', LADDER_OPTS), { stretches: [] });
  for (const [text, num] of [
    ['1.2E+05', 120000], ['1.2E−05', 0.000012], ['1.2E–05', 0.000012],
  ]) {
    eq(`scientific notation: "${text}" gives one number stretch over the whole cell`,
      classifyAt(text, LADDER_OPTS), { stretches: [expectedNumberStretch(0, text, num)] });
  }
  for (const text of ['1.2 E+05', '1.2E+ 05', '1.2E +05']) {
    eq(`scientific notation: "${text}", with a space inside it, gives one stretch over "1.2"`,
      stretchTexts(text, classifyAt(text, LADDER_OPTS)), ['1.2']);
  }
  eq('scientific notation: "1.2E+05" with "05" a markup range holds no stretch',
    classifyAt('1.2E+05', LADDER_OPTS, { markupRanges: [{ start: 5, end: 7 }] }), { stretches: [] });
  eq('scientific notation: "-1.2E+12" with "12" a markup range holds no stretch',
    classifyAt('-1.2E+12', LADDER_OPTS, { markupRanges: [{ start: 6, end: 8 }] }), { stretches: [] });
  eq('scientific notation: "about 1.2E+05 units" gives one stretch over "1.2"',
    stretchTexts('about 1.2E+05 units', classifyAt('about 1.2E+05 units', LADDER_OPTS)), ['1.2']);
  eq('scientific notation: "1.2E+017a" with "a" a superscript gives one stretch over "1.2"',
    stretchTexts('1.2E+017a', classifyAt('1.2E+017a', LADDER_OPTS,
      { superscriptRanges: [{ start: 8, end: 9 }], hasSuperscript: true })), ['1.2']);
})();

// A number right after "@" belongs to an at-name or an address, in any cell.
(function atNameNumbersNeverRound() {
  for (const text of ['@1234', '@2020vision', '@cherry1234', 'Follow @2020vision on X']) {
    eq(`at-name: "${text}" holds no stretch`,
      classifyAt(text, LADDER_OPTS),
      { stretches: [] });
  }
  eq('at-name: a count beside an at-name still rounds, and the at-name stays',
    extractNumbersInText('@2020vision has 1,613,245 fans').map((m) => m.numStr), ['1,613,245']);
})();

// A clock time inside text never rounds as a number, whether the times switch
// is on or off, and the cell's other numbers round.
const CLOCK_TIME_SPAN_CELLS = [
  ['9:45 - 11:45 AM', []],
  ['11:45 AM - 1:00 PM', []],
  ['8:00-9:00', []],
  ['Meeting at 11:45 for 1,613,245 holders', ['1,613,245']],
  ['Doors 18:30:15, 2,734 seats', ['2,734']],
  ['Opens 9:15am, 4,821 tickets', ['4,821']],
];

// Near misses: digits joined by a colon that are no clock time. They stay as
// written as a colon-joined run, so only the quantity rounds.
const CLOCK_TIME_SPAN_NEAR_MISSES = [
  ['Ratio 16:9 on 4,821 screens', ['4,821']],
  ['Score 123:45 after 2,734 games', ['2,734']],
];

(function clockTimes_holdTheirDigitsInsideText() {
  const extractedNumbers = (text, opts, extra) => {
    const classification = classifyAt(text, opts, extra);
    return stretchTexts(text, { stretches: classification.stretches.filter((s) => s.kind === 'number') });
  };
  const timesOn = Object.assign({}, LADDER_OPTS, { simplifyTimes: true });
  for (const [text, expected] of CLOCK_TIME_SPAN_CELLS) {
    eq(`clock time inside text: "${text}" rounds only its quantity`, extractedNumbers(text, LADDER_OPTS), expected);
    eq(`clock time inside text: "${text}" rounds the same numbers with the times switch on`,
      extractedNumbers(text, timesOn), expected);
  }
  for (const [text, expected] of CLOCK_TIME_SPAN_NEAR_MISSES) {
    eq(`clock time inside text: "${text}" holds no clock time and rounds only its quantity`,
      [classifyAt(text, timesOn).stretches.some((s) => s.kind === 'time'), extractedNumbers(text, LADDER_OPTS)],
      [false, expected]);
  }
  eq('clock time inside text: a footnote marker right after a clock time leaves the time whole',
    extractedNumbers('18:302 departs, 1,234 seats', LADDER_OPTS,
      { hasSuperscript: true, superscriptRanges: [{ start: 5, end: 6 }] }),
    ['1,234']);
})();

// [cell as the page writes it, Dates, result as the page shows it]. Each
// superscript sits in its own text piece, as on a page.
const DATES_BESIDE_SUPERSCRIPTS = [
  ['2024-01-15<sup>2</sup>', 'off', '2024-01-15<sup>2</sup>'],
  ['2024-01-15<sup>2</sup>', 'year', '2024<sup>2</sup>'],
  ['March 4, 1999<sup>2</sup>', 'year', '1999<sup>2</sup>'],
  ['15/01/2024<sup>2</sup>', 'month', '01/2024<sup>2</sup>'],
  ['2024-01-15T10:30<sup>2</sup>', 'off', '2024-01-15T10:30<sup>2</sup>'],
  ['2024-01-15T10:30<sup>2</sup>', 'year', '2024 10:30<sup>2</sup>'],
  ['Shipped 2024-01-15<sup>2</sup>', 'year', 'Shipped 2024<sup>2</sup>'],
  ['January 1<sup>st</sup>, 2024', 'off', 'January 1<sup>st</sup>, 2024'],
  ['January 1<sup>st</sup>, 2024', 'year', 'January 1<sup>st</sup>, 2024'],
  ['January 1<sup>ST</sup>, 2024', 'year', 'January 1<sup>ST</sup>, 2024'],
  ['Updated <sup>2024-01-15</sup>', 'year', 'Updated <sup>2024-01-15</sup>'],
];

(function dates_aFootnoteMarkerAfterADateLeavesTheDateWhole() {
  const flattened = (cell) => cell.replace(/<\/?sup>/g, '');
  const textPieces = (cell) => cell.split(/<\/?sup>/).filter((piece) => piece.length > 0);
  const superscriptRange = (cell) => {
    const start = cell.indexOf('<sup>');
    return { start, end: cell.indexOf('</sup>') - '<sup>'.length };
  };
  for (const [cell, dates, expected] of DATES_BESIDE_SUPERSCRIPTS) {
    const settingsPatch = Object.assign(
      { simplifyTimes: false }, dates === 'off' ? { simplifyDates: false } : { dateGranularity: dates });
    const ladder = { hasSuperscript: true, superscriptRanges: [superscriptRange(cell)] };
    eq(`date beside a superscript: "${cell}" with Dates ${dates} becomes "${expected}"`,
      simplifyColumn([flattened(cell)], settingsPatch, [{ ladder, pieces: textPieces(cell) }]), [flattened(expected)]);
  }
})();

// =============================================================================
// Bracketed numbers — the accounting minus sign
// =============================================================================
// A bracket pair around a number is that number's minus sign, not a pair of
// format marks: "(1,234)" is -1,234. The number's own text is its digits
// alone, the digits alone round, and the brackets stay where the page put
// them — including when the page gives a bracket its own text piece.
// =============================================================================

const bracketOpts = Object.assign({}, DR_DEFAULTS, {
  simplifyFirstRow: true,
  simplifyFirstColumn: true,
});

// --- A bracketed number holds one number stretch over its digits with a negative value, a number with no brackets keeps its sign, and a markup range or quotes around it hold it as written ---

(function bracketedNumberHoldsANegativeNumberStretch() {
  eq('bracketed: "(1,234)" holds one number stretch over "1,234" with the value -1234',
    classifyAt('(1,234)', bracketOpts),
    { stretches: [expectedNumberStretch(1, '1,234', -1234)] });
})();

(function plainNumberKeepsItsSign() {
  eq('bracketed: "1,234" holds one number stretch with the value 1234',
    classifyAt('1,234', bracketOpts).stretches,
    [expectedNumberStretch(0, '1,234', 1234)]);
})();

(function bracketedWholeLinkStaysUnchanged() {
  eq('bracketed: "(1,234)" that is one markup range holds no stretch',
    classifyAt('(1,234)', bracketOpts, { markupRanges: [{ start: 0, end: 7 }] }),
    { stretches: [] });
})();

(function bracketedQuotedCellStaysUnchanged() {
  eq('bracketed: "\\"(1,234)\\"" holds no stretch',
    classifyAt('"(1,234)"', bracketOpts),
    { stretches: [] });
})();


// =============================================================================
// Each number, date, and time in a cell follows its own switch
// =============================================================================
//
// Each row runs one column through the ladder, the placement step, and the
// table step, with dates at year, times at hour, and the currency and percent
// switches on, unless the row states other settings.

(function mixedCells_eachValueFollowsItsOwnSwitch() {
  const rows = [
    ['Paid $12,345 on November 09 2026', {}, 'Paid $10,000 on 2026'],
    ['Paid $12,345 on November 09 2026', { simplifyMixedCurrency: false }, 'Paid $12,345 on 2026'],
    ['Paid $12,345 on November 09 2026', { simplifyDates: false }, 'Paid $10,000 on November 09 2026'],
    ['Monday, November 09 2026 at 19:54 UTC', {}, 'Monday, 2026 at 20:00 UTC'],
    ['Meeting at 19:54', {}, 'Meeting at 20:00'],
    ['19:54 — 12,345 units', {}, '20:00 — 10,000 units'],
    ['12:45 - 1:30 PM', {}, '12:45 - 2:00 PM'],
    ['Deployed 2026-11-09T19:54:00Z, 12,345 users', {}, 'Deployed 2026 20:00, 10,000 users'],
    ['03/04/2026: 12,345', {}, '03/04/2026: 10,000'],
    ['1999-13-45 and Jun 2020, 12,345', {}, '1999-13-45 and 2020, 10,000'],
    ['Sold 5% on Jun 2020', { simplifyMixedPercent: false }, 'Sold 5% on 2020'],
    ['Revenue (USD) 12,345', { simplifyMixedCurrency: false }, 'Revenue (USD) 10,000'],
  ];
  for (const [text, settingsPatch, expected] of rows) {
    const named = Object.keys(settingsPatch).length > 0 ? ` with ${JSON.stringify(settingsPatch)}` : '';
    eq(`mixed cell: "${text}"${named} becomes "${expected}"`, simplifyColumn([text], settingsPatch), [expected]);
  }
})();

// --- A zero beside words or in a unit number holds a number and is written like any other number ---

(function zeroInAnyCellShape() {
  eq('zero: "0 units" holds one number stretch',
    classifyAt('0 units', LADDER_OPTS).stretches, [expectedNumberStretch(0, '0', 0)]);
  const rows = [
    ['0 units', '0 units'],
    ['-0 units', '-0 units'],
    ['$0m', '$0m'],
    ['Revenue 0, cost 1,234', 'Revenue 0, cost 1,000'],
    ['Cart (0)', 'Cart (0)'],
    ['0.00 units', '0 units'],
    ['Paid $0.00 today', 'Paid $0 today'],
  ];
  for (const [text, expected] of rows) {
    eq(`zero: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

// --- Currency padding ---
// The suffixed amount rows hold under PAD_SUFFIXED_CURRENCY off, the shipped
// value; currencyPadding_aSuffixedAmountTakesPaddingWhenTheConstantIsOn
// checks the other value.
// Each row is one cell in a one-column table under the shipped defaults. A
// row whose result matches its text stands for a cell that stays as written.

(function currencyPadding_aCurrencyResultWithAFractionShowsTwoDecimals() {
  const rows = [
    ['$0.101', '$0.10'],
    ['$0.159', '$0.15'],
    ['$4.80', '$5'],
    ['~$4.25 / lb', '~$4.50 / lb'],
    ['~$2.50 / lb', '~$2.50 / lb'],
    ['+$0.084', '+$0.085'],
    ['$0.009', '$0.009'],
    ['($0.101)', '($0.10)'],
    ['4.56 USD', '4.50 USD'],
    ['Paid $2.4 today', 'Paid $2.50 today'],
    ['~$0.548 (~0.41–0.55)', '~$0.55 (~0.4–0.55)'],
    ['2.4%', '2.5%'],
    ['2.4', '2.5'],
    ['$1.4m', '$1.5m'],
    ['$1.4 bn', '$1.5 bn'],
  ];
  for (const [text, expected] of rows) {
    eq(`currency padding: "${text}" becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
})();

(function currencyPadding_bothEndsOfAHyphenRangeTakeIt() {
  eq('currency padding: "$(1.24)-1.86" at offset -1 becomes "$(1.20)-1.90"',
    simplifyColumn(['$(1.24)-1.86'], { offsetTop: -1, offsetOther: -1 }), ['$(1.20)-1.90']);
})();

(function currencyPadding_aSuffixedAmountTakesPaddingWhenTheConstantIsOn() {
  const rows = [
    ['$1.4m', false, false],
    ['$1.4m', true, true],
    ['$1.4 bn', true, true],
    ['$0.101', false, true],
    ['$1.4 months', false, true],
    ['1.4m', true, false],
  ];
  for (const [text, padsSuffixed, expected] of rows) {
    const match = extractNumbersInText(text)[0];
    eq(`currency padding: "${text}" with suffixed padding ${padsSuffixed ? 'on' : 'off'} takes padding: ${expected}`,
      takesCurrencyPadding(text, match, padsSuffixed), expected);
  }
})();

(function mixedCells_isoDateTimeResults() {
  // [Dates, Times, value, result]
  const rows = [
    ['year', 'hour', '2026-11-09T19:54:00Z', '2026 20:00'],
    ['year', 'off', '2026-11-09T19:54:00Z', '2026 19:54:00Z'],
    ['month', 'off', '2026-11-09T19:54:00Z', '2026-11 19:54:00Z'],
    ['off', 'hour', '2026-11-09T19:54:00Z', '2026-11-09 20:00'],
    ['off', 'off', '2026-11-09T19:54:00Z', '2026-11-09T19:54:00Z'],
    ['month', 'hour', '2026-11-09T19:54:00Z', '2026-11 20:00'],
    ['quarter', 'minute', '2026-11-09T19:54:00Z', '2026 Q4 19:54'],
    ['decade', 'hour', '2026-11-09T19:54:00Z', '2020 20:00'],
    ['year', 'hour', '2026-11-09T23:45', '2026 23:00'],
    ['year', 'off', '2026-11-09 19:54', '2026 19:54'],
  ];
  for (const [dates, times, text, expected] of rows) {
    const settingsPatch = Object.assign(
      dates === 'off' ? { simplifyDates: false } : { dateGranularity: dates },
      times === 'off' ? { simplifyTimes: false } : { timeGranularity: times });
    eq(`ISO date-time: "${text}" with Dates ${dates} and Times ${times} becomes "${expected}"`,
      simplifyColumn([text], settingsPatch), [expected]);
  }
})();

(function mixedCells_unreadableColumnHoldsItsDates() {
  eq('mixed cell: "03/04/2026: 12,345" and "05/06/2026: 23,456" in one column become "03/04/2026: 10,000" and "05/06/2026: 25,000"',
    simplifyColumn(['03/04/2026: 12,345', '05/06/2026: 23,456'], {}),
    ['03/04/2026: 10,000', '05/06/2026: 25,000']);
  eq('mixed cell: "03/04/2026: 12,345" in a column with "13/04/2026" and "04/13/2026" becomes "03/04/2026: 10,000"',
    simplifyColumn(['03/04/2026: 12,345', '13/04/2026', '04/13/2026'], {}),
    ['03/04/2026: 10,000', '13/04/2026', '04/13/2026']);
})();

(function mixedCells_oneValueCellsGiveTheSameResult() {
  const rows = [
    ['Jun 2020 - Dec 2020', {}, '2020 - 2020'],
    ['2020-07-21', { dateGranularity: 'month' }, '2020-07'],
    ['$1,234', {}, '$1,000'],
    ['Lap 3:43.13', {}, 'Lap 3:43.13'],
    ['Meeting at 24:00', {}, 'Meeting at 24:00'],
  ];
  for (const [text, settingsPatch, expected] of rows) {
    for (const timesPatch of [{}, { simplifyTimes: false }]) {
      const patch = Object.assign({}, settingsPatch, timesPatch);
      const named = Object.keys(patch).length > 0 ? ` with ${JSON.stringify(patch)}` : '';
      eq(`one-value cell: "${text}"${named} becomes "${expected}"`, simplifyColumn([text], patch), [expected]);
    }
  }
})();

(function monthDaysStayAsWritten() {
  const monthDays = ['Nov 29', '29 Nov', 'November 29', 'Nov 29th', 'Sept 3'];
  const settingsCases = [
    ['the shipped defaults', { simplifyTimes: false }],
    ['dates at month', { dateGranularity: 'month' }],
    ['dates off', { simplifyDates: false }],
  ];
  for (const [name, patch] of settingsCases) {
    for (const text of monthDays) {
      eq(`month-day: "${text}" with ${name} stays "${text}"`, simplifyColumn([text], patch), [text]);
    }
    eq(`month-day: "Due Nov 29, 12,345 units" with ${name} becomes "Due Nov 29, 10,000 units"`,
      simplifyColumn(['Due Nov 29, 12,345 units'], patch), ['Due Nov 29, 10,000 units']);
  }
  eq('month-day: "Nov 29, 2026" with the shipped defaults becomes "2026"',
    simplifyColumn(['Nov 29, 2026'], { simplifyTimes: false }), ['2026']);
  eq('month-day: "Nov 29, 2026" with dates at month becomes "Nov 2026"',
    simplifyColumn(['Nov 29, 2026'], { dateGranularity: 'month' }), ['Nov 2026']);
  eq('month-day: "Nov 29a" with "a" in a superscript stays "Nov 29a"',
    simplifyColumn(['Nov 29a'], {}, [{ ladder: { hasSuperscript: true, superscriptRanges: [{ start: 6, end: 7 }] } }]),
    ['Nov 29a']);
})();

(function mixedCells_heldValuesLeaveTheOthers() {
  eq('mixed cell: "9:15 and 12:45 - 1:30 PM, 12,345" becomes "9:15 and 12:45 - 2:00 PM, 10,000"',
    simplifyColumn(['9:15 and 12:45 - 1:30 PM, 12,345'], {}), ['9:15 and 12:45 - 2:00 PM, 10,000']);
  eq('mixed cell: "1999-13-45, 2020-07-21 and 12,345" becomes "1999-13-45, 2020 and 10,000"',
    simplifyColumn(['1999-13-45, 2020-07-21 and 12,345'], {}), ['1999-13-45, 2020 and 10,000']);
  const currencyOff = { simplifyMixedCurrency: false };
  eq('mixed cell: "Paid USD12,345 on Jun 2020" with the currency switch off becomes "Paid USD12,345 on 2020"',
    simplifyColumn(['Paid USD12,345 on Jun 2020'], currencyOff), ['Paid USD12,345 on 2020']);
  eq('mixed cell: "Paid 12,345 USD on Jun 2020" with the currency switch off becomes "Paid 12,345 USD on 2020"',
    simplifyColumn(['Paid 12,345 USD on Jun 2020'], currencyOff), ['Paid 12,345 USD on 2020']);
  eq('mixed cell: "Paid 12,345 (USD) on Jun 2020" with the currency switch off becomes "Paid 10,000 (USD) on 2020"',
    simplifyColumn(['Paid 12,345 (USD) on Jun 2020'], currencyOff), ['Paid 10,000 (USD) on 2020']);
  eq('mixed cell: "See Jun 2020 report, 12,345 users" with "Jun 2020" a link becomes "See Jun 2020 report, 10,000 users"',
    simplifyColumn(['See Jun 2020 report, 12,345 users'], {}, [{ ladder: { markupRanges: [{ start: 4, end: 12 }] } }]),
    ['See Jun 2020 report, 10,000 users']);
  eq('mixed cell: "Call at 19:54, 12,345 users" with "19:54" a link becomes "Call at 19:54, 10,000 users"',
    simplifyColumn(['Call at 19:54, 12,345 users'], {}, [{ ladder: { markupRanges: [{ start: 8, end: 13 }] } }]),
    ['Call at 19:54, 10,000 users']);
  eq('mixed cell: "Jun 2020, 12,345 users" drawn as "Jun " and "2020, 12,345 users" becomes "Jun 2020, 10,000 users"',
    simplifyColumn(['Jun 2020, 12,345 users'], {}, [{ pieces: ['Jun ', '2020, 12,345 users'] }]),
    ['Jun 2020, 10,000 users']);
})();

(function signsHoldTheirNumbers() {
  const currencyOff = { simplifyMixedCurrency: false };
  const percentOff = { simplifyMixedPercent: false };
  for (const text of ['$-1,234', '$−1,234', '£-1,234', '$ -1,234', '$+1,234', '45.67 m CAD', '$12–18', '$12 to 18',
    '₹615.71–623.33 crore', '$12m–18m', '12m–18m USD', '$1.2bn–1.7bn', '€12k–18k', '12 – $18',
    '12 USD to 18', '12 kr to 18', '12 € to 18', '12 to € 18', '12 to USD 18', '12 to R 18', '12 to CAD$18',
    '12m USD to 18m', '1,234 €.', '1,234 kr.', '(1,234 kr.)']) {
    eq(`sign beside a number: "${text}" with the currency switch off stays "${text}"`,
      simplifyColumn([text], currencyOff), [text]);
  }
  for (const text of ['(12.3)%', '12–18%', '12-18%', '-12 to -18%', '−12 to −18%', '(12) to (18)%', '12  to  18%', '45%.', '(45%.)']) {
    eq(`sign beside a number: "${text}" with the percent switch off stays "${text}"`,
      simplifyColumn([text], percentOff), [text]);
  }
  for (const [text, expected] of [['45%.', '45%.'], ['(45%.)', '(45%.)'], ['1,234 kr.', '1,000 kr.'],
    ['1,234 €.', '1,000 €.'], ['$1,234.', '$1,000.'], ['1,234.', '1,000.'], ['12–18%.', '10–20%.'],
    ['$1,230–1,870.', '$1,000–2,000.'], ['416 555 1234.', '416 555 1234.'],
    ['978-0-306-40615-7.', '978-0-306-40615-7.'], ['2024 12.', '2024 12.'],
    ['Rate 1.25. $5 fee', 'Rate 1.5. $5 fee']]) {
    eq(`final period: "${text}" with every switch on becomes "${expected}"`, simplifyColumn([text], {}), [expected]);
  }
  eq('final period: "Room 1234. $5 off" with the currency switch off becomes "Room 1,000. $5 off"',
    simplifyColumn(['Room 1234. $5 off'], currencyOff), ['Room 1,000. $5 off']);
  eq('sign beside a number: "12–18%" with the percent switch on becomes "10–20%"',
    simplifyColumn(['12–18%'], {}), ['10–20%']);
  eq('sign beside a number: "12%–18" with the percent switch on becomes "10%–20"',
    simplifyColumn(['12%–18'], {}), ['10%–20']);
  eq('sign beside a number: "₹615.71–623.33 crore" with the currency switch on becomes "₹600–600 crore"',
    simplifyColumn(['₹615.71–623.33 crore'], {}), ['₹600–600 crore']);
  eq('sign beside a number: "$12m–18m" with the currency switch on becomes "$10m–20m"',
    simplifyColumn(['$12m–18m'], {}), ['$10m–20m']);
  const spaces = ' '.repeat(1000);
  const longRange = '5' + spaces + 'to' + spaces + '18 pts';
  const started = Date.now();
  const longRangeResult = simplifyColumn([longRange], percentOff);
  eq('sign beside a number: "5", 1,000 spaces, "to", 1,000 spaces, "18 pts" with the percent switch off becomes "… 20 pts" in under a second',
    [longRangeResult[0].endsWith('to' + spaces + '20 pts'), Date.now() - started < 1000], [true, true]);
})();

(function signs_holdRangeEnds() {
  const percentCases = [
    ['12%–18', ['12', '18']],
    ['12% to 18', ['12', '18']],
    ['12%-18', ['12', '18']],
    ['(12)% to (18)', ['12', '18']],
    ['12–18%', ['12', '18']],
    ['12%–18%', ['12', '18']],
    ['5% 18', ['5']],
    ['5% -18', ['5']],
    ['rose 5%, 18 units', ['5']],
    ['5% to do 18', ['5']],
    ['12%/18', ['12']],
    ['12%–18 – 24', ['12', '18']],
  ];
  const currencyCases = [
    ['$(12)-18', ['12', '18']],
    ['($12)-18', ['12', '18']],
    ['€(12)-18', ['12', '18']],
    ['(12 USD)-18', ['12', '18']],
    ['Total (USD)-18.5', ['18.5']],
    ['$5 -18', ['5']],
    ['$(12) -18', ['12']],
    ['$(1,234)-5,678 and 9,876', ['1,234', '5,678']],
  ];
  for (const [name, settings, cases] of [
    ['percent', Object.assign({}, LADDER_OPTS, { simplifyMixedPercent: false }), percentCases],
    ['currency', LADDER_OPTS_CURRENCY_OFF, currencyCases],
  ]) {
    for (const [text, expectedHeld] of cases) {
      eq(`${name} range: "${text}" with the ${name} switch off holds ${expectedHeld.map((n) => `"${n}"`).join(', ')}`,
        heldNumbers(text, settings), expectedHeld);
    }
  }
})();

(function markupHoldsOneValueOfAPair() {
  const link = (start, end) => [{ ladder: { markupRanges: [{ start, end }] } }];
  eq('markup: "2026-11-09T11:45" with the date a link becomes "2026-11-09 12:00"',
    simplifyColumn(['2026-11-09T11:45'], {}, link(0, 10)), ['2026-11-09 12:00']);
  eq('markup: "2026-11-09 11:45" with the date a link becomes "2026-11-09 12:00"',
    simplifyColumn(['2026-11-09 11:45'], {}, link(0, 10)), ['2026-11-09 12:00']);
  eq('markup: "2026-11-09T11:45" with "11:45" a link becomes "2026 11:45"',
    simplifyColumn(['2026-11-09T11:45'], {}, link(11, 16)), ['2026 11:45']);
  eq('markup: "2026-11-09T11:45" with "11:45" a link and the times switch off becomes "2026 11:45"',
    simplifyColumn(['2026-11-09T11:45'], { simplifyTimes: false }, link(11, 16)), ['2026 11:45']);
  eq('markup: "12:45 - 1:30 PM" with "1:30 PM" a link stays "12:45 - 1:30 PM"',
    simplifyColumn(['12:45 - 1:30 PM'], {}, link(8, 15)), ['12:45 - 1:30 PM']);
})();

(function webAddressCellsStay() {
  for (const text of ['https://example.com/log?at=2026-11-09T19:54:00Z', 'https://example.com/watch?t=10:30']) {
    eq(`web address: "${text}" stays "${text}"`, simplifyColumn([text], {}), [text]);
  }
})();
