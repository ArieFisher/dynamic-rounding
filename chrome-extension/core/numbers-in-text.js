// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Finding the numbers in a cell's text: the digit run, the unit number, the
 * exclusion, the masked ranges in double quotes, the bracketed number, the
 * number span of a pure cell, the test for whether a currency sign or
 * currency code, or a percent sign, touches a number's digits, and currency
 * padding. Reads no source.
 *
 * Loaded after core/reader.js. The code in this file builds its
 * patterns at load time from that file's currency list, format marks, group
 * shape, and dash class.
 */

const DR_NUMBERS_IN_TEXT = (() => {
  'use strict';

  // The most characters before a number that the currency sign, currency code,
  // and percent sign tests (touchesCurrencySign, touchesPercentSign) read. A
  // currency sign or currency code that touches a number sits across whitespace
  // and marks, with at most the far end of a range between ("$12m – 18"). Reading
  // the cell's whole prefix for each number makes a long cell take time that
  // grows with the square of its length. A currency code before a range's far end
  // falls outside the limit when the currency code, the number after it, and the
  // join together pass it ("USD 1,234,567,890.12 m to 18"). The text after a
  // number stays unbounded: its patterns are anchored at the number, so each
  // reads only the marks and the range's far end right after its own number, and
  // a long cell takes time in step with its length.
  const SIGN_LOOKBACK_CHARS = 24;

  // Whitespace between digit groups is a group mark only in the group shape
  // (groupShapePattern, reader.js, which the number shape test reads too), and
  // only when the whole chain of spaced groups fits it: "1 034 567" and
  // "12 345" are one run each, while "2024 12", "2024 12 345", "416 555 1234"
  // and "1 234 5678" stay several numbers side by side. Under the lookbehind
  // and the lookahead, a run with a digit across whitespace on either side does
  // not match, so a spaced run is the whole chain or nothing. A dot or comma
  // part may follow the last group ("1 234 567.50"). A comma part makes the run
  // read as no number ("12 345,67"), so no group of it rounds on its own.
  const SPACED_DIGIT_RUN_PATTERN = '(?<!\\d' + DR_READER.GROUP_SPACE_PATTERN + ')' +
    DR_READER.groupShapePattern(DR_READER.GROUP_SPACE_PATTERN) +
    '(?!' + DR_READER.GROUP_SPACE_CLASS + '*\\d)(?:[.,]\\d+)?';
  // The one copy of a number's digit run: every number pattern in this file is
  // built from it, and the identifier reader (identifiers.js) reads the
  // pattern that finds a number inside text.
  //
  // The spaced run comes first in the alternation, so the first group of a
  // spaced run never matches as a plain run. The plain run takes every comma
  // and dot between digits, so the number shape test in toNumber (reader.js)
  // tests the whole run: "1.234,56" and "12.03.2024" read as no number and
  // stay as written, where a run that stopped at the second mark would round
  // "1.234" and "12.03". The run ends in a digit, because a comma or period
  // after a number is sentence punctuation ("ref 12, total 9,850."). In the
  // run, it would make "12," read as no number, and the patch for "9,850."
  // would replace the period too.
  const DIGIT_RUN_PATTERN = '(?:' + SPACED_DIGIT_RUN_PATTERN + '|\\d(?:[\\d.,]*\\d)?)';
  // A letter of any alphabet, with the combining marks after it. The
  // information symbol of the emoji "ℹ️" is the one emoji character that Unicode
  // lists as a letter, and it stands for no letter of a word.
  const LETTER_PATTERN = '(?!\\u2139)\\p{L}\\p{M}*';
  // A listed currency word with no letter right before it, in any case, and also
  // with its accent as its own character.
  const CURRENCY_WORD_PATTERN = '(?<!' + LETTER_PATTERN + ')(?:' + DR_READER.CURRENCY_WORDS
    .flatMap((word) => [word, word.normalize('NFD')])
    .map((word) => anyCaseSource(DR_READER.escapeRegexSource(word))).join('|') + ')';
  // A currency word as its own token. A digit may follow it ("Kč12,345").
  const CURRENCY_WORD_TOKEN = CURRENCY_WORD_PATTERN + '(?![\\p{L}\\p{M}])';
  // A character that joins the digits right after it to the text before them: an
  // underscore, "@", a dot, a comma, or a letter. A letter that ends a currency
  // word does not ("Kč12,345").
  const JOINING_CHARACTER_PATTERN = '(?:[_@.,]|' + LETTER_PATTERN + '(?<!' + CURRENCY_WORD_PATTERN + '))';

  // A number inside text starts at a clean boundary: after no digit
  // and no joining character. The mark that ends an emoji follows no letter, so
  // digits right after an emoji still match.
  //
  // After "@", the digits belong to an at-name or an address ("@2020vision",
  // "name@123.example"). After a letter, they belong to an identifier
  // ("XR47182913MKB07", "Q3"), and a rounded identifier still looks valid, so
  // the damage would go unseen. Every later digit of such a run follows a
  // digit, so the whole run drops. After a dot or comma, the scan would
  // re-enter a number it just dropped: "abc1,200" would match the "200".
  //
  // A hyphen after a digit ("2022-04", "555-1234", "10-20") is a separator,
  // not a minus sign: the digits after it match on their own and stay
  // positive. A minus sign reads as a sign only at the same clean boundary,
  // e.g. at the start of the text or after whitespace ("down -1,200 units");
  // after a dot or comma ("x,-5"), the digits stay positive. "-?" takes an
  // ASCII hyphen alone, so the number after an en dash stays positive too
  // ("₹615.71–623.33 crore").
  //
  // An underscore on either side of the digits joins them to a longer name
  // ("order_12345", "2024_01"), so those digits stay as written. The pattern
  // takes an underscore right after a number into the match, and toNumber
  // (reader.js) then reads no number. A pattern that rejected the underscore
  // instead would give up the last digit and match "1234" in "12345_east", or
  // match "234" on its own in "1 234 567_east".
  //
  // A spaced run of three or more groups right after a joining character is one
  // match, in the group afterJoiningCharacter, and holds no number. Without that
  // match, the scan would read each group after the first as its own number
  // ("A1 234 567", "order_1 234 567"). Two groups stay out, because
  // "Q3 234 units" holds a label and a number.
  const RUN_AFTER_JOINING_CHARACTER_PATTERN = '(?<afterJoiningCharacter>(?<=' + JOINING_CHARACTER_PATTERN + ')(?=(?:\\d+' +
    DR_READER.GROUP_SPACE_PATTERN + '){2}\\d)' + SPACED_DIGIT_RUN_PATTERN + ')';
  // The pattern tests for a digit first. A letter test at every character would
  // read a long run of combining marks again from each mark, in time that grows
  // with the square of the run's length.
  const NUMBER_IN_TEXT_PATTERN = '(?=-?\\d)(?:' + RUN_AFTER_JOINING_CHARACTER_PATTERN +
    '|(?<!\\d|' + JOINING_CHARACTER_PATTERN + ')-?' + DIGIT_RUN_PATTERN + '_?)';
  const NUMBER_IN_TEXT_REGEX_GLOBAL = new RegExp(NUMBER_IN_TEXT_PATTERN, 'gu');

  // The one list of magnitude suffixes: the docs point here.
  const MAGNITUDE_SUFFIXES = ['bn', 'tn', 'k', 'm', 'b', 't'];
  const CURRENCY_CODE_ALTERNATION = DR_READER.CURRENCY_CODES.join('|');
  const CURRENCY_CODE_TOKEN = '(?<![A-Za-z])(?:' + CURRENCY_CODE_ALTERNATION + ')(?![A-Za-z])';
  // A regex source of literal letters, with each letter matching either case.
  function anyCaseSource(source) {
    return source.replace(/\p{L}/gu, (ch) => '[' + ch.toLowerCase() + ch.toUpperCase() + ']');
  }
  const MAGNITUDE_SUFFIX_ALTERNATION = MAGNITUDE_SUFFIXES.map(anyCaseSource).join('|');
  const CURRENCY_SIGN_GROUP = '(?:' + DR_READER.CURRENCY_SIGN_ALTERNATION + ')';
  // matchUnitNumber adds the two rules a regular expression states badly: a
  // currency code on one side only, and a currency code or a magnitude suffix
  // present.
  const UNIT_NUMBER_RE = new RegExp(
    '^(?<pre>' + CURRENCY_SIGN_GROUP + '?(?<codeBefore>' + CURRENCY_CODE_ALTERNATION + ')' +
      CURRENCY_SIGN_GROUP + '? ?|' + CURRENCY_SIGN_GROUP + ')?' +
    '(?<num>-?' + DIGIT_RUN_PATTERN + ')' +
    '(?: ?(?<suffix>' + MAGNITUDE_SUFFIX_ALTERNATION + '))?' +
    '(?: ?(?<codeAfter>' + CURRENCY_CODE_ALTERNATION + '))?$'
  );

  /**
   * Match a unit number: a text that is one number with a magnitude suffix
   * after it, a listed currency code before or after it, or both ("4.91tn",
   * "CAD$45.67", "1,234 USD", "CAD45.67m"). Returns the number's digits, value,
   * and position in `text` as given, the same shape as extractNumbersInText's
   * matches, or null. An identifier such as "DT1234" is not a unit number,
   * because its letters are neither a listed currency code nor a magnitude
   * suffix.
   */
  function matchUnitNumber(text) {
    const trimmed = text.trim();
    const m = UNIT_NUMBER_RE.exec(trimmed);
    if (!m) return null;
    const { pre, codeBefore, num: numStr, suffix, codeAfter } = m.groups;
    if (codeBefore && codeAfter) return null;
    if (!codeBefore && !codeAfter && !suffix) return null;
    const num = DR_READER.toNumber(numStr);
    if (num === null) return null;
    const lead = text.length - text.trimStart().length;
    return { numStr, num, index: lead + (pre || '').length };
  }

  function getExclusionReason(rowIndex, columnIndex, options) {
    if (!options.simplifyFirstRow && rowIndex === 0) return 'first-row';
    if (!options.simplifyFirstColumn && columnIndex === 0) return 'first-column';
    return null;
  }

  // The {start, end} range of each match of a global regular expression in the
  // text, or of the named group in each match when `group` is given (the
  // regular expression then needs the d flag). `accepts` picks the matches.
  const matchRanges = (text, re, group, accepts = () => true) => Array.from(text.matchAll(re))
    .filter(accepts)
    .map((m) => {
      const [start, end] = group ? m.indices.groups[group] : [m.index, m.index + m[0].length];
      return { start, end };
    });

  /**
   * The {start, end} range of each balanced ASCII double-quoted span in the
   * text. An unpaired quote gives no range.
   */
  function getQuoteMaskedRanges(text) {
    return matchRanges(text, /"[^"]*"/g);
  }

  function overlapsMaskedRange(maskedRanges, matchStart, matchEnd) {
    return maskedRanges.some((range) => matchStart < range.end && matchEnd > range.start);
  }

  // --- The bracketed number: "(1,234)" is -1,234 ---
  // The brackets stand as the minus sign, so a match holds the digits alone
  // and the brackets stay where the page put them. Format marks
  // (FORMAT_MARK_ALTERNATION, reader.js) may stand between a bracket and the
  // number: "($1,234)" and "(12.3%)" are bracketed numbers.
  // The opening pattern is a lookbehind, tested at the number's start alone,
  // because the regular expression engine, given the whole text before the
  // number, starts a match at every opening bracket in that text: a cell of
  // thousands of brackets then takes time that grows with the square of its
  // length.
  const BRACKET_OPEN_RE = new RegExp('(?<=(\\(' + DR_READER.FORMAT_MARK_ALTERNATION + '*))', 'y');
  const BRACKET_CLOSE_RE = new RegExp('^' + DR_READER.FORMAT_MARK_ALTERNATION + '*\\)');
  // A digit after the closing bracket, with at most one whitespace character
  // or hyphen between, marks a phone number rather than an amount
  // ("(416) 555-1234"), so the bracket pair is not a minus sign.
  const DIGIT_AFTER_BRACKET_RE = /^[\s-]?\d/;
  const FORMAT_MARKS_ONLY_RE = new RegExp('^' + DR_READER.FORMAT_MARK_ALTERNATION + '*$');

  /**
   * The span of the bracket pair standing as the minus sign of the number at
   * [index, index + numStr.length) in `text`, as {start, end} offsets covering
   * the brackets themselves, or null when the number carries no such pair. The
   * pair must hold nothing but that number and its own format marks. A number
   * that already carries a written minus sign never takes one: a second minus
   * sign would make "(-1,234)" read as 1,234.
   */
  function bracketSignSpan(text, index, numStr) {
    if (numStr.startsWith('-')) return null;
    BRACKET_OPEN_RE.lastIndex = index;
    const open = BRACKET_OPEN_RE.exec(text);
    if (!open) return null;
    const numberEnd = index + numStr.length;
    const after = text.slice(numberEnd);
    const close = after.match(BRACKET_CLOSE_RE);
    if (!close) return null;
    if (DIGIT_AFTER_BRACKET_RE.test(after.slice(close[0].length))) return null;
    return { start: index - open[1].length, end: numberEnd + close[0].length };
  }

  function extractNumbersInText(text) {
    const matches = [];
    for (const m of text.matchAll(NUMBER_IN_TEXT_REGEX_GLOBAL)) {
      if (m.groups.afterJoiningCharacter) continue;
      const num = DR_READER.toNumber(m[0]);
      if (num !== null) {
        const isBracketed = bracketSignSpan(text, m.index, m[0]) !== null;
        matches.push({ numStr: m[0], num: isBracketed ? -num : num, index: m.index });
      }
    }
    return matches;
  }

  const endOfMatch = (match) => match.index + match.numStr.length;

  /**
   * Match a whole text that is one number wrapped in a bracket pair standing as
   * its minus sign ("(1,234)", "$(1,234)", "(12.3%)"). Returns that number as a
   * match in the same shape as extractNumbersInText's, its value negative and
   * its numStr the digits alone, or null. A pair that holds words is no minus
   * sign, so "(see note 4)" is not a match. The text must hold exactly one
   * number, and nothing but format marks may stand outside the bracket pair, so
   * "(1,234) (5,678)" and "USD (1,234)" are not matches.
   */
  function matchBracketedNumber(text) {
    const matches = extractNumbersInText(text);
    if (matches.length !== 1) return null;
    const match = matches[0];
    const span = bracketSignSpan(text, match.index, match.numStr);
    if (!span) return null;
    if (!FORMAT_MARKS_ONLY_RE.test(text.slice(0, span.start))) return null;
    if (!FORMAT_MARKS_ONLY_RE.test(text.slice(span.end))) return null;
    return match;
  }

  // A pure cell's leading run: format marks and sign characters, the ASCII
  // plus and minus, the dash class toNumber reads as a minus sign, and the
  // opening bracket of a bracketed number. The trailing run: format marks and
  // the closing bracket, around at most one period, so a sentence's final period
  // stays outside the number span ("45%." keeps its sign). The identifier
  // reader (identifiers.js) reads the same two runs to test whether an
  // identifier fills its cell, and the redaction function (redact.js) reads the
  // two sign lists for the marks around a range word.
  const LEAD_SIGN_ALTERNATION = '[+\\-(]|' + DR_READER.DASH_CLASS;
  const TRAIL_SIGN_ALTERNATION = '\\)';
  const PURE_LEAD_PATTERN = '(?:' + DR_READER.FORMAT_MARK_ALTERNATION + '|' + LEAD_SIGN_ALTERNATION + ')*';
  // The run with no period is the one a sign touches a number through: with the
  // period, the sign of the next amount would touch a number that ends a
  // sentence ("Rate 1.25. $5 fee").
  const PURE_TRAIL_MARKS_PATTERN = '(?:' + DR_READER.FORMAT_MARK_ALTERNATION + '|' + TRAIL_SIGN_ALTERNATION + ')*';
  const PURE_TRAIL_PATTERN = PURE_TRAIL_MARKS_PATTERN + '(?:\\.' + PURE_TRAIL_MARKS_PATTERN + ')?';
  const PURE_LEAD_RE = new RegExp('^' + PURE_LEAD_PATTERN);
  const PURE_TRAIL_RE = new RegExp(PURE_TRAIL_PATTERN + '$');

  /**
   * The number span of a pure cell: its text with the leading run and the
   * trailing run left out. The write-back replaces this span alone, so every
   * character of the two runs stays where the page put it. The span never
   * starts with a minus sign (see formatNumber for why). index counts into
   * `text` as given, untrimmed.
   */
  function pureNumberSpan(text) {
    const index = PURE_LEAD_RE.exec(text)[0].length;
    const rest = text.slice(index);
    return { numStr: rest.slice(0, PURE_TRAIL_RE.exec(rest).index), index };
  }

  /**
   * The number of a text that is one number from end to end, a pure cell, a
   * bracketed number, or a unit number, as a match over its digits alone, or
   * null.
   */
  function matchWholeCellNumber(text) {
    const num = DR_READER.toNumber(text);
    return num === null ? matchUnitNumber(text) : { ...pureNumberSpan(text), num };
  }

  // A currency sign or currency code, or a percent sign, belongs to the number
  // whose digits it touches: "$12,345", "12,345 USD", "5%". It touches when
  // nothing stands between it and the digits but the marks a number carries:
  // before the digits, the pure cell's leading run (format marks, a plus or
  // minus sign, an opening bracket: "$-1,234", "$(1,234)"); after them, a
  // magnitude suffix as a unit number carries it ("45.67 m CAD"), then the pure
  // cell's trailing run ("(12.3)%"). A range of two numbers shares a currency
  // sign, currency code, or percent sign on one of its ends, so it touches both,
  // and the far end carries the same marks: "12–18%", "12%–18", "$12m–18m",
  // "12 – $18", "(12) to (18)%". A percent sign before a number counts only
  // through a range join, because "5% 18" is two values, while a currency sign
  // before a number counts alone ("$ 18"). A currency sign, currency code, or
  // percent sign elsewhere in the cell belongs to no number, so "Revenue (USD)
  // 12,345" holds none.
  const CURRENCY_TOKEN = '(?:' + DR_READER.CURRENCY_SIGN_ALTERNATION + '|' + CURRENCY_CODE_TOKEN + ')';
  const MAGNITUDE_SUFFIX_TOKEN = ' ?(?:' + MAGNITUDE_SUFFIX_ALTERNATION + ')';
  const MAGNITUDE_SUFFIX_AFTER_DIGITS = '(?:' + MAGNITUDE_SUFFIX_TOKEN + ')?';
  const MARKED_NUMBER = PURE_LEAD_PATTERN + DIGIT_RUN_PATTERN + MAGNITUDE_SUFFIX_AFTER_DIGITS + PURE_TRAIL_MARKS_PATTERN;
  // The trailing and leading runs on either side already match whitespace, so
  // the join holds no whitespace run of its own, only the one character that
  // sets "to" apart as a word. With a second place for the same whitespace,
  // the regular expression engine tests every split of the run on a failed
  // match, in time that grows with the cube of the run's length.
  const RANGE_WORD = 'to';
  const RANGE_JOIN = '(?:-|' + DR_READER.DASH_CLASS + '|\\s' + RANGE_WORD + '(?=\\s))';
  // A currency sign or currency code before the digits: in the number's own
  // leading run, or before the range's far end, or after it (that end's trailing
  // run then holds the sign).
  const CURRENCY_BEFORE_RE = new RegExp(CURRENCY_TOKEN +
    '(?:(?:' + MARKED_NUMBER + '|' + PURE_TRAIL_MARKS_PATTERN + ')' + RANGE_JOIN + ')?' + PURE_LEAD_PATTERN + '$');
  // A percent sign before the digits counts only right after the range's far end.
  const PERCENT_BEFORE_RE = new RegExp('%' + PURE_TRAIL_MARKS_PATTERN + RANGE_JOIN + PURE_LEAD_PATTERN + '$');
  // The sign after the digits: in the number's own trailing run, or after the
  // range's far end, or before it (that end's leading run then holds the sign).
  const signAfterDigitsRe = (sign) => new RegExp('^' + MAGNITUDE_SUFFIX_AFTER_DIGITS + PURE_TRAIL_MARKS_PATTERN +
    '(?:' + RANGE_JOIN + '(?:' + MARKED_NUMBER + '|' + PURE_LEAD_PATTERN + '))?' + sign);
  const CURRENCY_AFTER_RE = signAfterDigitsRe(CURRENCY_TOKEN);
  const PERCENT_AFTER_RE = signAfterDigitsRe('%');

  // Here and in the functions below, `match` is a number in the shape
  // extractNumbersInText returns, positioned in `text`.
  const textAfter = (text, match) => text.slice(endOfMatch(match));

  // The text before the number, within the sign lookback limit. A letter
  // currency sign or currency code counts only as its own word, so a word the
  // limit cuts at its start drops: its tail would read as a currency sign or
  // currency code ("YEAR" cut to "R", "INDUSTRY" cut to "TRY").
  // A hyphen right before a range's far end is part of that number's match. It
  // counts as the range join, and this text then ends with it, only when no
  // whitespace stands before it: "12%-18" shares its percent sign and "$(12)-18"
  // its currency sign, while "5% -18" and "$5 -18" hold a minus sign.
  const textBefore = (text, match) => {
    const start = Math.max(0, match.index - SIGN_LOOKBACK_CHARS);
    const cut = text.slice(start, match.index);
    const before = start > 0 && /[A-Za-z]/.test(text[start - 1]) ? cut.replace(/^[A-Za-z]+/, '') : cut;
    return match.numStr.startsWith('-') && !/\s$/.test(before) ? before + '-' : before;
  };

  // True when a currency sign or currency code touches the number's digits.
  function touchesCurrencySign(text, match) {
    return CURRENCY_BEFORE_RE.test(textBefore(text, match)) || CURRENCY_AFTER_RE.test(textAfter(text, match));
  }

  function touchesPercentSign(text, match) {
    return PERCENT_BEFORE_RE.test(textBefore(text, match)) || PERCENT_AFTER_RE.test(textAfter(text, match));
  }

  function touchesSwitchedOffSign(text, match, options) {
    if (!options.simplifyMixedCurrency && touchesCurrencySign(text, match)) return true;
    return !options.simplifyMixedPercent && touchesPercentSign(text, match);
  }

  // A magnitude suffix right after a number's digits, as its own word: "1.2m"
  // and "1.2 bn", not the "m" of "1.2 months".
  const MAGNITUDE_SUFFIX_FOLLOWS_RE = new RegExp('^' + MAGNITUDE_SUFFIX_TOKEN + '(?![A-Za-z])');

  // Off: a currency amount with a magnitude suffix ("$1.2m") takes no currency
  // padding. On, it takes padding too ("$1.20m"). A constant here, not a
  // setting in the settings contract, because no control sets it and the
  // extension, the Sheets library, and the plugin all read this file.
  const PAD_SUFFIXED_CURRENCY = false;

  /**
   * True when the number takes currency padding (docs/vocabulary.md): a currency
   * sign or currency code touches its digits, and either no magnitude suffix
   * follows them or padsSuffixed is true.
   */
  function takesCurrencyPadding(text, match, padsSuffixed = PAD_SUFFIXED_CURRENCY) {
    if (!touchesCurrencySign(text, match)) return false;
    return padsSuffixed || !MAGNITUDE_SUFFIX_FOLLOWS_RE.test(textAfter(text, match));
  }

  return {
    LETTER_PATTERN,
    CURRENCY_WORD_TOKEN,
    CURRENCY_TOKEN,
    NUMBER_IN_TEXT_REGEX_GLOBAL,
    CURRENCY_CODE_TOKEN,
    anyCaseSource,
    MAGNITUDE_SUFFIX_ALTERNATION,
    matchUnitNumber,
    getExclusionReason,
    matchRanges,
    getQuoteMaskedRanges,
    overlapsMaskedRange,
    extractNumbersInText,
    endOfMatch,
    matchBracketedNumber,
    LEAD_SIGN_ALTERNATION,
    TRAIL_SIGN_ALTERNATION,
    PURE_LEAD_PATTERN,
    PURE_TRAIL_PATTERN,
    pureNumberSpan,
    matchWholeCellNumber,
    MAGNITUDE_SUFFIX_AFTER_DIGITS,
    RANGE_WORD,
    touchesCurrencySign,
    touchesPercentSign,
    touchesSwitchedOffSign,
    takesCurrencyPadding,

    // Only the tests read this name.
    bracketSignSpan,
  };
})();
