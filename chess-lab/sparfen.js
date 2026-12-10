/* Spar: start a game against Patricia / Maia / Rodent from any position (FEN),
   choosing who moves first. Uses Spar's own "start from a position" path. */
(() => {
  const $ = id => document.getElementById(id);
  const inp = $("spar-fen"), info = $("spar-fen-info"), row = $("spar-fen-turnrow"), seg = $("spar-fen-turn"), btn = $("spar-new");
  if (!inp || !btn) return;
  const KEY = "chesslab.sparFen";
  let turn = "w";
  const setTurn = t => { turn = t; seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === t)); check(); };
  seg.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (b) { setTurn(b.dataset.v); save(); } });

  // a FEN with only the board part (or missing fields) is filled in; the side to move comes from the buttons
  function build(raw) {
    const f = raw.trim().replace(/\s+/g, " ").split(" ");
    if (!f[0] || !/^[pnbrqkPNBRQK1-8/]+$/.test(f[0]) || f[0].split("/").length !== 8) return { err: "That doesn't look like a FEN (the board part should have 8 rows separated by /)." };
    const castle = f[2] && /^(-|[KQkq]{1,4})$/.test(f[2]) ? f[2] : "-";
    const ep = f[3] && /^(-|[a-h][36])$/.test(f[3]) ? f[3] : "-";
    const half = /^\d+$/.test(f[4] || "") ? f[4] : "0", full = /^\d+$/.test(f[5] || "") && +f[5] > 0 ? f[5] : "1";
    const fen = [f[0], turn, castle, turn === (f[1] || turn) ? ep : "-", half, full].join(" ");
    const C = window.__Chess; if (!C) return { fen };
    let g; try { g = new C(fen); } catch (e) {
      // castling rights that don't match the rooks/kings are a common copy mistake: try without them
      try { g = new C([f[0], turn, "-", "-", half, full].join(" ")); return { fen: g.fen(), note: "castling rights removed (they didn't match the board)" }; }
      catch (e2) { return { err: "That position isn't legal: " + String(e.message || e).replace(/^Invalid FEN: /, "") }; }
    }
    if (g.isGameOver()) return { err: g.isCheckmate() ? "That side is already checkmated." : "That position is already a draw (stalemate or not enough pieces)." };
    return { fen };
  }
  function check() {
    const raw = inp.value.trim();
    row.hidden = !raw; inp.classList.remove("bad"); info.classList.remove("bad");
    if (!raw) { info.textContent = ""; return null; }
    const r = build(raw);
    if (r.err) { inp.classList.add("bad"); info.classList.add("bad"); info.textContent = r.err; return null; }
    info.textContent = `✓ ${turn === "w" ? "White" : "Black"} moves first` + (r.note ? ` · ${r.note}` : "") + " · this replaces “Start with these moves”";
    return r.fen;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ fen: inp.value, turn })); } catch (e) {} }
  inp.addEventListener("input", () => {
    // a pasted full FEN brings its own side to move: preselect it (you can still change it)
    const t = inp.value.trim().split(/\s+/)[1];
    if (t === "w" || t === "b") { turn = t; seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === t)); }
    check(); save();
  });
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) { inp.value = s.fen || ""; turn = s.turn === "b" ? "b" : "w"; seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === turn)); } } catch (e) {}
  setTimeout(check, 500);   // after chess.js is ready

  // Start game: with a FEN, start from it (capture phase, before Spar's own handler)
  btn.addEventListener("click", e => {
    if (!inp.value.trim()) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const fen = check();
    if (!fen) { inp.focus(); return; }
    if (!window.__sparStart) return;
    window.__sparStart({ fen });
  }, true);
})();
