// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

importScripts('lib/dr-log/index.js', 'app/bus.js');

// Every right-click place but the toolbar icon's own menu, where no table
// sits under the pointer.
const PAGE_MENU_CONTEXTS = ["page", "frame", "selection", "link", "editable", "image", "video", "audio"];

const TOGGLE_WITH_SIDEBAR_MENU_ITEM = "dr-menu-toggle-sidebar";
const SUBMIT_MENU_ITEM = "dr-menu-submit";

// The local configuration file: docs/design.md, "Feedback mode".
// Guard: never list this file under web_accessible_resources in the manifest.
// A page can read a web-accessible file, and the inbox token goes in this file.
const LOCAL_CONFIGURATION_FILE = "config.local.json";

// Read on each use, because the service worker holds no state (docs/design.md).
// Written as a then chain with no await: the test suite reads the result
// within the call, through a fetch stand-in that settles at once.
function readFeedbackMode() {
  return fetch(chrome.runtime.getURL(LOCAL_CONFIGURATION_FILE))
    .then((response) => (response.ok ? response.json() : null))
    .then((config) => (config && [1, 2].includes(config.feedbackMode) ? config.feedbackMode : 0),
      () => 0);
}

function createMenuItem(id, title) {
  chrome.contextMenus.create({ id, title, contexts: PAGE_MENU_CONTEXTS });
}

chrome.runtime.onInstalled.addListener(() => {
  createMenuItem("dr-menu-toggle", "Simplify");
  createMenuItem(TOGGLE_WITH_SIDEBAR_MENU_ITEM, "Simplify and open sidebar");
  readFeedbackMode().then((mode) => {
    if (mode === 0) return;
    createMenuItem(SUBMIT_MENU_ITEM, "Submit snapshot");
  });
});

// Chrome opens the sidebar only when this call runs in direct response to the
// user's click, so a caller runs this before any await of its own.
async function openSidebarOnTab(tabId) {
  try {
    await chrome.sidePanel.open({ tabId });
  } catch (e) {
    DR_LOG.warnError('open sidebar', e);
  }
}

// A redacted capture is absent on a null answer, from the content script's
// per-page cap, and on no answer: no content script in that tab, or a responder
// that failed.
//
// The request holds the table's place and the fault code for a placement
// fault, and nothing for a menu submit. minMode is the lowest feedback mode
// that runs the pull.
function pullRedactedCapture(tabId, request, minMode) {
  readFeedbackMode().then((mode) => {
    if (mode < minMode) return;
    DR_BUS.request('request:redactedCapture', request, (capture) => {
      if (!capture) {
        DR_LOG.debug(DR_LOG.formatRow('no redacted capture'));
        return;
      }
      // The upload to the inbox is not built yet, so the pull ends in this row.
      DR_LOG.debug(DR_LOG.formatRow('redacted capture', { chars: JSON.stringify(capture).length }));
    }, { tabId });
  });
}

// The content script publishes a placement fault at every feedback mode, so it
// never reads the mode (docs/design.md, "Feedback mode"); this subscriber drops
// the message below mode 2.
DR_BUS.subscribe('state:placementFault', (fault, meta) => {
  if (meta.tabId === null) return;
  pullRedactedCapture(meta.tabId, { place: fault.place, code: fault.code }, 2);
});

// The content script runs in the top frame alone, so after a right-click in an
// embedded frame, the right-click the content script last recorded sits on
// another spot, and the redacted capture would hold the wrong table. Chrome's
// documentation, read 2026-12-02:
//   contextMenus, OnClickData.frameId: "The ID of the frame of the element
//   where the context menu was clicked, if it was in a frame." frameUrl has
//   the same wording. That page does not state the top frame's value.
//   runtime, MessageSender.frameId: "0 for top-level frames, positive for
//   child frames."
//   content_scripts, all_frames: "Defaults to false, meaning that only the
//   top frame is matched."
//   tabs.sendMessage, options.frameId: "Send a message to a specific frame
//   identified by frameId instead of all frames in the tab."
// An absent frameId and a frameId of 0 both read as the top frame, which
// covers both readings of the contextMenus page.
function isFromEmbeddedFrame(info) {
  return info.frameId !== undefined && info.frameId !== 0;
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === SUBMIT_MENU_ITEM) {
    if (isFromEmbeddedFrame(info)) {
      DR_LOG.debug(DR_LOG.formatRow('submit dropped', { reason: 'embedded-frame' }));
      return;
    }
    pullRedactedCapture(tab.id, {}, 1);
    return;
  }
  DR_BUS.publish('intent:menuClicked', {}, { tabId: tab.id });
  if (info.menuItemId === TOGGLE_WITH_SIDEBAR_MENU_ITEM) openSidebarOnTab(tab.id);
});

chrome.action.onClicked.addListener((tab) => {
  openSidebarOnTab(tab.id);
});
