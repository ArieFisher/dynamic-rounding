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
 *   a name in records    the kind the records object holds under that name
 *   { "words": [...] }   one of the listed words; any other value is "other"
 *   { "list": kind }     a list of values of that kind
 *   { "fields": {...} }  a record of the listed fields, each of its kind
 * Every field holds null for an absence.
 */

const REDACTED_TEXT_LIMIT = 80;
// An estimate: enough rows to show a table's shape. The row and column counts
// hold the table's full size.
const REDACTED_CELL_CAP = 2000;
// An estimate: one upload stays under one megabyte once encoded.
const REDACTED_CAPTURE_CHAR_CAP = 500000;

// The longest host name DNS allows.
const REDACTED_HOST_LIMIT = 253;
const REDACTED_HOST_PATTERN = /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$|^\[[0-9a-f:.]+\]$/;

const REDACTED_TEXT_KEPT = new Set(['.', ',', '-', '+', '(', ')', '%', '/', ':', '$', ' ']);

const REDACTION_SHAPE = /* redaction-shape:begin */ {
  "shapeVersion": 1,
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
      "drawnBox": "box",
      "tableBox": "box",
      "chain": { "list": "clipBox" },
      "chainCut": "boolean"
    } },
    "element": { "fields": {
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
      "childCount": "number",
      "display": { "words": [
        "block", "inline", "inline-block", "flow-root", "flex", "inline-flex", "grid",
        "inline-grid", "table", "inline-table", "table-row", "table-cell",
        "table-row-group", "table-header-group", "table-footer-group", "table-column",
        "table-column-group", "table-caption", "list-item", "contents", "none"
      ] },
      "box": "box"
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
    case 'number': return typeof value === 'number' && Number.isFinite(value) ? value : null;
    case 'boolean': return typeof value === 'boolean' ? value : null;
    case 'host':
      return typeof value === 'string' && value.length <= REDACTED_HOST_LIMIT &&
        REDACTED_HOST_PATTERN.test(value) ? value : null;
    case 'text': return redactedText(value);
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
  // A kind the walk cannot read would otherwise pass its value through
  // unchecked.
  throw new Error('redaction shape: unknown kind ' + JSON.stringify(kind));
}

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch (e) {
    return null;
  }
}

// spot describes where the right-click landed: subjectIndex is the index in
// captureState.tables of the table under it, or null; elementChain and
// elementChainCut describe the elements above it when no registered table
// sits there.
function redactCapture(captureState, spot) {
  const table = typeof spot.subjectIndex === 'number' ? captureState.tables[spot.subjectIndex] || null : null;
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
    elementChain: spot.elementChain,
    elementChainCut: spot.elementChainCut,
    errorState: captureState.errorState,
  });
  // Both chains stop at the walk cap, so the cells are the one part of a
  // redacted capture that can pass the character cap.
  if (redacted.subject && JSON.stringify(redacted).length > REDACTED_CAPTURE_CHAR_CAP) {
    redacted.subject.cells = null;
    redacted.subject.cellsCut = 'char-cap';
  }
  return redacted;
}
