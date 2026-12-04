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
// within the call, through a fetch stand-in that settles at once. Answers the
// parsed file, or null for a missing or unreadable file.
function readLocalConfiguration() {
  return fetch(chrome.runtime.getURL(LOCAL_CONFIGURATION_FILE))
    .then((response) => (response.ok ? response.json() : null))
    .then((config) => (config && typeof config === 'object' ? config : null), () => null);
}

function feedbackModeOf(config) {
  return config && [1, 2].includes(config.feedbackMode) ? config.feedbackMode : 0;
}

function createMenuItem(id, title) {
  chrome.contextMenus.create({ id, title, contexts: PAGE_MENU_CONTEXTS });
}

chrome.runtime.onInstalled.addListener(() => {
  createMenuItem("dr-menu-toggle", "Simplify");
  createMenuItem(TOGGLE_WITH_SIDEBAR_MENU_ITEM, "Simplify and open sidebar");
  readLocalConfiguration().then((config) => {
    if (feedbackModeOf(config) === 0) return;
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
  readLocalConfiguration().then((config) => {
    if (feedbackModeOf(config) < minMode) return;
    // Checked before the pull, so a capture that cannot upload spends none of
    // the content script's answers on the page.
    const inbox = inboxOf(config);
    if (!inbox) {
      DR_LOG.warn(DR_LOG.formatRow('upload skipped', { reason: 'no-inbox' }));
      return;
    }
    DR_BUS.request('request:redactedCapture', request, (capture) => {
      if (!capture) {
        DR_LOG.debug(DR_LOG.formatRow('no redacted capture'));
        return;
      }
      uploadRedactedCapture(inbox, capture);
    }, { tabId });
  });
}

// GitHub's names for an owner and a repository: letters, digits, hyphens,
// and, in a repository name, dots and underscores, but never "." or "..",
// which would turn the call's address into another one.
const INBOX_REPO_PATTERN = /^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9._-]+$/;
// An estimate: a redacted capture stays under one megabyte, which GitHub
// takes well within this time. At the limit the call fails with a warn row.
const INBOX_UPLOAD_TIMEOUT_MS = 30000;

// The inbox repository and token from the local configuration file, or null
// when either is missing or malformed.
function inboxOf(config) {
  const repo = config.inboxRepo;
  const token = config.inboxToken;
  if (typeof repo !== 'string' || !INBOX_REPO_PATTERN.test(repo) || typeof token !== 'string' || !token) {
    return null;
  }
  return { repo, token };
}

// The file's name in the inbox: captures/YYYY-MM-DD/HHMMSS-<8 hex>.json, in
// UTC. The random part keeps two captures in one second apart, since GitHub
// refuses to create a file whose path exists.
function inboxPath(now) {
  const iso = now.toISOString();
  const random = Array.from(crypto.getRandomValues(new Uint8Array(4)),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
  return 'captures/' + iso.slice(0, 10) + '/' + iso.slice(11, 19).replace(/:/g, '') + '-' + random + '.json';
}

// GitHub's contents interface takes the file as Base64, and btoa reads one
// character as one byte, so the text goes through its UTF-8 bytes first.
function base64Utf8(text) {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

// One call per capture: no retry, no queue, nothing stored (docs/design.md,
// "Feedback mode"). The token goes into this call's header alone, never into
// a message or a log row. The try covers the steps before the call, so a
// throw there writes the same warn row as a failed call.
function uploadRedactedCapture(inbox, capture) {
  try {
    const body = JSON.stringify(capture);
    fetch('https://api.github.com/repos/' + inbox.repo + '/contents/' + inboxPath(new Date()), {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer ' + inbox.token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Add a redacted capture', content: base64Utf8(body) }),
      signal: AbortSignal.timeout(INBOX_UPLOAD_TIMEOUT_MS),
    }).then((response) => {
      if (response.status === 201) {
        DR_LOG.debug(DR_LOG.formatRow('redacted capture uploaded', { chars: body.length }));
      } else {
        DR_LOG.warn(DR_LOG.formatRow('upload failed', { status: response.status }));
      }
    }, (e) => DR_LOG.warnError('upload', e));
  } catch (e) {
    DR_LOG.warnError('upload', e);
  }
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
