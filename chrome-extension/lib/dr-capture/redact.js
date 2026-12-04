// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * DynamicRounding lib/dr-capture package: the redacted capture.
 *
 * redactCapture() builds the redacted capture a submit sends, from the
 * capture state that the content script's state pull answer holds. It builds
 * a new object from the redaction shape alone: a field the shape does not
 * list never leaves the content script, and each field holds a value of its
 * kind or null. docs/design.md ("Feedback mode") holds the reasons.
 *
 * The redaction shape is JSON between the two marker comments below, so a
 * script outside the extension parses it without running extension code.
 * Its shapeVersion goes up by one with every change to a field or a kind; the
 * redaction tests hold the digest of the shape at each version.
 * Its kinds:
 *   "number", "boolean"  a value of that type
 *   "host"               a host name or an IP address, in lower case
 *   "text"               redacted text: { text, length }
 *   "plain"              text that holds no page text, cut to its limit
 *   "class"              a class name the extension itself writes or reads
 *   "version"            the extension's version, as the manifest writes it
 *   "settings"           table settings: each option of the settings
 *                        contract (DR_DEFAULTS), kept when its value has the
 *                        type of the option's default; a text option is kept
 *                        only in the characters a range expression uses
 *   a name in records    the kind the records object holds under that name
 *   { "words": [...] }   one of the listed words; any other value is "other"
 *   { "list": kind }     a list of values of that kind
 *   { "fields": {...} }  a record of the listed fields, each of its kind
 * Every field holds null for an absence.
 */

// Layout needs a cell's length, not a paragraph.
const REDACTED_TEXT_LIMIT = 80;
// An estimate: enough cells to show a table's shape. The row and column counts
// hold the table's full size.
const REDACTED_CELL_CAP = 2000;
// An estimate: one upload stays under one megabyte once encoded.
const REDACTED_CAPTURE_CHAR_CAP = 500000;
// An estimate: a table of 2,000 elements shows its shape, and the walk stops
// there on a page that holds more. The character cap can drop a seed sooner.
const REDACTED_SEED_ELEMENT_CAP = 2000;
// An estimate: two text pieces for each element at the element cap. The cap
// stops a walk over an element that holds a very long run of text pieces,
// which the element cap does not count.
const REDACTED_SEED_TEXT_CAP = 4000;

// The log buffer cuts a row's text and stack trace at this length, and a
// person's remarks are cut at it too.
const REDACTED_PLAIN_LIMIT = 2000;
// A range expression's characters: column letters, row digits, and the
// marks between ranges. The granularity words pass too. An estimate: a
// range expression of 100 characters lists many ranges.
const REDACTED_SETTING_TEXT_PATTERN = /^[A-Za-z0-9:,;{} ]{0,100}$/;
const REDACTED_VERSION_PATTERN = /^\d+(?:\.\d+){0,3}$/;

// The longest host name DNS allows.
const REDACTED_HOST_LIMIT = 253;
const REDACTED_HOST_PATTERN = /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/;

const REDACTION_SHAPE = /* redaction-shape:begin */ {
  "shapeVersion": 5,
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
    } }
  },
  "capture": { "fields": {
    "shapeVersion": "number",
    "captureFormat": "number",
    "version": "version",
    "page": { "fields": {
      "host": "host",
      "viewport": { "fields": {
        "width": "number", "height": "number", "scrollX": "number", "scrollY": "number"
      } }
    } },
    "subject": { "fields": {
      "kind": { "words": ["native", "grid"] },
      "settings": "settings",
      "maxMagnitude": "number",
      "rowCount": "number",
      "columnCount": "number",
      "cells": { "list": "cell" },
      "cellsCut": { "words": ["cell-cap", "char-cap"] },
      "placement": "placement"
    } },
    "trigger": { "words": ["menu", "spot-mismatch", "covered", "hidden-on-visible-spot", "left-behind"] },
    "seed": { "list": "seedNode" },
    "seedCut": { "words": ["element-cap", "text-cap", "char-cap"] },
    "elementChain": { "list": "element" },
    "elementChainCut": "boolean",
    "errorState": { "fields": {
      "hasError": "boolean", "count": "number", "rows": { "list": "logRow" }
    } }
  } }
} /* redaction-shape:end */;

// Each letter of a word matches either case.
function anyCaseSource(word) {
  return word.replace(/[A-Za-z]/g, (ch) => '[' + ch.toLowerCase() + ch.toUpperCase() + ']');
}

