/* Chess facts worked out by code (chess.js rules), so the AI coach only has to put them into words.
   ChessFacts.move(fenBefore, san) -> plain-English facts about one move: what it does, whether it develops a piece
   or is an early queen move, checks, captures, what it attacks or pins, and what is left hanging afterwards.
   Works in the browser (uses the page's Chess) and in node (pass Chess in) for testing. */
(function (root) {
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
  const SIDE = { w: "White", b: "Black" };
  const opp = c => (c === "w" ? "b" : "w");
  const SQS = []; for (const f of "abcdefgh") for (let r = 1; r <= 8; r++) SQS.push(f + r);

  function make(ChessCtor) {
    const withTurn = (fen, c) => { const p = fen.split(" "); p[1] = c; p[3] = "-"; return p.join(" "); };
    // pieces of colour c that can capture on square sq (pseudo-legal, so pins and checks don't hide attackers)
    function attackers(fen, sq, c) {
      const g = new ChessCtor(withTurn(fen, c));
      return g.moves({ verbose: true, legal: false }).filter(m => m.to === sq && m.captured)
        .map(m => ({ from: m.from, piece: m.piece })).filter((a, i, A) => A.findIndex(x => x.from === a.from) === i);
    }
    // own pieces that protect the piece on sq (pretend it's an enemy piece and see who could take it)
    function defenders(fen, sq) {
      const g = new ChessCtor(fen), pc = g.get(sq); if (!pc) return [];
      g.remove(sq); g.put({ type: pc.type, color: opp(pc.color) }, sq);
      return attackers(g.fen(), sq, pc.color);
    }
    const piecesOf = (fen, c) => { const g = new ChessCtor(fen); return SQS.map(s => ({ sq: s, pc: g.get(s) })).filter(x => x.pc && x.pc.color === c); };
    // pieces of colour c that are attacked and not safe (no defender, or attacked by something cheaper)
    function hanging(fen, c) {
      const out = [];
      for (const { sq, pc } of piecesOf(fen, c)) {
        if (pc.type === "k") continue;
        const A = attackers(fen, sq, opp(c)); if (!A.length) continue;
        const D = defenders(fen, sq), cheapest = Math.min(...A.map(a => VAL[a.piece]));
        if (!D.length || cheapest < VAL[pc.type]) out.push(`${SIDE[c]}'s ${NAME[pc.type]} on ${sq} is attacked by the ${A.map(a => NAME[a.piece] + " on " + a.from).join(" and the ")}${D.length ? " (defended, but the attacker is worth less)" : " and not defended"}`);
        // more attackers than defenders: it can be won by piling up and trading off the defenders
        else if (A.length > D.length) out.push(`${SIDE[c]}'s ${NAME[pc.type]} on ${sq} is attacked ${A.length} times (by the ${A.map(a => NAME[a.piece] + " on " + a.from).join(" and the ")}) and defended only ${D.length === 1 ? "once" : D.length + " times"} (by the ${D.map(a => NAME[a.piece] + " on " + a.from).join(" and the ")}), so it can be won`);
      }
      return out;
    }
    const kingSq = (fen, c) => (piecesOf(fen, c).find(x => x.pc.type === "k") || {}).sq;
    // what the piece now on sq attacks (enemy pieces), plus pins/skewers for long-range pieces
    function targets(fen, sq) {
      const g = new ChessCtor(fen), pc = g.get(sq); if (!pc) return [];
      const c = pc.color, out = [];
      const caps = new ChessCtor(withTurn(fen, c)).moves({ verbose: true, legal: false }).filter(m => m.from === sq && m.captured);
      for (const m of caps) {
        if (m.captured === "k") continue;
        const D = defenders(fen, m.to);
        const worth = VAL[m.captured] > VAL[pc.type] || !D.length;
        out.push(`attacks the ${NAME[m.captured]} on ${m.to}${!D.length ? " (undefended)" : worth ? " (defended, but worth more than the attacker)" : " (it is defended)"}`);
        // pin / skewer: take the target away and see whether this piece then hits something bigger behind it
        if ("brq".includes(pc.type)) {
          const g2 = new ChessCtor(fen); g2.remove(m.to);
          const behind = new ChessCtor(withTurn(g2.fen(), c)).moves({ verbose: true, legal: false })
            .filter(x => x.from === sq && x.captured && !caps.some(y => y.to === x.to));
          for (const b of behind) {
            if (b.captured === "k") out.push(`pins the ${NAME[m.captured]} on ${m.to} to the king (it can't move)`);
            else if (VAL[b.captured] > VAL[m.captured] && VAL[b.captured] > VAL[pc.type]) out.push(`pins the ${NAME[m.captured]} on ${m.to} to the ${NAME[b.captured]} on ${b.to}`);
            else if (VAL[m.captured] > VAL[b.captured] && VAL[m.captured] > VAL[pc.type] && VAL[m.captured] >= 5) out.push(`skewers the ${NAME[m.captured]} on ${m.to} (the ${NAME[b.captured]} on ${b.to} is behind it)`);
          }
        }
      }
      return out;
    }
    const undeveloped = (fen, c) => {
      const home = c === "w" ? "1" : "8", g = new ChessCtor(fen);
      return ["b", "c", "f", "g"].map(f => f + home).filter(s => { const p = g.get(s); return p && p.color === c && (p.type === "n" || p.type === "b") && ((p.type === "n") === (s[0] === "b" || s[0] === "g")); });
    };

    // open / half-open / blocked files and doubled pawns caused by a move
    function files(fenBefore, after, mv, side) {
      const out = [], g = new ChessCtor(after), o = opp(side), who = SIDE[side];
      const pawnsOn = (f, c) => [1, 2, 3, 4, 5, 6, 7, 8].filter(r => { const p = g.get(f + r); return p && p.type === "p" && p.color === c; });
      const heavyOn = (f, c) => [1, 2, 3, 4, 5, 6, 7, 8].map(r => ({ sq: f + r, p: g.get(f + r) })).filter(x => x.p && x.p.color === c && (x.p.type === "r" || x.p.type === "q"));
      const desc = (f, c) => { const mine = pawnsOn(f, c).length, theirs = pawnsOn(f, opp(c)).length; return !mine && !theirs ? "open" : !mine ? "half-open" : null; };
      const changed = new Set();
      if (mv.piece === "p" && mv.from[0] !== mv.to[0]) changed.add(mv.from[0]);   // a pawn capture leaves its old file
      if (mv.captured === "p") changed.add(mv.to[0]);                              // a pawn was removed from this file
      for (const f of changed) {
        for (const c of [side, o]) { const d = desc(f, c); if (d) out.push(`the ${f}-file is now ${d} for ${SIDE[c]}${d === "half-open" ? ` (no ${SIDE[c]} pawn on it)` : ""}${heavyOn(f, c).length ? `, where ${SIDE[c]}'s ${heavyOn(f, c).map(x => NAME[x.p.type] + " on " + x.sq).join(" and ")} can use it` : ""}`); }
      }
      if (mv.piece === "p") {
        const f = mv.to[0], rank = +mv.to[1], mine = pawnsOn(f, side);
        if (mine.length >= 2) out.push(`${who} now has doubled pawns on the ${f}-file`);
        // own rook/queen behind the pawn on the same file is now blocked by it
        const clear = x => { const r0 = +x.sq[1], lo = Math.min(r0, rank), hi = Math.max(r0, rank); for (let r = lo + 1; r < hi; r++) if (g.get(f + r)) return false; return true; };
        // only when the pawn arrives on a new file (a capture): a straight push leaves a file as blocked as it was
        const behind = mv.from[0] === f ? [] : heavyOn(f, side).filter(x => (side === "w" ? +x.sq[1] < rank : +x.sq[1] > rank) && clear(x));
        if (behind.length) out.push(`the pawn on ${mv.to} stands in front of ${who}'s ${behind.map(x => NAME[x.p.type] + " on " + x.sq).join(" and ")}, blocking it on the ${f}-file (this closes the ${f}-file for that piece, it does not open it)`);
        if (mv.from[0] === f && !mv.captured) { /* a straight pawn push changes no files */ }
      }
      // a rook or queen moving onto an open/half-open file
      if ((mv.piece === "r" || mv.piece === "q") && mv.from[0] !== mv.to[0]) { const d = desc(mv.to[0], side); if (d) out.push(`the ${NAME[mv.piece]} goes to the ${d} ${mv.to[0]}-file`); }
      return out;
    }

    function pawnRace(fen, sq, c) {
      const out = [], g = new ChessCtor(fen), f = sq[0], r = +sq[1], dir = c === "w" ? 1 : -1, last = c === "w" ? 8 : 1;
      const steps = Math.abs(last - r), promo = f + last;
      if (steps > 3) return out;
      // passed: no enemy pawn ahead on this file or the files next to it
      const files = [f, String.fromCharCode(f.charCodeAt(0) - 1), String.fromCharCode(f.charCodeAt(0) + 1)].filter(x => x >= "a" && x <= "h");
      let passed = true;
      for (const ff of files) for (let rr = r + dir; rr !== last + dir; rr += dir) { const p = g.get(ff + rr); if (p && p.type === "p" && p.color !== c) passed = false; }
      out.push(`the pawn on ${sq} is ${steps === 1 ? "ONE step" : steps + " steps"} away from promoting on ${promo} (it has NOT promoted yet${steps === 1 ? "; it can promote next move" : ""})${passed ? " and it is a passed pawn (no enemy pawn can stop it)" : ""}`);
      const blocked = g.get(f + (r + dir)); if (blocked) out.push(`the square in front of it (${f + (r + dir)}) is occupied by the ${blocked.color === c ? "own" : "enemy"} ${NAME[blocked.type]}, so it can't advance right now`);
      // who covers the promotion square (put a dummy piece there to see who could take it)
      const g2 = new ChessCtor(fen); if (!g2.get(promo)) g2.put({ type: "n", color: c }, promo);
      const cover = attackers(g2.fen(), promo, opp(c));
      if (blocked && f + (r + dir) === promo) return out;
      out.push(cover.length ? `${SIDE[opp(c)]} controls the promotion square ${promo} with the ${cover.map(a => NAME[a.piece] + " on " + a.from).join(" and the ")}` : `${SIDE[opp(c)]} has nothing covering the promotion square ${promo}`);
      return out;
    }

    // facts about one move from fenBefore
    function move(fenBefore, san) {
      const g = new ChessCtor(fenBefore), side = g.turn(), mv = g.move(san, { sloppy: true });
      if (!mv) return null;
      const after = g.fen(), F = [], who = SIDE[side], P = NAME[mv.piece], fullmove = +fenBefore.split(" ")[5] || 1;
      if (mv.flags.includes("k")) F.push(`${who} castles kingside, tucking the king away and bringing the rook toward the centre`);
      else if (mv.flags.includes("q")) F.push(`${who} castles queenside`);
      else F.push(`${who} moves the ${P} from ${mv.from} to ${mv.to}${mv.captured ? `, capturing the ${NAME[mv.captured]} on ${mv.to}` : ""}${mv.promotion ? `, promoting to a ${NAME[mv.promotion]}` : ""}`);
      if (g.in_checkmate()) F.push("it is checkmate");
      else if (g.in_check()) F.push(`it gives check to the ${SIDE[opp(side)]} king`);
      // development
      const home = side === "w" ? "1" : "8";
      if ((mv.piece === "n" || mv.piece === "b") && mv.from[1] === home) F.push(`it develops a ${P} (its first move off the starting square)`);
      else if (mv.piece === "q" && fullmove <= 12) {
        const u = undeveloped(fenBefore, side).filter(s => s !== mv.from);
        F.push(`it is a queen move, not a developing move${u.length ? `; ${who} still has ${u.length} minor piece${u.length > 1 ? "s" : ""} on the starting square${u.length > 1 ? "s" : ""} (${u.join(", ")})` : ""}`);
      } else if (mv.piece === "k" && !mv.flags.match(/[kq]/)) F.push(`it is a king move${fullmove <= 20 ? ", which gives up the right to castle if it hadn't already" : ""}`);
      else if ((mv.piece === "n" || mv.piece === "b") && fullmove <= 10 && !mv.captured) F.push(`it moves a ${P} that was already developed (a second move with the same piece)`);
      // pawn structure and files (only when a pawn moves or is captured, or a rook/queen sits on a changed file)
      F.push(...files(fenBefore, after, mv, side));
      // pawn race facts: how close it is to promoting, passed or not, who controls the promotion square
      if (mv.piece === "p" && !mv.promotion) F.push(...pawnRace(after, mv.to, side));
      // what it attacks / pins now
      const T = targets(after, mv.to); if (T.length) F.push(`the ${P} on ${mv.to} ${T.join("; ")}`);
      if (g.in_check() && T.some(t => /attacks the (queen|rook|bishop|knight)/.test(t))) {
        const hit = T.filter(t => /attacks the (queen|rook|bishop|knight)/.test(t)).map(t => t.replace(/ \(.*\)$/, "")).join(" and ");
        const A = attackers(after, mv.to, opp(side)), D = defenders(after, mv.to);
        if (!A.length || (D.length && A.every(a => VAL[a.piece] >= VAL[mv.piece]))) F.push(`this is a FORK: it gives check and ${hit}; ${SIDE[opp(side)]} has to deal with the check, so the other piece can be lost`);
        else F.push(`it gives check and ${hit}, but this is NOT a working double attack: the ${P} on ${mv.to} can simply be captured (by the ${A.map(a => NAME[a.piece] + " on " + a.from).join(" or the ")})${D.length ? ", though it is defended, so it becomes a trade" : ""}`);
      }
      // safety afterwards
      const chk = g.in_check() && !g.in_checkmate();
      const H1 = hanging(after, side); if (H1.length) F.push(`after this move: ${H1.join("; ")}${chk ? ` (but it's check, so ${SIDE[opp(side)]} has to answer the check first)` : ""}`);
      const H2 = hanging(after, opp(side)); if (H2.length) F.push(`after this move, ${SIDE[opp(side)]} has loose pieces too: ${H2.join("; ")}`);
      // was something of the mover's hanging before and is it still?
      const before = hanging(fenBefore, side), was = before.find(h => h.includes(` on ${mv.from} is attacked`));
      if (was && !mv.captured) { const by = (/attacked by (.*?)(?: \(defended| and not defended|$)/.exec(was) || [])[1]; F.push(`it moves the ${P} out of attack${by ? ` (it was attacked by the ${by.replace(/^the /, "")})` : ""}`); }
      if (before.length && !mv.captured && !was && !chk) { const still = before.filter(h => H1.some(x => x.split(" is ")[0] === h.split(" is ")[0])); if (still.length && still.length === before.length) F.push("it doesn't deal with the piece that was already under attack"); }
      return { side, san: mv.san, facts: F, after };
    }
    return { move, hanging, targets, attackers, defenders };
  }
  const api = { make };
  if (typeof module !== "undefined") module.exports = api;
  if (typeof window !== "undefined" && window.Chess) root.ChessFacts = make(window.Chess);
})(typeof window !== "undefined" ? window : globalThis);
