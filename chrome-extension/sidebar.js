// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

const DR_SIDEBAR = (() => {
  'use strict';

  const enabledEl = document.getElementById('enabled');
  const optionsSection = document.getElementById('optionsSection');
  const statusEl = document.getElementById('status');

  const UNBOUND_CLASS = 'unbound';
  const UNBOUND_STATUS_MSG = 'Right-click a table to connect it here.';


  // ---- The sidebar serves one tab ----
  //
  // A content script publishes by broadcast, because the sidebar is an
  // extension page and a broadcast is what reaches one. A broadcast holds no
  // tab ID, so without a filter, a content script in a background tab that
  // simplifies its rows again would make the sidebar redraw against a table
  // the user cannot see. The sidebar serves its bound tab alone.
  //
  // The tabs interface and the event bus arrive as parameters so the whole
  // concern runs in the suite with stubs, without the sidebar's page elements.
  function createBoundTab(tabsApi, bus) {
    let boundTabId = null;
    let boundWindowId = null;

    // A message with no tab ID came from an extension page.
    function isBoundTabMessage(meta) {
      return boundTabId !== null && !!meta && meta.tabId === boundTabId;
    }

    return {
      // The tab ID is recorded before onReady runs, because the redraw read
      // reaches the content script, the content script publishes back, and a
      // message that arrives before the tab ID exists has nothing to be
      // compared against. With no tab to bind to, the tab ID stays unset and
      // the redraw read still runs; the sidebar shows the unbound state when
      // nothing answers it.
      resolve(onReady) {
        if (!tabsApi || typeof tabsApi.query !== 'function') {
          onReady();
          return;
        }
        let answered = false;
        try {
          tabsApi.query({ active: true, currentWindow: true }, (tabs) => {
            answered = true;
            if (tabs && tabs[0] && typeof tabs[0].id === 'number') {
              boundTabId = tabs[0].id;
              if (typeof tabs[0].windowId === 'number') boundWindowId = tabs[0].windowId;
            }
            onReady();
          });
        } catch (e) {
          // A throw after the query answered came from onReady, so it is thrown
          // again: running onReady a second time would send its messages twice,
          // and swallowing the throw would hide a broken onReady behind a
          // working tab lookup. A throw before the answer means the extension
          // context is not available, and onReady still runs.
          if (answered) throw e;
          onReady();
        }
      },

      // Subscribe to one of the content script's topics. Every such message
      // passes through here, so one place compares the tab IDs.
      subscribe(topic, handler) {
        return bus.subscribe(topic, (payload, meta) => {
          if (!isBoundTabMessage(meta)) return;
          handler(payload, meta);
        });
      },

      // null before the lookup answers, and when there was no tab to bind to.
      tabId() {
        return boundTabId;
      },

      // The window the bound tab sits in: null before the lookup answers, and
      // null when the tabs interface reports no window. submitCapture passes this
      // window to the screenshot take, and its front tab is the bound tab by
      // construction — the sidebar closes when that tab leaves the front.
      windowId() {
        return boundWindowId;
      },

      // Close the sidebar when the tab it was opened for leaves the front,
      // reloads or navigates, or closes. Each sidebar listens for its own tab's
      // events, so a sidebar in another window stays open. The service worker
      // holds no tab listener: Chrome empties its variables after an idle spell,
      // and the service worker runs no code when the user opens the sidebar
      // from Chrome's own side-panel control.
      //
      // The activation event fires for every window, and an activation in
      // another window leaves the bound tab in front of its own. A tabs
      // interface reporting no window leaves the comparison on the tab alone.
      //
      // With no tab recorded there is nothing to have left, so nothing closes.
      onLeave(onLeft) {
        if (!tabsApi) return;
        const listen = (event, hasLeft) => {
          if (!event || typeof event.addListener !== 'function') return;
          event.addListener((...args) => {
            if (boundTabId !== null && hasLeft(...args)) onLeft();
          });
        };
        listen(tabsApi.onActivated, (activeInfo) => !!activeInfo &&
          (boundWindowId === null || activeInfo.windowId === boundWindowId) &&
          activeInfo.tabId !== boundTabId);
        listen(tabsApi.onUpdated, (tabId, changeInfo) =>
          tabId === boundTabId && !!changeInfo && changeInfo.status === 'loading');
        listen(tabsApi.onRemoved, (tabId) => tabId === boundTabId);
      },
    };
  }

  const boundTab = createBoundTab(chrome.tabs, DR_BUS);

  // Write the status line, or clear it with ''. A message with a source holds
  // the line against every write without one until clearStatus runs for that
  // source or with no source, because Chrome does not order the content
  // script's range message against the answer to a settings apply. The one
  // source is 'range', for a range error. Returns whether the line now holds
  // the text.
  function writeStatus(text, source) {
    if (source === undefined && statusEl.dataset.source) return false;
    statusEl.textContent = text;
    if (source !== undefined) statusEl.dataset.source = source;
    return true;
  }

  // Clear the status line when a message from the source holds it. With no
  // source, clear any message.
  function clearStatus(source) {
    if (source !== undefined && statusEl.dataset.source !== source) return;
    statusEl.textContent = '';
    delete statusEl.dataset.source;
  }

  // Clear the status line when it shows the text: back to the unbound message on
  // an unbound sidebar, and to nothing otherwise. Each caller's text is written
  // with no source, so the line holds no source while it shows that text.
  function clearStatusShowing(text) {
    if (statusEl.textContent !== text) return;
    writeStatus(document.body.classList.contains(UNBOUND_CLASS) ? UNBOUND_STATUS_MSG : '');
  }

  function setTableBound(isBound) {
    document.body.classList.toggle(UNBOUND_CLASS, !isBound);
    if (!isBound) {
      // No bound table: there is nothing to simplify, so the sidebar pillbox
      // shows off.
      clearStatus();
      enabledEl.checked = false;
      writeStatus(UNBOUND_STATUS_MSG);
      drawLensMetrics(null);
    } else {
      // The sidebar pillbox is not touched here, so binding leaves the value the
      // controls already show.
      clearStatusShowing(UNBOUND_STATUS_MSG);
    }
    updateDisabledState();
  }

  // Each switch's element id is its setting's name. constants.js holds the rule
  // that makes every "simplify" key a switch.
  const SWITCH_NAMES = Object.keys(DR_DEFAULTS).filter((key) => key.startsWith('simplify'));

  function forEachSwitch(fn) {
    for (const name of SWITCH_NAMES) fn(name, document.getElementById(name));
  }

  const simplifyDatesEl = document.getElementById('simplifyDates');
  const simplifyTimesEl = document.getElementById('simplifyTimes');
  const dateGranularityEl = document.getElementById('dateGranularity');
  const timeGranularityEl = document.getElementById('timeGranularity');
  const rangeExprEl = document.getElementById('rangeExpr');

  // ----- Lens control -----
  // The stops are ordered by step, finest on the left and coarsest on the right,
  // not by offset. The two orders differ at one pair: stepForOffset gives -0.25 a
  // finer step than -0.5. e.g. at an order of magnitude of 6 the steps run
  //   -2:10k  -1.5:50k  -1:100k  -0.25:250k  -0.5:500k
  //    0:1M   0.25:2.5M  0.5:5M    1:10M
  const STOPS = [-2, -1.5, -1, -0.25, -0.5, 0, 0.25, 0.5, 1];

  const lensControlEl = document.getElementById('lensControl');
  const topThumb = document.getElementById('topThumb');
  const otherThumb = document.getElementById('otherThumb');
  const trackEl = document.getElementById('dualWrap').querySelector('.dual-track');
  const ticksEl = document.getElementById('dualWrap').querySelector('.dual-ticks');

  function drawLensScale() {
    ticksEl.style.gridTemplateColumns = `repeat(${STOPS.length}, 1fr)`;
    for (const stop of STOPS) {
      const tick = document.createElement('span');
      tick.className = stop === 0 ? 't zero' : 't';
      ticksEl.appendChild(tick);
    }
    for (const [thumb, value] of [[topThumb, topVal], [otherThumb, otherVal]]) {
      thumb.setAttribute('aria-valuemin', String(Math.min(...STOPS)));
      thumb.setAttribute('aria-valuemax', String(Math.max(...STOPS)));
      thumb.setAttribute('aria-valuenow', String(value));
    }
  }

  let topVal = DR_DEFAULTS.offsetTop;
  let otherVal = DR_DEFAULTS.offsetOther;
  let coupled = true;

  function snap(v) {
    let best = STOPS[0];
    let bestDist = Infinity;
    for (const s of STOPS) {
      const d = Math.abs(s - v);
      if (d < bestDist) { bestDist = d; best = s; }
    }
    return best;
  }
  // The track position of a stop, as a percentage of the track width: the
  // centre of its column. Every stop has a column of equal width, one per tick,
  // because the stop values are unevenly spaced. A value off the stops counts as
  // its nearest stop.
  function stopPosition(v) {
    const k = STOPS.indexOf(snap(v));
    return (k + 0.5) / STOPS.length * 100;
  }

  // The stop whose column holds a point on the track. The ratio is the point's
  // distance from the track's left end, as a share of the track width.
  function stopAtRatio(ratio) {
    return stopAt(Math.floor(ratio * STOPS.length));
  }

  // An index past either end takes that end's stop.
  function stopAt(k) {
    return STOPS[Math.max(0, Math.min(STOPS.length - 1, k))];
  }

  function renderLensControl() {
    topThumb.style.left = stopPosition(topVal) + '%';
    otherThumb.style.left = stopPosition(otherVal) + '%';
    otherThumb.classList.toggle('coupled', coupled);
    lensControlEl.classList.toggle('coupled', coupled);
    topThumb.setAttribute('aria-valuenow', String(topVal));
    otherThumb.setAttribute('aria-valuenow', String(otherVal));
    renderLensPreview();
  }

  // ----- Lens preview -----
  const topPreviewEl = document.getElementById('topPreview');
  const otherPreviewEl = document.getElementById('otherPreview');
  let cachedSamples = null;
  let cachedMaxMag = null;

  const PREVIEW_DECIMAL_THRESHOLD = 100;
  const PREVIEW_MAX_DECIMALS = 4;

  // A value at or above PREVIEW_DECIMAL_THRESHOLD shows no decimals; a smaller
  // one shows at most PREVIEW_MAX_DECIMALS. In both cases the digits past the
  // limit are cut off, never rounded.
  function formatSample(num) {
    const abs = Math.abs(num);
    const marks = DR_READER.numberFormat();
    const intStr = DR_WRITE_BACK.groupedNumberText(Math.trunc(abs));
    // toString() gives the shortest decimal that reads back as the same value,
    // so cutting its text truncates without rounding. A value it writes in
    // exponent form, such as 1e-7, holds no digit within the decimals shown.
    const text = abs.toString();
    const dot = text.indexOf('.');
    const fracStr = abs < PREVIEW_DECIMAL_THRESHOLD && dot !== -1 && !/e/i.test(text)
      ? text.slice(dot + 1, dot + 1 + PREVIEW_MAX_DECIMALS).replace(/0+$/, '')
      : '';
    // A negative value that truncates to 0 shows "0", never "-0".
    const sign = num < 0 && (intStr !== '0' || fracStr !== '') ? '-' : '';
    return sign + intStr + (fracStr === '' ? '' : marks.decimal + fracStr);
  }

  const OOM_LABEL_CLASS = 'oom-label';
  const STEP_LABEL_CLASS = 'step-label';
  const STEP_HEADER_CLASS = 'step-header';

  // e.g. mag=5 → "100k+", mag=3 → "1k+", mag=0 → "1+", mag=-1 → "0.1+"
  function formatOomLabel(mag) {
    return DR_ROUNDING.formatStep(Math.pow(10, mag)) + '+';
  }

  // Append one row to a lens preview element: a from cell, an arrow cell, and a
  // num cell. Returns the three cells by class name, so a caller can add a
  // label inside one.
  function appendSampleRow(el, className, fromText, numText) {
    const row = document.createElement('div');
    row.className = className;
    const cells = {};
    for (const [cellClass, text] of [['from', fromText], ['arrow', '→'], ['num', numText]]) {
      const cell = document.createElement('span');
      cell.className = cellClass;
      cell.textContent = text;
      row.appendChild(cell);
      cells[cellClass] = cell;
    }
    el.appendChild(row);
    return cells;
  }

  // The step header on the first line, and one worked example on the second.
  // The content script sends a max magnitude whenever it sends a sample.
  function renderTopPreview(el, rows, offset, maxMag) {
    el.innerHTML = '';
    if (rows.length === 0) return;

    const step = DR_ROUNDING.stepForOffset(Math.pow(10, maxMag), offset);
    appendSampleRow(el, 'row ' + STEP_HEADER_CLASS,
      formatOomLabel(maxMag), 'nearest ' + DR_ROUNDING.formatStep(step));
    const num = rows[0].num;
    appendSampleRow(el, 'row example',
      'e.g. ' + formatSample(num), formatSample(DR_ROUNDING.roundWithOffset(num, offset)));
  }

  // One line per sample: the sample with its order of magnitude label, then the
  // rounded value with the step it rounds to, e.g. "5,234 (1k+) → 5,000 (500)".
  function renderOtherPreview(el, rows, offset) {
    el.innerHTML = '';
    for (const { num } of rows) {
      const cells = appendSampleRow(el, 'row',
        formatSample(num), formatSample(DR_ROUNDING.roundWithOffset(num, offset)));
      appendLabel(cells.from, OOM_LABEL_CLASS, formatOomLabel(DR_ROUNDING.magnitudeOf(num)));
      appendLabel(cells.num, STEP_LABEL_CLASS, DR_ROUNDING.formatStep(DR_ROUNDING.stepForOffset(num, offset)));
    }
  }

  // Append a bracketed label, such as " (100k+)", to a lens preview cell.
  function appendLabel(cell, className, text) {
    const label = document.createElement('span');
    label.className = className;
    label.textContent = ' (' + text + ')';
    cell.appendChild(label);
  }

  function renderLensPreview() {
    const { top, other } = cachedSamples || { top: [], other: [] };
    renderTopPreview(topPreviewEl, top, topVal, cachedMaxMag);
    renderOtherPreview(otherPreviewEl, other, otherVal);
  }

  function metricText(value, decimals, suffix = '') {
    if (typeof value !== 'number') return '';
    return String(Number(value.toFixed(decimals))) + suffix;
  }

  // The metrics record is null on an unbound sidebar and for an empty dataset.
  // Its rounding error can also be null. A null figure shows as blank.
  function drawLensMetrics(metricsRecord) {
    const record = metricsRecord || {};
    const distinct = record.distinctValues || {};
    const digits = record.significantDigits || {};
    const errorPercent = typeof record.roundingError === 'number' ? record.roundingError * 100 : null;
    const texts = {
      roundingErrorValue: metricText(errorPercent, 1, '%'),
      distinctValuesOriginal: metricText(distinct.original, 0),
      distinctValuesLens: metricText(distinct.simplified, 0),
      significantDigitsOriginal: metricText(digits.original, 1),
      significantDigitsLens: metricText(digits.simplified, 1),
    };
    for (const [id, text] of Object.entries(texts)) document.getElementById(id).textContent = text;
    document.getElementById('significantDigitsLens').classList.toggle('metric-high', digits.simplified >= 2);
  }

  // Send one redraw read and redraw the sidebar from its answer. With no
  // answer, which means no content script on the tab, the sidebar shows the
  // shipped defaults, unbound. The bound state follows the samples alone, and
  // it is set after the controls, because an unbound sidebar shows its sidebar
  // pillbox off whatever the settings hold.
  //
  // keepControls leaves the controls as they stand. It is set for the echo of
  // the sidebar's own write, whose settings are older than a keystroke or lens
  // control move made after that write, and for a lens metrics notice, because
  // a re-apply pass changes no setting.
  function redrawFromActiveTable(keepControls) {
    DR_BUS.request('request:activeTable', {}, (answer) => {
      cachedSamples = answer ? answer.samples : null;
      cachedMaxMag = answer ? answer.maxMag : null;
      if (keepControls) renderLensPreview();
      else drawControls(answer ? answer.settings : null);
      drawLensMetrics(answer ? answer.lensMetrics : null);
      setTableBound(cachedSamples !== null);
    }, { tabId: boundTab.tabId() });
  }

  function decouple() {
    if (coupled) {
      coupled = false;
      renderLensControl();
    }
  }
  function recoupleIfMatched() {
    if (!coupled && otherVal === topVal) {
      coupled = true;
      renderLensControl();
    }
  }

  // Move the 'top' or 'other' thumb to a stop, then redraw and apply. While the
  // lens control is coupled, this function moves the other thumb with the top
  // thumb.
  function setThumbValue(which, stop) {
    if (which === 'top') {
      if (topVal === stop && (!coupled || otherVal === stop)) return;
      topVal = stop;
      if (coupled) otherVal = stop;
    } else {
      if (otherVal === stop) return;
      otherVal = stop;
    }
    renderLensControl();
    applyNow();
  }

  function startDrag(which, thumb) {
    return function (e) {
      if (e.cancelable) e.preventDefault();
      if (which === 'other') decouple();
      const rect = trackEl.getBoundingClientRect();
      if (thumb.setPointerCapture && e.pointerId !== undefined) {
        try { thumb.setPointerCapture(e.pointerId); } catch (_) {}
      }
      function move(ev) {
        setThumbValue(which, stopAtRatio((ev.clientX - rect.left) / rect.width));
      }
      function up() {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        recoupleIfMatched();
      }
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
      move(e);
    };
  }

  function moveThumbByKey(which, delta) {
    const cur = which === 'top' ? topVal : otherVal;
    const next = stopAt(STOPS.indexOf(cur) + delta);
    if (which === 'other') decouple();
    setThumbValue(which, next);
    recoupleIfMatched();
  }

  function thumbKeyHandler(which) {
    return (e) => {
      let delta = 0;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') delta = 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') delta = -1;
      if (delta === 0) return;
      e.preventDefault();
      moveThumbByKey(which, delta);
    };
  }

  for (const [which, thumb] of [['top', topThumb], ['other', otherThumb]]) {
    thumb.addEventListener('pointerdown', startDrag(which, thumb));
    thumb.addEventListener('keydown', thumbKeyHandler(which));
  }

  function currentSettings() {
    const switches = {};
    forEachSwitch((name, el) => { switches[name] = el.checked; });
    // Always send concrete numbers, never null, undefined, or '', so
    // resolveRoundingSettings in content.js never falls back from offsetOther
    // to offsetTop. numTop has no sidebar control; it carries the shipped
    // default.
    return Object.assign({ enabled: enabledEl.checked }, switches, {
      dateGranularity: dateGranularityEl.value,
      timeGranularity: timeGranularityEl.value,
      offsetTop: topVal,
      offsetOther: otherVal,
      numTop: DR_DEFAULTS.numTop,
      rangeExpr: rangeExprEl.value,
    });
  }

  function updateDisabledState() {
    optionsSection.classList.toggle('disabled', !enabledEl.checked);
    // Granularity dropdown only matters when the row's switch is on.
    dateGranularityEl.disabled = !simplifyDatesEl.checked;
    timeGranularityEl.disabled = !simplifyTimesEl.checked;
  }

  // The content script writes the settings to the active table's table settings
  // and answers. The sidebar reads only whether an answer arrived, never its
  // value: no answer means no content script on the tab, so the sidebar shows
  // the unbound state.
  function applyNow() {
    DR_BUS.request('request:applySettings', { settings: currentSettings() }, (answer) => {
      if (!answer) {
        setTableBound(false);
      } else {
        writeStatus('');
      }
    }, { tabId: boundTab.tabId() });
  }

  function onCheckedChange() {
    updateDisabledState();
    applyNow();
  }

  enabledEl.addEventListener('change', onCheckedChange);
  forEachSwitch((name, el) => { el.addEventListener('change', onCheckedChange); });

  dateGranularityEl.addEventListener('change', applyNow);
  timeGranularityEl.addEventListener('change', applyNow);

  rangeExprEl.addEventListener('input', applyNow);

  const SIDEBAR_FLASH_CLASS = 'dr-sidebar-flash';

  function flashSidebarContainer() {
    document.body.classList.remove(SIDEBAR_FLASH_CLASS);
    // Force reflow so the animation restarts if triggered again immediately.
    void document.body.offsetWidth;
    document.body.classList.add(SIDEBAR_FLASH_CLASS);
    document.body.addEventListener('animationend', () => {
      document.body.classList.remove(SIDEBAR_FLASH_CLASS);
    }, { once: true });
  }

  boundTab.subscribe('state:tableActivated', () => {
    flashSidebarContainer();
    redrawFromActiveTable();
  });

  boundTab.subscribe('state:settingsChanged', ({ source }) => {
    redrawFromActiveTable(source === 'sidebar');
  });

  // A re-apply pass changes the active table's dataset with no settings notice,
  // so the sidebar redraws on the lens metrics notice instead.
  boundTab.subscribe('state:lensMetricsChanged', () => {
    redrawFromActiveTable(true);
  });

  boundTab.subscribe('state:rangeError', ({ error }) => {
    writeStatus(error || 'Invalid range expression.', 'range');
    rangeExprEl.classList.add('invalid');
  });

  boundTab.subscribe('state:rangeOk', () => {
    rangeExprEl.classList.remove('invalid');
    clearStatus('range');
  });

  boundTab.subscribe('state:activeTableDiscarded', () => {
    redrawFromActiveTable();
  });

  boundTab.subscribe('state:tableSwitched', () => {
    DR_LOG.debug(DR_LOG.formatRow('table switch'));
    redrawFromActiveTable();
  });

  function drawControls(settings) {
    const s = Object.assign({}, DR_DEFAULTS, settings || {});
    enabledEl.checked = s.enabled;
    forEachSwitch((name, el) => { el.checked = !!s[name]; });
    dateGranularityEl.value = s.dateGranularity;
    timeGranularityEl.value = s.timeGranularity;
    topVal = snap(s.offsetTop);
    otherVal = snap(s.offsetOther);
    coupled = (topVal === otherVal);
    renderLensControl();
    rangeExprEl.value = s.rangeExpr;
  }

  // ----- Capture (the bug report a submit sends to the inbox) -----
  // Three marks: a press on one unfolds the remarks form, and submitCapture,
  // which only the "Submit" press runs, sends the capture. The section stays
  // available with no table bound: a capture with no subject is what a "found
  // no table" report holds.

  const captureSectionEl = document.getElementById('captureSection');
  const captureFormEl = document.getElementById('captureForm');
  const captureMarkEls = Array.from(document.querySelectorAll('.capture-mark'));
  const captureRemarksEl = document.getElementById('captureRemarks');
  const captureSubmitEl = document.getElementById('captureSubmit');
  const captureCancelEl = document.getElementById('captureCancel');

  const CAPTURE_REMARKS_PLACEHOLDERS = {
    'looks-right': 'Remarks',
    'not-sure': 'Suggestions / questions / remarks',
    'looks-wrong': 'expected / observed / cause (if known)',
  };

  // The pressed mark, or null while the form is folded.
  let captureMark = null;

  function renderCaptureMarks() {
    for (const el of captureMarkEls) {
      el.setAttribute('aria-pressed', el.dataset.mark === captureMark ? 'true' : 'false');
    }
    captureFormEl.hidden = captureMark === null;
    if (captureMark !== null) {
      captureRemarksEl.placeholder = CAPTURE_REMARKS_PLACEHOLDERS[captureMark];
    }
  }

  // Typed remarks survive a fold, so an accidental cancel loses nothing;
  // finishSubmit clears them after an uploaded submit.
  function foldCaptureForm() {
    captureMark = null;
    renderCaptureMarks();
  }

  for (const el of captureMarkEls) {
    el.addEventListener('click', () => {
      captureMark = el.dataset.mark === captureMark ? null : el.dataset.mark;
      renderCaptureMarks();
    });
  }

  captureCancelEl.addEventListener('click', foldCaptureForm);

  // The screenshot is off, by the product manager's choice of 2026-12-04. With
  // it on, the sidebar takes one image at each submit and the service worker
  // writes it to the inbox beside the capture.
  const CAPTURE_SCREENSHOT_ON = false;

  // JPEG at this quality keeps table text legible and holds a laptop viewport
  // near a few hundred kilobytes; PNG runs three to six times larger on a
  // text-heavy page.
  const CAPTURE_SCREENSHOT_QUALITY = 85;

  // The bound tab's visible area as one image data URL, with the record of the
  // take the capture holds. chrome.tabs.captureVisibleTab runs from extension
  // pages, and Chrome settles its promise on every documented failure (no grant,
  // quota, protected page), so the take needs no timer of its own.
  function takeCaptureScreenshot(tabsApi, windowId, done) {
    const fail = (thrown) => {
      DR_LOG.warnError('screenshot', thrown);
      done({ dataUrl: null, record: { taken: false } });
    };
    if (!tabsApi || typeof tabsApi.captureVisibleTab !== 'function') {
      fail();
      return;
    }
    const options = { format: 'jpeg', quality: CAPTURE_SCREENSHOT_QUALITY };
    const args = typeof windowId === 'number' ? [windowId, options] : [options];
    let pending;
    try {
      pending = tabsApi.captureVisibleTab(...args);
    } catch (e) {
      fail(e);
      return;
    }
    if (!pending || typeof pending.then !== 'function') {
      fail();
      return;
    }
    pending.then((dataUrl) => {
      if (typeof dataUrl !== 'string' || dataUrl === '') {
        fail();
        return;
      }
      done({ dataUrl, record: { taken: true, format: 'jpeg', chars: dataUrl.length } });
    }, fail);
  }

  const SUBMITTING_STATUS_MSG = 'Submitting…';
  const SUBMITTED_STATUS_MSG = 'Submitted.';
  const SUBMIT_FAILED_STATUS_MSG = 'Submit failed; your remarks are kept.';
  const SUBMITTED_STATUS_SHOWN_MS = 2500;
  // The longest time a submit stays without the service worker's answer, by
  // the product manager's choice of 2026-12-04: above the time limit that one
  // submit's calls to the inbox share (INBOX_UPLOAD_TIMEOUT_MS in
  // background.js), with room for the pull, so it covers a submit with a
  // screenshot too. Past it the submit counts as failed, and a later answer
  // changes nothing.
  const SUBMIT_WAIT_MS = 40000;

  // A log row holds no value from a browser message, so finishSubmit writes an
  // outcome off this list as 'no-answer'.
  const SUBMIT_FAILURES = ['off', 'no-inbox', 'no-capture', 'failed', 'timeout'];

  // From a "Submit" press until its answer or the end of the wait, the button
  // and the remarks box are disabled, so one press sends one capture, and the
  // remarks an uploaded submit clears are the remarks it sent.
  function setSubmitPending(pending) {
    captureSubmitEl.disabled = pending;
    captureRemarksEl.disabled = pending;
  }

  // The outcome is the service worker's outcome word, 'timeout' past the wait,
  // or undefined when nothing answered. A failed submit leaves the form open
  // with the typed remarks, so another press costs nothing.
  function finishSubmit(outcome) {
    setSubmitPending(false);
    if (outcome !== 'uploaded') {
      DR_LOG.debug(DR_LOG.formatRow('submit failed',
        { outcome: SUBMIT_FAILURES.includes(outcome) ? outcome : 'no-answer' }));
      // The failure text takes the line from a range error too: the person's
      // remarks are still in the form, and the sidebar writes the range error
      // again on the next range error message.
      clearStatus();
      writeStatus(SUBMIT_FAILED_STATUS_MSG);
      return;
    }
    foldCaptureForm();
    captureRemarksEl.value = '';
    if (writeStatus(SUBMITTED_STATUS_MSG)) {
      setTimeout(() => clearStatusShowing(SUBMITTED_STATUS_MSG), SUBMITTED_STATUS_SHOWN_MS);
    }
  }

  function submitCapture() {
    if (captureMark === null || captureSubmitEl.disabled) return;
    setSubmitPending(true);
    writeStatus(SUBMITTING_STATUS_MSG);
    const mark = captureMark;
    const remarks = captureRemarksEl.value;
    let answered = false;
    const settle = (outcome) => {
      if (answered) return;
      answered = true;
      finishSubmit(outcome);
    };
    setTimeout(() => settle('timeout'), SUBMIT_WAIT_MS);
    const send = (screenshot) => {
      DR_BUS.request('request:submitCapture',
        { tabId: boundTab.tabId(), mark, remarks, screenshot }, settle);
    };
    if (CAPTURE_SCREENSHOT_ON) takeCaptureScreenshot(chrome.tabs, boundTab.windowId(), send);
    else send(null);
  }

  captureSubmitEl.addEventListener('click', submitCapture);
  renderCaptureMarks();
  // The service worker alone reads the feedback mode, so the section starts
  // hidden and shows once the service worker answers that submits are on.
  DR_BUS.request('request:submitsOn', {}, (on) => {
    captureSectionEl.hidden = on !== true;
  });
  drawLensScale();

  setTableBound(false);

  // Clear the hidden range expression field, so browser autofill leaves no stale
  // value in it before the answer to the redraw read below sets it.
  rangeExprEl.value = '';

  boundTab.resolve(() => {
    redrawFromActiveTable();
    boundTab.onLeave(() => { window.close(); });
  });

  // Only the tests read these names.
  return {
    formatSample,
    formatOomLabel,
    renderTopPreview,
    renderOtherPreview,
    drawLensMetrics,
    STOPS,
    stopPosition,
    createBoundTab,
  };
})();
