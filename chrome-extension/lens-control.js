// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The lens control: one track with a stop for each offset, and two thumbs on
 * it, the top thumb for offset_top and the other thumb for offset_other. This
 * file holds its markup, its styles, and what a drag or an arrow key does. The
 * page that shows one gives it an element to draw in, and writes the lens when
 * the user moves a thumb. A page's own labels, with the class lbl and top or
 * other, sit beside that element and take the thumbs' colors.
 */

const DR_LENS_CONTROL = (() => {
  'use strict';

  // The stops are ordered by step, finest on the left and coarsest on the right,
  // not by offset. The two orders differ at one pair: stepForOffset gives -0.25 a
  // finer step than -0.5. e.g. at an order of magnitude of 6 the steps run
  //   -2:10k  -1.5:50k  -1:100k  -0.25:250k  -0.5:500k
  //    0:1M   0.25:2.5M  0.5:5M    1:10M
  const STOPS = [-2, -1.5, -1, -0.25, -0.5, 0, 0.25, 0.5, 1];

  // Each thumb's color, and the other thumb's while the two are coupled.
  const THUMB_COLORS = { top: '#1a73e8', other: '#b3623d', otherCoupled: '#c48a6a' };

  const STYLES = `
    .dual-wrap {
      position: relative;
      height: 56px;
    }
    .dual-track {
      position: absolute;
      left: 0; right: 0; top: 26px;
      height: 4px; background: #d6d9de; border-radius: 999px;
    }
    .dual-ticks {
      /* 20px centres each 12px tick on the top thumb's centre, at 26px. */
      position: absolute; left: 0; right: 0; top: 20px;
      display: grid;
      pointer-events: none;
    }
    .dual-ticks .t {
      height: 12px; width: 2px; background: #b5b9c0;
      justify-self: center; border-radius: 1px;
    }
    .dual-ticks .t.zero {
      background: #7a8089;
      height: 14px;
    }
    .dual-thumb {
      position: absolute; top: 26px; transform: translate(-50%, -50%);
      width: 18px; height: 18px; border-radius: 50%;
      border: 2px solid #fff;
      box-shadow: 0 1px 3px rgba(0,0,0,.25);
      cursor: pointer;
      transition: left .12s ease, background .15s;
      touch-action: none;
    }
    .lbl.top { color: ${THUMB_COLORS.top}; }
    .lbl.other { color: ${THUMB_COLORS.other}; }
    .dual-wrap.coupled ~ .lbl.other { color: ${THUMB_COLORS.otherCoupled}; }
    .dual-thumb.top { background: ${THUMB_COLORS.top}; z-index: 2; }
    .dual-thumb.other {
      background: ${THUMB_COLORS.other}; z-index: 1;
      border-radius: 0 0 12px 12px;
      height: 14px;
      top: 42px;
    }
    .dual-wrap.coupled .dual-thumb.other { background: ${THUMB_COLORS.otherCoupled}; }
    .dual-thumb:focus-visible {
      outline: 2px solid #1a73e8;
      outline-offset: 2px;
    }`;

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

  // The label of the values of one order of magnitude and above.
  // e.g. mag=5 → "100k+", mag=3 → "1k+", mag=0 → "1+", mag=-1 → "0.1+"
  function formatOomLabel(mag) {
    return DR_ROUNDING.formatStep(Math.pow(10, mag)) + '+';
  }

  // Build one lens control inside wrapEl. onDraw runs after every draw. onMove
  // runs after the draw when the user moved a thumb to another stop.
  function createLensControl(wrapEl, { onDraw, onMove }) {
    let topVal = DR_DEFAULTS.offsetTop;
    let otherVal = DR_DEFAULTS.offsetOther;
    let coupled = topVal === otherVal;

    function addChild(parent, tagName, className) {
      const el = document.createElement(tagName);
      el.className = className;
      parent.appendChild(el);
      return el;
    }

    function addThumb(className, label, value) {
      const thumb = addChild(wrapEl, 'div', className);
      for (const [name, text] of [
        ['tabindex', '0'], ['role', 'slider'], ['aria-label', label],
        ['aria-valuemin', String(Math.min(...STOPS))], ['aria-valuemax', String(Math.max(...STOPS))],
        ['aria-valuenow', String(value)],
      ]) thumb.setAttribute(name, text);
      return thumb;
    }

    addChild(wrapEl, 'style', '').textContent = STYLES;
    wrapEl.classList.add('dual-wrap');
    const trackEl = addChild(wrapEl, 'div', 'dual-track');
    const ticksEl = addChild(wrapEl, 'div', 'dual-ticks');
    ticksEl.setAttribute('aria-hidden', 'true');
    ticksEl.style.gridTemplateColumns = `repeat(${STOPS.length}, 1fr)`;
    for (const stop of STOPS) addChild(ticksEl, 'span', stop === 0 ? 't zero' : 't');
    const otherThumb = addThumb('dual-thumb other', 'all other numbers offset', otherVal);
    const topThumb = addThumb('dual-thumb top', 'largest numbers offset', topVal);

    function render() {
      topThumb.style.left = stopPosition(topVal) + '%';
      otherThumb.style.left = stopPosition(otherVal) + '%';
      wrapEl.classList.toggle('coupled', coupled);
      topThumb.setAttribute('aria-valuenow', String(topVal));
      otherThumb.setAttribute('aria-valuenow', String(otherVal));
      onDraw();
    }

    function decouple() {
      if (coupled) {
        coupled = false;
        render();
      }
    }
    function recoupleIfMatched() {
      if (!coupled && otherVal === topVal) {
        coupled = true;
        render();
      }
    }

    // Move the 'top' or 'other' thumb to a stop, then draw and report the move.
    // While the lens control is coupled, this function moves the other thumb with
    // the top thumb.
    function setThumbValue(which, stop) {
      if (which === 'top') {
        if (topVal === stop && (!coupled || otherVal === stop)) return;
        topVal = stop;
        if (coupled) otherVal = stop;
      } else {
        if (otherVal === stop) return;
        otherVal = stop;
      }
      render();
      onMove();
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

    return {
      // The lens the thumbs show, under the settings' own key names.
      lens: () => ({ offsetTop: topVal, offsetOther: otherVal }),
      // Show a lens from the table settings. A new lens with equal offsets draws
      // coupled. The lens already shown keeps its coupling, because a moved
      // thumb's own write can come back here while two thumbs meet in the middle
      // of a drag.
      drawLens({ offsetTop, offsetOther }) {
        const top = snap(offsetTop);
        const other = snap(offsetOther);
        if (top !== topVal || other !== otherVal) coupled = top === other;
        topVal = top;
        otherVal = other;
        render();
      },
    };
  }

  return {
    createLensControl,
    formatOomLabel,
    // Only the tests read the names below.
    THUMB_COLORS,
    STOPS,
    stopPosition,
  };
})();
