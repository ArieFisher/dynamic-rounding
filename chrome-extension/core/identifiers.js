// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * Identifier shapes: text shapes that identify a thing rather than state a
 * quantity — a phone number, an address (a web address, a host name or an IP
 * address with what may follow it, or an email address), a postal address, a
 * colon-joined run, an ISBN, a postal code, a digit run with a leading zero, a
 * number with a base prefix, or digit groups split by whitespace on one line,
 * outside the group shape.
 *
 * The identifier reader, findIdentifiers, searches a cell's text once for
 * every shape and records, for each identifier it finds, whether the
 * identifier fills the cell. An identifier fills the cell when nothing stands
 * around it but the format marks, signs, and brackets a pure cell's number
 * span leaves out (PURE_LEAD_PATTERN and PURE_TRAIL_PATTERN in
 * numbers-in-text.js), so "(416) 555-1234" and "$ 416-555-1234" fill their
 * cells.
 *
 * The classification ladder (core/ladder.js) reads the result through
 * getAddressAndPostalAddressRanges, matchIdentifierShape, and
 * getIdentifierMaskedRanges, and sets the order of those calls: see
 * classifyCell there.
 *
 * Some identifiers count only when they fill the cell, because inside a
 * sentence the same characters are as likely to be several numbers: digit
 * groups split by whitespace alone ("in 2024 12 stores" holds two numbers),
 * and an ISBN without the word "ISBN".
 *
 * Every repeat in every pattern matches each character one way only, an
 * identifier inside text starts only where a shape can start, and every test
 * of the text around an identifier is anchored at both ends, so every test
 * runs in time linear in the text's length.
 *
 * Loaded after core/reader.js and core/numbers-in-text.js.
 * The code in this file builds its patterns at load time from names those
 * files' package objects hold; the comment on LIBRARY_FILES in
 * scripts/build-sheets.js holds the load-order rule.
 */

