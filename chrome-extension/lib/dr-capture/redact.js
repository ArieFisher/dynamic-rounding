// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the redaction function.
 *
 * redactCapture() builds the capture a submit sends, from the capture state,
 * the submit's request, and the element chain and seed nodes the content
 * script reads from the page. It builds a new object from the redaction
 * shape alone: a field the shape does not list never leaves the content
 * script, and each field holds a value of its kind or null, or, in a record
 * marked omitAbsent, is left out.
 * readSeedNodes() walks a table's markup for the redacted seed.
 * docs/design.md ("Feedback mode") holds the reasons.
 *
 * The redaction shape's shapeVersion goes up by one with every change to a
 * field or a kind; the redaction tests hold the digest of the shape at each
 * version.
 * Its kinds:
 *   "number", "boolean"  a value of that type
 *   "host"               a host name or an IP address, in lower case
 *   "text"               redacted text: { text, length }
 *   "plain"              text that holds no page text, cut to its limit
 *   "remarks"            the remarks as the person typed them, cut to their
 *                        limit
 *   "class"              a class name the extension itself writes or reads
 *   "version"            the extension's version, as the manifest writes it
 *   "settings"           table settings: each option of the settings
 *                        contract (DR_DEFAULTS), kept when its value has the
 *                        type of the option's default; a number option is
 *                        kept only when finite, and a text option only when
 *                        isKeptSettingText() returns true
 *   a name in records    the kind the records object holds under that name
 *   { "words": [...] }   one of the listed words; any other value is "other"
 *   { "list": kind }     a list of values of that kind
 *   { "fields": {...} }  a record of the listed fields, each of its kind
 *   { "fields": {...}, "omitAbsent": true }
 *                        the same record, with each field that has no value
 *                        left out
 * Documents point to this comment.
 */

