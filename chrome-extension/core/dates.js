// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * The date reader (findDates, findClockTimes, findISODateTimes,
 * getEraYearMaskedRanges, getMonthDayMaskedRanges), and the rounding of dates
 * and times. Reads no source.
 */

const DR_DATES = (() => {
  'use strict';

  // A month name: the full name, its three-letter short form, or "Sept", with
  // an optional dot. Each date shape bounds the name with whitespace, a
  // separator (-, /, .), or the date's own edge, so a word that only starts like
  // a month ("market") is not one.
  const MONTH_WORDS = '(?:january|february|march|april|may|june|july|august|september|october|november|december' +
    '|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)';
  const MONTH_NAME_PATTERN = MONTH_WORDS + '\\.?';
  const MONTH_NUMBER_BY_ABBREVIATION = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };
  const monthNumber = (name) => MONTH_NUMBER_BY_ABBREVIATION[name.slice(0, 3).toLowerCase()];

  const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const FOOTNOTE_MARKERS = '*†‡';
  const DATE_NOISE_CLASS = `[\\s${SUPERSCRIPT_DIGITS}${FOOTNOTE_MARKERS}]`;
  // A date may touch any non-word character (a label's colon, a footnote
  // marker, a superscript digit) but never an ASCII letter, digit, or
  // underscore.
  const DATE_START = '(?<!\\w)';
  const DATE_END = '(?!\\w)';
  // A date's day, month, or year group holds an ordinal suffix ("21st",
  // "2020th") when its shape accepts one, so a cut includes the suffix with its
  // digits, and parseInt reads the digits alone. The punctuated named-month
  // shapes accept no suffix, and the all-numeric shape's year group holds the
  // digits alone, because fullYear counts them.
  const ORDINAL_SUFFIXES = '(?:st|nd|rd|th)';
  const ORDINAL_SUFFIX = `${ORDINAL_SUFFIXES}?`;
  const ORDINAL_SUFFIX_ALONE = new RegExp(`^${ORDINAL_SUFFIXES}$`, 'i');
  const isOrdinalSuffix = (s) => ORDINAL_SUFFIX_ALONE.test(s);
  const DAY_DIGITS = `\\d{1,2}${ORDINAL_SUFFIX}`;
  const DAY = `(?<day>${DAY_DIGITS})`;
  const MONTH_NUM = `(?<month>\\d{2}${ORDINAL_SUFFIX})`;
  const YEAR = `(?<year>\\d{4}${ORDINAL_SUFFIX})`;
  const MONTH_NAME = `(?<monthName>${MONTH_NAME_PATTERN})`;
  const monthThenDay = (month, day) => `${month}\\s+${day}`;
  const dayThenMonth = (day, month) => `${day}\\s+${month}`;

  // A named-month date may also hold one separator twice between its parts
  // ("8-Dec-2026", "Dec.8.26"), with a two- or four-digit year. Its day, month
  // name, and year groups have names that end in P, because not every JavaScript
  // engine lets a regex name one group twice; the month name takes no dot of its
  // own, so a dot after it is the separator. A mixed pair of separators
  // ("8-Dec/2026") matches nothing.
  const PUNCTUATED_SEPARATOR = '(?<separator>[-\\/.])';
  const PUNCTUATED_YEAR = '(?<yearP>\\d{4}|\\d{2})';
  const PUNCTUATED_DAY = '(?<dayP>\\d{1,2})';
  const PUNCTUATED_MONTH_NAME = `(?<monthNameP>${MONTH_WORDS})`;
  const groupOf = (m, name) => (m.indices.groups[name] ? name : `${name}P`);

  // A two-digit year is in 2000 to 2049 below 50 and in 1900 to 1999 from 50;
  // any other year reads as written.
  function fullYear(yearText) {
    const year = parseInt(yearText, 10);
    if (!/^\d{2}$/.test(yearText)) return year;
    return year < 50 ? 2000 + year : 1900 + year;
  }

  const isDay = (s) => { const d = parseInt(s, 10); return d >= 1 && d <= 31; };
  const isMonth = (s) => { const n = parseInt(s, 10); return n >= 1 && n <= 12; };

  // One date with a known reading: its year, its month (1 to 12, or null for a
  // bare year), whether the month stands before the year (undefined for a bare
  // year), its bounds in the text, and the span removed at month granularity
  // (null when the date holds no day). The column post-pass builds the same
  // shape for an all-numeric date once it settles the date's day and month.
  function knownDate(year, month, monthBeforeYear, start, end, dayCut) {
    return { year, month, monthBeforeYear, start, end, dayCut };
  }
  const knownDateFromMatch = (m, month, monthBeforeYear, dayCut) =>
    knownDate(fullYear(m.groups[groupOf(m, 'year')]), month, monthBeforeYear, m.index, m.index + m[0].length, dayCut);
  const startOf = (m, group) => m.indices.groups[group][0];
  const endOf = (m, group) => m.indices.groups[group][1];
  // The date of a match of the ISO shape or of ISO_DATE_TIME_RE, or null for an
  // impossible date. The date ends at its day, so it leaves out a time after it.
  const readISODate = (m) => (isMonth(m.groups.month) && isDay(m.groups.day)
    ? knownDate(parseInt(m.groups.year, 10), parseInt(m.groups.month, 10), false, m.index, endOf(m, 'day'),
      { start: endOf(m, 'month'), end: endOf(m, 'day') })
    : null);
  // The date of a match of a named-month shape with a day, or null for an
  // impossible date.
  const namedMonthDate = (m, monthBeforeYear, dayCut) => {
    const day = groupOf(m, 'day');
    if (!isDay(m.groups[day])) return null;
    return knownDateFromMatch(m, monthNumber(m.groups[groupOf(m, 'monthName')]), monthBeforeYear, dayCut);
  };

  // The date shapes findDates reads; on two matches at the same position
  // findDates keeps the match of the earlier shape. Each regex carries the d
  // flag, so a match holds its groups' positions. `read` returns the date, or
  // null for an impossible date (month 13, day 45). A dayCut is the day with its
  // ordinal suffix and the one separator between it and the rest of the date.
  const DATE_SHAPES = [
    { // ISO, one separator twice: 2020-07-21 → cut "-21", 2020/07/21 → cut "/21"
      re: new RegExp(`${DATE_START}${YEAR}(?<separator>[-\\/])${MONTH_NUM}\\k<separator>${DAY}${DATE_END}`, 'gid'),
      read: readISODate,
    },
    { // Month DD, YYYY: June 21, 2020 → cut "21, "; Dec-8-26 → cut "8-"
      re: new RegExp(`${DATE_START}(?:${monthThenDay(MONTH_NAME, DAY)},?\\s+${YEAR}` +
        `|${PUNCTUATED_MONTH_NAME}${PUNCTUATED_SEPARATOR}${PUNCTUATED_DAY}\\k<separator>${PUNCTUATED_YEAR})${DATE_END}`, 'gid'),
      read: (m) => namedMonthDate(m, true, { start: startOf(m, groupOf(m, 'day')), end: startOf(m, groupOf(m, 'year')) }),
    },
    { // DD Month YYYY: 21 June 2020 → cut "21 "; 8-Dec-26 → cut "8-"
      re: new RegExp(`${DATE_START}(?:${dayThenMonth(DAY, MONTH_NAME)}\\s+${YEAR}` +
        `|${PUNCTUATED_DAY}${PUNCTUATED_SEPARATOR}${PUNCTUATED_MONTH_NAME}\\k<separator>${PUNCTUATED_YEAR})${DATE_END}`, 'gid'),
      read: (m) => namedMonthDate(m, true, { start: startOf(m, groupOf(m, 'day')), end: startOf(m, groupOf(m, 'monthName')) }),
    },
    { // YYYY Month DD: 2020 June 21 → cut " 21"
      re: new RegExp(`${DATE_START}${YEAR}\\s+${monthThenDay(MONTH_NAME, DAY)}${DATE_END}`, 'gid'),
      read: (m) => namedMonthDate(m, false, { start: endOf(m, 'monthName'), end: endOf(m, 'day') }),
    },
    { // Month YYYY: Jun 2020
      re: new RegExp(`${DATE_START}${MONTH_NAME}\\s+${YEAR}${DATE_END}`, 'gid'),
      read: (m) => knownDateFromMatch(m, monthNumber(m.groups.monthName), true, null),
    },
    { // All-numeric: N1 and N2 and a year of two to four digits, each separator
      // a slash or a hyphen. Which part is the day depends on the column (see
      // the column post-pass), so the date carries both cuts: a part and the
      // separator after it.
      re: new RegExp(`${DATE_START}(?<n1>${DAY_DIGITS})[\\/\\-](?<n2>${DAY_DIGITS})[\\/\\-]` +
        `(?<year>\\d{2,4})${ORDINAL_SUFFIX}${DATE_END}`, 'gid'),
      read: (m) => {
        const n1 = parseInt(m.groups.n1, 10);
        const n2 = parseInt(m.groups.n2, 10);
        if (!isDay(m.groups.n1) || !isDay(m.groups.n2) || Math.min(n1, n2) > 12) return null;
        return {
          year: fullYear(m.groups.year), n1, n2,
          start: m.index,
          end: m.index + m[0].length,
          n1Cut: { start: startOf(m, 'n1'), end: startOf(m, 'n2') },
          n2Cut: { start: startOf(m, 'n2'), end: startOf(m, 'year') },
        };
      },
    },
  ];

  // A line that holds one year apart from whitespace, superscript digits, and
  // footnote markers. The anchors to the whole line keep "Sales: 2020",
  // "$2,020.00", and "version 2020.1.3" from reading as dates.
  const BARE_YEAR_RE = new RegExp(`^${DATE_NOISE_CLASS}*${YEAR}${DATE_NOISE_CLASS}*$`, 'id');

  // A line of whitespace, superscript digits, and footnote markers alone counts
  // as blank, so a marker on its own line after a year keeps the year bare.
  const BLANK_LINE_RE = new RegExp(`^${DATE_NOISE_CLASS}*$`);

  /**
   * Find every date in a cell's text, left to right: the non-overlapping
   * matches of the shapes in DATE_SHAPES, or else its bare years (see
   * findBareYears). Each date is a date with a known reading (see knownDate), an
   * all-numeric date (see the all-numeric shape), or an impossible date
   * ("2020-13-45"): { impossible: true, start, end }.
   * findDates reads the text it is given unchanged, so the positions it returns
   * index that same text.
   * @returns {object[]|null} the dates, or null when the text holds none.
   */
  function findDates(text) {
    const found = DATE_SHAPES.flatMap((shape) => Array.from(text.matchAll(shape.re), (m) => ({ m, shape })));
    // The sort is stable, so matches at the same position stay in shape order.
    found.sort((a, b) => a.m.index - b.m.index);
    const dates = [];
    let readTo = 0;
    for (const { m, shape } of found) {
      if (m.index < readTo) continue;
      readTo = m.index + m[0].length;
      dates.push(shape.read(m) || { impossible: true, start: m.index, end: readTo });
    }
    if (dates.length > 0) return dates;
    return findBareYears(text);
  }

  // The bare years, from 1900 to 2099, of a text whose every non-blank line is
  // one, or null. "2024" above "2025" holds two, while "Units" above "2020"
  // holds none, because 2020 can be a count there.
  function findBareYears(text) {
    const years = [];
    let nextLineStart = 0;
    for (const line of text.split('\n')) {
      const lineStart = nextLineStart;
      nextLineStart += line.length + 1;
      if (BLANK_LINE_RE.test(line)) continue;
      const bare = BARE_YEAR_RE.exec(line);
      const y = bare && parseInt(bare.groups.year, 10);
      if (!bare || y < 1900 || y > 2099) return null;
      years.push(knownDate(y, null, undefined, lineStart + startOf(bare, 'year'), lineStart + endOf(bare, 'year'), null));
    }
    return years.length > 0 ? years : null;
  }

  // True for an all-numeric date whose day the column post-pass has yet to
  // settle.
  function isAmbiguousDate(date) {
    return date.n1 !== undefined;
  }

  // The one clock-time shape: HH:MM or HH:MM:SS, a one- or two-digit hour and
  // two-digit minutes and seconds, with no digit or colon on either side, so
  // "16:9" and "123:45" never read as times. The last group and port number of
  // "192.168.1.1:22" read as a time here, and the ladder holds it as part of an
  // address.
  const CLOCK_TIME_SOURCE = '(?<![\\d:])(?<hour>\\d{1,2}):(?<minute>\\d{2})(?::(?<second>\\d{2}))?(?![\\d:])';
  // An AM/PM with no letter after it, and the same after optional whitespace.
  const MERIDIEM_WORD = '[aApP]\\.?[mM]\\.?(?![A-Za-z])';
  const MERIDIEM_SOURCE = '\\s*' + MERIDIEM_WORD;
  const CLOCK_TIME_RE = new RegExp(CLOCK_TIME_SOURCE + '(?<meridiem>' + MERIDIEM_SOURCE + ')?', 'g');
  // A clock time followed by a decimal fraction ("Lap 3:43.13") is a race time
  // or another duration with a fraction of a second, and one followed by a
  // comma and a three-digit group ("Scale 1:50,000") ends in the first group of
  // a larger number: neither is a time of day. A comma before any other digits
  // separates a list of times ("9:45,10:30").
  const NUMBER_CONTINUES_AFTER_RE = /^(?:\.\d|,\d{3}(?![\d:]))/;
  // An ISO date-time: a date, "T" or one space, and a clock time, with a
  // fraction of a second after the seconds only and an optional time zone. A
  // date followed by a twelve-hour time ("2026-11-09 7:30 PM") is a date and a
  // clock time, not an ISO date-time.
  const ISO_FRACTION_SOURCE = '\\.\\d{1,9}';
  const ISO_DATE_TIME_RE = new RegExp(DATE_START + '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})[T ]' +
    CLOCK_TIME_SOURCE + '(?:(?<=:\\d{2}:\\d{2})' + ISO_FRACTION_SOURCE + ')?(?:Z|[+-]\\d{2}:?\\d{2})?' +
    '(?![\\w:]|\\.\\d|' + MERIDIEM_SOURCE + ')', 'gd');

  // The one range check for a time's parts, for every clock time and ISO
  // date-time.
  function isClockTimeInRange(hour, minute, second, hasMeridiem) {
    const hourInRange = hasMeridiem ? hour >= 1 && hour <= 12 : hour <= 23;
    return hourInRange && minute <= 59 && second <= 59;
  }

  // The time over [start, end), from the groups of a match of CLOCK_TIME_RE or
  // ISO_DATE_TIME_RE: its hour as written (hourText), hour, minute, second, and
  // its AM/PM as written (meridiem, '' for none). A time with a part out of
  // range ("24:00", "10:00:75") is { impossible: true, start, end }.
  function readClockTime(groups, start, end) {
    const meridiem = groups.meridiem || '';
    const time = {
      start,
      end,
      hourText: groups.hour,
      hour: parseInt(groups.hour, 10),
      minute: parseInt(groups.minute, 10),
      second: groups.second ? parseInt(groups.second, 10) : 0,
      meridiem,
    };
    return isClockTimeInRange(time.hour, time.minute, time.second, meridiem !== '')
      ? time : { impossible: true, start, end };
  }

  /**
   * Find every clock time in the text, left to right ("9:45 - 11:45 AM" holds
   * two). Each is a time (see readClockTime), an impossible time, or
   * { continuesANumber: true, start, end } for a time that a decimal fraction or
   * a comma and a three-digit group follow. Each span covers the time's digits
   * and colons and its AM/PM.
   */
  function findClockTimes(text) {
    return Array.from(text.matchAll(CLOCK_TIME_RE), (m) => {
      const start = m.index;
      const end = start + m[0].length;
      if (NUMBER_CONTINUES_AFTER_RE.test(text.slice(end))) return { continuesANumber: true, start, end };
      return readClockTime(m.groups, start, end);
    });
  }

  /**
   * Find every ISO date-time in the text, left to right, as a date and a time.
   * The date spans "YYYY-MM-DD" and is a date with a known reading (see
   * knownDate) or an impossible date. The time spans the separator through the
   * time zone and is a time (see readClockTime) on the 24-hour clock
   * (isTwentyFourHour), or an impossible time.
   * @returns {{date: object, time: object}[]}
   */
  function findISODateTimes(text) {
    return Array.from(text.matchAll(ISO_DATE_TIME_RE), (m) => {
      const dateEnd = endOf(m, 'day');
      const date = readISODate(m) || { impossible: true, start: m.index, end: dateEnd };
      const time = readClockTime(m.groups, dateEnd, m.index + m[0].length);
      return { date, time: time.impossible ? time : { ...time, isTwentyFourHour: true } };
    });
  }

  /**
   * The new text of one date with a known reading (see knownDate), simplified
   * to the granularity. The date's bounds and its dayCut index text, so the
   * month result holds the date's own characters around the cut. A date with no
   * day at month, or with no month at quarter, comes back as written.
   */
  function roundDate(text, date, granularity) {
    const written = text.slice(date.start, date.end);
    if (granularity === 'month') {
      if (!date.dayCut) return written;
      return text.slice(date.start, date.dayCut.start) + text.slice(date.dayCut.end, date.end);
    }
    if (granularity === 'quarter') {
      if (!date.month) return written;
      const q = 'Q' + Math.ceil(date.month / 3);
      return date.monthBeforeYear ? q + ' ' + date.year : date.year + ' ' + q;
    }
    const step = granularity === 'century' ? 100 : granularity === 'decade' ? 10 : 1;
    return String(Math.floor(date.year / step) * step);
  }

  const SECONDS_PER_MINUTE = 60;
  const SECONDS_PER_HOUR = 3600;
  const TIME_STEP_SECONDS = { minute: SECONDS_PER_MINUTE, hour: SECONDS_PER_HOUR };

  /**
   * The one rounding rule for a time of day: every clock time and ISO date-time
   * rounds through it.
   *
   * It takes the hour as written: isPm is true or false with an AM/PM and absent
   * without, and isTwentyFourHour is true for an ISO date-time, which is always
   * on the 24-hour clock. The result holds the hour in the convention it came
   * in, and is null for a part out of range or an unknown granularity.
   */
  function roundClockTime({ hour, minute, second, isPm, isTwentyFourHour }, granularity) {
    const step = TIME_STEP_SECONDS[granularity];
    const hasMeridiem = typeof isPm === 'boolean';
    if (!step || !isClockTimeInRange(hour, minute, second, hasMeridiem)) return null;
    const hour24 = hasMeridiem ? (hour % 12) + (isPm ? 12 : 0) : hour;
    // A clock time with no AM/PM may stand for 11 PM, so its hour 11 is a last
    // hour like 23 and no time passes midnight. An ISO date-time is on the
    // 24-hour clock, so only its hour 23 is the last hour.
    const isLastHour = hour24 === 23 || (!hasMeridiem && !isTwentyFourHour && hour === 11);
    const isLastStep = isLastHour && (granularity === 'hour' || minute === 59);
    const total = hour24 * SECONDS_PER_HOUR + minute * SECONDS_PER_MINUTE + second;
    const down = total - (total % step);
    const rounded = !isLastStep && total - down >= step / 2 ? down + step : down;
    const roundedHour = Math.floor(rounded / SECONDS_PER_HOUR);
    const roundedMinute = (rounded % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE;
    if (!hasMeridiem) return { hour: roundedHour, minute: roundedMinute, isPm: null };
    return { hour: roundedHour % 12 || 12, minute: roundedMinute, isPm: roundedHour >= 12 };
  }

  /**
   * The new text of one time (see findClockTimes and findISODateTimes), rounded
   * to the granularity through roundClockTime, or null when it cannot round. A
   * clock time keeps its AM/PM style, and a clock time with no AM/PM keeps its
   * hour padding: "11:59:30 a.m." becomes "12:00 p.m." at minute. An ISO
   * date-time's time spans its separator, so it becomes " HH:MM".
   */
  function roundTime(time, granularity) {
    const pad = (n) => String(n).padStart(2, '0');
    const { hourText, hour, minute, second, meridiem, isTwentyFourHour } = time;
    const isPm = meridiem ? /p/i.test(meridiem) : undefined;
    const rounded = roundClockTime({ hour, minute, second, isPm, isTwentyFourHour }, granularity);
    if (!rounded) return null;
    if (isTwentyFourHour) return ` ${pad(rounded.hour)}:${pad(rounded.minute)}`;
    const roundedHour = !meridiem && hourText.length === 2 ? pad(rounded.hour) : String(rounded.hour);
    // Swap the a/p letter alone, so the AM/PM keeps its case, dots, and spacing.
    const roundedMeridiem = rounded.isPm ? meridiem.replace(/a/i, (c) => (c === 'A' ? 'P' : 'p'))
      : meridiem.replace(/p/i, (c) => (c === 'P' ? 'A' : 'a'));
    return `${roundedHour}:${pad(rounded.minute)}${roundedMeridiem}`;
  }

  // --- Era-marked calendar years (e.g. "2898 AD", "500 BC", "AD 79", "1200 CE") ---
  // A number bound to an era marker is a calendar year, a masked range (see
  // maskedRanges in ladder.js).
  // A marker with no dot must be uppercase: its lowercase forms are ordinary
  // words and abbreviations ("ad hoc", "120 bp" basis points, "ah").
  const ERA_MARKER_UPPER = '(?:AD|BCE|BC|CE|AH|BP)';
  // A marker with dots matches in any case ("A.D.", "a.d.", "B.C.E."). Each
  // form requires at least its first dot, so a marker with no dot matches
  // ERA_MARKER_UPPER alone.
  const ERA_MARKER_DOTTED = '(?:[Aa]\\.[Dd]\\.?|[Bb]\\.[Cc]\\.[Ee]\\.?|[Bb]\\.[Cc]\\.?|[Cc]\\.[Ee]\\.?|[Aa]\\.[Hh]\\.?|[Bb]\\.[Pp]\\.?)';
  const ERA_MARKER = '(?:' + ERA_MARKER_UPPER + '|' + ERA_MARKER_DOTTED + ')';
  // Both orders match under the same rules: the space between the year and the
  // era marker is optional, the digits are not part of a larger number (no digit
  // or decimal mark on the side away from the marker), and the era marker is a
  // standalone token (no letter on its far side, so "ADELAIDE", "ADD", and
  // "DEAD" never match). No 'i' flag, for ERA_MARKER_UPPER.
  // "<year> <era>": "2898 AD".
  const ERA_YEAR_AFTER_RE = new RegExp('(?<![\\d.])(?<year>\\d[\\d,]*)\\s*' + ERA_MARKER + '(?![A-Za-z])', 'gd');
  // "<era> <year>": "AD 79".
  const ERA_YEAR_BEFORE_RE = new RegExp('(?<![A-Za-z])' + ERA_MARKER + '\\s*(?<year>\\d[\\d,]*)(?![\\d,]*(?:\\d|\\.\\d))', 'gd');

  /**
   * Return {start, end} ranges (positions in `text`) of every year, digits and
   * group commas, bound to an era marker, in either order ("2898 AD" or
   * "AD 79").
   */
  function getEraYearMaskedRanges(text) {
    return [ERA_YEAR_AFTER_RE, ERA_YEAR_BEFORE_RE].flatMap((re) => DR_NUMBERS_IN_TEXT.matchRanges(text, re, 'year'));
  }

  // --- Month-days (e.g. "Nov 29", "29 Nov", "November 29", "Nov 29th") ---
  // Month-days are masked ranges (see maskedRanges in ladder.js), so they stay
  // as written at every granularity and under every switch.
  const MONTH_DAY_RE = new RegExp(
    `${DATE_START}(?:${monthThenDay(MONTH_NAME_PATTERN, `(?<dayAfterMonth>${DAY_DIGITS})`)}` +
    `|${dayThenMonth(`(?<dayBeforeMonth>${DAY_DIGITS})`, MONTH_NAME_PATTERN)})${DATE_END}`, 'gid');

  /**
   * Return {start, end} ranges (positions in `text`) of every month-day. A
   * month-day inside a date with a year ("Nov 29, 2026") belongs to that date.
   * `dateTimeSpans` holds the spans of the dates and times already read for the
   * text, or is omitted.
   */
  function getMonthDayMaskedRanges(text, dateTimeSpans) {
    const candidates = DR_NUMBERS_IN_TEXT.matchRanges(text, MONTH_DAY_RE, null,
      (m) => isDay(m.groups.dayAfterMonth || m.groups.dayBeforeMonth));
    const spansRead = dateTimeSpans || findDates(text) || [];
    return candidates.filter((r) => !DR_NUMBERS_IN_TEXT.overlapsMaskedRange(spansRead, r.start, r.end));
  }

  return {
    MONTH_NAME_PATTERN,
    ORDINAL_SUFFIXES,
    isOrdinalSuffix,
    isDay,
    knownDate,
    findDates,
    isAmbiguousDate,
    MERIDIEM_WORD,
    ISO_FRACTION_SOURCE,
    findClockTimes,
    findISODateTimes,
    roundDate,
    roundTime,
    ERA_MARKER,
    getEraYearMaskedRanges,
    getMonthDayMaskedRanges,

    // Only the tests read this name.
    roundClockTime,
  };
})();