// The words the classification ladder reads, from the number library's own
// lists. Built on the first call, because the sidebar loads this file without
// the number library's date and in-text files.
let keptWordPattern = null;
function keptWords() {
  if (keptWordPattern) return keptWordPattern;
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const letterSigns = CURRENCY_SIGNS.filter((sign) => /\p{L}/u.test(sign)).map(escape);
  // A whole word, with no letter on either side.
  const words = [MONTH_NAME_PATTERN.replace(/[a-z]+/g, anyCaseSource), ERA_MARKER]
    .concat(CURRENCY_CODES, letterSigns);
  // A suffix right after a digit, with one space at most between them. An
  // AM/PM goes here too, so the word "am" in a sentence stays redacted.
  const suffixes = [MAGNITUDE_SUFFIX_ALTERNATION, anyCaseSource(ORDINAL_SUFFIXES),
    MERIDIEM_SOURCE.replace('\\s*', '')];
  keptWordPattern = new RegExp(
    '(?<!\\p{L})(?:' + words.join('|') + ')(?!\\p{L})' +
    '|(?<=\\p{Nd} ?)(?:' + suffixes.join('|') + ')(?!\\p{L})' +
    // The quarter's "Q" before its digit.
    '|(?<!\\p{L})[Qq](?=[1-4](?!\\p{Nd}))', 'gu');
  return keptWordPattern;
}

// docs/vocabulary.md, "redacted text", holds the rule. A character is one
// code point, so a letter outside the basic plane counts once.
function redactedText(text) {
  if (typeof text !== 'string') return null;
  const kept = new Set();
  for (const match of text.matchAll(keptWords())) {
    for (let i = match.index; i < match.index + match[0].length; i++) kept.add(i);
  }
  const chars = [];
  let at = 0;
  for (const ch of text) {
    if (kept.has(at) || !/[\p{L}\p{M}]/u.test(ch)) chars.push(ch);
    else if (/[\p{Lu}\p{Lt}]/u.test(ch)) chars.push('A');
    else if (/\p{L}/u.test(ch)) chars.push('a');
    else chars.push('#');
    at += ch.length;
  }
  return { text: chars.slice(0, REDACTED_TEXT_LIMIT).join(''), length: chars.length };
}

// docs/design.md ("Feedback mode") holds the reason the settings are kept.
function redactedSettings(settings) {
  if (typeof settings !== 'object' || Array.isArray(settings)) return null;
  const record = {};
  for (const name of Object.keys(DR_DEFAULTS)) {
    const value = settings[name];
    const kept = typeof value === typeof DR_DEFAULTS[name] &&
      (typeof value !== 'number' || Number.isFinite(value)) &&
      (typeof value !== 'string' || REDACTED_SETTING_TEXT_PATTERN.test(value));
    record[name] = kept ? value : null;
  }
  return record;
}

function redactByShape(kind, value) {
  if (value === null || value === undefined) return null;
  switch (kind) {
    case 'number': return Number.isFinite(value) ? value : null;
    case 'boolean': return typeof value === 'boolean' ? value : null;
    case 'host':
      return typeof value === 'string' && value.length <= REDACTED_HOST_LIMIT &&
        REDACTED_HOST_PATTERN.test(value) ? value : null;
    case 'text': return redactedText(value);
    case 'plain': return typeof value === 'string' ? value.slice(0, REDACTED_PLAIN_LIMIT) : null;
    case 'version': return typeof value === 'string' && REDACTED_VERSION_PATTERN.test(value) ? value : null;
    case 'settings': return redactedSettings(value);
    case 'class': return typeof value === 'string' && isRedactedSeedClass(value) ? value : null;
  }
  if (typeof kind === 'string' && Object.prototype.hasOwnProperty.call(REDACTION_SHAPE.records, kind)) {
    return redactByShape(REDACTION_SHAPE.records[kind], value);
  }
  if (kind && Array.isArray(kind.words)) return kind.words.includes(value) ? value : 'other';
  if (kind && kind.list) {
    return Array.isArray(value) ? value.map((item) => redactByShape(kind.list, item)) : null;
  }
  if (kind && kind.fields) {
    if (typeof value !== 'object' || Array.isArray(value)) return null;
    const record = {};
    for (const name of Object.keys(kind.fields)) record[name] = redactByShape(kind.fields[name], value[name]);
    return record;
  }
  // A kind the redaction function cannot read is a fault in the redaction
  // shape. The function throws, so no redacted capture goes out without that
  // field.
  throw new Error('redaction shape: unknown kind ' + JSON.stringify(kind));
}

