// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * Identifier shapes: text shapes that identify a thing rather than state a
 * quantity — a phone number, an IP address, a web or email address, an
 * ISBN, a postal code, a digit run with a leading zero, or digit groups split
 * by whitespace outside thousands grouping.
 *
 * One check finds every identifier in a cell: findIdentifiers searches the
 * cell's text once for every shape and records, for each identifier it finds,
 * whether the identifier fills the cell. An identifier fills the cell when
 * nothing stands around it
 * but the format marks, signs, and brackets a pure cell's number span leaves
 * out (PURE_LEAD_PATTERN and PURE_TRAIL_PATTERN in numbers-in-text.js), so
 * "(416) 555-1234" and "$ 416-555-1234" fill their cells.
 *
 * The ladder (lib/dr-simplify/ladder.js) reads the result through
 * isWebOrEmailAddressCell, matchIdentifierShape, and
 * getIdentifierMaskedRanges, and sets the order of those calls: see
 * classifyCell there.
 *
 * Some identifiers count only when they fill the cell, because inside a sentence
 * the same characters are as likely to be several numbers: digit groups
 * split by whitespace alone ("in 2024 12 stores" holds two numbers), and an ISBN
 * without the word "ISBN".
 *
 * Every repeat in every pattern matches each character one way only, an
 * identifier inside text starts only where a shape can start, and every test
 * of the text around an identifier is anchored at both ends, so every test runs in time
 * linear in the text's length.
 *
 * Loaded by manifest content_scripts AFTER lib/dr-number/reader.js and
 * lib/dr-number/numbers-in-text.js, from whose patterns the code in this file
 * builds its tests at load time, and BEFORE lib/dr-number/index.js; see its
 * header. The Sheets build joins reader.js, numbers-in-text.js, and this file
 * in the same order.
 */

// Where a shape inside text may start and end: not right after a letter, a
// digit, an underscore, or a dot, and not right before a letter, a digit, an
// underscore, or a dot followed by one. So "12416-555-1234" and
// "192.168.0.1.5" hold no shape, and a sentence's closing period after one
// ("call 416-555-1234.") still ends it.
const SPAN_START = '(?<![\\w.])';
const SPAN_END = '(?![\\w]|\\.\\w)';
// An identifier made of digits, whitespace, and "+" alone, with at least one
// whitespace, is digit groups split by whitespace, which count only when they
// fill the cell. A digit run with a leading zero holds no whitespace, so it
// counts inside text.
const SPACED_DIGITS_ONLY_RE = /^(?=.*\s)[+\d\s]+$/;

// An identifier found anywhere inside text between the edges above.
const spanRe = (pattern, flags = '') => new RegExp(`${SPAN_START}(?:${pattern})${SPAN_END}`, `${flags}g`);
// The text before and after an identifier that fills its cell, and a pattern that
// fills the cell on its own.
const CELL_LEAD_RE = new RegExp(`^${PURE_LEAD_PATTERN}$`);
const CELL_TRAIL_RE = new RegExp(`^${PURE_TRAIL_PATTERN}$`);
const fillingRe = (pattern, flags = '') => new RegExp(`^${PURE_LEAD_PATTERN}(?:${pattern})${PURE_TRAIL_PATTERN}$`, flags);

// --- Phone numbers ---
// Two written shapes: digits split by dashes, dots, or spaces in a 3-3-4
// group with an optional lead of "1", "+1", or "+" ("416-555-1234",
// "416.555.1234", "416 555-1234", "1-800-555-0199"), or a bracketed area code
// with an optional lead of "1" or "+1" and an optional space after the
// bracket ("(416) 555-1234", "(416)555-1234", "(416) 555 1234",
// "+1 (416) 555-1234"). "100-200" is two groups, not three, so it is not
// this shape and keeps rounding as an extracted cell.
const PHONE_NUMBER_PATTERN = '\\+?(?:1[-.\\s]?)?\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}|(?:\\+?1[-.\\s]?)?\\(\\d{3}\\)\\s?\\d{3}[-.\\s]\\d{4}';

