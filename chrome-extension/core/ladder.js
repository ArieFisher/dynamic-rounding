// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The classification ladder: the ordered per-cell rules that determine
 * whether and how a cell simplifies. classifyTableCell (lib/dr-table) calls
 * classifyCell for each cell of the rounding pass and the data test, the
 * Sheets input step calls it for each text cell, and the plugin's text table
 * step calls it for each cell of each table.
 *
 * Core layer: reads no page and calls no Chrome. classifyCell takes the
 * cell's classified text, its literal row number and grid column, the range
 * expression, parsed once per table, and the simplification options, and
 * returns its classification as data. A caller also passes each of these
 * facts that its source holds: the markup ranges, whether the cell holds a
 * superscript, the superscript spans in the classified text, and whether the
 * cell's digits sit in more than one text piece. Every function the ladder
 * calls comes from the number library, loaded ahead of this file.
 */

const DR_LADDER = (() => {
  'use strict';

  // A quoted cell stays as written: the quotes mark the text as a direct quote,
  // not a number to round.
  function isWholeCellQuoted(text) {
    const trimmedText = text.trim();
    return trimmedText.startsWith('"') && trimmedText.endsWith('"') &&
      (trimmedText.match(/"/g) || []).length === 2;
  }

  /**
   * The text with each range blanked to spaces, so a position in the result is
   * the same position in the text.
   */
  function blankRanges(text, ranges) {
    if (ranges.length === 0) return text;
    // One array of the text's characters, not one copy of the text per range:
    // a cell holding thousands of dates would otherwise copy its text thousands
    // of times.
    const blanked = text.split('');
    ranges.forEach((r) => blanked.fill(' ', r.start, r.end));
    return blanked.join('');
  }

  /**
   * Every date and time in the text. Each reader reads the text with the spans
   * of the readers before it blanked, so a reader earlier in the list keeps
   * the characters it reads: ISO date-times first, so one written with a space
   * or a "T" stays whole; then findDates; then clock times.
   */
  function readDatesAndTimes(text) {
    const isoDateTimes = DR_DATES.findISODateTimes(text);
    const dateText = blankRanges(text, isoDateTimes.map(({ date, time }) => ({ start: date.start, end: time.end })));
    const dates = DR_DATES.findDates(dateText) || [];
    const times = DR_DATES.findClockTimes(blankRanges(dateText, dates));
    return { isoDateTimes, dates, times };
  }

  const valuesRead = ({ isoDateTimes, dates, times }) =>
    [...isoDateTimes.flatMap(({ date, time }) => [date, time]), ...dates, ...times];

  /**
   * Every date and time in the text (readDatesAndTimes), with
   * isInHeldRange: true on each one that overlaps a held range: a markup range
   * or an address. A value only partly inside a link ("<a>Jan 15</a>, 2024") is
   * held whole. A held value keeps its place in its ISO date-time and among the
   * cell's clock times, so the rules that read the values together still see it
   * (dateTimeStretches).
   *
   * findDates reads a bare year only when the text holds bare years alone, so a
   * year beside a held date ("<a>2023-01-01</a> 2024") reads only once the held
   * values are blanked. One such read is enough, because the bare years it finds
   * leave no other value in the text.
   */
  function readDatesAndTimesHoldingRanges(text, heldRanges) {
    const overlapsHeldRange = (v) => DR_NUMBERS_IN_TEXT.overlapsMaskedRange(heldRanges, v.start, v.end);
    const mark = (v) => (overlapsHeldRange(v) ? { ...v, isInHeldRange: true } : v);
    const read = readDatesAndTimes(text);
    const values = valuesRead(read);
    const heldValues = values.filter(overlapsHeldRange);
    const datesBesideHeld = heldValues.length === 0 ? [] : (DR_DATES.findDates(blankRanges(text, heldValues)) || [])
      .filter((d) => !DR_NUMBERS_IN_TEXT.overlapsMaskedRange(values, d.start, d.end));
    return {
      isoDateTimes: read.isoDateTimes.map(({ date, time }) => ({ date: mark(date), time: mark(time) })),
      dates: [...read.dates, ...datesBesideHeld].map(mark),
      times: read.times.map(mark),
    };
  }

  /**
   * The date and time stretches among the values read, each under its own
   * switch. A value in a markup range or an address, an impossible date or
   * time, a time that continues a number (see findClockTimes), and a clock time
   * with no AM/PM in a cell that holds a clock time with one ("12:45" in
   * "12:45 - 1:30 PM") stay as written. A clock time with an AM/PM counts for
   * that last rule even when it stays as written itself.
   * When an ISO date-time's date changes and its time stays as written, the
   * date stretch covers the separator too, and its separator field holds the
   * separator's span, so the table step writes a space in its place.
   */
  function dateTimeStretches({ isoDateTimes, dates, times }, options) {
    const isDateChanged = (d) => options.simplifyDates && !d.isInHeldRange && !d.impossible;
    const isTimeChanged = (t) => options.simplifyTimes && !t.isInHeldRange && !t.impossible && !t.continuesANumber;
    const hasMeridiemTime = times.some((t) => t.meridiem);
    const isoStretches = isoDateTimes.flatMap(({ date, time }) => {
      const timeStretches = isTimeChanged(time) ? [{ kind: 'time', ...time }] : [];
      if (!isDateChanged(date)) return timeStretches;
      if (timeStretches.length > 0) return [{ kind: 'date', ...date }, ...timeStretches];
      const separator = { start: date.end, end: date.end + 1 };
      return [{ kind: 'date', ...date, end: separator.end, separator }];
    });
    return [
      ...isoStretches,
      ...dates.filter(isDateChanged).map((d) => ({ kind: 'date', ...d })),
      ...times.filter((t) => isTimeChanged(t) && (t.meridiem || !hasMeridiemTime)).map((t) => ({ kind: 'time', ...t })),
    ];
  }

  /**
   * The cell's masked ranges, with the spans of its dates and times: one list,
   * so a new kind of text whose numbers stay as written is one more line here.
   * The era years come from the text with its superscripts, so a year whose era
   * marker is a superscript ("2898<sup>AD</sup>") stays as written.
   */
  function maskedRanges(text, textWithoutSuperscripts, superscriptRanges, markupRanges, dateTimeSpans) {
    return [
      ...markupRanges,
      ...dateTimeSpans,
      ...DR_NUMBERS_IN_TEXT.getQuoteMaskedRanges(text),
      ...DR_IDENTIFIERS.getIdentifierMaskedRanges(textWithoutSuperscripts).map((r) => ({ ...r, isIdentifier: true })),
      ...superscriptRanges,
      ...DR_DATES.getEraYearMaskedRanges(text),
      ...DR_DATES.getMonthDayMaskedRanges(textWithoutSuperscripts, dateTimeSpans),
    ];
  }

  /**
   * The numbers of a cell that holds no date or time, read through the
   * whole-cell shapes first. A cell that is one number (a pure cell, a
   * bracketed number, or a unit number) gives one match over its digits alone,
   * so the write-back leaves a sign, a bracket, a currency sign, a percent
   * sign, a magnitude suffix, or a currency code where the page put it.
   */
  function readNumberCell({ text, hasSuperscript, digitsSpanPieces }) {
    // In a cell with a superscript, the classified text holds the base and
    // exponent digits joined ("10<sup>12</sup>" reads "1012"), which is not the
    // text the page shows. So no whole-cell shape is tested against it, and
    // classifyCell masks each superscript span.
    if (hasSuperscript) return DR_NUMBERS_IN_TEXT.extractNumbersInText(text);

    // An identifier is not a quantity, so the whole cell stays as written.
    // Checked before the number reader, which also reads a digit run with a
    // leading zero ("0012345678", "(0012345678)") as a number.
    if (DR_IDENTIFIERS.matchIdentifierShape(text, digitsSpanPieces)) return [];

    const num = DR_READER.toNumber(text);
    if (num !== null) return [{ ...DR_NUMBERS_IN_TEXT.pureNumberSpan(text), num }];

    const unit = DR_NUMBERS_IN_TEXT.matchUnitNumber(text);
    if (unit) return [unit];

    return DR_NUMBERS_IN_TEXT.extractNumbersInText(text);
  }

  // True when the match overlaps a masked range. A match holds an "E" only when
  // toNumber reads the whole cell as one number in scientific notation
  // ("1.2E+05", "1.2E−05"). The identifier reader reads that exponent's "05" as
  // a leading-zero identifier, so an identifier range is tested against the
  // digits before the "E" alone. Every other masked range, such as a link over
  // the exponent digits, is tested against the whole match. Among words and in a
  // cell with a superscript, extractNumbersInText takes "1.2" and "05" as two
  // numbers, so there "05" stays an identifier.
  function isMasked(masked, match) {
    const end = DR_NUMBERS_IN_TEXT.endOfMatch(match);
    const exponentAt = match.numStr.search(/[eE]/);
    const digitsEnd = exponentAt === -1 ? end : match.index + exponentAt;
    return masked.some((range) =>
      DR_NUMBERS_IN_TEXT.overlapsMaskedRange([range], match.index, range.isIdentifier ? digitsEnd : end));
  }

  function numberStretch(match, takesPadding) {
    const stretch = { kind: 'number', start: match.index, end: DR_NUMBERS_IN_TEXT.endOfMatch(match), num: match.num };
    return takesPadding ? { ...stretch, takesPadding: true } : stretch;
  }

  /**
   * The cell's classification: { stretches }, the cell's stretches in text
   * order, each with its start and end in text:
   *
   *   { kind: 'number', start, end, num, and takesPadding: true when the
   *     number takes currency padding (takesCurrencyPadding) }
   *   { kind: 'date', start, end, ...the date findDates or findISODateTimes
   *     reads, and separator (see dateTimeStretches) }
   *   { kind: 'time', start, end, ...the time findClockTimes or
   *     findISODateTimes reads }
   *
   * Every number, date, and time in a cell is its own stretch under its own
   * switch. dateTimeStretches leaves out each date or time that a rule keeps as
   * written, and the filters below do the same for a number. No number takes
   * the digits of a date or a time, whether or not that value has a stretch.
   * The column post-pass settles the day and month of an ambiguous date stretch
   * (isAmbiguousDate). The placement step adds split: true to a classification
   * whose split values it removes.
   */
  function classifyCell(input, options) {
    const {
      text, rowIndex, columnIndex, ranges, markupRanges = [], superscriptRanges = [], hasSuperscript, digitsSpanPieces,
    } = input;

    if (!DR_SETTINGS.isInRanges(rowIndex, columnIndex, ranges)) return { stretches: [] };
    if (DR_NUMBERS_IN_TEXT.getExclusionReason(rowIndex, columnIndex, options)) return { stretches: [] };
    if (isWholeCellQuoted(text)) return { stretches: [] };

    // The identifier reader and the date reader, except for the era years (see
    // maskedRanges), read the text with each superscript span blanked, so a
    // footnote marker right after a value ("2024-01-15<sup>2</sup>",
    // "18:30<sup>2</sup>", "416-555-1234<sup>1</sup>") never joins its digits. A
    // superscript ordinal suffix ("January 1<sup>st</sup>, 2024") is part of its
    // date and stays.
    const nonOrdinalSuperscripts = superscriptRanges.filter((r) => !DR_DATES.isOrdinalSuffix(text.slice(r.start, r.end)));
    const textWithoutSuperscripts = blankRanges(text, nonOrdinalSuperscripts);
    // An address may hold a date or a time in its path or query
    // ("https://example.com/2020-07-21/post"), and a postal address may hold
    // one in its text ("2024 May Street"), so a date or time inside either is
    // held like one inside a link. Its numbers stay as written through the
    // identifier masked ranges.
    const addressAndPostalAddressRanges = DR_IDENTIFIERS.getAddressAndPostalAddressRanges(textWithoutSuperscripts);
    const read = readDatesAndTimesHoldingRanges(
      textWithoutSuperscripts, [...markupRanges, ...addressAndPostalAddressRanges]);
    const dateTimeSpans = valuesRead(read);
    const masked = maskedRanges(text, textWithoutSuperscripts, superscriptRanges, markupRanges, dateTimeSpans);
    const numbers = dateTimeSpans.length > 0
      ? DR_NUMBERS_IN_TEXT.extractNumbersInText(text)
      : readNumberCell({ text, hasSuperscript, digitsSpanPieces });
    const numberStretches = numbers
      .filter((m) => !isMasked(masked, m))
      .filter((m) => !DR_NUMBERS_IN_TEXT.touchesSwitchedOffSign(text, m, options))
      .map((m) => numberStretch(m, DR_NUMBERS_IN_TEXT.takesCurrencyPadding(text, m)));
    const stretches = [...dateTimeStretches(read, options), ...numberStretches]
      .sort((a, b) => a.start - b.start);
    return { stretches };
  }

  return {
    classifyCell,
  };
})();
