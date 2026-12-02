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
  window.Brilliant = { check };
})();