const DR_REDACTION = (() => {
  'use strict';

  // Layout needs a cell's length, not its whole text, so a long text is cut and
  // its full length stays beside it.
  const REDACTED_TEXT_LIMIT = 80;
  // An estimate: a capture of mostly Latin text stays under one megabyte once
  // encoded as Base64. A character outside ASCII takes up to three bytes, so a
  // capture of symbols and digits from other scripts can reach about two
  // megabytes.
  const CAPTURE_CHAR_CAP = 500000;
  // An estimate: a table of 2,000 elements shows its shape. Past the cap the
  // capture holds no seed. The character cap can drop a seed sooner.
  const REDACTED_SEED_ELEMENT_CAP = 2000;
  // An estimate: two text pieces for each element at the element cap. The cap
  // stops a walk over an element that holds a very long run of text pieces,
  // which the element cap does not count.
  const REDACTED_SEED_TEXT_CAP = 4000;

  // The log buffer cuts a row's text and stack trace at this length.
  const REDACTED_PLAIN_LIMIT = DR_LOG.TEXT_LIMIT;
  const REDACTED_REMARKS_LIMIT = 2000;
  // A text option other than the range expression holds one word from a sidebar
  // list, such as a granularity. An estimate: no such word runs past 20 letters.
  const REDACTED_SETTING_WORD_PATTERN = /^[a-z]{1,20}$/;
  // Past the characters a redacted text keeps, enough characters to read the
  // longest kept word that starts inside them ("September." and the letter
  // after it). A base prefix's letter is the exception: its number can run
  // past the margin, so the letter stays when the part read is a number of its
  // base.
  const REDACTED_TEXT_MARGIN = 12;
  // The Unicode ranges of squared letters and words and of regional-indicator
  // letters, which hold symbols, not letters. NFKC normalization turns only
  // some of them into letters.
  const REDACTED_LETTER_SYMBOL_PATTERN = /[\u{1F130}-\u{1F1AD}\u{1F1E6}-\u{1F1FF}]/u;
  // A combining mark after a letter, or any one character. The mark counts as
  // part of the letter for the pattern that finds a number inside text, so
  // every such mark becomes the same one: as "#", it would let digits after it
  // round.
  const LETTER_MARK_OR_CHAR_REGEX = new RegExp('(?<=' + DR_NUMBERS_IN_TEXT.LETTER_PATTERN + ')(\\p{M})|.', 'gsu');
  const REDACTED_LETTER_MARK = '\u0301';
  // An estimate: a range's number carries a space, a currency sign or currency
  // code, and a bracket before its range word, and seldom a mark more. Past the
  // limit the range word is redacted like any other word. A mark can match in
  // more than one way ("XCG" is a currency sign and a currency code), so a
  // repeat with no limit tries every combination over a long run of marks.
  const RANGE_MARK_LIMIT = 6;
  const REDACTED_VERSION_PATTERN = /^\d+(?:\.\d+){0,3}$/;

  // The longest host name DNS allows.
  const REDACTED_HOST_LIMIT = 253;
  const REDACTED_HOST_PATTERN = /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/;

  const REDACTION_SHAPE = {
    "shapeVersion": 10,
    "records": {
      "box": { "fields": {
        "top": "number", "left": "number", "width": "number", "height": "number"
      } },
      "cell": { "fields": {
        "row": "number",
        "col": "number",
        "role": { "words": ["th", "td"] },
        "text": "text",
        "original": "text",
        "wearsMarker": "boolean"
      } },
      "logRow": { "fields": {
        "at": "plain",
        "level": { "words": ["debug", "info", "warn", "error"] },
        "text": "plain",
        "stack": "plain"
      } },
      "clipBox": { "fields": {
        "overflowX": { "words": ["visible", "hidden", "clip", "scroll", "auto"] },
        "overflowY": { "words": ["visible", "hidden", "clip", "scroll", "auto"] },
        "position": { "words": ["static", "relative", "absolute", "fixed", "sticky"] },
        "transformed": "boolean",
        "box": "box"
      } },
      "placement": { "fields": {
        "shown": "boolean",
        "hiddenReason": { "words": ["zero-size", "hidden-style", "clipped"] },
        "spot": { "fields": { "x": "number", "y": "number" } },
        "lastSpot": { "fields": { "x": "number", "y": "number" } },
        "drawnBox": "box",
        "tableBox": "box",
        "chain": { "list": "clipBox" },
        "chainCut": "boolean"
      } },
      "metrics": { "fields": {
        "roundingError": "number",
        "distinctValues": { "fields": { "original": "number", "simplified": "number" } },
        "significantDigits": { "fields": { "original": "number", "simplified": "number" } }
      } },
      "tag": { "words": [
        "table", "caption", "colgroup", "col", "thead", "tbody", "tfoot", "tr", "th", "td",
        "div", "span", "section", "article", "main", "aside", "nav", "header", "footer",
        "ul", "ol", "li", "dl", "dt", "dd", "p", "a", "button", "form", "label", "input",
        "select", "textarea", "img", "svg", "canvas", "iframe", "h1", "h2", "h3", "h4",
        "h5", "h6", "pre", "code", "strong", "em", "b", "i", "small", "sup", "sub",
        "details", "summary", "figure", "figcaption", "dialog", "slot"
      ] },
      "role": { "words": [
        "grid", "treegrid", "table", "rowgroup", "row", "cell", "gridcell", "columnheader",
        "rowheader", "presentation", "none", "list", "listitem", "region", "main",
        "navigation", "complementary", "article", "dialog", "group", "button", "link",
        "tabpanel", "document", "application"
      ] },
      "element": { "fields": {
        "tag": "tag",
        "role": "role",
        "childCount": "number",
        "display": { "words": [
          "block", "inline", "inline-block", "flow-root", "flex", "inline-flex", "grid",
          "inline-grid", "table", "inline-table", "table-row", "table-cell",
          "table-row-group", "table-header-group", "table-footer-group", "table-column",
          "table-column-group", "table-caption", "list-item", "contents", "none"
        ] },
        "box": "box"
      } },
      "seedNode": { "fields": {
        "parent": "number",
        "tag": "tag",
        "role": "role",
        "colspan": "number",
        "rowspan": "number",
        "ariaColspan": "number",
        "ariaRowspan": "number",
        "scope": { "words": ["row", "col", "rowgroup", "colgroup"] },
        "ariaHidden": "boolean",
        "hidden": "boolean",
        "classes": { "list": "class" },
        "text": "text"
      }, "omitAbsent": true }
    },
    "capture": { "fields": {
      "shapeVersion": "number",
      "version": "version",
      "page": { "fields": {
        "host": "host",
        "viewport": { "fields": {
          "width": "number", "height": "number", "scrollX": "number", "scrollY": "number"
        } }
      } },
      "subject": { "fields": {
        "kind": { "words": ["native", "grid", "delimited"] },
        "settings": "settings",
        "maxMagnitude": "number",
        "metricsRecord": "metrics",
        "rowCount": "number",
        "columnCount": "number",
        "cells": { "list": "cell" },
        "cellsCut": { "words": ["cell-cap", "char-cap"] },
        "placement": "placement"
      } },
      "trigger": { "words": ["menu", "sidebar", "spot-mismatch", "covered", "hidden-on-visible-spot", "left-behind"] },
      "mark": { "words": ["looks-right", "not-sure", "looks-wrong"] },
      "remarks": "remarks",
      "screenshot": { "fields": {
        "taken": "boolean", "format": { "words": ["jpeg"] }, "chars": "number"
      } },
      "seed": { "list": "seedNode" },
      "seedCut": { "words": ["element-cap", "text-cap", "char-cap"] },
      "elementChain": { "list": "element" },
      "elementChainCut": "boolean",
      "errorState": { "fields": {
        "hasError": "boolean", "count": "number", "rows": { "list": "logRow" }
      } },
      "log": { "fields": {
        "rows": { "list": "logRow" }, "dropped": "number", "limit": "number"
      } }
    } }
  };

  // The words the classification ladder reads, from the number library's own
  // lists: one pattern for the words the library reads in any case (the month
  // names, the "ISBN" word, "localhost", the street words, six of
  // which count only with a capital letter, the unit of area words, the unit
  // designator words, the PO box words, and the starts of a web address), and one
  // for the rest (including US state codes in capitals). Four single letters have
  // no list, so each stays only in one shape. Three stay in the shape the ladder reads
  // them in: an exponent's "E" between a number's digits, which the number
  // reader's conversion reads; an ISO date-time's "Z" after a clock time
  // (ISO_DATE_TIME_RE in the date file); and an ISBN-10's check letter after
  // nine digits (ISBN_BODY_PATTERN in the identifier file). The quarter's "Q"
  // stays before its digit, in either case, the shape the date rounding writes
  // at quarter granularity (roundDate in the date file). An ISO date-time's "T"
  // stays as a magnitude suffix. The redaction tests' group "the ladder reads a redacted
  // text as it reads the original" checks this list against the ladder.
  //
  // Built on the first call. The build takes about a millisecond, which a page
  // with no submit never spends.
  let keptWordPatterns = null;
  function keptWords() {
    if (keptWordPatterns) return keptWordPatterns;
    const letterSigns = DR_READER.CURRENCY_SIGNS.filter((sign) => /\p{L}/u.test(sign)).map(DR_READER.escapeRegexSource);
    const wholeWord = (source) => '(?<!\\p{L})(?:' + source + ')(?!\\p{L})';
    // A suffix right after a digit, with one space character at most between
    // them: Chrome writes a narrow no-break space before an AM/PM ("1:46 AM").
    // An AM/PM goes here too, so the word "am" in a sentence stays redacted.
    const suffixes = [
      DR_NUMBERS_IN_TEXT.MAGNITUDE_SUFFIX_ALTERNATION,
      DR_NUMBERS_IN_TEXT.anyCaseSource(DR_DATES.ORDINAL_SUFFIXES),
      DR_DATES.MERIDIEM_WORD,
    ];
    const decimalMark = DR_READER.escapeRegexSource(DR_READER.numberFormat().decimal);
    // The marks between a range's number and its range word: the format marks,
    // a currency code, and the sign or bracket characters of that side.
    const rangeMarks = (signs) => '(?:' + DR_READER.FORMAT_MARK_ALTERNATION + '|' +
      DR_NUMBERS_IN_TEXT.CURRENCY_CODE_TOKEN + '|' + signs + '){0,' + RANGE_MARK_LIMIT + '}';
    const anyCaseWords = [
      DR_DATES.MONTH_NAME_PATTERN, DR_IDENTIFIERS.ISBN_PREFIX_PATTERN, DR_IDENTIFIERS.LOCAL_HOST_NAME,
      ...DR_IDENTIFIERS.STREET_WORDS.concat(DR_IDENTIFIERS.AREA_UNIT_WORDS, DR_IDENTIFIERS.UNIT_DESIGNATOR_WORDS,
        DR_IDENTIFIERS.PO_BOX_WORDS).map(DR_READER.escapeRegexSource),
      DR_IDENTIFIERS.PO_BOX_PREFIX_PATTERN,
    ];
    keptWordPatterns = [
      new RegExp(wholeWord(anyCaseWords.join('|')) +
        '|(?<!\\p{L})(?:' + DR_IDENTIFIERS.WEB_ADDRESS_STARTS.join('|') + ')', 'giu'),
      new RegExp(wholeWord([DR_DATES.ERA_MARKER].concat(DR_READER.CURRENCY_CODES, letterSigns, DR_IDENTIFIERS.STATE_CODES).join('|')) +
        '|' + DR_NUMBERS_IN_TEXT.CURRENCY_WORD_PATTERN + '(?![\\p{L}\\p{M}])' +
        // After a digit and any decimal mark, before the exponent's sign, if
        // any, and digits.
        '|(?<=\\p{Nd}' + decimalMark + '?)[eE](?=(?:[+-]|' + DR_READER.DASH_CLASS + ')?\\p{Nd})' +
        // After a clock time and its fraction of a second.
        '|(?<=:\\d{2}(?:' + DR_DATES.ISO_FRACTION_SOURCE + ')?)Z(?!\\p{L})' +
        '|(?<=' + DR_IDENTIFIERS.ISBN_10_DIGITS_PATTERN + ')[xX](?!\\p{L})' +
        // The letter of a base prefix, in a number of that base ("0x1E5"). A
        // redacted hex letter is "A" or "a", which is a hex digit too.
        DR_READER.BASE_PREFIX_FORMS.map(([letter, digits]) =>
          '|(?<=' + DR_IDENTIFIERS.SPAN_START + '0)' + letter + '(?=' + digits + DR_IDENTIFIERS.SPAN_END + ')').join('') +
        // The range word between two numbers, each with the marks and the
        // currency sign or currency code it carries ("$12m to 18m",
        // "(12) to (18)%", "12 USD to 18").
        '|(?<=\\p{Nd}' + DR_NUMBERS_IN_TEXT.MAGNITUDE_SUFFIX_AFTER_DIGITS +
          rangeMarks(DR_NUMBERS_IN_TEXT.TRAIL_SIGN_ALTERNATION) + '\\s)' + DR_NUMBERS_IN_TEXT.RANGE_WORD +
          '(?=\\s' + rangeMarks(DR_NUMBERS_IN_TEXT.LEAD_SIGN_ALTERNATION) + '\\p{Nd})' +
        '|(?<=\\p{Nd}\\p{Zs}?)(?:' + suffixes.join('|') + ')(?!\\p{L})' +
        '|(?<!\\p{L})[Qq](?=[1-4](?!\\p{Nd}))', 'gu'),
    ];
    return keptWordPatterns;
  }

  // The character a redacted text holds in place of ch: ch itself for a
  // character that stays as written. A symbol whose NFKC form holds a letter (a
  // circled or parenthesized letter, "™"), or a squared or regional-indicator
  // letter, reads as a letter.
  function redactedChar(ch) {
    // Characters that can carry text a reader does not see or that an LLM
    // reads as words: combining marks after no letter, invisible format
    // characters (the tag characters among them), private-use, unassigned, and
    // lone surrogate code points, and Braille patterns.
    if (/[\p{M}\p{Cf}\p{Co}\p{Cn}\p{Cs}\u{2800}-\u{28FF}]/u.test(ch)) return '#';
    const plain = ch.normalize('NFKC');
    if (/[\p{Lu}\p{Lt}]/u.test(plain) || REDACTED_LETTER_SYMBOL_PATTERN.test(ch)) return 'A';
    return /\p{L}/u.test(plain) ? 'a' : ch;
  }

  // docs/vocabulary.md, "redacted text", holds the rule. A character is one
  // code point, so a letter outside the basic plane counts once. Only the head
  // of a long text is read; the rest is counted. A code point takes at most two
  // UTF-16 code units, so twice the head's length in code units holds the head.
  function redactedText(text) {
    if (typeof text !== 'string') return null;
    const headLength = REDACTED_TEXT_LIMIT + REDACTED_TEXT_MARGIN;
    const head = Array.from(text.slice(0, 2 * headLength)).slice(0, headLength).join('');
    const kept = new Set();
    for (const pattern of keptWords()) {
      for (const match of head.matchAll(pattern)) {
        for (let i = match.index; i < match.index + match[0].length; i++) kept.add(i);
      }
    }
    const redacted = head.replace(LETTER_MARK_OR_CHAR_REGEX, (ch, letterMark, at) => {
      if (kept.has(at)) return ch;
      return letterMark ? REDACTED_LETTER_MARK : redactedChar(ch);
    });
    let length = 0;
    for (const _ of text) length++;
    return { text: Array.from(redacted).slice(0, REDACTED_TEXT_LIMIT).join(''), length };
  }

  // The text options a capture keeps: the range expression when it parses, and
  // any other text option when it is one word. A range expression is text that
  // holds no page text, so it takes the plain kind's limit. A longer one is null,
  // not cut, since a cut expression can parse as another range.
  function isKeptSettingText(name, value) {
    if (name === 'rangeExpr') return value.length <= REDACTED_PLAIN_LIMIT && !DR_SETTINGS.parseRangeExpr(value).error;
    return REDACTED_SETTING_WORD_PATTERN.test(value);
  }

  function redactedSettings(settings) {
    if (typeof settings !== 'object' || Array.isArray(settings)) return null;
    const record = {};
    for (const name of Object.keys(DR_DEFAULTS)) {
      const value = settings[name];
      const kept = typeof value === typeof DR_DEFAULTS[name] &&
        (typeof value !== 'number' || Number.isFinite(value)) &&
        (typeof value !== 'string' || isKeptSettingText(name, value));
      record[name] = kept ? value : null;
    }
    return record;
  }

  function redactByShape(kind, value) {
    if (value === null || value === undefined) return null;
    const isText = typeof value === 'string';
    switch (kind) {
      case 'number': return Number.isFinite(value) ? value : null;
      case 'boolean': return typeof value === 'boolean' ? value : null;
      case 'host':
        return isText && value.length <= REDACTED_HOST_LIMIT && REDACTED_HOST_PATTERN.test(value) ? value : null;
      case 'text': return redactedText(value);
      case 'plain': return isText ? value.slice(0, REDACTED_PLAIN_LIMIT) : null;
      case 'remarks': return isText ? value.slice(0, REDACTED_REMARKS_LIMIT) : null;
      case 'version': return isText && REDACTED_VERSION_PATTERN.test(value) ? value : null;
      case 'settings': return redactedSettings(value);
      case 'class': return REDACTED_SEED_CLASSES.has(value) ? value : null;
    }
    if (Object.hasOwn(REDACTION_SHAPE.records, kind)) {
      return redactByShape(REDACTION_SHAPE.records[kind], value);
    }
    if (kind.words) return kind.words.includes(value) ? value : 'other';
    if (kind.list) {
      return Array.isArray(value) ? value.map((item) => redactByShape(kind.list, item)) : null;
    }
    if (kind.fields) {
      if (typeof value !== 'object' || Array.isArray(value)) return null;
      const record = {};
      for (const name of Object.keys(kind.fields)) {
        const field = redactByShape(kind.fields[name], value[name]);
        if (field !== null || !kind.omitAbsent) record[name] = field;
      }
      return record;
    }
    // A kind the redaction function cannot read is a fault in the redaction
    // shape, so no capture goes out rather than one without that field.
    throw new Error('redaction shape: unknown kind ' + JSON.stringify(kind));
  }

  // The classes a seed keeps: the extension's own marker class, and the vendor
  // grid classes that the detection settings list in their selectors. Any other
  // class is a name the page chose, so it never leaves. docs/design.md
  // ("Feedback mode") holds the reason.
  const REDACTED_SEED_CLASSES = new Set(DR_DETECTION_SETTINGS.vendorProfiles
    .flatMap((profile) => profile.scrollContainerSelectors.concat(profile.pinnedPaneSelectors))
    .flatMap((selector) => selector.match(/\.[A-Za-z0-9_-]+/g) || [])
    .map((withDot) => withDot.slice(1))
    .concat(DR_CELLS.SIMPLIFIED_CLASS));

  // min and max are the HTML limits for the span. A value outside them reads as
  // null, so a page cannot write a long run of digits into a span.
  function seedSpan(value, min, max) {
    const number = parseInt(value, 10);
    return number >= min && number <= max ? number : null;
  }

  // Reads root and the markup under it as a list of nodes in document order,
  // each with the index of its parent: the elements and text pieces alone, so a
  // comment never enters the list. The walk reads each span as a number within
  // the HTML limits, aria-hidden and hidden as booleans, and only the classes a
  // seed keeps. The tag, role, scope, and text can hold the page's own words
  // until redactCapture reduces them to listed words and redacted text.
  // Returns { nodes: null, cut } past either cap.
  function readSeedNodes(root) {
    const spanLimits = DR_ADAPTERS.SPAN_LIMITS;
    const nodes = [];
    let elements = 0;
    let texts = 0;
    const stack = [[root, null]];
    while (stack.length) {
      const [node, parent] = stack.pop();
      if (node.nodeType === 3) {
        if (++texts > REDACTED_SEED_TEXT_CAP) return { nodes: null, cut: 'text-cap' };
        nodes.push({ parent, tag: null, text: node.nodeValue });
        continue;
      }
      if (node.nodeType !== 1) continue;
      if (++elements > REDACTED_SEED_ELEMENT_CAP) return { nodes: null, cut: 'element-cap' };
      const attr = (name) => node.getAttribute(name);
      const className = typeof node.className === 'string' ? node.className : '';
      nodes.push({
        parent,
        tag: String(node.tagName).toLowerCase(),
        role: attr('role'),
        colspan: seedSpan(attr('colspan'), 1, spanLimits.colSpan),
        rowspan: seedSpan(attr('rowspan'), 0, spanLimits.rowSpan),
        ariaColspan: seedSpan(attr('aria-colspan'), 1, spanLimits.colSpan),
        ariaRowspan: seedSpan(attr('aria-rowspan'), 0, spanLimits.rowSpan),
        scope: attr('scope'),
        ariaHidden: attr('aria-hidden') === 'true',
        hidden: attr('hidden') !== null,
        classes: className.split(/\s+/).filter((name) => REDACTED_SEED_CLASSES.has(name)),
      });
      const self = nodes.length - 1;
      // Past the two caps together, a stack of elements and text pieces reaches a
      // cap on a later pop, so the walk needs no more children. A comment counts
      // against neither cap, so an element with comments among that many children
      // can lose its last children with no cap reached.
      const children = node.childNodes;
      for (let i = Math.min(children.length, REDACTED_SEED_ELEMENT_CAP + REDACTED_SEED_TEXT_CAP + 1) - 1; i >= 0; i--) {
        stack.push([children[i], self]);
      }
    }
    return { nodes, cut: null };
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname;
    } catch (e) {
      return null;
    }
  }

  function redactCapture(captureState, {
    trigger, version, mark, remarks, screenshot, elementChain, elementChainCut, seed,
  }) {
    const { page } = captureState;
    const redacted = redactByShape(REDACTION_SHAPE.capture, {
      shapeVersion: REDACTION_SHAPE.shapeVersion,
      version,
      page: { host: hostOf(page.url), viewport: page.viewport },
      subject: captureState.subject,
      trigger,
      mark,
      remarks,
      screenshot,
      seed: seed?.nodes,
      seedCut: seed?.cut,
      elementChain,
      elementChainCut,
      errorState: captureState.errorState,
      log: captureState.log,
    });
    // The placement record's chain and the element chain stop at the clip walk's
    // cap, and the error state and the log buffer each stop at their row limit,
    // so the seed and the cells are the parts of a capture that can pass the
    // character cap.
    const overCap = () => JSON.stringify(redacted).length > CAPTURE_CHAR_CAP;
    if (redacted.seed && overCap()) {
      redacted.seed = null;
      redacted.seedCut = 'char-cap';
    }
    if (redacted.subject && overCap()) {
      redacted.subject.cells = null;
      redacted.subject.cellsCut = 'char-cap';
    }
    return redacted;
  }

  return {
    redactCapture,
    readSeedNodes,

    // Only the tests read these names.
    REDACTED_TEXT_LIMIT,
    CAPTURE_CHAR_CAP,
    REDACTED_SEED_ELEMENT_CAP,
    REDACTED_SEED_TEXT_CAP,
    REDACTED_PLAIN_LIMIT,
    REDACTION_SHAPE,
    redactedText,
    redactByShape,
  };
})();
