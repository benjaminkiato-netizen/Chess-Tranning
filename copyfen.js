/* FEN helpers for the 📋 FEN buttons (Chess Lab Review). Boards mark themselves with el.__cg (the chessground api).
   An exact FEN (castling, en passant, move numbers) is used when the page knows it and it
   matches the board; otherwise the FEN is built from the board itself. */
(() => {
  const done = new WeakSet();
  const css = document.createElement("style");
  css.textContent = `
  .cfen-host { position: relative; }
  .cfen-btn { position: absolute; top: 6px; right: 6px; z-index: 30; font: 700 13px system-ui, sans-serif;
    padding: 5px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,.35); background: rgba(20,20,24,.85);
    color: #fff; cursor: pointer; opacity: .55; transition: opacity .15s; pointer-events: auto; box-shadow: 0 2px 6px rgba(0,0,0,.35); }
  .cfen-btn:hover, .cfen-host:hover > .cfen-btn, .cfen-btn:focus-visible, .cfen-btn.ok { opacity: 1; }
  .cfen-btn.ok { background: #2e7d32; border-color: #2e7d32; }`;
  document.head.appendChild(css);

  const place = fen => fen.split(" ")[0];
  function guesses(el) {
    const out = [], add = f => { try { const v = typeof f === "function" ? f() : f; if (v && typeof v === "string") out.push(v); } catch (e) {} };
    add(el.__fenExact); add(el.__fen);
    const id = el.id || (el.closest("[id]") || {}).id || "";
    if (/study/.test(id)) add(window.__studyFen);
    if (/review/.test(id)) add(window.__rvBoardFen);
    if (/spar/.test(id)) add(window.__sparFenNow);
    if (/drill-board/.test(id)) add(window.__drillFenNow);
    // chess page: its current game / reviewed position
    add(() => typeof positions !== "undefined" && typeof viewIdx !== "undefined" && positions[viewIdx] && positions[viewIdx].fen);
    add(() => typeof game !== "undefined" && game && game.fen && game.fen());
    return out;
  }
  function fenOf(el) {
    const cg = el.__cg; if (!cg) return null;
    const p = cg.getFen();
    for (const g of guesses(el)) if (place(g) === p) return g;   // exact FEN that matches what's shown
    // build it from the board: side to move from the board, castling from where kings/rooks stand
    const turn = (cg.state && cg.state.turnColor) === "black" ? "b" : "w";
    const rows = p.split("/"), at = sq => {
      const r = rows[8 - +sq[1]]; let f = 0;
      for (const ch of r) { if (/\d/.test(ch)) f += +ch; else { if ("abcdefgh"[f] === sq[0]) return ch; f++; } }
      return null;
    };
    let c = "";
    if (at("e1") === "K") { if (at("h1") === "R") c += "K"; if (at("a1") === "R") c += "Q"; }
    if (at("e8") === "k") { if (at("h8") === "r") c += "k"; if (at("a8") === "r") c += "q"; }
    return `${p} ${turn} ${c || "-"} - 0 1`;
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {
      const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0";
      document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {} a.remove(); return ok;
    }
  }
  function decorate(el) {
    if (done.has(el)) return; done.add(el);
    const host = el.parentElement || el;
    host.classList.add("cfen-host");
    const b = document.createElement("button");
    b.type = "button"; b.className = "cfen-btn"; b.textContent = "📋 Copy FEN"; b.title = "Copy this position as FEN";
    ["pointerdown", "mousedown", "touchstart"].forEach(t => b.addEventListener(t, e => e.stopPropagation()));
    b.addEventListener("click", async e => {
      e.stopPropagation(); e.preventDefault();
      const f = fenOf(el); if (!f) return;
      const ok = await copy(f);
      b.textContent = ok ? "Copied ✓" : "Couldn't copy"; b.classList.toggle("ok", ok); b.title = f;
      clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = "📋 Copy FEN"; b.classList.remove("ok"); b.title = "Copy this position as FEN"; }, 1400);
    });
    host.appendChild(b);
  }
  function scan() {
    for (const el of document.querySelectorAll(".cg-wrap, .cg-host, [id$='board'], #exBoard")) {
      const t = el.__cg ? el : (el.parentElement && el.parentElement.__cg ? el.parentElement : null);
      if (t) decorate(t);
    }
  }
  // the on-board "Copy FEN" button was removed at Dede's request; only the 📋 FEN buttons in the panels remain
  // Chess Lab Review also has a 📋 FEN button next to the arrows
  document.getElementById("rv-copyfen")?.addEventListener("click", async e => {
    const btn = e.currentTarget, el = document.getElementById("review-board"), f = el && fenOf(el.__cg ? el : el.querySelector(".cg-wrap") || el);
    if (!f) return;
    const ok = await copy(f); const t = btn.textContent; btn.textContent = ok ? "Copied ✓" : "Couldn't copy";
    setTimeout(() => { btn.textContent = t; }, 1400);
  });
  window.__copyFen = el => fenOf(el);
})();
