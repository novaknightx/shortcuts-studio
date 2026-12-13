/* Dedicated regex matching worker — no eval, no importScripts, no network calls */
"use strict";

self.addEventListener("message", (event) => {
  const data = event.data || {};
  const input = String(data.input ?? "");
  const pattern = String(data.pattern ?? "");
  const groupIdx = Number.isInteger(data.groupIdx) ? data.groupIdx : 0;

  let re;
  try {
    re = new RegExp(pattern);
  } catch (_) {
    self.postMessage({ ok: false, error: `Invalid pattern: "${pattern}"` });
    return;
  }

  const m = input.match(re);
  if (!m) {
    self.postMessage({ ok: true, value: "" });
    return;
  }
  if (groupIdx >= m.length) {
    self.postMessage({ ok: false, error: `Capture group ${groupIdx} does not exist in this pattern` });
    return;
  }
  self.postMessage({ ok: true, value: m[groupIdx] ?? "" });
});