// --- Digit groups split by whitespace ---
// A digit run split by whitespace reads as thousands grouping only in the
// group shape (groupShapePattern, reader.js), with an optional decimal part
// right after the last group ("1 234 567", "12 345.67"). Anything else with
// whitespace between two digits — a first group over 3 digits, a later group
// not exactly 3 — is not that shape, so it reads as an identifier instead of
// a quantity. It counts only when it fills the cell, and only when the cell's
// digits sit in one text piece: the rendered text of a cell with "1500" above
// "1600" in separate pieces holds whitespace between the pieces, and that
// text is several numbers, not digit groups split by whitespace.
const GROUPED_DIGITS_RE = fillingRe('\\d+(?:\\s+\\d+)+(?:\\.\\d+)?');
const GROUPED_DIGITS_QUANTITY_RE = fillingRe(groupShapePattern(GROUP_SPACE_PATTERN) + '(?:\\.\\d+)?');

// --- IP addresses ---
// IPv4: four dot-separated groups, each 0-255. "192.5" and "1.5" are two
// groups, not four, so they are not this shape and keep rounding as plain
// numbers. IPv6: hex groups joined by colons, with "::" standing for one run
// of zero groups. Every form short of eight groups needs a "::", so no clock
// time ("12:30:45") matches. A port number belongs to the address: after an
// IPv4 address ("0.0.0.0:8080"), and after an IPv6 address in square
// brackets ("[2001:db8::1]:8080"), the form in which a bracket stands
// between the address's last group and the port number.
const IPV4_OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4_PATTERN = `${IPV4_OCTET}\\.${IPV4_OCTET}\\.${IPV4_OCTET}\\.${IPV4_OCTET}`;
// A run followed by a comma and a digit is the first group of a larger number
// ("10.0.0.1:12,345"), not a port number.
const PORT_NUMBER_PATTERN = ':\\d{1,5}(?!,\\d)';
// The IPv6 group shapes (the full form, and every placement of one "::"
// run), each built from bounded repeats of a fixed hex-group-plus-colon
// atom — no group repeats another repeating group, so matching stays linear.
// A regular expression takes the first form that matches, and an early form
// matches a prefix of a longer address ("1020::3040" of "1020::3040:5060"),
// so the closing lookahead fails a match that a colon and a hex digit follow,
// and the regular expression engine tries the next form, up to the one that
// takes every group.
const IPV6_PATTERN = '(?:' + [
  '(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}',
  '(?:[0-9a-fA-F]{1,4}:){1,7}:',
  '(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}',
  '(?:[0-9a-fA-F]{1,4}:){1,5}(?::[0-9a-fA-F]{1,4}){1,2}',
  '(?:[0-9a-fA-F]{1,4}:){1,4}(?::[0-9a-fA-F]{1,4}){1,3}',
  '(?:[0-9a-fA-F]{1,4}:){1,3}(?::[0-9a-fA-F]{1,4}){1,4}',
  '(?:[0-9a-fA-F]{1,4}:){1,2}(?::[0-9a-fA-F]{1,4}){1,5}',
  '[0-9a-fA-F]{1,4}:(?::[0-9a-fA-F]{1,4}){1,6}',
  ':(?:(?::[0-9a-fA-F]{1,4}){1,7}|:)',
].join('|') + ')(?!:[0-9a-fA-F])';
const IP_ADDRESS_PATTERN = `${IPV4_PATTERN}(?:${PORT_NUMBER_PATTERN})?|\\[${IPV6_PATTERN}\\](?:${PORT_NUMBER_PATTERN})?|${IPV6_PATTERN}`;

// --- Host names with a port number ---
// "localhost", or labels joined by dots whose last label is two or more
// letters ("example.com", "db-1.prod.example.com"), then a colon and a port
// number with nothing between them: "example.com:8080". The port number is
// required: a host name alone holds no digit to keep. One word before a colon
// is not a host name, so "Total:12345" keeps rounding. A file name has the
// same shape, so a line number after it ("entry.js:148") stays as written too.
// A host name starts only after whitespace, an opening bracket, or at the
// text's start: a start after every dash of a long dashed string would read
// that string again from each dash. Labels exclude the dot that joins them,
// so a failed match reads each label at most twice more.
const HOST_NAME_PATTERN = 'localhost|[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.[a-z]{2,}';
const HOST_NAME_WITH_PORT_NUMBER_PATTERN = `(?<![^\\s(\\[])(?:${HOST_NAME_PATTERN})${PORT_NUMBER_PATTERN}`;

