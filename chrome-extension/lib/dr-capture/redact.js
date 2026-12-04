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
 *   "class"              a class name the extension itself writes or reads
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

// The longest host name DNS allows.
const REDACTED_HOST_LIMIT = 253;
const REDACTED_HOST_PATTERN = /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/;

const REDACTED_TEXT_KEPT = new Set(['.', ',', '-', '+', '(', ')', '%', '/', ':', '$', ' ']);

const REDACTION_SHAPE = /* redaction-shape:begin */ {
  "shapeVersion": 4,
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
    "page": { "fields": {
      "host": "host",
      "viewport": { "fields": {
        "width": "number", "height": "number", "scrollX": "number", "scrollY": "number"
      } }
    } },
    "subject": { "fields": {
      "kind": { "words": ["native", "grid"] },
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
    "errorState": { "fields": { "hasError": "boolean", "count": "number" } }
  } }
} /* redaction-shape:end */;

// docs/vocabulary.md, "redacted text", holds the rule. A character is one
// code point, so a letter outside the basic plane counts once.
function redactedText(text) {
  if (typeof text !== 'string') return null;
  const chars = Array.from(text);
  const redacted = chars.slice(0, REDACTED_TEXT_LIMIT).map((ch) => {
    if (/[\p{Lu}\p{Lt}]/u.test(ch)) return 'A';
    if (/\p{L}/u.test(ch)) return 'a';
    if (/\p{Nd}/u.test(ch)) return '1';
    return REDACTED_TEXT_KEPT.has(ch) ? ch : '#';
  }).join('');
  return { text: redacted, length: chars.length };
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

function redactCapture(captureState, { subjectIndex, trigger, elementChain, elementChainCut, seed }) {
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
