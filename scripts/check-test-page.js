#!/usr/bin/env node
// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * Runs the extension on sections of the manual test page in headless
 * Chromium, and checks two things for every table in each section:
 *
 *   1. A table pillbox shows at the table's top-right corner after page load,
 *      or after a right-click when the section marks its tables that way.
 *   2. After a press on that table pillbox, each cell that holds an input
 *      listed in the expected-value comment above it shows the listed output.
 *
 * Usage: node scripts/check-test-page.js <section number> [...]
 *
 * An expected-value comment is an HTML comment in the section whose lines read
 * `<input> -> <output>`. Each table reads the nearest one above it. A line
 * `right-click: <selector>` in an HTML comment of the section marks its tables
 * as right-click tables: the selector, which can name a delimited block's
 * <pre> element, names them in place of the default
 * native-table and marked-grid selectors, and the check requires no table
 * pillbox at the table's corner before the right-click, then a table pillbox
 * there after it. The script changes no setting, so the extension simplifies
 * under the shipped defaults, and the check holds only for a section whose
 * comment expects them.
 *
 * Needs Playwright and its own Chromium: Google Chrome and Microsoft Edge
 * removed the command-line flags that load an unpacked extension, and
 * Playwright's Chromium loads one headless only through a persistent context
 * on the `chromium` channel (Playwright's Chrome extensions guide, read
 * 2026-12-07). Exits 0 when every check passes, 1 when one fails, and 2 when
 * it cannot run the checks.
 * Documents point to this comment.
 */

'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const REPO = path.join(__dirname, '..');
const EXTENSION_DIR = path.join(REPO, 'chrome-extension');
const PAGE_DIR = path.join(REPO, 'docs', 'test-pages');
const PAGE_FILE = 'test-tables-1.html';
// The page has no copy of the extension's reader, because the extension runs
// in a context of its own, so the script loads the reader into the page to
// divide a delimited block into fields.
const DELIMITED_READER = path.join(EXTENSION_DIR, 'core', 'delimited.js');

// The table pillbox view places each table pillbox 150 ms after it creates it,
// and detection runs at page load; 5 seconds leaves wide room on a slow runner.
// At the cap the table counts as having no table pillbox.
const PILLBOX_WAIT_MS = 5000;
// The table pillbox's center sits a few pixels inside the table's top-right
// corner. 20 pixels holds that offset and excludes a neighboring table's
// table pillbox.
const PILLBOX_CORNER_TOLERANCE_PX = 20;
// The content script writes the on/off value and simplifies the table in one
// synchronous call after a press, so once the table pillbox shows on, the
// cells hold the simplified text. At the cap the toggle check fails for that
// table.
const PRESS_WAIT_MS = 5000;
// The table pillbox view places a table pillbox 150 ms after it creates it,
// so a short wait lets a table the load-time scan registers show before a
// right-click check expects none.
const RIGHT_CLICK_SETTLE_MS = 500;

const sections = process.argv.slice(2);
if (sections.length === 0 || sections.some((s) => !/^\d+$/.test(s))) {
  console.error('Usage: node scripts/check-test-page.js <section number> [...]');
  process.exit(2);
}

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  console.error('Playwright is not installed. Install it with: npm install --no-save playwright@1 && npx playwright install --with-deps chromium');
  process.exit(2);
}