// --- Web and email addresses ---
// A URL prefix (http://, https://, www.) followed by anything non-blank, or
// a bare name@domain.tld shape. The domain's labels exclude the dot that
// joins them, so each character has one place to match. An email address
// starts only after whitespace or at the text's start: its name part takes
// any non-blank character, so inside text a start at every punctuation mark
// of a long unbroken string would read that string again from each one. A
// whole cell starts at the text's start, so that edge never narrows it.
const WEB_PATTERN = 'https?:\\/\\/\\S+|www\\.\\S+';
const EMAIL_PATTERN = '[^\\s@]+@[^\\s@.]+(?:\\.[^\\s@.]+)+';
const WEB_OR_EMAIL_PATTERN = `${WEB_PATTERN}|(?<!\\S)(?:${EMAIL_PATTERN})`;

// --- ISBN-10 and ISBN-13 ---
// An optional "ISBN" word (with an optional "-10"/"-13" and an optional
// colon), then the digits with at most one dash or space between any two: 13
// digits starting 978 or 979 (ISBN-13), or 9 digits and a final digit or X
// (ISBN-10). Counting digits with an optional separator between each, rather
// than one pattern per grouping, covers every real grouping style
// (registration-group and publisher-prefix lengths vary by country and
// imprint) without hardcoding one. Without the "ISBN" word the digits must
// carry a dash or a space, the way an ISBN is printed: a bare 10- or
// 13-digit run ("1234567890") is a quantity written without group marks,
// and keeps rounding. An ISBN with the word counts anywhere; one
// without it counts only when it fills the cell.
// The colon takes the whitespace before it, so a run of whitespace after the
// word has one way to match.
const ISBN_PREFIX_PATTERN = 'isbn(?:-1[03])?(?:\\s*:)?\\s*';
const ISBN_BODY_PATTERN = '97[89](?:[- ]?\\d){10}|\\d(?:[- ]?\\d){8}[- ]?[\\dX]';
const ISBN_WITHOUT_WORD_RE = fillingRe(`(${ISBN_BODY_PATTERN})`, 'i');

// --- Postal codes ---
// Canadian (letter-digit-letter, digit-letter-digit: "M5V 2T6"), UK (one or
// two letters, a digit, an optional letter or digit, digit, two letters:
// "SW1A 1AA", "M1 1AE"), and US ZIP+4 (five digits, a dash, four digits:
// "90210-1234"). A bare five-digit ZIP ("90210") matches none of these and
// keeps rounding as a plain number.
const POSTAL_CODE_PATTERN = [
  '[A-Za-z]\\d[A-Za-z]\\s?\\d[A-Za-z]\\d',
  '[A-Za-z]{1,2}\\d[A-Za-z\\d]?\\s?\\d[A-Za-z]{2}',
  '\\d{5}-\\d{4}',
].join('|');

// --- Leading zero ---
// A digit run that starts with "0" followed by another digit: "007",
// "01234", "0012345678". A quantity is not written with a leading zero, and
// an account number or a US ZIP code in New England ("02134") often is. "0"
// is not this shape, since no digit follows its zero, and "0.5" and "0.0625"
// are not, since a decimal mark follows their zero. The run carries no group
// mark and no decimal mark: a run followed by a comma or a dot and a digit
// ("0123.45", "012,345") is not this shape. A sentence's comma or period
// after the run ("ID 0000123, late") still ends it. A run that is one group of a larger number ("034" in "1,034" or
// "1 034 567") is not an identifier either.
const LEADING_ZERO_PATTERN = '0\\d+(?![.,]\\d)';

// The {start, end} of every run the pattern that finds a number inside text
// (numbers-in-text.js) takes as one number, in text order. That pattern is
// built from the one copy of a number's digit run (DIGIT_RUN_PATTERN), so a
// group of a space-grouped or comma-grouped number is never read a second way
// here. A run's span starts after its minus sign, because the sign is not
// part of a group ("-0123").
const numberRunSpans = (text) => Array.from(text.matchAll(NUMBER_IN_TEXT_REGEX_GLOBAL), (run) => ({
  start: run.index + (run[0].startsWith('-') ? 1 : 0),
  end: run.index + run[0].length,
}));

