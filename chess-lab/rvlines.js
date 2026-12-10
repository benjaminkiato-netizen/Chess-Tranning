// Review tab: live engine lines for whatever position is on the board, from Stockfish or Patricia.
// - Pick the engine in the box. Stockfish shows 3 lines and deepens to 22; Patricia (single-threaded) shows 1 line, deepening step by step to 22.
// - Click a move in a line to play the line up to there on the board.
// - Drag pieces on the review board to try your own moves; the lines follow. "Back to the game" (or ← →) returns to the game.
(function () {
  const ENG = {
    stockfish: { name: "Stockfish", ico: "🐟", url: "../engine/stockfish-19-lite-single.js", lines: 3, depth: 22 },
    patricia: { name: "Patricia", ico: "🐰", url: "engines/patricia-worker.js?v=2", lines: 1, depth: 22, steps: true }
  };
  const get = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let on = get("chesslab.rvLines", "on") !== "off", eng = ENG[get("chesslab.rvLinesEng", "stockfish")] ? get("chesslab.rvLinesEng", "stockfish") : "stockfish";
  let w = null, wEng = null, ready = false, busy = false, fen = null, want = null, lines = [], stepDepth = 0, tried = false, shown = 0, hist = [], idx = 0;

  const card = document.createElement("div");
  card.className = "card compact rvl";
  card.innerHTML = `<div class="rvl-hd"><div class="seg rvl-seg">${Object.entries(ENG).map(([k, e]) => `<button data-e="${k}" type="button"><span class="eng-ico">${e.ico}</span>${e.name}</button>`).join("")}</div>
    <span class="rvl-d"></span><button class="rvl-tog" type="button"></button></div>
    <div class="rvl-try" hidden><span>Your own line</span><button type="button" class="rvl-back">Back to the game</button></div>
    <div class="rvl-body"></div><p class="rvl-tip">Click a move to play the line · drag pieces to try your own</p>`;
  const css = document.createElement("style");
  css.textContent = `
.rvl{margin-top:12px}
.rvl-hd{display:flex;align-items:center;gap:8px}
.rvl-seg button{padding:5px 10px;font-size:13px}
.rvl-d{color:var(--muted);font-size:12.5px;margin-left:auto;white-space:nowrap}
.rvl-tog{background:none;border:0;color:var(--muted);font:600 12.5px inherit;cursor:pointer;text-decoration:underline;padding:0}
.rvl-body{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.rvl.off .rvl-body,.rvl.off .rvl-tip,.rvl.off .rvl-seg{display:none}
.rvl-ln{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border-radius:8px;background:var(--panel-2);font-size:13px;line-height:1.55}
.rvl-ev{flex:none;min-width:52px;text-align:center;font:700 12.5px ui-monospace,Menlo,monospace;padding:2px 6px;border-radius:5px;background:#fff;color:#1d1d1b;cursor:pointer}
.rvl-ev.neg{background:#403d39;color:#fff}
.rvl-pv{color:var(--muted);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.rvl-pv button{background:none;border:0;padding:0 1px;color:inherit;font:inherit;cursor:pointer;border-radius:3px}
.rvl-pv button:hover{color:var(--text,#fff);background:rgba(255,255,255,.08)}
.rvl-pv button.first{color:var(--text,#eee);font-weight:600}
.rvl-wait{color:var(--muted);font-size:13px}
.rvl-tip{margin:8px 0 0;color:var(--muted);font-size:12px}
.rvl-try{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding:6px 10px;border-radius:8px;border:1px solid var(--accent);font-size:13px}
.rvl-try[hidden]{display:none}
.rvl-back{background:none;border:0;color:var(--accent-2,var(--accent));font:600 13px inherit;cursor:pointer}`;
  document.head.appendChild(css);

  const $ = s => card.querySelector(s), body = $(".rvl-body"), dEl = $(".rvl-d");
  function place() { const a = document.querySelector("#rv-another")?.closest(".card"); if (!a) return false; a.after(card); return true; }
  function paintHead() {
    card.classList.toggle("off", !on); $(".rvl-tog").textContent = on ? "Turn off" : "Turn on";
    card.querySelectorAll(".rvl-seg button").forEach(b => b.classList.toggle("on", b.dataset.e === eng));
    if (!on) dEl.textContent = "";
  }
  $(".rvl-tog").onclick = () => { on = !on; put("chesslab.rvLines", on ? "on" : "off"); paintHead(); if (on && fen) { const f = fen; fen = null; analyse(f); } else kill(); };
  $(".rvl-seg").onclick = e => {
    const b = e.target.closest("[data-e]"); if (!b || b.dataset.e === eng) return;
    eng = b.dataset.e; put("chesslab.rvLinesEng", eng); paintHead(); kill();
    if (fen) { const f = fen; fen = null; analyse(f); }
  };

  /* ---------- engine ---------- */
  function kill() { if (w) { try { w.terminate(); } catch (e) {} } w = null; wEng = null; ready = false; busy = false; }
  function boot() {
    if (w && wEng === eng) return;
    kill(); wEng = eng; const E = ENG[eng];
    w = new Worker(E.url);
    w.onmessage = e => onLine(typeof e.data === "string" ? e.data : String(e.data));
    w.postMessage("uci");
  }
  function analyse(f) {
    if (f === fen && (busy || lines.length)) return;
    want = f; if (!on) return;
    boot();
    if (!ready) return;
    if (busy) {
      if (ENG[eng].steps) { lines = []; body.innerHTML = `<div class="rvl-wait">Thinking…</div>`; dEl.textContent = ""; /* Patricia can't stop mid-search; the next step picks up the new position */ }
      else w.postMessage("stop");
      return;
    }
    go();
  }
  function go() {
    if (!want) return;
    fen = want; want = null; lines = []; busy = true; stepDepth = 0; shown = 0;
    body.innerHTML = `<div class="rvl-wait">Thinking…</div>`; dEl.textContent = "";
    w.postMessage("position fen " + fen);
    next();
  }
  function next() {
    const E = ENG[eng];
    if (E.steps) { stepDepth = stepDepth ? stepDepth + 1 : 6; w.postMessage("go depth " + stepDepth); }
    else w.postMessage("go depth " + E.depth);
  }
  function onLine(l) {
    if (l === "uciok") { if (ENG[eng].lines > 1) w.postMessage("setoption name MultiPV value " + ENG[eng].lines); w.postMessage("isready"); return; }
    if (l === "readyok") { ready = true; if (want) go(); return; }
    if (l.startsWith("bestmove")) {
      if (want) { busy = false; go(); return; }
      if (ENG[eng].steps && stepDepth < ENG[eng].depth) { next(); return; }
      busy = false; return;
    }
    if (!l.startsWith("info") || !l.includes(" pv ") || want) return;
    const d = / depth (\d+)/.exec(l), mp = / multipv (\d+)/.exec(l), sc = / score (cp|mate) (-?\d+)/.exec(l), pv = / pv (.+)$/.exec(l);
    if (!d || !sc || !pv) return;
    const k = mp ? +mp[1] - 1 : 0, white = fen.split(" ")[1] === "w";
    let v = +sc[2]; if (!white) v = -v;                       // always from White's side
    if (+d[1] < shown) return;                                // Patricia restarts from depth 1 each step: keep the deepest
    shown = +d[1];
    lines[k] = { mate: sc[1] === "mate", v, pv: pv[1].trim().split(/\s+/) };
    if (k === 0) dEl.textContent = "depth " + d[1];
    paint();
  }

  /* ---------- lines ---------- */
  let raf = 0;
  function paint() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0; const C = window.__Chess;
      body.innerHTML = lines.map((L, li) => {
        if (!L) return "";
        const ev = L.mate ? (L.v > 0 ? "M" : "-M") + Math.abs(L.v) : (L.v >= 0 ? "+" : "") + (L.v / 100).toFixed(2);
        let txt = L.pv.slice(0, 10).join(" ");
        if (C) try {
          const g = new C(fen), parts = [];
          let n = +fen.split(" ")[5] || 1, wt = fen.split(" ")[1] === "w";
          L.pv.slice(0, 10).forEach((u, k) => {
            if (parts.length < k) return;
            const mv = safeMove(g, { from: u.slice(0, 2), to: u.slice(2, 4), ...(u[4] ? { promotion: u[4] } : {}) }); if (!mv) return;
            parts.push((wt ? n + ". " : k ? "" : n + "... ") + `<button type="button" data-l="${li}" data-k="${k}" class="${k ? "" : "first"}">${mv.san}</button>`);
            if (!wt) n++; wt = !wt;
          });
          txt = parts.join(" ");
        } catch (e) {}
        return `<div class="rvl-ln"><span class="rvl-ev ${L.v < 0 ? "neg" : ""}" data-l="${li}" data-k="0" title="Play this move">${ev}</span><span class="rvl-pv">${txt}</span></div>`;
      }).join("");
    });
  }
  body.addEventListener("click", e => {
    const b = e.target.closest("[data-l]"); if (!b) return;
    const L = lines[+b.dataset.l]; if (!L || !fen) return;
    tryLine(fen, L.pv.slice(0, +b.dataset.k + 1));
  });

  /* ---------- trying your own moves on the review board ---------- */
  const legalDests = g => { const m = new Map(); for (const mv of g.moves({ verbose: true })) { if (!m.has(mv.from)) m.set(mv.from, []); m.get(mv.from).push(mv.to); } return m; };
  const turnColor = g => g.turn() === "w" ? "white" : "black";
  let boardFen = null;                       // what is on the review board right now
  window.__rvBoardFen = () => boardFen;
  const safeMove = (g, m) => { try { return g.move(m); } catch (e) { return null; } };
  function showBoard(g, last) {
    boardFen = g.fen();
    const cg = window.__rvCg; if (!cg) return;
    cg.set({ fen: g.fen(), lastMove: last, turnColor: turnColor(g), check: g.inCheck() ? turnColor(g) : false,
      draggable: { enabled: true }, selectable: { enabled: true },
      movable: { free: false, color: turnColor(g), dests: legalDests(g), showDests: true, events: { after: (o, d) => userMove(o, d) } },
      drawable: { autoShapes: [] }, highlight: { lastMove: true, check: true, custom: new Map() } });
  }
  function userMove(o, d) {
    const C = window.__Chess, at = boardFen || fen; if (!C || !at) return;
    const g = new C(at);
    const promo = g.moves({ verbose: true }).some(m => m.from === o && m.to === d && m.promotion);
    const mv = safeMove(g, promo ? { from: o, to: d, promotion: "q" } : { from: o, to: d });
    if (!mv) { showBoard(new C(at), hist[idx] && hist[idx].last); return; }
    startHist(at); hist.length = idx + 1; hist.push({ fen: g.fen(), last: [o, d], san: mv.san }); idx++;
    tried = true; $(".rvl-try").hidden = false;
    showBoard(g, [o, d]); sound(mv.san);
    analyse(g.fen());
  }
  function tryLine(f, uci) {
    const C = window.__Chess; if (!C) return;
    const g = new C(f); let last, san;
    startHist(f); hist.length = idx + 1;
    for (const u of uci) { const mv = safeMove(g, { from: u.slice(0, 2), to: u.slice(2, 4), ...(u[4] ? { promotion: u[4] } : {}) }); if (!mv) break; last = [u.slice(0, 2), u.slice(2, 4)]; san = mv.san; hist.push({ fen: g.fen(), last, san }); idx++; }
    if (san) sound(san);
    tried = true; $(".rvl-try").hidden = false; showBoard(g, last); analyse(g.fen());
  }
  const sound = san => { try { window.__sfxSan && window.__sfxSan(san); } catch (e) {} };
  // your own line keeps its own move history, so ◀ ▶ step through it
  function startHist(f) { if (!tried || !hist.length) { hist = [{ fen: f, last: null }]; idx = 0; } }
  function stepOwn(dir) {
    const C = window.__Chess; if (!C) return;
    if (dir === "prev" && idx === 0 || dir === "start") { backToGame(); return; }
    const to = dir === "prev" ? idx - 1 : dir === "next" ? idx + 1 : hist.length - 1;
    if (to < 0 || to >= hist.length || to === idx) return;
    const fwd = to > idx; idx = to; const h = hist[idx];
    showBoard(new C(h.fen), h.last || undefined); if (fwd && h.san) sound(h.san);
    analyse(h.fen);
  }
  function backToGame() { tried = false; hist = []; idx = 0; $(".rvl-try").hidden = true; window.__rvGo && window.__rvGo(window.__rvPly || 0); }
  const reviewOn = () => { const r = document.getElementById("review"); return r && r.classList.contains("active"); };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-nav]"); if (!b || !tried || !reviewOn()) return;
    const n = b.dataset.nav; if (n === "flip") return;
    e.stopImmediatePropagation(); e.preventDefault(); stepOwn(n);
  }, true);
  window.addEventListener("keydown", e => {
    if (!tried || !reviewOn() || /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName)) return;
    const n = { ArrowLeft: "prev", ArrowRight: "next", Home: "start", End: "end" }[e.key]; if (!n) return;
    e.stopImmediatePropagation(); e.preventDefault(); stepOwn(n);
  }, true);
  $(".rvl-back").onclick = () => { tried = false; $(".rvl-try").hidden = true; const p = document.querySelector("#rv-moves .cur, #rv-moves .active"); window.__rvGo && window.__rvGo(window.__rvPly || 0); };

  window.addEventListener("rv-pos", e => {
    if (!card.isConnected && !place()) return;
    paintHead();
    const d = e.detail || {}; window.__rvPly = d.ply;
    tried = false; hist = []; idx = 0; $(".rvl-try").hidden = true; boardFen = d.fen || null;
    // the game redraws the board right after this event: make its pieces movable once it has
    setTimeout(() => { const C = window.__Chess; if (C && d.fen) { const g = new C(d.fen); const cg = window.__rvCg;
      cg && cg.set({ draggable: { enabled: true }, selectable: { enabled: true }, movable: { free: false, color: turnColor(g), dests: legalDests(g), showDests: true, events: { after: (o, t) => userMove(o, t) } } }); } }, 0);
    if (d.fen !== fen || tried) { fen = null; analyse(d.fen); }
  });
  // stop thinking when you leave the Review tab
  document.addEventListener("click", e => { const t = e.target.closest(".tab[data-tab]"); if (t && t.dataset.tab !== "review") kill(); });
})();
