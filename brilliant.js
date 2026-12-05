// Brilliant move (!!) check, shared by the chess page and Chess Lab.
// A move is brilliant when it is one of the best moves AND a real sacrifice:
//   1. there was more than one legal move;
//   2. the mover wasn't already crushing (winning chances under 90%) and is still fine after (45%+);
//      a sacrifice that starts a forced mate always passes this one;
//   3. after the move, the opponent can win at least 2 points of material net (a piece, or the exchange),
//      counted with a full capture/recapture sequence on each square, minus anything the move itself captured;
//   4. it isn't a fake: if the engine's line takes the material and you win it straight back within
//      4 half-moves (a fork, say), it doesn't count; a forced mate in that line always counts.
// Works with either chess.js API (0.10 on the chess page, 1.x in Chess Lab).
(function () {
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const wp = cp => 1 / (1 + Math.exp(-0.00368208 * cp));        // winning chances from centipawns
  const isMate = g => (g.isCheckmate ? g.isCheckmate() : g.in_checkmate());
  const tryMove = (g, m) => { try { return g.move(m); } catch (_) { return null; } };
  function balance(fen, side) {                                  // side's material minus the other side's
    let s = 0;
    for (const ch of fen.split(' ')[0]) {
      const l = ch.toLowerCase(); if (V[l] === undefined) continue;
      s += (ch === l ? 'b' : 'w') === side ? V[l] : -V[l];
    }
    return s;
  }
  // static exchange: what the side to move wins by capturing on sq, both sides free to stop when it suits them
  function see(g, sq, depth = 0) {
    if (depth > 12) return 0;
    const caps = g.moves({ verbose: true }).filter(m => m.to === sq && m.captured);
    if (!caps.length) return 0;
    caps.sort((a, b) => (V[a.piece] || 99) - (V[b.piece] || 99));
    const m = caps[0];
    const gain = V[m.captured] + (m.promotion ? V[m.promotion] - 1 : 0);
    if (!tryMove(g, m)) return 0;
    const r = gain - see(g, sq, depth + 1);
    g.undo();
    return Math.max(0, r);
  }
  // most material the side to move can win at once on any single square holding a piece of the other side
  function hangingLoss(g) {
    const targets = new Set(g.moves({ verbose: true }).filter(m => m.captured && V[m.captured] >= 3).map(m => m.to));
    let worst = 0;
    for (const sq of targets) worst = Math.max(worst, see(g, sq));
    return worst;
  }
  function check({ Ctor, fenBefore, uci, cpBefore, cpAfter, pvAfter = [], legal, mateAfter = false }) {
    if (!Ctor || !fenBefore || !uci) return false;
    if (!mateAfter && (wp(cpBefore) >= 0.9 || wp(cpAfter) < 0.45)) return false;
    const g = new Ctor(fenBefore), me = fenBefore.split(' ')[1];
    if ((legal ?? g.moves().length) < 2) return false;
    const m = tryMove(g, { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    if (!m || isMate(g)) return false;                           // mating isn't a sacrifice
    const gained = (V[m.captured] || 0) + (m.promotion ? V[m.promotion] - 1 : 0);
    if (hangingLoss(g) - gained < 2) return false;
    // the engine's line: material won straight back means it was just a tactic, not a sacrifice
    const start = balance(fenBefore, me);
    let low = balance(g.fen(), me), n = 0;
    for (const u of pvAfter.slice(0, 4)) {
      if (!tryMove(g, { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })) break;
      n++;
      if (isMate(g)) return true;
      low = Math.min(low, balance(g.fen(), me));
    }
    const end = balance(g.fen(), me);
    if (n && low <= start - 2 && end >= start - 1) return false;
    return true;
  }
  // ---- chess.com-style flash on the board when you step onto a brilliant or great move:
  // the square fills with the colour, a big icon covers the piece and a label pops above it, then it fades.
  const FLASH = {
    brilliant: { bg: "#19aaa4", icon: "!!", label: "Brilliant!" },
    great: { bg: "#2f7fd1", icon: "!", label: "Great!" }
  };
  const KIND = { brill: "brilliant", brilliant: "brilliant", only: "great", great: "great" };
  let css = false, lastKey = new WeakMap();
  function addCss() {
    if (css) return; css = true;
    const st = document.createElement("style");
    st.textContent = `
.mflash{position:absolute;width:12.5%;height:12.5%;pointer-events:none;z-index:40;animation:mfl-out 1.6s ease forwards}
.mflash .mf-sq{position:absolute;inset:0;background:var(--mf);opacity:.85;animation:mfl-in .22s ease-out}
.mflash .mf-ic{position:absolute;inset:14%;border-radius:12%;display:flex;align-items:center;justify-content:center;color:#fff;
  font:900 clamp(16px,calc(var(--sq,60px)*.5),44px)/1 system-ui,sans-serif;letter-spacing:-.06em;text-shadow:0 2px 0 rgba(0,0,0,.18);
  animation:mfl-pop .32s cubic-bezier(.3,1.6,.5,1)}
.mflash .mf-lab{position:absolute;left:50%;bottom:calc(100% - 10%);transform:translateX(-50%);white-space:nowrap;background:#fff;color:var(--mf);
  font:800 clamp(11px,calc(var(--sq,60px)*.2),16px)/1 system-ui,sans-serif;padding:.38em .75em;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.35);
  animation:mfl-lab .3s ease-out}
.mflash.below .mf-lab{bottom:auto;top:calc(100% - 10%)}
@keyframes mfl-in{from{opacity:0}to{opacity:.85}}
@keyframes mfl-pop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes mfl-lab{from{transform:translate(-50%,30%);opacity:0}to{transform:translate(-50%,0);opacity:1}}
@keyframes mfl-out{0%,78%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.mflash,.mflash *{animation-duration:.01s!important}.mflash{animation:mfl-out 1.6s step-end forwards}}`;
    document.head.appendChild(st);
  }
  // cg: a chessground instance; sq: destination square ("e4"); kind: brill/brilliant/only/great.
  // key: anything that identifies the move, so redraws of the same position don't replay the flash.
  function flash(cg, sq, kind, key) {
    const k = KIND[kind];
    const box = cg && cg.state && cg.state.dom && cg.state.dom.elements && cg.state.dom.elements.container;
    if (!box) return;
    if (k && sq && key != null && lastKey.get(cg) === key) return false;
    box.querySelectorAll(".mflash").forEach(x => x.remove());
    if (!k || !sq) { lastKey.delete(cg); return; }
    lastKey.set(cg, key);
    addCss();
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, white = cg.state.orientation !== "black";
    const x = white ? f : 7 - f, y = white ? 7 - r : r;
    const d = FLASH[k], el = document.createElement("div");
    el.className = "mflash" + (y === 0 ? " below" : "");
    el.style.cssText = `left:${x * 12.5}%;top:${y * 12.5}%;--mf:${d.bg};--sq:${(box.clientWidth || 480) / 8}px`;
    el.innerHTML = `<div class="mf-sq"></div><div class="mf-ic">${d.icon}</div><div class="mf-lab">${d.label}</div>`;
    box.appendChild(el);
    setTimeout(() => el.remove(), 1700);
    return true;
  }
  window.Brilliant = { check, flash };
})();
