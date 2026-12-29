// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT

(() => {
  'use strict';

  importScripts('lib/dr-log/index.js', 'app/bus.js');

  // Every right-click place but the toolbar icon's own menu, where no table
  // sits under the pointer.
  const PAGE_MENU_CONTEXTS = ["page", "frame", "selection", "link", "editable", "image", "video", "audio"];

  const MENU_TOGGLE_ITEM = "dr-menu-toggle";
  const MENU_TOGGLE_WITH_SIDEBAR_ITEM = "dr-menu-toggle-sidebar";
  const MENU_SUBMIT_ITEM = "dr-menu-submit";

  // The local configuration file: docs/design.md, "Feedback mode".
  // Guard: never list this file under web_accessible_resources in the manifest.
  // A page can read a web-accessible file, and the inbox token goes in this file.
  // Documents point to this comment.
  const LOCAL_CONFIGURATION_FILE = "config.local.json";

  // Read on each use, because the service worker holds no state (docs/design.md).
  // This read, the submit path, and the request:submitsOn responder are written
  // as then chains with no await: the test suite reads their result within the
  // call, through a fetch stand-in and a Promise stand-in that settle at once.
  function readLocalConfiguration() {
    return fetch(chrome.runtime.getURL(LOCAL_CONFIGURATION_FILE))
      .then((response) => (response.ok ? response.json() : null))
      .then((config) => config, () => null);
  }

  function feedbackModeOf(config) {
    return config && [1, 2].includes(config.feedbackMode) ? config.feedbackMode : 0;
  }

  function createMenuItem(id, title) {
    chrome.contextMenus.create({ id, title, contexts: PAGE_MENU_CONTEXTS });
  }

  chrome.runtime.onInstalled.addListener(() => {
    createMenuItem(MENU_TOGGLE_ITEM, "Simplify");
    createMenuItem(MENU_TOGGLE_WITH_SIDEBAR_ITEM, "Simplify and open sidebar");
    readLocalConfiguration().then((config) => {
      if (feedbackModeOf(config) === 0) return;
      createMenuItem(MENU_SUBMIT_ITEM, "Submit snapshot");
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

  // One submit, for every trigger: pulls a capture from the tab and
  // writes it to the inbox. Returns a thenable that settles with the outcome:
  // 'off' below lowestFeedbackMode; 'no-inbox'; 'no-capture'; 'uploaded'; or
  // 'failed'.
  //
  // A capture is absent on a null answer, from the content script's
  // per-page cap, and on no answer: no content script in that tab, or a responder
  // that failed.
  function submitCapture(tabId, request, lowestFeedbackMode, screenshotDataUrl) {
    return readLocalConfiguration().then((config) => {
      if (feedbackModeOf(config) < lowestFeedbackMode) return 'off';
      // Checked before the pull, so a capture that cannot upload spends none of
      // the content script's answers on the page.
      const inbox = inboxOf(config);
      if (!inbox) {
        DR_LOG.warn(DR_LOG.formatRow('upload skipped', { reason: 'no-inbox' }));
        return 'no-inbox';
      }
      const withVersion = Object.assign({ version: chrome.runtime.getManifest().version }, request);
      return new Promise((resolve) => {
        DR_BUS.request('request:capture', withVersion, resolve, { tabId });
      }).then((capture) => {
        if (!capture) {
          DR_LOG.debug(DR_LOG.formatRow('no capture'));
          return 'no-capture';
        }
        return uploadSubmit(inbox, capture, screenshotDataUrl);
      });
    });
  }

  // GitHub's names for an owner and a repository: letters, digits, hyphens,
  // and, in a repository name, dots and underscores, but never "." or "..",
  // which would turn the call's address into another one.
  const INBOX_REPO_PATTERN = /^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9._-]+$/;
  // Below the 30 seconds Chrome gives a service worker's fetch to answer before
  // it stops the worker (Chrome's service worker lifecycle page, read
  // 2026-12-04: "When a fetch() response takes more than 30 seconds to
  // arrive"), so a slow inbox ends in the failed outcome, not in a stopped
  // worker. One submit's calls share the limit; the comment on SUBMIT_WAIT_MS
  // in sidebar.js holds how the sidebar's wait relates to it. An estimate:
  // GitHub takes a capture of the size the comment on CAPTURE_CHAR_CAP in
  // lib/dr-capture/redact.js states well within this time.
  const INBOX_UPLOAD_TIMEOUT_MS = 25000;

  function inboxOf(config) {
    const repo = config.inboxRepo;
    const token = config.inboxToken;
    if (typeof repo !== 'string' || !INBOX_REPO_PATTERN.test(repo) || typeof token !== 'string' || !token) {
      return null;
    }
    return { repo, token };
  }

  // One submit's path in the inbox, with no file extension. The random part
  // keeps two submits in one second apart, since GitHub creates no file at a
  // path that exists.
  function inboxPath(now) {
    const iso = now.toISOString();
    const random = Array.from(crypto.getRandomValues(new Uint8Array(4)),
      (byte) => byte.toString(16).padStart(2, '0')).join('');
    return 'captures/' + iso.slice(0, 10) + '/' + iso.slice(11, 19).replace(/:/g, '') + '-' + random;
  }

  // The Base64 text of a JPEG data URL, which is what GitHub's contents
  // interface takes, or null for any other text.
  const JPEG_DATA_URL_PATTERN = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;
  function jpegBase64Of(dataUrl) {
    const match = typeof dataUrl === 'string' && JPEG_DATA_URL_PATTERN.exec(dataUrl);
    return match ? match[1] : null;
  }

  // GitHub's contents interface takes the file as Base64, and btoa reads one
  // character as one byte, so the text goes through its UTF-8 bytes first.
  function base64Utf8(text) {
    let binary = '';
    for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  // docs/design.md, "Feedback mode", holds the rules for this call. Settles
  // with 'uploaded' or 'failed'.
  function uploadInboxFile(inbox, signal, path, contentBase64, uploadedEvent, chars) {
    return fetch('https://api.github.com/repos/' + inbox.repo + '/contents/' + path, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer ' + inbox.token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Add a capture', content: contentBase64 }),
      signal,
    }).then((response) => {
      if (response.status === 201) {
        DR_LOG.debug(DR_LOG.formatRow(uploadedEvent, { chars }));
        return 'uploaded';
      }
      DR_LOG.warn(DR_LOG.formatRow('upload failed', { status: response.status }));
      return 'failed';
    }, (e) => {
      DR_LOG.warnError('upload', e);
      return 'failed';
    });
  }

  // The capture goes first, and the screenshot, when the sidebar sent
  // one, goes beside it under the same name. The outcome is the last call's.
  function uploadSubmit(inbox, capture, screenshotDataUrl) {
    const path = inboxPath(new Date());
    const body = JSON.stringify(capture);
    const image = jpegBase64Of(screenshotDataUrl);
    const limit = AbortSignal.timeout(INBOX_UPLOAD_TIMEOUT_MS);
    return uploadInboxFile(inbox, limit, path + '.json', base64Utf8(body), 'capture uploaded', body.length)
      .then((outcome) => (outcome === 'uploaded' && image
        ? uploadInboxFile(inbox, limit, path + '.jpg', image, 'screenshot uploaded', image.length)
        : outcome));
  }

  // The sidebar's two requests. The sidebar, an extension page, is the one
  // publisher, so a message from a tab gets no submit.
  DR_BUS.respond('request:submitsOn', (payload, meta) => meta.tabId === null &&
    readLocalConfiguration().then((config) => feedbackModeOf(config) !== 0));

  DR_BUS.respond('request:submitCapture', ({ tabId, mark, remarks, screenshot }, meta) => {
    if (meta.tabId !== null || typeof tabId !== 'number') return 'no-capture';
    const shot = screenshot || {};
    return submitCapture(tabId, { trigger: 'sidebar', mark, remarks, screenshot: shot.record }, 1, shot.dataUrl);
  });

  // The content script publishes a placement fault at every feedback mode, so it
  // never reads the mode (docs/design.md, "Feedback mode"); this subscriber drops
  // the message below mode 2.
  DR_BUS.subscribe('state:placementFault', (fault, meta) => {
    if (meta.tabId === null) return;
    submitCapture(meta.tabId, { trigger: fault.code, place: fault.place }, 2, null);
  });

  // The content script runs in the top frame alone, so after a right-click in an
  // embedded frame, the right-click the content script last recorded sits on
  // another spot, and the capture would hold the wrong table. Chrome's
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
  // Documents point to this comment.
  function isFromEmbeddedFrame(info) {
    return info.frameId !== undefined && info.frameId !== 0;
  }

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === MENU_SUBMIT_ITEM) {
      if (isFromEmbeddedFrame(info)) {
        DR_LOG.debug(DR_LOG.formatRow('submit dropped', { reason: 'embedded-frame' }));
        return;
      }
      submitCapture(tab.id, { trigger: 'menu' }, 1, null);
      return;
    }
    DR_BUS.publish('intent:menuClicked', {}, { tabId: tab.id });
    if (info.menuItemId === MENU_TOGGLE_WITH_SIDEBAR_ITEM) openSidebarOnTab(tab.id);
  });

  chrome.action.onClicked.addListener((tab) => {
    openSidebarOnTab(tab.id);
  });
})();
