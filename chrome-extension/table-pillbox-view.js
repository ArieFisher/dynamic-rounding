// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

/**
 * The table pillbox view: the table pillbox's geometry, styles, creation and
 * positioning, the lens popover, the placement checks, the placement record
 * read, the flash and pulse highlights, and the reads of an element's ancestors,
 * of the window's scroll offset, and of an element's box as plain-value data.
 *
 * Module-level state here is drawing state only: button elements, the resize
 * observer, per-table placement fields, and once-only flags. The registry and
 * the active table are held in DR_MODEL (app/model.js). On a press, this view
 * publishes intent:toggleTable on DR_BUS for the controller in content.js. When
 * the lens popover opens it publishes intent:activateTable, and when the user
 * moves a thumb there, intent:changeLens. When a placement check fails, it
 * publishes state:placementFault. Apart from the settings notice subscription
 * below, every other load-time listener this view needs is wired in content.js,
 * which loads after this file.
 */

const DR_TABLE_PILLBOX_VIEW = (() => {
  'use strict';

  const TABLE_PILLBOX_DOT_PX = 10;
  const TABLE_PILLBOX_EXPANDED_WIDTH_PX = 28;
  const TABLE_PILLBOX_EXPANDED_HEIGHT_PX = 16;
  const TABLE_PILLBOX_KNOB_PX = 12;
  const TABLE_PILLBOX_KNOB_INSET_PX = 2;
  const TABLE_PILLBOX_KNOB_TRAVEL_PX = TABLE_PILLBOX_EXPANDED_WIDTH_PX - TABLE_PILLBOX_KNOB_PX - 2 * TABLE_PILLBOX_KNOB_INSET_PX;
  const TABLE_PILLBOX_HIT_PAD_PX = 7;
  const TABLE_PILLBOX_DOT_OVERLAP_PX = 8;
  const TABLE_PILLBOX_DOT_OVERHANG_PX = 2;
  const TABLE_PILLBOX_COLOR_ON = '#3d85c6';
  const TABLE_PILLBOX_COLOR_OFF = '#cccccc';
  // A mouse that only crosses a table pillbox opens nothing, because opening
  // the lens popover changes the active table.
  const LENS_POPOVER_OPEN_DELAY_MS = 500;
  const LENS_POPOVER_CLOSE_DELAY_MS = 300;
  // A mouse that rests on the table pillbox may want the toggle alone, so the
  // lens popover stops covering the page.
  const LENS_POPOVER_FADE_DELAY_MS = 3000;
  const LENS_POPOVER_FADE_MS = 1000;
  const LENS_POPOVER_LONG_PRESS_MS = 500;
  // Wide enough for a long lens label, such as "0.001+ @ 0.05 OoM (i.e. nearest
  // 0.00005)", in the widest system font.
  const LENS_POPOVER_WIDTH_PX = 236;
  // isTablePillboxSpotClipped reads one style per ancestor on every reposition,
  // so this cap bounds that cost per table. Real pages nest a table well under
  // 100 ancestors deep. Ancestors past the cap count as cutting off nothing, and
  // the placement record leaves them out of its chain.
  const TABLE_PILLBOX_CLIP_WALK_CAP = 100;
  // The most cells one pulse reads the box of. The browser reads the box of a
  // delimited block's field from the block's whole text, so 10,000 of them took
  // about 1.5 seconds. Past the cap the pulse reads the first and the last cells
  // of the range, half each: they hold its top and its bottom, and a wider field
  // between them can reach past the pulse's side.
  const RANGE_PULSE_CELL_CAP = 1000;
  // The resize observer places the table pillbox when its observation starts,
  // for a table with a size, and the view places it again after this wait, once
  // the page's entrance animations and centering have run.
  const TABLE_PILLBOX_POSITION_DELAY_MS = 150;
  // Must stay longer than both runs of the drExtRangePulse animation, so the
  // animation ends first.
  const PULSE_CLEANUP_MS = 1500;
  // Overflow values that cut off an element's content at its box.
  const CLIPPING_OVERFLOW = new Set(['hidden', 'scroll', 'auto', 'clip']);
  // Subpixel layout and rounding in the browser keep the drawn dot within a pixel
  // or so of its computed spot; a gap past this many pixels is a placement fault.
  const PLACEMENT_CHECK_TOLERANCE_PX = 2;
  // A page that redraws in a loop would otherwise run checks without end. After
  // this many runs for one table, the view runs no further check for it.
  const PLACEMENT_CHECKS_PER_TABLE = 20;

  // A table → { button, readMaxMagnitude, heldByMouse, pageX, lastSpot,
  // checkTimer }. readMaxMagnitude is the controller's read of a table's max
  // magnitude. heldByMouse is true from a mouse click on the button until the
  // mouse leaves it. pageX is the horizontal spot the button was last given, in
  // page coordinates, and lastSpot the spot of the last reposition. A reposition
  // sets the last three, so a new entry holds none of them.
  const tablePillboxViews = new WeakMap();

  // A table → { checksRun, faultCodes }. faultCodes holds the codes the
  // checks already found for the table. Both limits hold for the life of the
  // page, so they sit apart from the table's entry in tablePillboxViews, which
  // each shape change replaces.
  const placementCheckCounts = new WeakMap();

  function placementCheckCountsOf(table) {
    if (!placementCheckCounts.has(table)) {
      placementCheckCounts.set(table, { checksRun: 0, faultCodes: new Set() });
    }
    return placementCheckCounts.get(table);
  }

  // The view's one resize observer, created with the first table pillbox. A
  // frame in which several tables change size arrives as one callback, so the
  // view repositions every table pillbox once.
  let tablePillboxResizeObserver = null;

  function redrawTablePillbox(table) {
    const view = tablePillboxViews.get(table);
    if (!view) return;
    view.button.setAttribute('aria-pressed', DR_MODEL.isTableOn(table) ? 'true' : 'false');
  }

  function removeTablePillbox(table) {
    const view = tablePillboxViews.get(table);
    if (!view) return;
    if (view.button.parentElement) {
      view.button.parentElement.removeChild(view.button);
    }
    if (tablePillboxResizeObserver) tablePillboxResizeObserver.unobserve(table);
    clearTimeout(view.checkTimer);
    // Deleted first, so closing the lens popover repositions nothing.
    tablePillboxViews.delete(table);
    closeLensPopoverOf(table);
  }

  // The settings notice names no table, and the shape check writes the settings
  // of a table that is not active, so on each settings notice this subscriber
  // redraws every table pillbox. It runs before the controller applies the
  // written settings, and the controller redraws the lens popover after.
  DR_BUS.subscribe('state:settingsChanged', () => {
    DR_MODEL.getRegisteredTables().forEach(redrawTablePillbox);
  });

  function appendStyleSheet(cssText) {
    const style = document.createElement('style');
    style.textContent = cssText;
    (document.head || document.documentElement).appendChild(style);
  }

  let tablePillboxStyleInjected = false;
  function ensureTablePillboxStyleInjected() {
    if (tablePillboxStyleInjected) return;
    const expandedLook = (buttons) => {
      const select = (suffix) => buttons.map((b) => b + suffix).join(',\n');
      return `
      ${select(' .dr-ext-table-pillbox-dot')} {
        width: ${TABLE_PILLBOX_EXPANDED_WIDTH_PX}px;
        height: ${TABLE_PILLBOX_EXPANDED_HEIGHT_PX}px;
        border-radius: 999px;
      }
      ${select(' .dr-ext-table-pillbox-knob')} {
        opacity: 1;
      }
      ${select('[aria-pressed="true"] .dr-ext-table-pillbox-knob')} {
        left: ${TABLE_PILLBOX_KNOB_INSET_PX + TABLE_PILLBOX_KNOB_TRAVEL_PX}px;
      }`;
    };
    appendStyleSheet(`
      .dr-ext-table-pillbox {
        position: absolute;
        z-index: 2147483646;
        display: inline-flex;
        justify-content: flex-end;
        align-items: flex-start;
        padding: ${TABLE_PILLBOX_HIT_PAD_PX}px;
        background: transparent;
        border: 0;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      .dr-ext-table-pillbox-dot {
        position: relative;
        display: block;
        width: ${TABLE_PILLBOX_DOT_PX}px;
        height: ${TABLE_PILLBOX_DOT_PX}px;
        border-radius: 50%;
        background: ${TABLE_PILLBOX_COLOR_OFF};
        transition: width .18s ease, height .18s ease, border-radius .18s ease, background .2s ease;
      }
      .dr-ext-table-pillbox[aria-pressed="true"] .dr-ext-table-pillbox-dot {
        background: ${TABLE_PILLBOX_COLOR_ON};
      }
      .dr-ext-table-pillbox-knob {
        position: absolute;
        top: 50%;
        left: ${TABLE_PILLBOX_KNOB_INSET_PX}px;
        transform: translateY(-50%);
        width: ${TABLE_PILLBOX_KNOB_PX}px;
        height: ${TABLE_PILLBOX_KNOB_PX}px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 2px rgba(0,0,0,.35);
        opacity: 0;
        transition: opacity .12s ease, left .2s ease;
      }
      ${expandedLook(['.dr-ext-table-pillbox.expanded', '.dr-ext-table-pillbox:focus-visible'])}
      @media (hover: hover) and (pointer: fine) {
        ${expandedLook(['.dr-ext-table-pillbox:hover'])}
      }
      .dr-ext-table-pillbox:focus-visible { outline: 2px solid ${TABLE_PILLBOX_COLOR_ON}!important; outline-offset: 2px; }
    `);
    tablePillboxStyleInjected = true;
  }

  // The walk follows parentElement alone, so it ends at a shadow root, and it
  // stops at the page body, whose overflow the window scroll covers. Returns true
  // when the cap left ancestors unread. It builds no list, because
  // positionTablePillbox calls it on every scroll.
  function walkClipAncestors(start, visit) {
    let el = start.parentElement;
    for (let i = 0; el && el !== document.body; i++) {
      if (i === TABLE_PILLBOX_CLIP_WALK_CAP) return true;
      if (visit(el)) return false;
      el = el.parentElement;
    }
    return false;
  }

  // The table pillbox sits in the page body, outside every page area, so no box
  // around the table cuts it off. positionTablePillbox shows it only while its
  // spot sits inside every box around the table that cuts off its content, every
  // page area included. x and y are window coordinates.
  function isTablePillboxSpotClipped(table, x, y) {
    let clipped = false;
    walkClipAncestors(table, (el) => {
      const style = window.getComputedStyle(el);
      const clipsX = CLIPPING_OVERFLOW.has(style.overflowX);
      const clipsY = CLIPPING_OVERFLOW.has(style.overflowY);
      if (clipsX || clipsY) {
        const box = el.getBoundingClientRect();
        clipped = (clipsX && (x < box.left || x > box.right)) ||
          (clipsY && (y < box.top || y > box.bottom));
      }
      return clipped;
    });
    return clipped;
  }

  function windowScrollOffset() {
    return {
      x: window.scrollX || 0,
      y: window.scrollY || 0,
    };
  }

  // The one computation of where the table pillbox goes and whether it hides;
  // docs/design.md ("A capture holds where its subject's table pillbox goes and
  // where the browser drew it") holds the reason. spotX and spotY are the centre
  // of the dot, over the table's top-right corner, in window coordinates.
  // hiddenReason is null when the table pillbox shows.
  function computeTablePillboxPlacement(table) {
    const rect = table.getBoundingClientRect();
    const spotX = rect.right + TABLE_PILLBOX_DOT_OVERHANG_PX - TABLE_PILLBOX_DOT_PX / 2;
    const spotY = rect.top + TABLE_PILLBOX_DOT_OVERLAP_PX - TABLE_PILLBOX_DOT_PX / 2;
    let hiddenReason = null;
    if (rect.width === 0 && rect.height === 0) {
      hiddenReason = 'zero-size';
    } else if (window.getComputedStyle(table).visibility === 'hidden') {
      hiddenReason = 'hidden-style';
    } else if (isTablePillboxSpotClipped(table, spotX, spotY)) {
      hiddenReason = 'clipped';
    }
    return { rect, spotX, spotY, hiddenReason };
  }

  // A settings write can register a table that has no table pillbox, and the
  // create-time wait can end after removeTablePillbox, so the function skips
  // such a table.
  function positionTablePillbox(table) {
    const view = tablePillboxViews.get(table);
    if (!view) return;
    const { button } = view;
    const { spotX, spotY, hiddenReason } = computeTablePillboxPlacement(table);
    const { x: scrollX, y: scrollY } = windowScrollOffset();
    // A toggle or a moved thumb can change the table's width. While the lens
    // popover is open, or the mouse that clicked is still there, the table pillbox
    // keeps its horizontal spot on the page, so neither one moves away from the
    // pointer.
    const isOpen = !!lensPopover && lensPopover.table === table;
    if (!isOpen && !view.heldByMouse) view.pageX = spotX + scrollX;
    view.lastSpot = { x: view.pageX - scrollX, y: spotY };
    schedulePlacementChecks(table, view);
    if (hiddenReason) {
      button.style.display = 'none';
      view.heldByMouse = false;
      closeLensPopoverOf(table);
      return;
    }
    button.style.display = '';
    // The button's padding surrounds the dot.
    const buttonLeft = view.pageX - TABLE_PILLBOX_DOT_PX / 2 - TABLE_PILLBOX_HIT_PAD_PX;
    const buttonTop  = spotY + scrollY - TABLE_PILLBOX_DOT_PX / 2 - TABLE_PILLBOX_HIT_PAD_PX;
    button.style.left = buttonLeft + 'px';
    button.style.top  = buttonTop  + 'px';
    if (isOpen) positionLensPopover();
  }

  // The placement checks (docs/design.md, "Feedback mode"). They change nothing
  // on the page. A burst of positioning restarts one wait per table, so a scroll
  // adds that wait and no other work.
  function schedulePlacementChecks(table, view) {
    if (placementCheckCountsOf(table).checksRun >= PLACEMENT_CHECKS_PER_TABLE) return;
    clearTimeout(view.checkTimer);
    view.checkTimer = setTimeout(() => runPlacementChecks(table), DR_DETECTION_SETTINGS.settleDelayMs);
  }

  // document.elementFromPoint returns null for a point outside the window, so the
  // window check only saves the read.
  function elementAtPoint(x, y) {
    const insideWindow = x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;
    return insideWindow ? document.elementFromPoint(x, y) : null;
  }

  function findPlacementFaultCodes(table, view) {
    const { button } = view;
    if (!button.parentElement) return [];
    if (table.isConnected === false) return ['left-behind'];
    const { spotX, spotY, hiddenReason } = computeTablePillboxPlacement(table);
    const codes = [];
    if (hiddenReason === 'clipped') {
      const atSpot = elementAtPoint(spotX, spotY);
      if (atSpot && table.contains(atSpot)) codes.push('hidden-on-visible-spot');
      return codes;
    }
    if (hiddenReason || button.style.display === 'none') return codes;
    // The dot's top-left corner sits at the button's padding whether or not the
    // button is expanded, so the collapsed dot's centre, read here, stays on the
    // dot.
    const box = button.getBoundingClientRect();
    const dotX = box.left + TABLE_PILLBOX_HIT_PAD_PX + TABLE_PILLBOX_DOT_PX / 2;
    const dotY = box.top + TABLE_PILLBOX_HIT_PAD_PX + TABLE_PILLBOX_DOT_PX / 2;
    const last = view.lastSpot;
    if (last && Math.hypot(dotX - last.x, dotY - last.y) > PLACEMENT_CHECK_TOLERANCE_PX) {
      codes.push('spot-mismatch');
    }
    const atDot = elementAtPoint(dotX, dotY);
    const isLensPopover = !!lensPopover && atDot === lensPopover.hostEl;
    if (atDot && !button.contains(atDot) && !isLensPopover) codes.push('covered');
    return codes;
  }

  function runPlacementChecks(table) {
    const view = tablePillboxViews.get(table);
    if (!view) return;
    const counts = placementCheckCountsOf(table);
    counts.checksRun++;
    // A table outside the registry has no place, and the capture would name the
    // table under the last right-click instead.
    const place = DR_MODEL.getRegisteredTables().indexOf(table);
    for (const code of findPlacementFaultCodes(table, view)) {
      if (counts.faultCodes.has(code)) continue;
      counts.faultCodes.add(code);
      if (place !== -1) DR_BUS.publish('state:placementFault', { code, place });
    }
  }

  function plainBox(rect) {
    return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  }

  // The placement record of one table, read at capture time: the view's
  // computation now, beside the spot and the drawn box of the view's last
  // reposition. docs/design.md ("A capture holds where its subject's table
  // pillbox goes and where the browser drew it") holds the reason. The chain's
  // position values and transform flags are read here alone, never on the scroll
  // path.
  function readTablePillboxPlacement(table) {
    const { rect, spotX, spotY, hiddenReason } = computeTablePillboxPlacement(table);
    const view = tablePillboxViews.get(table);
    const button = view ? view.button : null;
    const shown = !!button && !!button.parentElement && button.style.display !== 'none';
    const chain = [];
    const chainCut = walkClipAncestors(table, (el) => {
      const style = window.getComputedStyle(el);
      chain.push({
        overflowX: style.overflowX || null,
        overflowY: style.overflowY || null,
        position: style.position || null,
        transformed: !!style.transform && style.transform !== 'none',
        box: plainBox(el.getBoundingClientRect()),
      });
      return false;
    });
    return {
      shown,
      hiddenReason,
      spot: { x: spotX, y: spotY },
      lastSpot: (view && view.lastSpot) || null,
      drawnBox: shown ? plainBox(button.getBoundingClientRect()) : null,
      tableBox: plainBox(rect),
      chain,
      chainCut,
    };
  }

  function createTablePillbox(table, readMaxMagnitude) {
    ensureTablePillboxStyleInjected();

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dr-ext-table-pillbox';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'Simplify table');

    const dot = document.createElement('span');
    dot.className = 'dr-ext-table-pillbox-dot';

    const knob = document.createElement('span');
    knob.className = 'dr-ext-table-pillbox-knob';

    dot.appendChild(knob);
    button.appendChild(dot);

    (document.body || document.documentElement).appendChild(button);

    setTimeout(() => {
      positionTablePillbox(table);
    }, TABLE_PILLBOX_POSITION_DELAY_MS);

    const view = { button, readMaxMagnitude, heldByMouse: false };
    button.addEventListener('pointerenter', (e) => openLensPopoverAfterMouse(table, e));
    button.addEventListener('pointerleave', (e) => {
      closeLensPopoverAfterMouse(e);
      if (!view.heldByMouse) return;
      view.heldByMouse = false;
      positionTablePillbox(table);
    });

    // A touch or a pen does not hover, so a long press opens the lens popover.
    let touchPress = false;
    let longPressed = false;
    let longPressTimer;
    button.addEventListener('pointerdown', (e) => {
      touchPress = (e.pointerType === 'touch' || e.pointerType === 'pen') && !e.button;
      longPressed = false;
      if (!touchPress) return;
      longPressTimer = setTimeout(() => {
        openLensPopover(table);
        longPressed = !!lensPopover;
      }, LENS_POPOVER_LONG_PRESS_MS);
    });
    for (const pressEnd of ['pointerup', 'pointerleave', 'pointercancel']) {
      button.addEventListener(pressEnd, () => clearTimeout(longPressTimer));
    }
    // The browser's own long-press menu would cover the lens popover.
    button.addEventListener('contextmenu', (e) => {
      if (touchPress) e.preventDefault();
    });

    // Each click is one press, by mouse, touch, pen, or keyboard, except the one
    // the browser fires when a long press ends. A long press that slides off the
    // button fires none, so a keyboard click, whose detail is 0, always counts.
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const endsLongPress = longPressed && e.detail !== 0;
      if (endsLongPress) return;
      view.heldByMouse = e.pointerType === 'mouse';
      DR_BUS.publish('intent:toggleTable', { table });
      // A mouse that just turned the table on already rests on the button.
      openLensPopoverAfterMouse(table, e);
    });

    button.addEventListener('keydown', (e) => {
      // The browser fires a click on the button on Enter, so a click call here would press twice.
      if (e.key === 'Enter') e.stopPropagation();
    });

    button.addEventListener('mousedown', (e) => e.stopPropagation());

    // A table that changes size moves every table after it on the page, and a
    // moved table's own size does not change, so one callback repositions all.
    if (!tablePillboxResizeObserver) {
      tablePillboxResizeObserver = new ResizeObserver(repositionAllTablePillboxes);
    }
    tablePillboxViews.set(table, view);
    tablePillboxResizeObserver.observe(table);
  }

  // --- The lens popover ---
  //
  // The page holds one at most, or null: { table, button, hostEl, topLabelEl,
  // otherLabelEl, lensControl, maxMag }. maxMag is the max magnitude the lens
  // labels show. Its table is on: a table that is off shows its
  // original values, so a moved thumb would change nothing the user sees.
  let lensPopover = null;
  // The one wait a mouse starts: to open the lens popover, to fade it, or to
  // close it.
  let lensPopoverTimer;

  // An open lens popover stays only for a mouse that moves onto it.
  function openLensPopoverAfterMouse(table, e) {
    if (e.pointerType !== 'mouse') return;
    if (lensPopover && lensPopover.table === table) {
      fadeLensPopoverIfUnused();
      return;
    }
    clearTimeout(lensPopoverTimer);
    lensPopoverTimer = setTimeout(() => {
      openLensPopover(table);
      if (lensPopover) fadeLensPopoverIfUnused();
    }, LENS_POPOVER_OPEN_DELAY_MS);
  }

  function fadeLensPopoverIfUnused() {
    keepLensPopover();
    lensPopoverTimer = setTimeout(() => {
      const { style } = lensPopover.hostEl;
      style.transition = `opacity ${LENS_POPOVER_FADE_MS}ms`;
      style.opacity = '0';
      closeLensPopoverAfter(LENS_POPOVER_FADE_MS);
    }, LENS_POPOVER_FADE_DELAY_MS);
  }

  // Stops the wait to close, and returns a fading lens popover to full strength
  // at once.
  function keepLensPopover() {
    clearTimeout(lensPopoverTimer);
    const { style } = lensPopover.hostEl;
    style.transition = 'none';
    style.opacity = '1';
  }

  function closeLensPopoverAfter(delayMs) {
    clearTimeout(lensPopoverTimer);
    lensPopoverTimer = setTimeout(closeLensPopover, delayMs);
  }

  // The wait gives the mouse time to cross between the table pillbox and the
  // lens popover. A drag holds the pointer on its thumb, so the browser fires no
  // pointerleave until the drag ends.
  function closeLensPopoverAfterMouse(e) {
    if (e.pointerType === 'mouse') closeLensPopoverAfter(LENS_POPOVER_CLOSE_DELAY_MS);
  }

  function closeLensPopover() {
    clearTimeout(lensPopoverTimer);
    if (!lensPopover) return;
    const { table, button, hostEl } = lensPopover;
    lensPopover = null;
    hostEl.remove();
    button.classList.remove('expanded');
    document.removeEventListener('pointerdown', closeLensPopoverOnPressOutside, true);
    document.removeEventListener('keydown', closeLensPopoverOnEscape, true);
    positionTablePillbox(table);
  }

  function closeLensPopoverOf(table) {
    if (lensPopover && lensPopover.table === table) closeLensPopover();
  }

  function closeLensPopoverOnPressOutside(e) {
    if (e.target !== lensPopover.hostEl && !lensPopover.button.contains(e.target)) closeLensPopover();
  }

  function closeLensPopoverOnEscape(e) {
    if (e.key === 'Escape') closeLensPopover();
  }

  // A table pillbox can go or hide during the wait to open, and then its table
  // must not become active.
  //
  // The lens popover sits in a closed shadow root, so the page's styles do not
  // reach the lens control.
  function openLensPopover(table) {
    closeLensPopover();
    const view = tablePillboxViews.get(table);
    if (!view || view.button.style.display === 'none' || !DR_MODEL.isTableOn(table)) return;
    if (table !== DR_MODEL.getActiveTable()) {
      DR_BUS.publish('intent:activateTable', { table, change: 'switched' });
    }

    const hostEl = document.createElement('div');
    // all: initial leaves the page's text direction in place.
    hostEl.style.cssText = 'all: initial; direction: ltr; position: absolute; z-index: 2147483647;';
    const cardEl = document.createElement('div');
    cardEl.style.cssText = `width: ${LENS_POPOVER_WIDTH_PX}px; box-sizing: border-box; padding: 6px 12px;` +
      'background: #fff; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,.3);' +
      'font: 10px/13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; white-space: nowrap;';
    hostEl.attachShadow({ mode: 'closed' }).appendChild(cardEl);
    const topLabelEl = document.createElement('div');
    const wrapEl = document.createElement('div');
    const otherLabelEl = document.createElement('div');
    topLabelEl.className = 'lbl top';
    otherLabelEl.className = 'lbl other';
    for (const el of [topLabelEl, wrapEl, otherLabelEl]) cardEl.appendChild(el);
    // The lens control is taller than its thumbs, so each lens label moves into
    // the blank space beside them.
    wrapEl.style.cssText = 'margin: -11px 0 -3px;';

    const popover = { table, button: view.button, hostEl, topLabelEl, otherLabelEl,
      maxMag: view.readMaxMagnitude(table) };
    // A drag outlives a lens popover that closes under it, and its table may
    // have left the registry by then, so a closed one publishes nothing.
    popover.lensControl = DR_LENS_CONTROL.createLensControl(wrapEl, {
      onDraw: () => drawLensLabels(popover),
      onMove() {
        if (lensPopover !== popover) return;
        DR_BUS.publish('intent:changeLens', Object.assign({ table }, popover.lensControl.lens()));
      },
    });

    hostEl.addEventListener('pointerenter', keepLensPopover);
    hostEl.addEventListener('pointerleave', closeLensPopoverAfterMouse);
    hostEl.addEventListener('mousedown', (e) => e.stopPropagation());
    hostEl.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('pointerdown', closeLensPopoverOnPressOutside, true);
    document.addEventListener('keydown', closeLensPopoverOnEscape, true);

    view.button.classList.add('expanded');
    (document.body || document.documentElement).appendChild(hostEl);
    lensPopover = popover;
    popover.lensControl.drawLens(DR_MODEL.getTableSettings(table));
    positionLensPopover();
  }

  // The controller calls this function after each apply, which has just frozen
  // the table's max magnitude from its dataset.
  function redrawLensPopoverOf(table) {
    if (!lensPopover || lensPopover.table !== table) return;
    if (!DR_MODEL.isTableOn(table)) {
      closeLensPopover();
      return;
    }
    lensPopover.maxMag = DR_MODEL.getTableMaxMagnitude(table);
    lensPopover.lensControl.drawLens(DR_MODEL.getTableSettings(table));
  }

  // Each lens label states which values a thumb rounds, and the step they round
  // to as a multiple of one order of magnitude. Every value in the top band
  // rounds to one step, so the top lens label also gives the step itself. With
  // no max magnitude, both are blank.
  function drawLensLabels({ topLabelEl, otherLabelEl, lensControl, maxMag }) {
    if (maxMag === null) {
      topLabelEl.textContent = otherLabelEl.textContent = '\u00a0';
      return;
    }
    const { formatStep, stepForOffset } = DR_ROUNDING;
    const { offsetTop, offsetOther } = lensControl.lens();
    const bound = Math.pow(10, maxMag);
    const multipleOf = (offset) => `${formatStep(stepForOffset(1, offset))} OoM`;
    topLabelEl.textContent = `${DR_LENS_CONTROL.formatOomLabel(maxMag)} @ ${multipleOf(offsetTop)}` +
      ` (i.e. nearest ${formatStep(stepForOffset(bound, offsetTop))})`;
    otherLabelEl.textContent = `<${formatStep(bound)} @ ${multipleOf(offsetOther)}`;
  }

  // Above the expanded table pillbox, with their right edges in line, so the
  // lens popover covers none of the table's values while a thumb moves. It goes
  // below when the window has no room above. The button's top-left corner stays
  // in place while the button expands, so the lens popover is placed from that
  // corner. It reads the button's own left and top, because both elements sit in
  // the page body, and a page that positions its body shifts both by the same
  // distance.
  function positionLensPopover() {
    const { hostEl, button } = lensPopover;
    const corner = button.getBoundingClientRect();
    const toLeft = TABLE_PILLBOX_HIT_PAD_PX + TABLE_PILLBOX_EXPANDED_WIDTH_PX - LENS_POPOVER_WIDTH_PX;
    const toBelow = TABLE_PILLBOX_EXPANDED_HEIGHT_PX + 2 * TABLE_PILLBOX_HIT_PAD_PX;
    const height = hostEl.getBoundingClientRect().height;
    hostEl.style.left = parseFloat(button.style.left) + Math.max(-corner.left, toLeft) + 'px';
    hostEl.style.top = parseFloat(button.style.top) + (corner.top >= height ? -height : toBelow) + 'px';
  }

  function repositionAllTablePillboxes() {
    for (const table of DR_MODEL.getRegisteredTables()) {
      positionTablePillbox(table);
    }
  }

  // The view appends each table pillbox to the page body, outside its table, so
  // a walk up from an element inside one finds no table; this lookup does.
  function tableOfTablePillbox(el) {
    return DR_MODEL.getRegisteredTables().find((table) => {
      const view = tablePillboxViews.get(table);
      return !!view && view.button.contains(el);
    }) || null;
  }

  // A scroll event fires on the element that scrolled and does not bubble, so
  // the scroll listener runs in the capture phase: it runs on a page area's
  // scroll as well as the window's. The listener needs no throttle, because the
  // browser fires at most one scroll event per scrolling element per frame.
  function addScrollResizeListeners() {
    window.addEventListener('scroll', repositionAllTablePillboxes, { capture: true, passive: true });
    window.addEventListener('resize', repositionAllTablePillboxes, { passive: true });
  }

  let highlightStyleInjected = false;
  function ensureHighlightStyleInjected() {
    if (highlightStyleInjected) return;
    // The whole-table outline sits inside the table's edge: a page box that
    // cuts off its content at the table's edge, such as a chat page's table
    // card, would cut off an outline drawn outside it.
    appendStyleSheet(`
      @keyframes drExtActiveFlash {
        0%   { outline: 2px solid rgba(66, 133, 244, 0.95); outline-offset: -2px; }
        100% { outline: 2px solid rgba(66, 133, 244, 0);    outline-offset: -2px; }
      }
      .dr-ext-active-flash {
        animation: drExtActiveFlash 1s ease-out;
      }
      @keyframes drExtRangePulse {
        0%   { border-color: rgba(255,255,255,0.0);  box-shadow: 0 0 0 2px rgba(66,133,244,0.0); }
        25%  { border-color: rgba(255,255,255,0.55); box-shadow: 0 0 0 2px rgba(66,133,244,0.6); }
        50%  { border-color: rgba(255,255,255,0.0);  box-shadow: 0 0 0 2px rgba(66,133,244,0.0); }
        75%  { border-color: rgba(255,255,255,0.55); box-shadow: 0 0 0 2px rgba(66,133,244,0.6); }
        100% { border-color: rgba(255,255,255,0.0);  box-shadow: 0 0 0 2px rgba(66,133,244,0.0); }
      }
      .dr-ext-range-pulse {
        position: absolute;
        pointer-events: none;
        z-index: 2147483647;
        border: 2px solid rgba(255,255,255,0.0);
        border-radius: 2px;
        box-sizing: border-box;
        animation: drExtRangePulse 0.6s ease-in-out 2;
      }
    `);
    highlightStyleInjected = true;
  }

  function flashActiveTable(table) {
    ensureHighlightStyleInjected();
    table.classList.remove('dr-ext-active-flash');
    // Force reflow so the animation restarts when re-added.
    void table.offsetWidth;
    table.classList.add('dr-ext-active-flash');
  }

  // The overlay goes in the page body so it never wraps or alters the page's
  // cells. Cells come from the table adapter, because table.rows and row.cells
  // exist only on native tables.
  function flashRangePulse(table, ranges) {
    if (!ranges) {
      flashActiveTable(table);
      return;
    }

    // The grid column, the same number the rounding pass gates on.
    const matchedCells = DR_ADAPTERS.makeAdapter(table).getRows().flatMap((row, r) =>
      row.getCells().filter((cellObj) => DR_SETTINGS.isInRanges(r, cellObj.columnIndex, ranges)));

    const half = RANGE_PULSE_CELL_CAP / 2;
    const measuredCells = matchedCells.filter((_, i) => i < half || i >= matchedCells.length - half);
    // An empty field of a delimited block draws no box.
    const rects = measuredCells.map((cellObj) => cellObj.getRect()).filter(Boolean);
    if (rects.length === 0) {
      flashActiveTable(table);
      return;
    }

    const top = Math.min(...rects.map((rect) => rect.top));
    const left = Math.min(...rects.map((rect) => rect.left));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    const right = Math.max(...rects.map((rect) => rect.right));

    // Page coordinates, so the overlay stays put on scrollable pages.
    const { x: scrollX, y: scrollY } = windowScrollOffset();
    ensureHighlightStyleInjected();
    const overlay = document.createElement('div');
    overlay.className = 'dr-ext-range-pulse';
    overlay.style.top    = (top + scrollY) + 'px';
    overlay.style.left   = (left + scrollX) + 'px';
    overlay.style.width  = (right - left) + 'px';
    overlay.style.height = (bottom - top) + 'px';

    // The timeout removes the overlay when animationend never fires.
    const cleanup = () => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };
    overlay.addEventListener('animationend', cleanup);
    setTimeout(cleanup, PULSE_CLEANUP_MS);

    (document.body || document.documentElement).appendChild(overlay);
  }

  return {
    removeTablePillbox,
    walkClipAncestors,
    windowScrollOffset,
    plainBox,
    readTablePillboxPlacement,
    createTablePillbox,
    redrawLensPopoverOf,
    tableOfTablePillbox,
    addScrollResizeListeners,
    flashActiveTable,
    flashRangePulse,

    // Only the tests read these names. A plain key would keep the value from
    // the load, so each variable the tests reset has a getter and a setter.
    TABLE_PILLBOX_DOT_PX,
    TABLE_PILLBOX_KNOB_TRAVEL_PX,
    TABLE_PILLBOX_HIT_PAD_PX,
    TABLE_PILLBOX_DOT_OVERLAP_PX,
    TABLE_PILLBOX_DOT_OVERHANG_PX,
    LENS_POPOVER_OPEN_DELAY_MS,
    LENS_POPOVER_CLOSE_DELAY_MS,
    LENS_POPOVER_FADE_DELAY_MS,
    LENS_POPOVER_FADE_MS,
    LENS_POPOVER_LONG_PRESS_MS,
    closeLensPopover,
    TABLE_PILLBOX_CLIP_WALK_CAP,
    PLACEMENT_CHECKS_PER_TABLE,
    tablePillboxViews,
    redrawTablePillbox,
    positionTablePillbox,
    runPlacementChecks,
    ensureHighlightStyleInjected,
    get tablePillboxResizeObserver() { return tablePillboxResizeObserver; },
    set tablePillboxResizeObserver(value) { tablePillboxResizeObserver = value; },
    get tablePillboxStyleInjected() { return tablePillboxStyleInjected; },
    set tablePillboxStyleInjected(value) { tablePillboxStyleInjected = value; },
    get highlightStyleInjected() { return highlightStyleInjected; },
    set highlightStyleInjected(value) { highlightStyleInjected = value; },
  };
})();
