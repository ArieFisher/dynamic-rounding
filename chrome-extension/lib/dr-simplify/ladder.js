// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The classification ladder: the ordered per-cell rules that determine
 * whether and how a cell simplifies. classifyTableCell (lib/dr-table) calls
 * classifyCell for the rounding pass, the lens preview, and the data test,
 * the Sheets input step calls it for each text cell, and the plugin's text
 * table step calls it for each markdown table cell.
 *
 * Core layer: reads no page and calls no Chrome. classifyCell takes the
 * cell's text, its row and column, the range expression, parsed once per
 * table, and the simplification options, and returns its classification as
 * data. In the extension the text is the rendered text (the raw text when the
 * rendered text is empty) or a simplified cell's stored original; in Sheets it
 * is the cell value; in the plugin it is the markdown table cell's text. Four
 * more values come from the cell's source, and the caller derives them: the
 * markup ranges, the spans of the text that the source marks as a link or as
 * code (getMarkupRanges in lib/dr-table on a page, the markdown adapter in
 * the plugin); whether the cell holds a superscript; the superscript spans in
 * the classified text (getSuperscriptRanges); and whether the cell's
 * digits sit in more than one text piece (from the piece layout). The bare
 * names the ladder calls come from the lib/dr-number files, loaded ahead of
 * this file.
 */