// An unpacked extension runs on a file page only after the user allows file
// access on the extensions page, so the page is served over HTTP instead.
function servePageDir() {
  const server = http.createServer((req, res) => {
    const file = path.join(PAGE_DIR, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    if (!file.startsWith(PAGE_DIR + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Runs in the page. The page's own script rewrites each heading's number, so
// the heading matches on its leading digits alone.
function readSection(number) {
  const heading = [...document.querySelectorAll('h2')]
    .find((h) => new RegExp('^' + number + '\\D').test(h.textContent.trim()));
  if (!heading) return null;
  const section = heading.closest('section');
  const TABLE_SELECTOR = 'table, [role="grid"], [role="table"]';
  // Each expected-value comment with the pairs it lists, in page order. A
  // `right-click: <selector>` line names the section's tables and marks them
  // as right-click tables.
  const comments = [];
  let rightClickSelector = null;
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_COMMENT);
  while (walker.nextNode()) {
    const pairs = [];
    for (const line of walker.currentNode.textContent.split('\n')) {
      const rightClick = line.match(/^\s*right-click\s*:\s*(.+?)\s*$/i);
      if (rightClick) {
        rightClickSelector = rightClick[1];
        continue;
      }
      const match = line.match(/^\s*(.+?)\s+->\s+(.+?)\s*$/);
      if (match) pairs.push({ input: match[1], output: match[2] });
    }
    if (pairs.length > 0) comments.push({ node: walker.currentNode, pairs });
  }
  const rightClick = rightClickSelector !== null;
  const selector = rightClickSelector || TABLE_SELECTOR;
  const tables = [...section.querySelectorAll(selector)]
    .filter((t) => !t.parentElement.closest(selector));
  // A table reads the nearest expected-value comment above it, so a section
  // can hold one comment per table. A table with none above it reads the
  // section's first.
  const expectedFor = (table) => {
    const above = comments.filter(({ node }) =>
      node.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING);
    const comment = above.length > 0 ? above[above.length - 1] : comments[0];
    return comment ? comment.pairs : [];
  };
  tables.forEach((t, i) => t.setAttribute('data-page-check', number + '-' + i));
  return {
    heading: heading.textContent.trim(),
    tables: tables.map((t, i) => ({
      id: number + '-' + i,
      kind: { TABLE: 'native table', PRE: 'delimited block' }[t.tagName] || 'grid',
      rightClick,
      expected: expectedFor(t),
    })),
  };
}

// Runs in the page. Returns the table pillbox at the table's top-right corner
// as { index }, or null when none sits there. The object is truthy, so
// waitForFunction keeps waiting while no table pillbox sits there.
function findPillbox({ id, tolerance }) {
  const table = document.querySelector('[data-page-check="' + id + '"]');
  const rect = table.getBoundingClientRect();
  const index = [...document.querySelectorAll('.dr-ext-table-pillbox')].findIndex((button) => {
    const box = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    return style.display !== 'none' && style.visibility !== 'hidden' &&
      Math.abs(box.left + box.width / 2 - rect.right) < tolerance &&
      Math.abs(box.top + box.height / 2 - rect.top) < tolerance;
  });
  return index >= 0 ? { index } : null;
}

// Runs in the page. A table's cell texts in document order: a native table's
// cells, a marked grid's role cells, or an unmarked grid's row children. A
// native table whose every cell holds a table reads as the cells of the tables
// inside it, as the extension reads a stacked table. With markTarget, the
// first cell is marked as the table's right-click target, and null means the
// table holds no cell. A delimited block's texts are its fields, and the block
// itself is the right-click target.
function readCellTexts({ id, markTarget }) {
  const table = document.querySelector('[data-page-check="' + id + '"]');
  if (table.tagName === 'PRE') {
    const text = table.innerText;
    const read = readDelimitedText(text);
    if (!read) return markTarget ? null : [];
    if (markTarget) table.setAttribute('data-page-check-target', id);
    return read.rows.flat().map((field) => text.slice(field.start, field.end).trim());
  }
  const GRID_CELLS = '[role="cell"], [role="gridcell"], [role="rowheader"], [role="columnheader"]';
  const holdsTable = (cell) => cell.querySelector('table, [role="grid"], [role="table"]') !== null;
  let cells;
  if (table.tagName === 'TABLE') {
    cells = [...table.rows].flatMap((row) => [...row.cells]);
  } else {
    cells = [...table.querySelectorAll(GRID_CELLS)];
    if (cells.length === 0) cells = [...table.children].flatMap((row) => [...row.children]);
  }
  if (cells.length > 0 && cells.every(holdsTable)) {
    cells = [...table.querySelectorAll('td, th, ' + GRID_CELLS)].filter((cell) => !holdsTable(cell));
  }
  if (markTarget) {
    if (cells.length === 0) return null;
    cells[0].setAttribute('data-page-check-target', id);
  }
  return cells.map((cell) => cell.innerText.replace(/\s+/g, ' ').trim());
}

async function waitForPillbox(page, id) {
  return page.waitForFunction(findPillbox, { id, tolerance: PILLBOX_CORNER_TOLERANCE_PX },
    { timeout: PILLBOX_WAIT_MS })
    .then(async (handle) => (await handle.jsonValue())?.index ?? -1, () => -1);
}

async function checkTable(page, table, expected) {
  const failures = [];
  await page.locator('[data-page-check="' + table.id + '"]').scrollIntoViewIfNeeded();
  let before;
  if (table.rightClick) {
    await page.waitForTimeout(RIGHT_CLICK_SETTLE_MS);
    const atLoad = await page.evaluate(findPillbox, { id: table.id, tolerance: PILLBOX_CORNER_TOLERANCE_PX });
    if (atLoad) {
      failures.push('a table pillbox shows at its top-right corner before the right-click');
      return failures;
    }
    before = await page.evaluate(readCellTexts, { id: table.id, markTarget: true });
    if (before === null) {
      failures.push('no cell to right-click');
      return failures;
    }
    await page.locator('[data-page-check-target="' + table.id + '"]').click({ button: 'right' });
  }
  const found = await waitForPillbox(page, table.id);
  if (found < 0) {
    failures.push('no table pillbox at its top-right corner after ' +
      (table.rightClick ? 'a right-click and ' : '') + PILLBOX_WAIT_MS + ' ms');
    return failures;
  }
  if (!table.rightClick) before = await page.evaluate(readCellTexts, { id: table.id, markTarget: false });

  const pillbox = page.locator('.dr-ext-table-pillbox').nth(found);
  await pillbox.click();
  const pressed = await page.waitForFunction((i) =>
    document.querySelectorAll('.dr-ext-table-pillbox')[i].getAttribute('aria-pressed') === 'true',
  found, { timeout: PRESS_WAIT_MS }).then(() => true, () => false);
  if (!pressed) {
    failures.push('the table pillbox did not show on within ' + PRESS_WAIT_MS + ' ms of a press');
    return failures;
  }
  const after = await page.evaluate(readCellTexts, { id: table.id, markTarget: false });

  for (const { input, output } of expected) {
    const indexes = before.map((text, i) => (text === input ? i : -1)).filter((i) => i >= 0);
    if (indexes.length === 0) failures.push('no cell holds "' + input + '"');
    for (const i of indexes) {
      if (after[i] !== output) failures.push('"' + input + '" shows "' + after[i] + '", expected "' + output + '"');
    }
  }
  return failures;
}

async function main() {
  const server = await servePageDir();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dr-page-check-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    args: ['--disable-extensions-except=' + EXTENSION_DIR, '--load-extension=' + EXTENSION_DIR],
  });
  let status = 0;
  try {
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/' + PAGE_FILE);
    await page.addScriptTag({ path: DELIMITED_READER });

    for (const number of sections) {
      const section = await page.evaluate(readSection, number);
      if (!section) {
        console.error('Section ' + number + ': no heading with that number.');
        status = 2;
        continue;
      }
      const expectedCount = section.tables.reduce((sum, table) => sum + table.expected.length, 0);
      if (section.tables.length === 0 || expectedCount === 0) {
        console.error('Section ' + number + ': found ' + section.tables.length + ' tables and ' +
          expectedCount + ' expected values; the check needs at least one of each.');
        status = 2;
        continue;
      }
      console.log(section.heading);
      for (const table of section.tables) {
        const failures = await checkTable(page, table, table.expected);
        console.log('  ' + table.kind + ': ' + (failures.length ? 'FAIL' : 'pass'));
        for (const f of failures) console.log('    ' + f);
        if (failures.length && status === 0) status = 1;
      }
    }
    if (pageErrors.length) {
      console.log('Page errors:');
      for (const e of pageErrors) console.log('  ' + e);
      if (status === 0) status = 1;
    }
  } finally {
    await context.close();
    server.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  return status;
}

main().then((status) => process.exit(status), (e) => {
  console.error(e);
  process.exit(2);
});
