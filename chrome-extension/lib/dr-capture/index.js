// Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
/**
 * DynamicRounding lib/dr-capture package object.
 *
 * Loaded LAST within lib/dr-capture, because this script reads each name below
 * as it loads. state.js, render.js, and redact.js declare their functions as
 * bare top-level names on the shared global scope. This file adds a single
 * DR_CAPTURE object that groups every function the content script, the
 * sidebar, and the tests call.
 */

const DR_CAPTURE = {
  // state.js
  collectCaptureState,
  emptyPageHalf,
  // render.js
  buildCaptureDocument,
  filenameFor: captureFilenameFor,
  markLabel: captureMarkLabel,
  formatStackFrame,
  sizeWarning: captureSizeWarning,
  // redact.js
  redactCapture,
  readSeedNodes,
};
