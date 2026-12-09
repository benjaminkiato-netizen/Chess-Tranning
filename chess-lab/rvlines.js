// Review tab: live engine lines for whatever position is on the board.
// Its own Stockfish (separate from the one checking every move), 3 lines, deepening as you watch.
(function () {
  const DEPTH = 22, LINES = 3;
  let sf = null, ready = false, fen = null, want = null, busy = false, lines = [], on = true;
  try { on = localStorage.getItem("chesslab.rvLines") !== "off"; } catch (e) {}

  const card = document.createElement("div");
  card.className = "card compact rvl";
  card.innerHTML = `<div class="rvl-hd"><span class="rvl-title">🐟 Stockfish <span class="rvl-d"></span></span>
    <button class="rvl-tog" type="button"></button></div><div class="rvl-body"></div>`;
  const css = document.createElement("style");
  css.textContent = `
.rvl{margin-top:12px}
.rvl-hd{display:flex;align-items:center;justify-content:space-between;gap:8px}
.rvl-title{font-weight:700;font-size:14px} .rvl-d{font-weight:400;color:var(--muted);font-size:13px}
.rvl-tog{background:none;border:0;color:var(--muted);font:600 13px inherit;cursor:pointer;text-decoration:underline}
.rvl-body{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.rvl-body[hidden]{display:none}
.rvl-ln{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border-radius:8px;background:var(--panel-2);font-size:13px;line-height:1.45}
.rvl-ev{flex:none;min-width:52px;text-align:center;font:700 12.5px ui-monospace,Menlo,monospace;padding:2px 6px;border-radius:5px;background:#fff;color:#1d1d1b}
.rvl-ev.neg{background:#403d39;color:#fff}
.rvl-pv{color:var(--muted);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.rvl-pv b{color:var(--text,#eee);font-weight:600}
.rvl-wait{color:var(--muted);font-size:13px}`;
  document.head.appendChild(css);

  function place() {
    const anchor = document.querySelector("#rv-another")?.closest(".card");
    if (!anchor) return false;
    anchor.after(card); return true;
  }
  const tog = card.querySelector(".rvl-tog"), body = card.querySelector(".rvl-body"), dEl = card.querySelector(".rvl-d");
  function paintToggle() { tog.textContent = on ? "Turn off" : "Turn on"; body.hidden = !on; if (!on) dEl.textContent = ""; }
  tog.onclick = () => {
    on = !on; try { localStorage.setItem("chesslab.rvLines", on ? "on" : "off"); } catch (e) {}
    paintToggle(); if (on && fen) analyse(fen); else stop();
  };

  function engine() {
    if (sf) return;
    sf = new Worker("../engine/stockfish-19-lite-single.js");
    sf.onmessage = e => onLine(typeof e.data === "string" ? e.data : String(e.data));
    sf.postMessage("uci");
  }
  function stop() { if (sf && busy) sf.postMessage("stop"); }
  function analyse(f) {
    want = f;
    if (!on) return;
    engine();
    if (!ready) return;            // starts once "readyok" arrives
    if (busy) { sf.postMessage("stop"); return; }   // the "bestmove" reply starts the new one
    go();
  }
  function go() {
    if (!want) return;
    fen = want; want = null; lines = []; busy = true;
    body.innerHTML = `<div class="rvl-wait">Thinking…</div>`; dEl.textContent = "";
    sf.postMessage("position fen " + fen);
    sf.postMessage("go depth " + DEPTH);
  }
  function onLine(l) {
    if (l === "uciok") { sf.postMessage("setoption name MultiPV value " + LINES); sf.postMessage("isready"); return; }
    if (l === "readyok") { ready = true; if (want) go(); return; }
    if (l.startsWith("bestmove")) { busy = false; if (want) go(); return; }
    if (!l.startsWith("info") || !l.includes(" pv ") || want) return;
    const m = / depth (\d+).* multipv (\d+).* score (cp|mate) (-?\d+).* pv (.+)$/.exec(l);
    if (!m) return;
    const k = +m[2] - 1, white = fen.split(" ")[1] === "w";
    let v = +m[4]; if (!white) v = -v;                      // always from White's side
    lines[k] = { depth: +m[1], mate: m[3] === "mate", v, pv: m[5].split(" ") };
    if (k === 0) dEl.textContent = "depth " + m[1];
    paint();
  }
  let raf = 0;
  function paint() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const C = window.__Chess;
      body.innerHTML = lines.filter(Boolean).map(L => {
        const ev = L.mate ? (L.v > 0 ? "M" : "-M") + Math.abs(L.v) : (L.v >= 0 ? "+" : "") + (L.v / 100).toFixed(2);
        let txt = L.pv.slice(0, 10).join(" ");
        if (C) try {
          const g = new C(fen), parts = [];
          let n = +fen.split(" ")[5] || 1, w = fen.split(" ")[1] === "w";
          for (const u of L.pv.slice(0, 10)) {
            const mv = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); if (!mv) break;
            parts.push((w ? n + ". " : parts.length ? "" : n + "... ") + (parts.length ? mv.san : `<b>${mv.san}</b>`));
            if (!w) n++; w = !w;
          }
          txt = parts.join(" ");
        } catch (e) {}
        return `<div class="rvl-ln"><span class="rvl-ev ${L.v < 0 ? "neg" : ""}">${ev}</span><span class="rvl-pv">${txt}</span></div>`;
      }).join("");
    });
  }

  window.addEventListener("rv-pos", e => {
    if (!card.isConnected && !place()) return;
    paintToggle();
    if (e.detail && e.detail.fen !== fen) analyse(e.detail.fen);
  });
  // stop thinking when you leave the Review tab
  document.addEventListener("click", e => {
    const t = e.target.closest(".tab[data-tab]");
    if (t && t.dataset.tab !== "review") stop();
  });
})();