// The classes a seed keeps: the extension's own marker class, and the vendor
// grid classes that the detection settings list in their selectors. Any other
// class is a name the page chose, so it never leaves. docs/design.md
// ("Feedback mode") holds the reason.
function isRedactedSeedClass(name) {
  const vendorClasses = DR_DETECTION_SETTINGS.vendorProfiles
    .flatMap((profile) => (profile.scrollContainerSelectors || []).concat(profile.pinnedPaneSelectors || []))
    .flatMap((selector) => selector.match(/\.[A-Za-z0-9_-]+/g) || [])
    .map((withDot) => withDot.slice(1));
  return name === SIMPLIFIED_CLASS || vendorClasses.includes(name);
}

// The HTML standard's own limits for a span (1 to 1000 columns, 0 to 65534
// rows). A value outside them reads as null, so a page cannot write digits of
// its choosing into a span.
function seedSpan(value, min, max) {
  const number = parseInt(value, 10);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

// Reads the markup under root as a list of nodes in document order, each with
// the index of its parent: the elements and text pieces alone, so a comment
// never enters the list. It copies attribute values the redaction shape then
// reduces to numbers, words, and booleans; redactCapture is the one caller
// that sends the list out. Returns { nodes: null, cut } past either cap.
function readSeedNodes(root) {
  const nodes = [];
  let elements = 0;
  let texts = 0;
  const stack = [[root, null]];
  while (stack.length) {
    const [el, parent] = stack.pop();
    const attr = (name) => (el.getAttribute ? el.getAttribute(name) : null);
    if (el.nodeType === 3) {
      if (++texts > REDACTED_SEED_TEXT_CAP) return { nodes: null, cut: 'text-cap' };
      nodes.push({ parent, tag: null, text: el.nodeValue });
      continue;
    }
    if (el.nodeType !== 1) continue;
    if (++elements > REDACTED_SEED_ELEMENT_CAP) return { nodes: null, cut: 'element-cap' };
    const className = typeof el.className === 'string' ? el.className : '';
    nodes.push({
      parent,
      tag: String(el.tagName).toLowerCase(),
      role: attr('role'),
      colspan: seedSpan(attr('colspan'), 1, 1000),
      rowspan: seedSpan(attr('rowspan'), 0, 65534),
      ariaColspan: seedSpan(attr('aria-colspan'), 1, 1000),
      ariaRowspan: seedSpan(attr('aria-rowspan'), 0, 65534),
      scope: attr('scope'),
      ariaHidden: attr('aria-hidden') === 'true',
      hidden: attr('hidden') !== null && attr('hidden') !== undefined,
      classes: className.split(/\s+/).filter((name) => name && isRedactedSeedClass(name)),
    });
    const self = nodes.length - 1;
    // The caps count a node when it is read, so a stack that holds more than
    // the two caps together means a cap fires on a later pop.
    const children = el.childNodes || [];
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

function redactCapture(captureState, { subjectIndex, trigger, version, elementChain, elementChainCut, seed }) {
  const table = typeof subjectIndex === 'number' ? captureState.tables[subjectIndex] || null : null;
  const cells = table && Array.isArray(table.cells) ? table.cells : null;
  const subject = table && Object.assign({}, table, {
    cells: cells && cells.slice(0, REDACTED_CELL_CAP),
    cellsCut: cells && cells.length > REDACTED_CELL_CAP ? 'cell-cap' : null,
  });
  const page = captureState.page || {};
  const redacted = redactByShape(REDACTION_SHAPE.capture, {
    shapeVersion: REDACTION_SHAPE.shapeVersion,
    captureFormat: captureState.captureFormat,
    version,
    page: { host: hostOf(page.url), viewport: page.viewport },
    subject,
    trigger,
    seed: seed ? seed.nodes : null,
    seedCut: seed ? seed.cut : null,
    elementChain,
    elementChainCut,
    errorState: captureState.errorState,
  });
  // The placement record's chain and the element chain stop at the clip walk's
  // cap, so the seed and the cells are the parts of a redacted capture that
  // can pass the character cap. The seed drops first: the cells show the
  // table's shape in less room.
  const overCap = () => JSON.stringify(redacted).length > REDACTED_CAPTURE_CHAR_CAP;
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