const DR_IDENTIFIERS = (() => {
  'use strict';

  // Where a shape inside text may start and end: not right after a letter, a
  // digit, an underscore, or a dot, and not right before a letter, a digit, an
  // underscore, or a dot followed by one. So "12416-555-1234" and
  // "192.168.0.1.5" hold no shape, and a sentence's closing period after one
  // ("call 416-555-1234.") still ends it.
  const SPAN_START = '(?<![\\w.])';
  const SPAN_END = '(?!\\w|\\.\\w)';
  // An identifier made of digits, whitespace, and "+" alone, with at least one
  // whitespace, a line break included ("416 555 1234", "+1 416 555 1234"),
  // counts only when it fills the cell, as the header states.
  const SPACED_DIGITS_ONLY_RE = /^(?=.*\s)[+\d\s]+$/;
  // A digit run followed by a comma or a dot and a digit is part of a larger
  // number ("012,345", "0123.45", the 12 of "10.0.0.1:12,345"), so no digit
  // shape ends there.
  const NOT_PART_OF_A_LARGER_NUMBER = '(?![.,]\\d)';
  // Where a shape whose first part takes a long unbroken run may start inside
  // text: after whitespace, an opening bracket, or at the text's start. A start
  // after every punctuation mark of a long unbroken string would read that
  // string again from each mark. A whole cell starts at the text's start, so
  // this edge never narrows it.
  const RUN_START = '(?<=^|[\\s(\\[])';

  // An identifier found anywhere inside text between the edges above.
  const spanRe = (pattern, flags = '') => new RegExp(`${SPAN_START}(?:${pattern})${SPAN_END}`, `${flags}g`);
  // The text before and after an identifier that fills its cell, and a pattern
  // that fills the cell on its own.
  const CELL_LEAD_RE = new RegExp(`^${DR_NUMBERS_IN_TEXT.PURE_LEAD_PATTERN}$`);
  const CELL_TRAIL_RE = new RegExp(`^${DR_NUMBERS_IN_TEXT.PURE_TRAIL_PATTERN}$`);
  const fillingRe = (pattern, flags = '') => new RegExp(
    `^${DR_NUMBERS_IN_TEXT.PURE_LEAD_PATTERN}(?:${pattern})${DR_NUMBERS_IN_TEXT.PURE_TRAIL_PATTERN}$`, flags);

  // --- Phone numbers ---
  // Two written shapes: digits split by dashes, dots, or spaces in a 3-3-4
  // group with an optional lead of "1", "+1", or "+" ("416-555-1234",
  // "416.555.1234", "416 555-1234", "1-800-555-0199"), or a bracketed area code
  // with an optional lead of "1" or "+1" and an optional space after the
  // bracket ("(416) 555-1234", "(416)555-1234", "(416) 555 1234",
  // "+1 (416) 555-1234"). "100-200" is two groups, not three, so it is not
  // this shape and keeps rounding as an extracted cell. A line break can stand
  // for a space, with spaces around it, so a phone number written across lines
  // stays as written.
  const PHONE_WHITESPACE = `(?:${DR_READER.GROUP_SPACE_CLASS}*\\r?\\n${DR_READER.GROUP_SPACE_CLASS}*|\\s)`;
  const PHONE_SEPARATOR = `(?:[-.]|${PHONE_WHITESPACE})`;
  const PHONE_NUMBER_PATTERN = `\\+?(?:1${PHONE_SEPARATOR}?)?\\d{3}${PHONE_SEPARATOR}\\d{3}${PHONE_SEPARATOR}\\d{4}`
    + `|(?:\\+?1${PHONE_SEPARATOR}?)?\\(\\d{3}\\)${PHONE_WHITESPACE}?\\d{3}${PHONE_SEPARATOR}\\d{4}`;

  // --- Digit groups split by whitespace ---
  // A digit run split by whitespace reads as a quantity only in the
  // group shape (groupShapePattern, reader.js), with an optional decimal part
  // right after the last group ("1 234 567", "12 345.67"). Anything else with
  // whitespace between two digits — a first group over 3 digits, a later group
  // not exactly 3 — is not that shape, so it reads as an identifier instead of
  // a quantity. A line break never groups digits (GROUP_SPACE_CLASS,
  // reader.js), so digits on separate lines are several numbers, not this
  // shape. The shape counts only when the cell's digits sit in one text piece:
  // a page can divide "1500" and "1600" in two pieces with a space alone, and
  // that text is several numbers too.
  const GROUPED_DIGITS_RE = fillingRe(`\\d+(?:${DR_READER.GROUP_SPACE_PATTERN}\\d+)+(?:\\.\\d+)?`);
  const GROUPED_DIGITS_QUANTITY_RE = fillingRe(DR_READER.groupShapePattern(DR_READER.GROUP_SPACE_PATTERN) + '(?:\\.\\d+)?');

  // --- IP addresses ---
  // IPv4: four dot-separated groups, each 0-255. "192.5" and "1.5" are two
  // groups, not four, so they are not this shape and keep rounding. IPv6: hex
  // groups joined by colons, with "::" standing for one run of zero groups,
  // and optionally an IPv4 address in place of the last two groups
  // ("64:ff9b::192.0.2.33", "::ffff:192.0.2.128"). Every form short of eight
  // groups needs a "::", so no clock time ("12:30:45") matches. A port number
  // belongs to the address: after an IPv4 address ("0.0.0.0:8080"), and after
  // an IPv6 address in square brackets ("[2001:db8::1]:8080"). A bare IPv6
  // address takes no port number, since a colon also joins its groups.
  const IPV4_OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
  const HEX_GROUP = '[0-9a-fA-F]{1,4}';
  const IPV4_PATTERN = `(?:${IPV4_OCTET}\\.){3}${IPV4_OCTET}`;
  const PORT_NUMBER_PATTERN = `:\\d{1,5}${NOT_PART_OF_A_LARGER_NUMBER}`;
  // The IPv6 group shapes (the full form, and every placement of one "::"
  // run), each built from bounded repeats of a fixed hex-group-plus-colon
  // atom — no group repeats another repeating group, so matching stays linear.
  // The forms that end in an IPv4 address come first: a hex group can also be
  // an IPv4 address's first group, so a form of hex groups alone would match
  // "64:ff9b::192" and leave the rest. The closing lookahead stops an early
  // form from matching only a prefix of a longer address ("1020::3040" of
  // "1020::3040:5060").
  const IPV6_PATTERN = '(?:' + [
    `(?:${HEX_GROUP}:){6}${IPV4_PATTERN}`,
    `(?:${HEX_GROUP}:){1,5}:${IPV4_PATTERN}`,
    `(?:${HEX_GROUP}:){1,4}:${HEX_GROUP}:${IPV4_PATTERN}`,
    `(?:${HEX_GROUP}:){1,3}(?::${HEX_GROUP}){1,2}:${IPV4_PATTERN}`,
    `(?:${HEX_GROUP}:){1,2}(?::${HEX_GROUP}){1,3}:${IPV4_PATTERN}`,
    `${HEX_GROUP}:(?::${HEX_GROUP}){1,4}:${IPV4_PATTERN}`,
    `:(?::${HEX_GROUP}){0,5}:${IPV4_PATTERN}`,
    `(?:${HEX_GROUP}:){7}${HEX_GROUP}`,
    `(?:${HEX_GROUP}:){1,7}:`,
    `(?:${HEX_GROUP}:){1,6}:${HEX_GROUP}`,
    `(?:${HEX_GROUP}:){1,5}(?::${HEX_GROUP}){1,2}`,
    `(?:${HEX_GROUP}:){1,4}(?::${HEX_GROUP}){1,3}`,
    `(?:${HEX_GROUP}:){1,3}(?::${HEX_GROUP}){1,4}`,
    `(?:${HEX_GROUP}:){1,2}(?::${HEX_GROUP}){1,5}`,
    `${HEX_GROUP}:(?::${HEX_GROUP}){1,6}`,
    `:(?:(?::${HEX_GROUP}){1,7}|:)`,
  ].join('|') + ')(?!:[0-9a-fA-F])';
  // A shape made of groups joined by colons starts at the run's first group: a
  // start at each later group of a long run (a key fingerprint) would read the
  // run again from there. A label before the run ("IPv6:2001:db8::1",
  // "MD5:43:51:...") is no group of it, since a letter or digit touches the
  // label's last hex characters.
  const COLON_RUN_START = '(?<!(?:^|[^\\w.])[0-9a-fA-F]+:)';

  // --- Colon-joined runs ---
  // Digit groups joined by colons with no space name a thing or a proportion,
  // not one quantity: a verse ("John 3:16"), a ratio ("16:9", "100:250:375"), a
  // timestamp past 99 hours ("125:30:00"). A clock time is read before any
  // identifier, so it follows the times switch. Three or more hex groups joined
  // by colons are a key fingerprint or a MAC address, whose digit groups sit
  // between letter groups ("43:a1:12:b5"). A word or a single letter before a
  // colon is no group, so "Total:12345" and "Grade B:8512" keep rounding. A
  // comma-grouped number is one group ("Score 3:1,234", "Scale 1:50,000"), so
  // a run never starts or ends inside one. The hex form comes first, so a
  // fingerprint is one run, not its first digits.
  const COLON_RUN_DIGIT_GROUP = `(?:${DR_READER.groupShapePattern(',')}(?!\\d)|\\d+)`;
  const COLON_JOINED_RUN_PATTERN = `${COLON_RUN_START}(?<!\\d,)(?:${HEX_GROUP}(?::${HEX_GROUP}){2,}|${COLON_RUN_DIGIT_GROUP}(?::${COLON_RUN_DIGIT_GROUP})+)${NOT_PART_OF_A_LARGER_NUMBER}`;

  // --- Host names ---
  // One word is not a host name, so "Total:12345" keeps rounding. A file name
  // has the same shape, so "report-2024.pdf" and a line number after one
  // ("entry.js:148") stay as written too. The last label is letters alone, so
  // "approx. 12.5m" and "12.5km" hold no host name. Labels exclude the dot
  // that joins them, so a failed match reads each label at most twice more.
  const LOCAL_HOST_NAME = 'localhost';
  const HOST_NAME_PATTERN = LOCAL_HOST_NAME + '|(?:[a-z0-9-]+\\.)+[a-z]{2,}';

  // --- Addresses ---
  // An address runs to the next whitespace: a web address ("http://…",
  // "https://…", "www.…"); an email address; a host name, an IPv4 address, or
  // an IPv6 address in square brackets, with an optional port number and then
  // an optional path, query, or fragment ("example.com/users/4217",
  // "localhost:3000?q=12"); or a bare IPv6 address with an optional path,
  // query, or fragment ("fe80::1/64"). Every character of an address stays as
  // written, a date or a time included, wherever the address sits: see
  // classifyCell. An email address comes before a host name, so
  // "first.last@example.com" is one address, not the host name "first.last".
  // An email address and a host name start at a run start: the first part of
  // each takes a long unbroken run. The domain's labels exclude the dot that
  // joins them, so each character has one place to match.
  const EMAIL_PATTERN = '[^\\s@]+@[^\\s@.]+(?:\\.[^\\s@.]+)+';
  const HOST_PATTERN = `${RUN_START}(?:${HOST_NAME_PATTERN})|${IPV4_PATTERN}|\\[${IPV6_PATTERN}\\]`;
  const PATH_QUERY_OR_FRAGMENT_PATTERN = '[/?#]\\S*';
  const WEB_ADDRESS_STARTS = ['https?:\\/\\/', 'www\\.'];
  const ADDRESS_PATTERN = [
    ...WEB_ADDRESS_STARTS.map((start) => start + '\\S+'),
    `${RUN_START}(?:${EMAIL_PATTERN})`,
    `(?:${HOST_PATTERN})(?:${PORT_NUMBER_PATTERN})?(?:${PATH_QUERY_OR_FRAGMENT_PATTERN})?`,
    `${COLON_RUN_START}${IPV6_PATTERN}(?:${PATH_QUERY_OR_FRAGMENT_PATTERN})?`,
  ].join('|');

  // --- Postal addresses ---
  // A postal address stays as written, and its digits hold their place in a
  // cell with other numbers. Four forms count:
  //   1. A street line: a street number, one to four words, and a street word
  //      ("742 maple road", "1255 Martin Luther King Jr Blvd"), with an
  //      optional unit designator and its number ("Apt 1205", "Suite 1400",
  //      "#1205") and US ZIP code after it, and a city in capitalized words
  //      before the ZIP code ("1250 Main St, Springfield 62704"). The street
  //      word ends its phrase, so "1250 tests way above plan" rounds. Other
  //      words may follow it when the street name and the street word are
  //      capitalized ("742 Maple Road north of the river").
  //   2. A PO box, or a US state code after a comma with a ZIP code after it
  //      (", IL 62704").
  //   3. A street number before a postal code, with no other number but a unit
  //      designator and its number between them ("1255 Broadway, New York, NY
  //      10001"). The postal code is a state code with a ZIP code, or a
  //      Canadian or UK postal code in capitals.
  //   4. A street number and two or more words on one line, with a line right
  //      below it that opens with a five-digit number and a capitalized word
  //      ("742 maple hill" above "60614 Springfield").
  // No form reads a heading. A comma or a currency sign before the street
  // number, a currency code, a currency word, or a currency sign that is no letter
  // beside it, or a percent sign after it keeps it a number ("1,250 people on the
  // road", "$1250 per court", "1250 USD per court"). The same marks, currency
  // words aside, keep the digits after a street line a number too ("1250 Main St,
  // Total 12345 USD").
  // The nested repeats are capped: a street line takes one to four words of at
  // most 31 characters, a street number sits at most 80 characters from its
  // postal code, and a city takes one to five words. A text past one of these
  // caps does not match the form, so its numbers round. A currency mark counts
  // at most 24 horizontal spaces from the number. With the caps, a long text
  // scans in time linear in its length.
  const canadianPostalCode = (letters) => `[${letters}]\\d[${letters}]\\s?\\d[${letters}]\\d`;
  const ukPostalCode = (letters) => `[${letters}]{1,2}\\d[${letters}\\d]?\\s?\\d[${letters}]{2}`;
  // Each street word stands in one of three lists, by the rule it takes.
  const ANY_CASE_STREET_WORDS = [
    'Street', 'Road', 'Avenue', 'Boulevard', 'Drive', 'Lane', 'Court', 'Place',
    'Parkway', 'Circle', 'Terrace', 'Highway', 'Trail', 'Crescent', 'Grove',
    'Mews', 'Quay', 'Esplanade', 'Alley', 'Crossing', 'St', 'Rd', 'Ave', 'Blvd',
    'Dr', 'Ln', 'Ct', 'Pl', 'Pkwy', 'Cir', 'Ter', 'Hwy', 'Trl', 'Cres', 'Way',
    'Loop', 'Ridge', 'Xing', 'Pt',
  ];
  // The street words that ordinary text also ends a phrase with ("1250 shares at
  // close", "1250 points per row"), so each counts only with a capital letter.
  const EVERYDAY_STREET_WORDS = ['Close', 'Park', 'Point', 'Row', 'Run', 'Walk'];
  // "Square" and "Sq" before one of these words open a unit of area ("2450
  // Living Sq Ft"), not the rest of an address ("1255 Union Sq W").
  const AREA_WORDS = ['Square', 'Sq'];
  const NOT_AREA_WORDS = [...ANY_CASE_STREET_WORDS, ...EVERYDAY_STREET_WORDS];
  const STREET_WORDS = [...NOT_AREA_WORDS, ...AREA_WORDS];
  const AREA_UNIT_WORDS = [
    'Ft', 'Foot', 'Feet', 'Yd', 'Yds', 'Yard', 'Yards', 'Inch', 'Inches', 'Mi', 'Mile', 'Miles',
    'Km', 'Kilometer', 'Kilometers', 'Kilometre', 'Kilometres', 'Meter', 'Meters', 'Metre', 'Metres',
  ];
  const STATE_CODES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID',
    'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS',
    'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK',
    'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV',
    'WI', 'WY', 'DC',
  ];
  const UNIT_DESIGNATOR_WORDS = ['Apartment', 'Suite', 'Unit', 'Apt', 'Ste'];
  const PO_BOX_WORDS = ['Box'];
  // Every listed word of a postal address but the state codes. A capture keeps
  // each one in any case.
  const POSTAL_ADDRESS_WORDS = [...STREET_WORDS, ...AREA_UNIT_WORDS, ...UNIT_DESIGNATOR_WORDS, ...PO_BOX_WORDS];
  const anyCaseWord = (word) => DR_NUMBERS_IN_TEXT.anyCaseSource(DR_READER.escapeRegexSource(word));
  const anyCaseAlternation = (words) => words.map(anyCaseWord).join('|');
  const streetWordSource = (word) =>
    (EVERYDAY_STREET_WORDS.includes(word) ? word[0] + anyCaseWord(word.slice(1)) : anyCaseWord(word));
  const HORIZONTAL_SPACE = DR_READER.GROUP_SPACE_PATTERN;
  const OPTIONAL_HORIZONTAL_SPACE = DR_READER.GROUP_SPACE_CLASS + '*';
  const NO_LETTER_OR_DIGIT_AFTER = '(?![\\p{L}\\p{M}\\d])';
  // A street name's word: letters of any alphabet, or a number ("42nd", "100",
  // "72A", "12-Mile"). A second number before the street word counts as a word,
  // so both take one result ("1250 to 1300 per court").
  const WORD_TAIL = "[\\p{L}\\p{M}\\d'’.-]{0,30}";
  const NUMBERED_STREET = `\\d+(?:[A-Za-z]{1,2}|-\\p{L}${WORD_TAIL})?`;
  const POSTAL_WORD = `(?:${NUMBERED_STREET}|\\p{L}${WORD_TAIL})`;
  const CAPITALIZED_WORD = `\\p{Lu}${WORD_TAIL}`;
  const CURRENCY_MARK_GAP = DR_READER.GROUP_SPACE_CLASS + '{0,24}';
  const { CURRENCY_TOKEN, CURRENCY_CODE_TOKEN, CURRENCY_WORD_TOKEN } = DR_NUMBERS_IN_TEXT;
  // After a number, a currency sign written in letters does not count, because
  // the same letter names a street ("1250 F St NW").
  const MARK_AFTER = `${CURRENCY_MARK_GAP}(?:[%\\p{Sc}]|${CURRENCY_CODE_TOKEN})`;
  const ONE_STREET_NUMBER = '\\d+(?:[A-Za-z](?![A-Za-z]))?';
  const STREET_NUMBER = `${ONE_STREET_NUMBER}(?:-${ONE_STREET_NUMBER})?`;
  const RANGE_WORD_BETWEEN = `${DR_READER.GROUP_SPACE_CLASS}{1,3}${DR_NUMBERS_IN_TEXT.RANGE_WORD}${DR_READER.GROUP_SPACE_CLASS}{1,3}`;
  const UNIT_DESIGNATOR_PATTERN = `(?:(?<![A-Za-z])(?:${anyCaseAlternation(UNIT_DESIGNATOR_WORDS)})\\.?${HORIZONTAL_SPACE}\\d+[A-Za-z]?(?![A-Za-z0-9])|#${OPTIONAL_HORIZONTAL_SPACE}\\d+[A-Za-z]?(?![A-Za-z0-9]))`;
  const UNIT_DESIGNATOR_SEPARATOR = `(?:${OPTIONAL_HORIZONTAL_SPACE},${OPTIONAL_HORIZONTAL_SPACE}|${OPTIONAL_HORIZONTAL_SPACE},?${OPTIONAL_HORIZONTAL_SPACE}\\r?\\n${OPTIONAL_HORIZONTAL_SPACE}|${HORIZONTAL_SPACE})`;
  const US_ZIP = '\\d{5}(?:-\\d{4})?(?![0-9])';
  const STATE_ZIP = `(?<![A-Za-z])(?:${STATE_CODES.join('|')})(?![A-Za-z])${HORIZONTAL_SPACE}${US_ZIP}`;
  const POSTAL_ADDRESS_FORM_4 = `${STREET_NUMBER}${HORIZONTAL_SPACE}(?:${POSTAL_WORD}${HORIZONTAL_SPACE}){1,3}${POSTAL_WORD}[.,]?${OPTIONAL_HORIZONTAL_SPACE}\\r?\\n${OPTIONAL_HORIZONTAL_SPACE}\\d{5}(?!\\d)${HORIZONTAL_SPACE}${CAPITALIZED_WORD}${NO_LETTER_OR_DIGIT_AFTER}`;
  const ZIP_AFTER_STREET = `(?<!${CURRENCY_CODE_TOKEN}${CURRENCY_MARK_GAP})${US_ZIP}${NOT_PART_OF_A_LARGER_NUMBER}(?!${MARK_AFTER})`;
  const OPTIONAL_CITY_ZIP = `(?:${CAPITALIZED_WORD},?${HORIZONTAL_SPACE}){0,5}${ZIP_AFTER_STREET}`;
  // One or two letters that end the phrase ("1255 king st w, toronto"). A capture
  // holds other letters in their place, so the pattern names no direction. None
  // follows "Square" or "Sq", because "sq m" is a unit of area.
  const SHORT_DIRECTION = `${HORIZONTAL_SPACE}[A-Za-z]{1,2}${NO_LETTER_OR_DIGIT_AFTER}\\.?`;
  const ENDS_ITS_PHRASE = `(?!${OPTIONAL_HORIZONTAL_SPACE}[\\p{L}\\d])`;
  const ADDRESS_GOES_ON = `(?=${HORIZONTAL_SPACE}(?:${UNIT_DESIGNATOR_PATTERN}|${OPTIONAL_CITY_ZIP}))`;
  const STREET_LINE_END = `${NO_LETTER_OR_DIGIT_AFTER}(?:\\.|(?!\\.))`;
  const streetWordsPattern = (words) => `(?:${words.map(streetWordSource).join('|')})${STREET_LINE_END}`;
  // The second number of a range whose first number stands outside the street
  // line is an amount too ("USD 1250 to 1300 per court").
  const NOT_THE_END_OF_A_RANGE = `(?<!\\d(?:${MARK_AFTER})?${RANGE_WORD_BETWEEN})`;
  const STREET_LINE = `${NOT_THE_END_OF_A_RANGE}${STREET_NUMBER}${HORIZONTAL_SPACE}(?:${POSTAL_WORD}${HORIZONTAL_SPACE}){1,4}(?:${streetWordsPattern(NOT_AREA_WORDS)}(?:${SHORT_DIRECTION})?|${streetWordsPattern(AREA_WORDS)})(?:${ENDS_ITS_PHRASE}|${ADDRESS_GOES_ON})`;
  const CAPITALIZED_STREET_LINE = `${STREET_NUMBER}${HORIZONTAL_SPACE}(?:(?:${NUMBERED_STREET}|${CAPITALIZED_WORD})${HORIZONTAL_SPACE}){1,4}(?=\\p{Lu})(?!${streetWordsPattern(AREA_WORDS)}${HORIZONTAL_SPACE}(?:${anyCaseAlternation(AREA_UNIT_WORDS)})${NO_LETTER_OR_DIGIT_AFTER})${streetWordsPattern(STREET_WORDS)}`;
  const POSTAL_ADDRESS_FORM_1 = `(?:${STREET_LINE}|${CAPITALIZED_STREET_LINE})(?:${UNIT_DESIGNATOR_SEPARATOR}${UNIT_DESIGNATOR_PATTERN})?(?:${UNIT_DESIGNATOR_SEPARATOR}${OPTIONAL_CITY_ZIP})?`;
  const NO_DIGIT_CHAR = '[^\\d]';
  const POSTAL_ADDRESS_BETWEEN = `${NO_DIGIT_CHAR}{0,40}(?:${UNIT_DESIGNATOR_PATTERN})?${NO_DIGIT_CHAR}{0,40}`;
  const POSTAL_CODE_IN_ADDRESS = `(?:${STATE_ZIP}|(?<![A-Za-z0-9])${canadianPostalCode('A-Z')}(?![A-Za-z0-9])|(?<![A-Za-z0-9])${ukPostalCode('A-Z')}(?![A-Za-z0-9]))`;
  const POSTAL_ADDRESS_FORM_3 = `${STREET_NUMBER}${POSTAL_ADDRESS_BETWEEN}${POSTAL_CODE_IN_ADDRESS}`;
  const PO_BOX_PREFIX_PATTERN = `${anyCaseWord('P')}\\.?${anyCaseWord('O')}\\.?`;
  const PO_BOX_PATTERN = `(?<![A-Za-z])${PO_BOX_PREFIX_PATTERN}${HORIZONTAL_SPACE}${anyCaseWord(PO_BOX_WORDS[0])}(?![A-Za-z])${HORIZONTAL_SPACE}\\d+(?![0-9])`;
  const POSTAL_ADDRESS_FORM_2_STATE = `(?<=,)\\s*${STATE_ZIP}`;
  // Tells a street number from an amount, as NOT_THE_END_OF_A_RANGE also does. A
  // mark on either number of a range holds for both ("USD 1250-1300", "1250 to
  // 1300 USD").
  const POSTAL_ADDRESS_START = SPAN_START + '(?<!,)'
    + `(?!${STREET_NUMBER}(?:${RANGE_WORD_BETWEEN}${ONE_STREET_NUMBER})?(?:${MARK_AFTER}|${CURRENCY_MARK_GAP}${CURRENCY_WORD_TOKEN}))`
    + `(?<!(?:${CURRENCY_TOKEN}|${CURRENCY_WORD_TOKEN})${CURRENCY_MARK_GAP}(?:\\d{1,15}-)?)`;
  const POSTAL_ADDRESS_RE = new RegExp(
    `(?:${POSTAL_ADDRESS_START}(?:${POSTAL_ADDRESS_FORM_4}|${POSTAL_ADDRESS_FORM_3}|${POSTAL_ADDRESS_FORM_1})${SPAN_END}` +
    `|${SPAN_START}(?:${PO_BOX_PATTERN}|${POSTAL_ADDRESS_FORM_2_STATE})${SPAN_END})`, 'gu');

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
  // and keeps rounding. The colon takes the whitespace before it, so a run of
  // whitespace after the word has one way to match.
  const ISBN_PREFIX_PATTERN = 'isbn(?:-1[03])?(?:\\s*:)?\\s*';
  const ISBN_10_DIGITS_PATTERN = '\\d(?:[- ]?\\d){8}[- ]?';
  const ISBN_BODY_PATTERN = '97[89](?:[- ]?\\d){10}|' + ISBN_10_DIGITS_PATTERN + '[\\dX]';
  const ISBN_WITHOUT_WORD_RE = fillingRe(`(${ISBN_BODY_PATTERN})`, 'i');

  // --- Postal codes ---
  // Canadian (letter-digit-letter, digit-letter-digit: "M5V 2T6"), UK (one or
  // two letters, a digit, an optional letter or digit, digit, two letters:
  // "SW1A 1AA", "M1 1AE"), and US ZIP+4 (five digits, a dash, four digits:
  // "90210-1234"). A bare five-digit ZIP ("90210") matches none of these and
  // keeps rounding.
  const POSTAL_CODE_PATTERN = [
    canadianPostalCode('A-Za-z'),
    ukPostalCode('A-Za-z'),
    '\\d{5}-\\d{4}',
  ].join('|');

  // --- Leading zero ---
  // A digit run that starts with "0" followed by another digit: "007",
  // "01234", "0012345678". A quantity is not written with a leading zero, and
  // an account number or a US ZIP code in New England ("02134") often is. "0"
  // is not this shape, since no digit follows its zero, and "0.5" and "0.0625"
  // are not, since a decimal mark follows their zero. The run carries no group
  // mark and no decimal mark. A sentence's comma or period after the run ("ID
  // 0000123, late") still ends it. A run that is one group of a larger number
  // ("034" in "1,034" or "1 034 567") is not an identifier either.
  const LEADING_ZERO_PATTERN = `0\\d+${NOT_PART_OF_A_LARGER_NUMBER}`;

  // The {start, end} of every run the pattern that finds a number inside text
  // (numbers-in-text.js) matches, in text order. That pattern is
  // built from the one copy of a number's digit run (DIGIT_RUN_PATTERN), so a
  // group of a space-grouped or comma-grouped number is never read a second way
  // here. A run's span starts after its minus sign, because the sign is not
  // part of a group ("-0123").
  const numberRunSpans = (text) => Array.from(text.matchAll(DR_NUMBERS_IN_TEXT.NUMBER_IN_TEXT_REGEX_GLOBAL), (run) => ({
    start: run.index + (run[0].startsWith('-') ? 1 : 0),
    end: run.index + run[0].length,
  }));

  // The one list of identifier shapes; a new shape is one more entry. Each
  // entry holds the shape's name; span, if any, the pattern for an identifier
  // inside text; fillsOnly, for a form that counts only when it fills the cell,
  // a test of the text and whether the cell's digits span several text pieces;
  // and groupOfNumber, set for a shape whose identifier findIdentifiers drops
  // when it is one group of a longer number run. Phone numbers come before digit
  // groups split by whitespace so "416 555 1234" takes the phone name.
  const IDENTIFIER_SHAPES = [
    { name: 'phone-number', span: spanRe(PHONE_NUMBER_PATTERN) },
    { name: 'grouped-digits', fillsOnly: (text, digitsSpanPieces) => !digitsSpanPieces && GROUPED_DIGITS_RE.test(text) },
    { name: 'address', span: spanRe(ADDRESS_PATTERN, 'i') },
    { name: 'postal-address', span: POSTAL_ADDRESS_RE },
    { name: 'colon-joined-run', span: spanRe(COLON_JOINED_RUN_PATTERN) },
    {
      name: 'isbn',
      span: spanRe(`${ISBN_PREFIX_PATTERN}(?:${ISBN_BODY_PATTERN})`, 'i'),
      fillsOnly: (text) => {
        const match = ISBN_WITHOUT_WORD_RE.exec(text);
        return match !== null && /[- ]/.test(match[1]);
      },
    },
    { name: 'postal-code', span: spanRe(POSTAL_CODE_PATTERN) },
    { name: 'leading-zero', span: spanRe(LEADING_ZERO_PATTERN), groupOfNumber: true },
    // A number written with its base prefix stands for a value a machine
    // reads. Without this shape the zero of the prefix would read as a number
    // of its own.
    { name: 'base-prefix-number', span: spanRe(DR_READER.BASE_PREFIX_NUMBER_PATTERN) },
  ];

  /**
   * Every identifier in text, in list order: its shape's name, its
   * {start, end} in text, in the positions extractNumbersInText reports,
   * whether it fills the cell, and whether it counts inside a cell with words.
   * Identifiers from different shapes may overlap.
   */
  function findIdentifiers(text, digitsSpanPieces = false, shapes = IDENTIFIER_SHAPES) {
    // A text in the group shape, split by whitespace, is a quantity, so no
    // identifier fills it: a ten- or thirteen-digit value written
    // "1 234 567 890" never reads as an ISBN.
    const quantity = GROUPED_DIGITS_QUANTITY_RE.test(text);
    const identifiers = [];
    for (const shape of shapes) {
      // matchAll copies the whole pattern on each call, and exec copies nothing.
      // The loop ends because no span matches an empty text, and its last call
      // sets the shared pattern back to the start for the next cell.
      const matches = [];
      if (shape.span) {
        for (let match = shape.span.exec(text); match; match = shape.span.exec(text)) matches.push(match);
      }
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

  const ADDRESS_AND_POSTAL_ADDRESS_SHAPES = IDENTIFIER_SHAPES.filter((shape) =>
    shape.name === 'address' || shape.name === 'postal-address');

  // The {start, end} of every address and postal address in text, read from
  // those two shapes alone: see classifyCell.
  function getAddressAndPostalAddressRanges(text) {
    return findIdentifiers(text, false, ADDRESS_AND_POSTAL_ADDRESS_SHAPES).map(({ start, end }) => ({ start, end }));
  }

  // The masked ranges of every identifier that counts inside a cell with words.
  function getIdentifierMaskedRanges(text) {
    return findIdentifiers(text).filter((identifier) => identifier.inText).map(({ start, end }) => ({ start, end }));
  }

  return {
    SPAN_START,
    SPAN_END,
    LOCAL_HOST_NAME,
    WEB_ADDRESS_STARTS,
    ISBN_PREFIX_PATTERN,
    ISBN_10_DIGITS_PATTERN,
    POSTAL_ADDRESS_WORDS,
    STATE_CODES,
    PO_BOX_PREFIX_PATTERN,
    matchIdentifierShape,
    getAddressAndPostalAddressRanges,
    getIdentifierMaskedRanges,
  };
})();
