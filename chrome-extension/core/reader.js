// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * toNumber, the number reader, which turns a text into a value, and what it
 * reads: the currency list, the format marks, the number format function, the
 * group shape, and the number shape test.
 *
 * docs/design.md "How the code is shared" lists where this file loads. Two
 * rules in docs/design.md state what it may hold: "The core and the
 * write-back read no source", under "The parts", and "The plugin library is
 * a built copy", under "How the code is shared". The extension, the Sheets
 * library, and the plugin each hold this file, so they share one currency list
 * and one toNumber.
 */

const DR_READER = (() => {
  'use strict';

  // No other content script spells the signs out.
  const CURRENCIES = [
    { name: 'Euro',                       signs: ['€'],             code: 'EUR' },
    { name: 'United States dollar',       signs: ['$'],             code: 'USD' },
    { name: 'Sterling',                   signs: ['£'],             code: 'GBP' },
    { name: 'Japanese yen',               signs: ['¥'],             code: 'JPY' },
    { name: 'Australian dollar',          signs: ['$'],             code: 'AUD' },
    { name: 'Eastern Caribbean dollar',   signs: ['EC$'],           code: 'XCD' },
    { name: 'West African CFA franc',     signs: ['Fr', 'F.CFA'],   code: 'XOF' },
    { name: 'New Zealand dollar',         signs: ['$'],             code: 'NZD' },
    { name: 'Norwegian krone',            signs: ['kr'],            code: 'NOK' },
    { name: 'Central African CFA franc',  signs: ['Fr', 'F.CFA'],   code: 'XAF' },
    { name: 'South African rand',         signs: ['R'],             code: 'ZAR' },
    { name: 'CFP franc',                  signs: ['₣', 'F', 'Fr'],  code: 'XPF' },
    { name: 'Chilean peso',               signs: ['$'],             code: 'CLP' },
    { name: 'Danish krone',               signs: ['kr'],            code: 'DKK' },
    { name: 'Indian rupee',               signs: ['₹'],             code: 'INR' },
    { name: 'Russian ruble',              signs: ['₽'],             code: 'RUB' },
    { name: 'Turkish lira',               signs: ['₺'],             code: 'TRY' },
    { name: 'Swiss franc',                signs: ['Fr'],            code: 'CHF' },
    { name: 'Brunei dollar',              signs: ['B$'],            code: 'BND' },
    { name: 'Singapore dollar',           signs: ['$', 'S$'],       code: 'SGD' },
    { name: 'Caribbean guilder',          signs: ['Cg', 'XCG'],     code: 'XCG' },
    { name: 'Saint Helena pound',         signs: ['£'],             code: 'SHP' },
    { name: 'Falkland Islands pound',     signs: ['£'],             code: 'FKP' },
    { name: 'Canadian dollar',            signs: [],                code: 'CAD' },
    { name: 'Chinese yuan',               signs: ['¥'],             code: 'CNY' },
    { name: 'Hong Kong dollar',           signs: [],                code: 'HKD' },
    { name: 'Mexican peso',               signs: [],                code: 'MXN' },
    { name: 'Brazilian real',             signs: [],                code: 'BRL' },
    { name: 'South Korean won',           signs: [],                code: 'KRW' },
  ];

  const CURRENCY_CODES = Array.from(new Set(CURRENCIES.map((c) => c.code)));
  // Signs sort longest first: an alternation takes the first branch that
  // matches, so "F.CFA" must be offered before "F".
  const CURRENCY_SIGNS = Array.from(new Set(CURRENCIES.flatMap((c) => c.signs)))
    .sort((a, b) => b.length - a.length);
  // A text as a regex source that matches the text itself.
  function escapeRegexSource(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  const CURRENCY_SIGN_ALTERNATION = CURRENCY_SIGNS
    .map((sign) => {
      const escaped = escapeRegexSource(sign);
      const before = /^[A-Za-z]/.test(sign) ? '(?<![A-Za-z])' : '';
      const after = /[A-Za-z]$/.test(sign) ? '(?![A-Za-z])' : '';
      return before + escaped + after;
    })
    .join('|');

  // A bracket is not a format mark: it is the number's minus sign, and adding
  // it here would strip it before PARENS_REGEX below could read it.
  const FORMAT_MARK_ALTERNATION = '(?:' + CURRENCY_SIGN_ALTERNATION + '|[\\s%])';
  // Everything dropped from a text before it reads as a number: the format
  // marks, except whitespace between two digits. That whitespace is a group
  // mark ("1 234 567"), not a format mark, so it stays, as a comma does, for
  // the number shape test below to test where it stands.
  const CLEAN_REGEX = new RegExp('(?!(?<=\\d\\s*)\\s(?=\\s*\\d))' + FORMAT_MARK_ALTERNATION, 'g');
  const PARENS_REGEX = /^\((.+)\)$/;
  // A text from its first digit to its last. A format mark stripped from inside
  // it would join two parts that were written apart ("1 E5", "1$5").
  const FIRST_TO_LAST_DIGIT_REGEX = /\d.*\d/s;
  // A number written with a base prefix ("0x1E5", "0o17", "0b101"): each
  // form's prefix letter and its digits. The conversion below reads the
  // prefix, and the digits after it are not decimal digits, so toNumber reads
  // no number there. The identifier reader (identifiers.js) lists the same
  // pattern as an identifier shape.
  const BASE_PREFIX_FORMS = [['[xX]', '[0-9a-fA-F]+'], ['[oO]', '[0-7]+'], ['[bB]', '[01]+']];
  const BASE_PREFIX_NUMBER_PATTERN = '0(?:' + BASE_PREFIX_FORMS.map(([letter, digits]) => letter + digits).join('|') + ')';
  const BASE_PREFIX_NUMBER_REGEX = new RegExp('^' + BASE_PREFIX_NUMBER_PATTERN + '$');
  // The characters toNumber reads as a minus sign, each normalized to an ASCII
  // "-" before the conversion.
  const DASH_CLASS = '[‐-―−﹘﹣－]';
  const DASH_REGEX = new RegExp(DASH_CLASS, 'g');

  // Frozen, so no caller can change the marks another caller reads.
  const US_NUMBER_FORMAT = Object.freeze({ group: ',', decimal: '.' });

  function numberFormat() {
    return US_NUMBER_FORMAT;
  }

  // The text without the number format's group marks.
  function withoutGroupMarks(text, marks = numberFormat()) {
    return text.split(marks.group).join('');
  }

  // Whitespace standing as a group mark between two digit groups ("1 234 567").
  // The class covers the narrow no-break space (U+202F) and the no-break space
  // (U+00A0) pages use for that grouping, alongside the plain space. A line
  // break is no group mark: the browser shows the digits on two lines, which
  // read as two numbers ("125" above "126").
  const GROUP_SPACE_CLASS = '[^\\S\\r\\n]';
  const GROUP_SPACE_PATTERN = GROUP_SPACE_CLASS + '+';

  /**
   * The group shape for one group mark: a first group of one to three digits,
   * then groups of exactly three, each after the mark. This is the one copy of
   * the shape. The number shape test reads it with the number format's group
   * mark and with whitespace; the pattern that finds a number inside text
   * (numbers-in-text.js) and the identifier shape for digit groups split by
   * whitespace (identifiers.js) read it with whitespace.
   */
  function groupShapePattern(markPattern) {
    return '\\d{1,3}(?:' + markPattern + '\\d{3})+';
  }

  // The group shape test for each group mark, built once: toNumber runs on
  // every cell of every pass. The cache holds one entry for the number
  // format's group mark and one for whitespace, never page content.
  const GROUP_SHAPE_CACHE = new Map();
  // Line breaks included, unlike GROUP_SPACE_CLASS. A line break between digits
  // must fail the shape test here, because toNumber strips all whitespace after
  // the test and would join "125\n126" into 125126.
  const WHITESPACE_REGEX = /\s/;

  /**
   * The number shape test. A group mark, the number format's mark or
   * whitespace, may appear only in the group shape and only before the decimal
   * mark, and a run holds one kind of group mark. A run with no group mark
   * passes, and toNumber converts it, so ".300", "5." and "1.2E+05" read as
   * numbers and a run with a second dot gives no number. `run` is a text with
   * its format marks stripped, its dashes normalized, and its brackets turned
   * into a minus sign.
   */
  function isNumberShape(run, marks) {
    const at = run.indexOf(marks.decimal);
    const whole = at === -1 ? run : run.slice(0, at);
    const fraction = at === -1 ? '' : run.slice(at + marks.decimal.length);
    if (fraction.includes(marks.group) || WHITESPACE_REGEX.test(fraction)) return false;
    const hasGroupMark = whole.includes(marks.group);
    const hasWhitespace = WHITESPACE_REGEX.test(whole);
    if (!hasGroupMark && !hasWhitespace) return true;
    if (hasGroupMark && hasWhitespace) return false;
    const mark = hasGroupMark ? escapeRegexSource(marks.group) : GROUP_SPACE_PATTERN;
    if (!GROUP_SHAPE_CACHE.has(mark)) {
      GROUP_SHAPE_CACHE.set(mark, new RegExp('^[+-]?' + groupShapePattern(mark) + '$'));
    }
    return GROUP_SHAPE_CACHE.get(mark).test(whole);
  }

  function toNumber(value) {
    if (typeof value === "number") {
      return isFinite(value) ? value : null;
    }
    if (typeof value === "string") {
      const marks = numberFormat();
      const dashed = value.replace(DASH_REGEX, "-");
      const stripped = dashed.replace(CLEAN_REGEX, "");
      // Asked only of a text that lost a format mark, so a text with none is
      // scanned once.
      if (stripped.length !== dashed.length) {
        const digits = FIRST_TO_LAST_DIGIT_REGEX.exec(value);
        if (digits && digits[0].search(CLEAN_REGEX) !== -1) return null;
      }
      const cleaned = stripped.replace(PARENS_REGEX, "-$1");
      if (cleaned === "") return null;
      if (!isNumberShape(cleaned, marks)) return null;
      const ungrouped = withoutGroupMarks(cleaned, marks).replace(/\s+/g, "");
      const plain = ungrouped.split(marks.decimal).join(".");
      if (BASE_PREFIX_NUMBER_REGEX.test(plain)) return null;
      const parsed = Number(plain);
      return isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  return {
    CURRENCY_CODES,
    CURRENCY_SIGNS,
    CURRENCY_SIGN_ALTERNATION,
    FORMAT_MARK_ALTERNATION,
    BASE_PREFIX_FORMS,
    BASE_PREFIX_NUMBER_PATTERN,
    DASH_CLASS,
    GROUP_SPACE_CLASS,
    GROUP_SPACE_PATTERN,
    escapeRegexSource,
    numberFormat,
    withoutGroupMarks,
    groupShapePattern,
    toNumber,

    // Only the tests read these names.
    CURRENCIES,
    isNumberShape,
  };
})();
