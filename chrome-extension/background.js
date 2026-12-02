// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

importScripts('lib/dr-log/index.js', 'app/bus.js');

// Every right-click place but the toolbar icon's own menu, where no table
// sits under the pointer.
const PAGE_MENU_CONTEXTS = ["page", "frame", "selection", "link", "editable", "image", "video", "audio"];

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

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "dr-menu-toggle",
    title: "Simplify",
    contexts: PAGE_MENU_CONTEXTS
  });
  chrome.contextMenus.create({
    id: "dr-menu-toggle-sidebar",
    title: "Simplify and open sidebar",
    contexts: PAGE_MENU_CONTEXTS
  });
  readFeedbackMode().then((mode) => {
    if (mode === 0) return;
    chrome.contextMenus.create({
      id: SUBMIT_MENU_ITEM,
      title: "Submit snapshot",
      contexts: PAGE_MENU_CONTEXTS
    });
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

// A capture is absent on a null answer, from the content script's per-page cap,
// and on no answer: no content script in that tab, or a responder that failed.
// The content script's own log buffer holds a row for the cap.
function pullRedactedCapture(tabId) {
  readFeedbackMode().then((mode) => {
    if (mode === 0) return;
    DR_BUS.request('request:redactedCapture', {}, (capture) => {
      if (!capture) {
        DR_LOG.debug(DR_LOG.formatRow('no redacted capture'));
        return;
      }
      // The inbox sink is not built yet, so the pull ends in this row.
      DR_LOG.debug(DR_LOG.formatRow('redacted capture', { chars: JSON.stringify(capture).length }));
    }, { tabId });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === SUBMIT_MENU_ITEM) {
    pullRedactedCapture(tab.id);
    return;
  }
  DR_BUS.publish('intent:menuClicked', {}, { tabId: tab.id });
  if (info.menuItemId === "dr-menu-toggle-sidebar") openSidebarOnTab(tab.id);
});

chrome.action.onClicked.addListener((tab) => {
  openSidebarOnTab(tab.id);
});