// The one list of identifier shapes. Each entry holds the shape's name, its
// pattern, if any, for an identifier anywhere in the text, and, for a shape with a
// form that counts only when it fills the cell, a test of the whole text for
// that form. The test takes the text and whether the cell's digits span
// several text pieces. groupOfNumber: true marks a shape whose match
// findIdentifiers drops when it is one group of a longer number run.
// findIdentifiers reads the list alone, and a new shape is one more entry
// here. Phone numbers come before digit groups split by whitespace so
// "416 555 1234" takes the phone name.
const IDENTIFIER_SHAPES = [
  { name: 'phone-number', span: spanRe(PHONE_NUMBER_PATTERN) },
  { name: 'grouped-digits', fillsOnly: (text, digitsSpanPieces) => !digitsSpanPieces && GROUPED_DIGITS_RE.test(text) },
  { name: 'ip-address', span: spanRe(IP_ADDRESS_PATTERN) },
  { name: 'host-name-with-port-number', span: spanRe(HOST_NAME_WITH_PORT_NUMBER_PATTERN, 'i') },
  { name: 'web-or-email-address', span: spanRe(WEB_OR_EMAIL_PATTERN, 'i') },
  {
    name: 'isbn',
    span: spanRe(`${ISBN_PREFIX_PATTERN}(?:${ISBN_BODY_PATTERN})`, 'i'),
    fillsOnly: (text) => /[- ]/.test((ISBN_WITHOUT_WORD_RE.exec(text) || [])[1] || ''),
  },
  { name: 'postal-code', span: spanRe(POSTAL_CODE_PATTERN) },
  { name: 'leading-zero', span: spanRe(LEADING_ZERO_PATTERN), groupOfNumber: true },
];

/**
 * Every identifier in text, in list order: its shape's name, its {start, end} in
 * text, in the positions extractNumbersInText reports, whether it fills the
 * cell, and whether it counts inside a cell with words. Identifiers from
 * different shapes may overlap.
 */
function findIdentifiers(text, digitsSpanPieces = false, shapes = IDENTIFIER_SHAPES) {
  if (typeof text !== 'string') return [];
  // A text in thousands grouping is a quantity, so no identifier fills it: a
  // ten- or thirteen-digit value written "1 234 567 890" never reads as an ISBN.
  const quantity = GROUPED_DIGITS_QUANTITY_RE.test(text);
  const identifiers = [];
  for (const shape of shapes) {
    const matches = shape.span ? Array.from(text.matchAll(shape.span)) : [];
    const runs = shape.groupOfNumber && matches.length > 0 ? numberRunSpans(text) : [];
    // A shape's identifiers and the number runs both stand in text order and
    // never overlap, so the only run that can hold an identifier is the first
    // run that ends at or after the identifier, and the next identifier's run
    // never lies before it. A cell of thousands of dates holds thousands of
    // leading-zero identifiers, and a walk over every run for each identifier
    // takes time that grows with the square of the cell's length.
    let runIndex = 0;
    for (const match of matches) {
      const start = match.index;
      const end = start + match[0].length;
      while (runIndex < runs.length && runs[runIndex].end < end) runIndex += 1;
      const run = runs[runIndex];
      if (run !== undefined && run.start <= start && run.end - run.start > end - start) continue;
      const fillsCell = !quantity
        && CELL_LEAD_RE.test(text.slice(0, start)) && CELL_TRAIL_RE.test(text.slice(end));
      identifiers.push({ name: shape.name, start, end, fillsCell, inText: !SPACED_DIGITS_ONLY_RE.test(match[0]) });
    }
    if (shape.fillsOnly && !quantity && shape.fillsOnly(text, digitsSpanPieces)) {
      identifiers.push({ name: shape.name, start: 0, end: text.length, fillsCell: true, inText: false });
    }
  }
  return identifiers;
}

function matchIdentifierShape(text, digitsSpanPieces = false) {
  const identifier = findIdentifiers(text, digitsSpanPieces).find((found) => found.fillsCell);
  return identifier ? identifier.name : null;
}

const WEB_OR_EMAIL_SHAPES = IDENTIFIER_SHAPES.filter((shape) => shape.name === 'web-or-email-address');

// True when a web or email address fills the cell. It reads that one shape
// alone, so the ladder can run it on every cell before any date or time.
function isWebOrEmailAddressCell(text) {
  return findIdentifiers(text, false, WEB_OR_EMAIL_SHAPES).some((identifier) => identifier.fillsCell);
}

// The masked ranges of every identifier that counts inside a cell with words.
// A number that overlaps one stays as written in classifyCell.
function getIdentifierMaskedRanges(text) {
  return findIdentifiers(text).filter((identifier) => identifier.inText).map(({ start, end }) => ({ start, end }));
}
