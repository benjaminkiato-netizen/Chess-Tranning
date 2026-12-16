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
    brilliant: { bg: "#19aaa4", icon: "!!", label: "Brilliant" },
    great: { bg: "#2f7fd1", icon: "!", label: "Great" },
    blunder: { bg: "#cc3333", icon: "??", label: "Blunder" },
    best: { bg: "#2f9a48", icon: "★", label: "Best" },
    good: { bg: "#5fae4e", icon: "👍", label: "Good" },   // the engine's second choice (chess.com calls it Excellent)
    ok: { bg: "#a6cf8c", icon: "✓", label: "Ok" }
  };
  const KIND = { brill: "brilliant", brilliant: "brilliant", only: "great", great: "great", blun: "blunder", blunder: "blunder",
    best: "best", good: "good", ok: "ok" };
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
.mflash .mf-lab{position:absolute;left:68%;bottom:80%;transform:none;white-space:nowrap;background:#fff;color:var(--mf);
  font:800 clamp(11px,calc(var(--sq,60px)*.2),16px)/1 system-ui,sans-serif;padding:.38em .75em;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.35);
  animation:mfl-lab .3s ease-out}
.mflash.below .mf-lab{bottom:auto;top:4%}
.mflash.redge .mf-lab{left:auto;right:4%}
.mflash.mv{animation:none}
.mflash.mv .mf-lab{background:color-mix(in srgb, var(--mf) 28%, #fff);color:#151515;border:1.5px solid #222;border-radius:6px;
  font:700 clamp(12px,calc(var(--sq,60px)*.27),21px)/1 system-ui,sans-serif;padding:.28em .45em;box-shadow:0 2px 4px rgba(0,0,0,.25)}
@keyframes mfl-in{from{opacity:0}to{opacity:.85}}
@keyframes mfl-pop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes mfl-lab{from{transform:translateY(30%);opacity:0}to{transform:none;opacity:1}}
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
    box.querySelectorAll(".mflash:not(.end)").forEach(x => x.remove());
    if (!k || !sq) { lastKey.delete(cg); return; }
    lastKey.set(cg, key);
    addCss();
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, white = cg.state.orientation !== "black";
    const x = white ? f : 7 - f, y = white ? 7 - r : r;
    const d = FLASH[k], el = document.createElement("div");
    // the squares themselves are shaded by the board; here just the word, in a tinted tag at the top-right
    el.className = "mflash mv" + (y === 0 ? " below" : "") + (x === 7 ? " redge" : "");
    el.style.cssText = `left:${x * 12.5}%;top:${y * 12.5}%;--mf:${d.bg};--sq:${(box.clientWidth || 480) / 8}px`;
    el.innerHTML = `<div class="mf-lab">${d.label}</div>`;
    box.appendChild(el);
    return true;
  }
  // ---- game over, chess.com style: the winner's king square turns green with a crown and "Winner",
  // the loser's turns red with the reason (checkmate, timeout, resigned...); a draw greys both kings.
  const SVG = {
    crown: '<svg viewBox="0 0 24 24"><path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7zm2 13h14v2H5v-2z"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm-1 2v6l5 3 1-1.7-4-2.4V7h-2z"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M5 2h2v20H5V2zm3 1h11l-3 4.5L19 12H8V3z"/></svg>',
    mate: '<svg viewBox="0 0 24 24"><path d="M9 2h2.4l-.7 5h3.6l.7-5h2.4l-.7 5H20v2.4h-3.6l-.5 3.6H19v2.4h-3.4l-.7 5.6h-2.4l.7-5.6H9.6l-.7 5.6H6.5l.7-5.6H4v-2.4h3.5l.5-3.6H5V7h3.3L9 2zm1.9 7.4l-.5 3.6H14l.5-3.6h-3.6z"/></svg>',
    door: '<svg viewBox="0 0 24 24"><path d="M5 3h10v2H7v14h8v2H5V3zm11 4l5 5-5 5v-3.5h-6v-3h6V7z"/></svg>',
    half: '<svg viewBox="0 0 24 24"><text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="900" font-family="system-ui,sans-serif" fill="#fff">½</text></svg>'
  };
  const LOSS = { mate: ["Checkmate", "mate"], resign: ["Resigned", "flag"], outoftime: ["Timeout", "clock"], time: ["Timeout", "clock"],
    timeout: ["Abandoned", "door"], abandon: ["Abandoned", "door"] };
  let endKey = new WeakMap(), endCss = false;
  function addEndCss() {
    if (endCss) return; endCss = true; addCss();
    const st = document.createElement("style");
    st.textContent = `
.mflash.end{animation:mfl-out 3.4s ease forwards}
.mflash.end .mf-sq{opacity:.8}
.mflash.end.low{z-index:1}
.mflash.end .mf-lab{left:68%;bottom:80%;transform:none;font-size:clamp(12px,calc(var(--sq,60px)*.22),17.6px);animation:mfl-lab2 .3s ease-out}
.mflash.end.below .mf-lab{bottom:auto;top:4%}
.mflash.end.redge .mf-lab{left:auto;right:4%}
.mflash.end .mf-crown svg{width:1.05em;height:1.05em;fill:currentColor;vertical-align:-.15em;margin-right:.25em}
@keyframes mfl-lab2{from{transform:translateY(30%);opacity:0}to{transform:none;opacity:1}}
.mflash.end .mf-ic{inset:22%;border-radius:50%;background:rgba(0,0,0,.18)}
.mflash.end .mf-ic svg{width:70%;height:70%;fill:#fff}
@keyframes mfl-out{0%,78%{opacity:1}100%{opacity:0}}`;
    document.head.appendChild(st);
  }
  // Checkmate: the mated king lifts up, grows a little, then comes back down to its square tipped over 90°.
  // It stays tipped over until the position changes (chessground moves or reuses the piece).
  const toppled = new WeakMap();
  function pieceEl(cg, sq) {
    const b = cg.state.dom.elements.board;
    for (const el of b.children) if (el.tagName === "PIECE" && el.cgKey === sq && !el.classList.contains("ghost")) return el;
    return null;
  }
  function untopple(cg) {
    const t = toppled.get(cg); if (!t) return;
    toppled.delete(cg); t.forEach(f => f());
  }
  const TOPPLE = [
    { transform: "translateY(0) scale(1) rotate(0deg)", offset: 0 },
    { transform: "translateY(-22%) scale(1.18) rotate(0deg)", offset: 0.38, easing: "ease-in-out" },
    { transform: "translateY(-14%) scale(1.12) rotate(60deg)", offset: 0.7, easing: "ease-in" },
    { transform: "translateY(0) scale(1) rotate(90deg)", offset: 1 }
  ];
  // the winner's little dance: grow a bit, lean 15° left, back to the middle, lean right, back down
  const DANCE = [
    { transform: "scale(1) rotate(0deg)", offset: 0 },
    { transform: "scale(1.15) rotate(0deg)", offset: 0.15, easing: "ease-out" },
    { transform: "scale(1.15) rotate(-15deg)", offset: 0.35, easing: "ease-in-out" },
    { transform: "scale(1.15) rotate(0deg)", offset: 0.5, easing: "ease-in-out" },
    { transform: "scale(1.15) rotate(15deg)", offset: 0.68, easing: "ease-in-out" },
    { transform: "scale(1.15) rotate(0deg)", offset: 0.84, easing: "ease-in-out" },
    { transform: "scale(1) rotate(0deg)", offset: 1, easing: "ease-in" }
  ];
  function topple(cg, sq) { return animKing(cg, sq, TOPPLE, [{ transform: "rotate(0deg)" }, { transform: "rotate(90deg)" }], 900, true); }
  function dance(cg, sq) { return animKing(cg, sq, DANCE, null, 1300, false); }
  // We don't animate chessground's own piece (it is placed with transforms we'd fight with): we hide it
  // and animate a copy that sits exactly on its square, then leave the copy lying on its side.
  // stay: leave the copy in its final pose (toppled king); otherwise put the real piece back when done
  function animKing(cg, sq, frames, reducedFrames, ms, stay) {
    const el = sq && pieceEl(cg, sq), box = cg.state.dom.elements.container;
    if (!el || !box || !el.animate) return;
    const white = cg.state.orientation !== "black";
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, x = white ? f : 7 - f, y = white ? 7 - r : r;
    const wrap = document.createElement("div");
    wrap.className = "mtopple";
    wrap.style.cssText = `position:absolute;left:${x * 12.5}%;top:${y * 12.5}%;width:12.5%;height:12.5%;z-index:3;pointer-events:none`;
    // a copy of the piece element itself, so it's drawn exactly like the board draws it (piece sets, ::before art)
    const img = document.createElement("div");
    img.style.cssText = "position:absolute;inset:0;transform-origin:50% calc(var(--pc-top, -15%) + 55%)";   // turn around the art's own centre
    const c = el.cloneNode(false); c.removeAttribute("id");
    c.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;transform:none;visibility:visible;will-change:auto";
    img.appendChild(c);
    wrap.appendChild(img); box.appendChild(wrap);
    el.style.visibility = "hidden";
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce && !reducedFrames) { wrap.remove(); el.style.visibility = ""; return; }
    const anim = img.animate(reduce ? reducedFrames : frames, { duration: reduce ? 1 : ms, delay: reduce ? 0 : 150, fill: "forwards" });
    const t0 = el.style.transform, key = el.cgKey, b = cg.state.dom.elements.board;
    let stopped = false;
    const stop = () => { if (stopped) return; stopped = true; mo.disconnect(); mo2.disconnect(); wrap.remove(); el.style.visibility = ""; };
    // the moment chessground moves this piece or the position changes, stand the king back up
    const changed = () => { if (!el.isConnected || el.cgKey !== key || el.style.transform !== t0 || !cg.state.pieces.get(sq) || cg.state.pieces.get(sq).role !== "king") stop(); };
    const mo = new MutationObserver(changed); mo.observe(el, { attributes: true, attributeFilter: ["style", "class"] });
    const mo2 = new MutationObserver(changed); mo2.observe(b, { childList: true });
    if (!toppled.has(cg)) toppled.set(cg, []);
    toppled.get(cg).push(stop);
    if (!stay) anim.finished.then(stop, () => {});
  }
  // res: {winner:"white"|"black"|null, how:"mate"|"resign"|"outoftime"|"time"|"timeout"|"stalemate"|"draw"|...}
  function gameEnd(cg, res, key) {
    const box = cg && cg.state && cg.state.dom && cg.state.dom.elements && cg.state.dom.elements.container;
    if (!box) return false;
    if (!res) { endKey.delete(cg); untopple(cg); box.querySelectorAll(".mflash.end").forEach(x => x.remove()); return false; }
    if (key != null && endKey.get(cg) === key) return false;
    endKey.set(cg, key); addEndCss(); untopple(cg);
    box.querySelectorAll(".mflash.end").forEach(x => x.remove());
    const kings = {};
    for (const [sq, p] of cg.state.pieces) if (p.role === "king") kings[p.color] = sq;
    const white = cg.state.orientation !== "black";
    const put = (sq, bg, icon, label) => {
      if (!sq) return;
      const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, x = white ? f : 7 - f, y = white ? 7 - r : r;
      const pos = `left:${x * 12.5}%;top:${y * 12.5}%;--mf:${bg};--sq:${(box.clientWidth || 480) / 8}px`;
      // the coloured square sits under the pieces (so a toppling king shows on top of it); icon + label above
      const low = document.createElement("div"); low.className = "mflash end low"; low.style.cssText = pos;
      low.innerHTML = `<div class="mf-sq"></div>`;
      const top = document.createElement("div"); top.className = "mflash end" + (y === 0 ? " below" : "") + (x === 7 ? " redge" : ""); top.style.cssText = pos;
      top.innerHTML = (icon ? `<div class="mf-ic">${SVG[icon]}</div>` : "") + `<div class="mf-lab">${label}</div>`;
      box.appendChild(low); box.appendChild(top);
      setTimeout(() => { low.remove(); top.remove(); }, 3500);
    };
    if (res.winner === "white" || res.winner === "black") {
      const loser = res.winner === "white" ? "black" : "white", l = LOSS[res.how] || ["Lost", "flag"];
      // crown goes in the label so the dancing king stays visible
      put(kings[res.winner], "#81b64c", null, `<span class="mf-crown">${SVG.crown}</span>Winner`); dance(cg, kings[res.winner]);
      if (res.how === "mate") { put(kings[loser], "#d33a2c", null, l[0]); topple(cg, kings[loser]); }
      else put(kings[loser], "#d33a2c", l[1], l[0]);
    } else {
      const lab = res.how === "stalemate" ? "Stalemate" : "Draw";
      put(kings.white, "#8c8a88", "half", lab); put(kings.black, "#8c8a88", "half", lab);
    }
    return true;
  }
  window.Brilliant = { check, flash, gameEnd };
})();