// A quoted cell stays as written: the quotes mark the text as a direct quote,
// not a number to round.
function isWholeCellQuoted(trimmedText) {
  return trimmedText.startsWith('"') && trimmedText.endsWith('"') &&
    (trimmedText.match(/"/g) || []).length === 2;
}

/**
 * The text with each range blanked to spaces. The blanks keep every position
 * in place, so a position in the result is the same position in the text.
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
 * the characters it reads: an ISO date-time first, so a date-time written
 * with a space or a "T" stays one pair; then findDates; then clock times, on
 * the text with each superscript span blanked too, so a footnote marker right
 * after a time ("18:30<sup>2</sup>") never joins its digits.
 */
function readDatesAndTimes(text, superscriptRanges) {
  const isoPairs = findISODateTimes(text);
  const dateText = blankRanges(text, isoPairs.map(({ date, time }) => ({ start: date.start, end: time.end })));
  const dates = findDates(dateText) || [];
  const times = findClockTimes(blankRanges(dateText, [...dates, ...superscriptRanges]));
  return { isoPairs, dates, times };
}

const valuesRead = ({ isoPairs, dates, times }) =>
  [...isoPairs.flatMap(({ date, time }) => [date, time]), ...dates, ...times];

/**
 * Every date and time in the text (readDatesAndTimes), with isHeld: true on
 * each one that overlaps a held range: a markup range or an address. A value
 * only partly inside a link ("<a>Jan 15</a>, 2024") is held whole. A held
 * value keeps its place in its ISO date-time and among the cell's clock times,
 * so the rules that read the values together still see it
 * (dateTimeStretches).
 *
 * findDates reads a bare year only when the text holds nothing else, so a
 * year beside a held date ("<a>2023-01-01</a> 2024") reads only once the held
 * values are blanked. That second read runs once: a bare year fills the text,
 * so no third value can follow it.
 */
function readDatesAndTimesHoldingRanges(text, superscriptRanges, heldRanges) {
  const isInHeldRange = (v) => overlapsMaskedRange(heldRanges, v.start, v.end);
  const mark = (v) => (isInHeldRange(v) ? { ...v, isHeld: true } : v);
  const read = readDatesAndTimes(text, superscriptRanges);
  const values = valuesRead(read);
  const heldValues = values.filter(isInHeldRange);
  const datesBesideHeld = heldValues.length === 0 ? [] : (findDates(blankRanges(text, heldValues)) || [])
    .filter((d) => !overlapsMaskedRange(values, d.start, d.end));
  return {
    isoPairs: read.isoPairs.map(({ date, time }) => ({ date: mark(date), time: mark(time) })),
    dates: [...read.dates, ...datesBesideHeld].map(mark),
    times: read.times.map(mark),
  };
}

/**
 * The date and time stretches among the values read, each under its own
 * switch. A value in a markup range or an address, an impossible date or
 * time, a time that continues a number (see findClockTimes), and a clock time
 * with no AM/PM in a cell that holds a clock time with one ("12:45" in
 * "12:45 - 1:30 PM") are held. A held clock time with an AM/PM still counts
 * for that last rule.
 * When an ISO date-time's date changes and its time is held, the date stretch
 * covers the separator too, and its separator field holds the separator's
 * span, so the table step writes a space in its place.
 */
function dateTimeStretches({ isoPairs, dates, times }, options) {
  const isDateChanged = (d) => options.simplifyDates && !d.isHeld && !d.impossible;
  const isTimeChanged = (t) => options.simplifyTimes && !t.isHeld && !t.impossible && !t.continuesANumber;
  const hasMeridiemTime = times.some((t) => t.meridiem);
  const isoStretches = isoPairs.flatMap(({ date, time }) => {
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
 * so a new kind of text whose numbers stay as written is one more source
 * here, and classifyCell holds every number that overlaps an entry. The
 * identifier scan reads the text with each superscript span blanked, so a
 * footnote marker right after a phone number ("416-555-1234<sup>1</sup>")
 * never joins its digits. Each identifier entry holds isIdentifier: true
 * (see isMasked).
 */
function maskedRanges(text, superscriptRanges, markupRanges, dateTimeSpans) {
  return [
    ...markupRanges,
    ...dateTimeSpans,
    ...getQuoteMaskedRanges(text),
    ...getIdentifierMaskedRanges(blankRanges(text, superscriptRanges)).map((r) => ({ ...r, isIdentifier: true })),
    ...superscriptRanges,
    ...getEraYearMaskedRanges(text),
  ];
}

/**
 * The numbers of a cell that holds no date or time, read through the
 * whole-cell shapes first. A cell that is one number (a pure cell, a
 * bracketed number, or a unit number) gives one match over its digits alone,
 * so the write-back leaves a sign, a bracket, a currency sign, a percent
 * sign, a suffix, or a currency code where the page put it.
 */
function readNumberCell({ text, trimmedText, hasSuperscript, digitsSpanPieces }) {
  // In a cell with a superscript, the classified text holds the base and
  // exponent digits joined ("10<sup>12</sup>" reads "1012"), which is not the
  // text the page shows. So no whole-cell shape is tested against it, and
  // classifyCell masks each superscript span.
  if (hasSuperscript) return extractNumbersInText(text);

  // An identifier is not a quantity, so the whole cell stays as written.
  // Checked before the number reader, which also reads a digit run with a
  // leading zero ("0012345678", "(0012345678)") as a number.
  if (matchIdentifierShape(trimmedText, digitsSpanPieces)) return [];

  const num = toNumber(text);
  if (num !== null) {
    const span = pureNumberSpan(text);
    return [{ numStr: span.numStr, num, index: span.index }];
  }

  const unit = matchUnitNumber(text);
  if (unit) return [unit];

  return extractNumbersInText(text);
}

// True when the match overlaps a masked range. An identifier range is tested
// against the match's digits up to its first "E" only. A match holds an "E"
// only when toNumber reads the whole cell as one number: in scientific
// notation ("1.2E+05", "1.2E−05", "1.2 E+05") the "E" starts the exponent,
// which is part of the number, though the identifier scan reads "05" as a
// leading-zero identifier. In a hexadecimal number ("0x1E") the "E" is a digit, and
// no identifier range starts inside a hexadecimal number, so the cut changes
// nothing there. Among words and in a cell with a superscript
// extractNumbersInText takes "1.2" and "05" as two numbers, so there "05" stays
// an identifier. Every other masked range (a link over the exponent digits, a
// superscript) is tested against the whole match.
function isMasked(masked, match) {
  const end = match.index + match.numStr.length;
  const exponentAt = match.numStr.search(/[eE]/);
  const digitsEnd = exponentAt === -1 ? end : match.index + exponentAt;
  return masked.some((range) => overlapsMaskedRange([range], match.index, range.isIdentifier ? digitsEnd : end));
}

function numberStretch(match, takesPadding) {
  const stretch = { kind: 'number', start: match.index, end: match.index + match.numStr.length, num: match.num };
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
 * switch. A value held stays as written and takes no stretch, and the
 * readers after it never read its characters. dateTimeStretches holds the
 * rules that hold a date or a time, and the filters below hold a number. The
 * column post-pass settles the day and month of an ambiguous date stretch
 * (isAmbiguousDate). The placement step adds split: true to a classification
 * whose split values it removes.
 */
function classifyCell(input, options) {
  const {
    text, rowIndex, columnIndex, ranges, markupRanges = [], superscriptRanges = [], hasSuperscript, digitsSpanPieces,
  } = input;
  const trimmedText = text.trim();

  if (!isInRanges(rowIndex, columnIndex, ranges)) return { stretches: [] };
  if (getExclusionReason(columnIndex, options, rowIndex)) return { stretches: [] };
  if (isWholeCellQuoted(trimmedText)) return { stretches: [] };

  // An address may hold a date or a time in its path or query
  // ("https://example.com/2020-07-21/post"), and a changed date or time breaks
  // the address, so the dates and times inside one are held like those inside
  // a link. Its numbers stay as written through the identifier masked ranges.
  const addressRanges = getAddressRanges(blankRanges(text, superscriptRanges));
  const read = readDatesAndTimesHoldingRanges(text, superscriptRanges, [...markupRanges, ...addressRanges]);
  const dateTimeSpans = valuesRead(read);
  const masked = maskedRanges(text, superscriptRanges, markupRanges, dateTimeSpans);
  const numbers = dateTimeSpans.length > 0
    ? extractNumbersInText(text)
    : readNumberCell({ text, trimmedText, hasSuperscript, digitsSpanPieces });
  const numberStretches = numbers
    .filter((m) => !isMasked(masked, m))
    .filter((m) => !touchesSwitchedOffSign(text, m, options))
    .map((m) => numberStretch(m, options.simplifyMixedCurrency && takesCurrencyPadding(text, m)));
  const stretches = [...dateTimeStretches(read, options), ...numberStretches]
    .sort((a, b) => a.start - b.start);
  return { stretches };
}
