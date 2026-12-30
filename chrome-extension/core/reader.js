// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * toNumber, the number reader, and its parts: the currency list, the format
 * marks, the number format function, the group shape, and the number shape
 * test. Reads no source. docs/design.md "How the code is shared" holds where
 * this file loads and why it holds no export line.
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

  // Words for money in letters outside A to Z. Each one right before a number
  // marks a price ("Kč12,345"), so the number is no part of a name. They are not
  // in CURRENCIES, so no currency switch or currency padding reads them.
  // Each counts in lower case, in upper case, and with a capital first letter.
  const CURRENCY_WORDS = [
    'Kč', 'zł', 'руб', 'грн', 'лв', 'лей', 'ден', 'дин', 'сом', 'ብር', 'रु', 'रू', 'රු', 'ரூ', 'บาท',
    '元', '円', '圆', '圓', '원', '人民币', '人民幣', '美元', '欧元', '日元', '港元',
    'ریال', 'ريال', 'درهم', 'دينار', 'جنيه', 'د.إ', 'د.ب', 'د.ج', 'ج.م', 'د.ع', 'د.أ', 'د.ك', 'ل.ل', 'د.ل', 'د.م',
    'ر.ع', 'ر.ق', 'ر.س', 'د.ت', 'ر.ي',
  ];

  const CURRENCY_CODES = CURRENCIES.map((c) => c.code);
  // Signs sort longest first: an alternation takes the first branch that
  // matches, so "F.CFA" must be offered before "F".
  const CURRENCY_SIGNS = Array.from(new Set(CURRENCIES.flatMap((c) => c.signs)))
    .sort((a, b) => b.length - a.length);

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
  // it here would strip it before BRACKETS_REGEX below could read it.
  const FORMAT_MARK_ALTERNATION = '(?:' + CURRENCY_SIGN_ALTERNATION + '|[\\s%])';
  // The format marks toNumber strips. Whitespace between two digits is a group
  // mark ("1 234 567"), not a format mark, so it stays, as a comma does, for
  // the number shape test below.
  const CLEAN_REGEX = new RegExp('(?!(?<=\\d\\s*)\\s(?=\\s*\\d))' + FORMAT_MARK_ALTERNATION, 'g');
  const BRACKETS_REGEX = /^\((.+)\)$/;
  // A text from its first digit to its last. A format mark stripped from inside
  // it would join two parts that were written apart ("1 E5", "1$5").
  const FIRST_TO_LAST_DIGIT_REGEX = /\d.*\d/s;
  // A number written with a base prefix ("0x1E5", "0o17", "0b101"): each
  // form's prefix letter and its digits. The conversion below reads the
  // prefix, and the digits after it are not decimal digits, so toNumber reads
  // no number there.
  const BASE_PREFIX_FORMS = [['[xX]', '[0-9a-fA-F]+'], ['[oO]', '[0-7]+'], ['[bB]', '[01]+']];
  const BASE_PREFIX_NUMBER_PATTERN = '0(?:' + BASE_PREFIX_FORMS.map(([letter, digits]) => letter + digits).join('|') + ')';
  const BASE_PREFIX_NUMBER_REGEX = new RegExp('^' + BASE_PREFIX_NUMBER_PATTERN + '$');
  // The dashes and minus signs that toNumber reads as an ASCII "-".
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

  // Whitespace as a group mark ("1 234 567"). Pages use the narrow no-break
  // space (U+202F) and the no-break space (U+00A0) as well as the plain space.
  // A line break is no group mark: the browser shows the digits on two lines,
  // which read as two numbers ("125" above "126").
  const GROUP_SPACE_CLASS = '[^\\S\\r\\n]';
  const GROUP_SPACE_PATTERN = GROUP_SPACE_CLASS + '+';

  // The group shape, for the group mark that markPattern matches.
  function groupShapePattern(markPattern) {
    return '\\d{1,3}(?:' + markPattern + '\\d{3})+';
  }

  // The group shape's regex for each group mark, built once: toNumber runs on
  // every cell of every pass. The cache holds one entry for the number
  // format's group mark and one for whitespace, never page content.
  const GROUP_SHAPE_CACHE = new Map();
  // Line breaks included, unlike GROUP_SPACE_CLASS. A line break between digits
  // must fail the number shape test, because toNumber strips all whitespace
  // after the test and would join "125\n126" into 125126.
  const WHITESPACE_REGEX = /\s/;

  /**
   * The number shape test (docs/vocabulary.md). It tests group marks alone: a
   * run with none passes, and toNumber converts it, so ".300", "5." and
   * "1.2E+05" read as numbers and a run with a second dot gives no number.
   * `run` is a text with its format marks stripped, its dashes normalized, and
   * its brackets turned into a minus sign.
   */
  function isNumberShape(run, marks) {
    const at = run.indexOf(marks.decimal);
    const whole = at === -1 ? run : run.slice(0, at);
    const fraction = at === -1 ? '' : run.slice(at + marks.decimal.length);
    if (fraction.includes(marks.group) || WHITESPACE_REGEX.test(fraction)) return false;
    const hasFormatGroupMark = whole.includes(marks.group);
    const hasWhitespace = WHITESPACE_REGEX.test(whole);
    if (!hasFormatGroupMark && !hasWhitespace) return true;
    if (hasFormatGroupMark && hasWhitespace) return false;
    const mark = hasFormatGroupMark ? escapeRegexSource(marks.group) : GROUP_SPACE_PATTERN;
    if (!GROUP_SHAPE_CACHE.has(mark)) {
      GROUP_SHAPE_CACHE.set(mark, new RegExp('^[+-]?' + groupShapePattern(mark) + '$'));
    }
    return GROUP_SHAPE_CACHE.get(mark).test(whole);
  }

  function toNumber(value) {
    if (typeof value === "number") {
      return isFinite(value) ? value : null;
    }
    if (typeof value !== "string") return null;

    const marks = numberFormat();
    const dashed = value.replace(DASH_REGEX, "-");
    const stripped = dashed.replace(CLEAN_REGEX, "");
    // The length check saves a text with no format mark this second scan.
    if (stripped.length !== dashed.length) {
      const digits = FIRST_TO_LAST_DIGIT_REGEX.exec(value);
      if (digits && digits[0].search(CLEAN_REGEX) !== -1) return null;
    }
    const cleaned = stripped.replace(BRACKETS_REGEX, "-$1");
    if (cleaned === "") return null;
    if (!isNumberShape(cleaned, marks)) return null;
    const ungrouped = withoutGroupMarks(cleaned, marks).replace(/\s+/g, "");
    const plain = ungrouped.split(marks.decimal).join(".");
    if (BASE_PREFIX_NUMBER_REGEX.test(plain)) return null;
    const parsed = Number(plain);
    return isFinite(parsed) ? parsed : null;
  }

  return {
    CURRENCY_WORDS,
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
