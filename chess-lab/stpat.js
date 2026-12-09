/* Study: Patricia's engine line under Stockfish's, with its own tick box.
   She follows the same 2s / 10s / ∞ setting as Stockfish. Patricia can't be stopped
   mid-search, so she deepens one step at a time and stops after the step that runs past the time. */
(() => {
  const $ = id => document.getElementById(id);
  const box = $("st-pat-on"), out = $("st-pat-lines"), dEl = $("st-pat-depth");
  if (!box || !out) return;
  const KEY = "chesslab.stPatricia";
  let on = false; try { on = localStorage.getItem(KEY) === "1"; } catch (e) {}
  box.checked = on;

  let w = null, ready = false, busy = false, want = null, fen = null, step = 0, t0 = 0, shown = 0, line = null, last = null;
  const studyOn = () => { const s = $("study"); return s && s.classList.contains("active"); };
  function kill() { if (w) { try { w.terminate(); } catch (e) {} } w = null; ready = busy = false; fen = want = null; last = null; }
  function boot() {
    if (w) return;
    w = new Worker("engines/patricia-worker.js?v=2");
    w.onmessage = e => onLine(String(e.data));
    w.postMessage("uci");
  }
  function analyse(f) {
    want = f; boot();
    out.innerHTML = `<div class="eng-line muted">Thinking…</div>`; dEl.textContent = "";
    if (ready && !busy) go();
  }
  function go() {
    if (!want) return;
    fen = want; want = null; busy = true; step = 6; t0 = performance.now(); shown = 0; line = null;
    w.postMessage("position fen " + fen); w.postMessage("go depth " + step);
  }
  function onLine(l) {
    if (l === "uciok") { w.postMessage("isready"); return; }
    if (l === "readyok") { ready = true; go(); return; }
    if (l.startsWith("bestmove")) {
      if (want) { go(); return; }
      if (on && more()) { step++; w.postMessage("go depth " + step); return; }
      busy = false; dEl.textContent = "depth " + shown; return;
    }
    if (want || !l.startsWith("info") || !l.includes(" pv ")) return;
    const d = / depth (\d+)/.exec(l), sc = / score (cp|mate) (-?\d+)/.exec(l), pv = / pv (.+)$/.exec(l);
    if (!d || !sc || !pv || +d[1] < shown) return;         // each step restarts at depth 1: keep the deepest
    shown = +d[1];
    let v = +sc[2]; if (fen.split(" ")[1] === "b") v = -v;   // from White's side
    let mv = pv[1].trim().split(/\s+/);
    // a deeper step sometimes reports a cut-off line: keep the longer one if it starts with the same move
    if (line && line.pv[0] === mv[0] && mv.length < line.pv.length && mv.every((u, i) => u === line.pv[i])) mv = line.pv;
    line = { mate: sc[1] === "mate", v, pv: mv };
    dEl.textContent = "depth " + shown + "…";
    paint();
  }
  // same think time as Stockfish: the active 2s / 10s / ∞ button
  function more() {
    if (step >= 99) return false;
    const b = document.querySelector("#st-think button.on"), v = b ? b.dataset.v : "inf";
    return v === "inf" || performance.now() - t0 < +v;
  }
  document.getElementById("st-think")?.addEventListener("click", () => setTimeout(() => {
    // switched to a longer time (or ∞) after she stopped: carry on from where she was
    if (on && w && ready && !busy && fen && more()) { busy = true; step++; w.postMessage("position fen " + fen); w.postMessage("go depth " + step); dEl.textContent = "depth " + shown + "…"; }
  }, 0));
  function sans(f, pv) {
    const C = window.__Chess; if (!C) return pv;
    const g = new C(f), r = [];
    for (const u of pv.slice(0, 8)) { let m = null; try { m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), ...(u[4] ? { promotion: u[4] } : {}) }); } catch (e) {} if (!m) break; r.push(m.san); }
    return r;   // plain moves, like the Stockfish lines above
  }
  function paint() {
    if (!line) return;
    const sc = line.mate ? (line.v > 0 ? "#" : "#-") + Math.abs(line.v) : (line.v >= 0 ? "+" : "") + (line.v / 100).toFixed(1);
    out.innerHTML = `<div class="eng-line" data-pv="${line.pv.slice(0, 8).join(" ")}"><b>${sc}</b><span>${sans(fen, line.pv).map((s, k) => `<span class="eng-mv" data-k="${k}" title="Play the line up to here">${s}</span>`).join(" ")}</span></div>`;
  }
  out.addEventListener("click", e => {
    const L = e.target.closest(".eng-line[data-pv]"); if (!L || !window.__studyPlay) return;
    const k = e.target.closest(".eng-mv");
    window.__studyPlay(L.dataset.pv.split(" ").slice(0, k ? +k.dataset.k + 1 : 1));
  });
  box.addEventListener("change", () => {
    on = box.checked; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {}
    if (!on) { kill(); out.innerHTML = ""; dEl.textContent = ""; }
  });
  setInterval(() => {
    if (!on || !window.__studyFen) return;
    if (!studyOn() || document.hidden) { if (w) kill(); return; }   // stop when you leave Study
    const f = window.__studyFen(); if (f === last) return; last = f;
    analyse(f);
  }, 300);
})();
