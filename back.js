// The browser's Back button steps back to where you just were, on every page of the site.
// Pages already put their tabs in the history themselves. This file adds the smaller steps:
//  - any pop-up (dialog, modal, image viewer): Back closes it instead of leaving the page
//  - sub-steps a page reports with Back.push(undo): a sub-tab, a filter, an opened item...
// Load it in <head> before the page's own scripts, so its popstate handler runs first.
(function () {
  if (window.Back) return;
  const undos = new Map();        // history entry id -> {undo, page}
  let seq = Date.now(), cur = (history.state && history.state.__b) || null, swallow = 0;
  // keep track of which entry we're on when the page adds its own (tab) entries
  const _push = history.pushState.bind(history), _replace = history.replaceState.bind(history);
  history.pushState = function (st, t, u) { _push(st, t, u); cur = (st && st.__b) || null; };
  history.replaceState = function (st, t, u) {
    const was = history.state && history.state.__b;
    if (was && st && typeof st === 'object' && !st.__b) st = { ...st, __b: was };
    _replace(st, t, u); cur = (st && st.__b) || null;
  };
  const pagePart = st => { if (!st || typeof st !== 'object') return st; const o = { ...st }; delete o.__b; return JSON.stringify(o); };

  // Record a step. undo() puts things back the way they were before it.
  function push(undo) {
    const id = ++seq, st = history.state && typeof history.state === 'object' ? history.state : {};
    undos.set(id, { undo, page: pagePart(st) });
    try { history.pushState({ ...st, __b: id }, '', location.href); } catch (e) { undos.delete(id); return null; }
    cur = id; return id;
  }
  // The step was undone from the page itself (pop-up closed with its ✕, etc.): drop its history entry.
  function done(id) {
    if (id == null || !undos.has(id)) return;
    undos.delete(id);
    if (cur === id) { swallow++; history.back(); }
  }

  window.addEventListener('popstate', e => {
    const land = (e.state && e.state.__b) || null, left = cur;
    cur = land;
    if (swallow > 0) { swallow--; e.stopImmediatePropagation(); return; }
    if (left == null || (land != null && land > left)) return;            // not leaving one of ours, or going forward
    // undo every step between where we were and where we landed (normally just one)
    const ids = [...undos.keys()].filter(id => id <= left && (land == null || id > land)).sort((a, b) => b - a);
    if (!ids.length) return;
    let samePage = true;
    for (const id of ids) {
      const u = undos.get(id); undos.delete(id);
      if (u.page !== pagePart(e.state)) samePage = false;
      try { u.undo(); } catch (er) { console.error(er); }
    }
    if (samePage) e.stopImmediatePropagation();                            // the page itself doesn't need to react
  });

  // ---- pop-ups: watched automatically
  const SEL = 'dialog[open], .modal-bg, .viewer, [data-back-close]';
  const open = new Map();          // element -> history id
  function closeEl(el) {
    if (el.tagName === 'DIALOG') { el.close(); return; }
    const btn = el.querySelector('[data-close], #cX, .close, button[aria-label="Close"]') ||
      [...el.querySelectorAll('button')].find(b => /^(✕|×|x|close|cancel|done)$/i.test(b.textContent.trim()));
    if (btn) btn.click();
    if (el.isConnected && !el.hidden) {
      // nothing to click: try Escape, then just take it away
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      if (el.isConnected && !el.hidden && !(el.tagName === 'DIALOG' && !el.open)) el.remove();
    }
  }
  const isOpen = el => el.isConnected && !el.hidden && (el.tagName !== 'DIALOG' || el.open);
  let queued = false;
  function scan() {
    queued = false;
    for (const [el, id] of open) if (!isOpen(el)) { open.delete(el); done(id); }
    if (swallow) { setTimeout(scan, 30); return; }                       // wait for our own Back to land first
    for (const el of document.querySelectorAll(SEL)) if (!open.has(el) && isOpen(el)) {
      const id = push(() => { open.delete(el); closeEl(el); });
      if (id != null) open.set(el, id);
    }
  }
  const later = () => { if (!queued) { queued = true; setTimeout(scan, 0); } };
  const start = () => new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'class'] });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  window.Back = { push, done };
})();
