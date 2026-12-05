// Spar extras:
//  - Serious mode: a 30-minute clock for you (the bot's time doesn't count), no live eval, no takebacks.
//    Run out of time and you lose.
//  - Game log: every finished Spar game played in Serious mode, or with the live eval never on and no takebacks, is saved to
//    chesslab.sparLog (synced). The chess page adds them to your 50-game batches in Learn from Mistakes,
//    next to your Lichess and Chess.com games.
(function () {
  const LOG = 'chesslab.sparLog', MAX_LOG = 400, MIN_PLIES = 6;
  const $ = id => document.getElementById(id);
  const getLog = () => { try { return JSON.parse(localStorage.getItem(LOG) || '[]') || []; } catch (_) { return []; } };
  const fmt = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

  function setup() {
    const S = window.__spar; if (!S) return;
    const box = $('spar-serious'), clock = $('spar-clock'), clockT = $('spar-clock-t');

    // the checkbox remembers itself (read by the game when it starts)
    try { box.checked = JSON.parse(localStorage.getItem('chesslab.serious') || 'false'); } catch (_) {}
    box.addEventListener('change', () => { try { localStorage.setItem('chesslab.serious', JSON.stringify(box.checked)); } catch (_) {} });

    // the clock runs only on your turn, while the game is on
    let last = performance.now(), saveAt = 0;
    function tick() {
      const now = performance.now(), dt = now - last; last = now;
      const u = S.u, on = !!u.serious;
      clock.hidden = !on;
      if (!on) return;
      const running = !u.over && !u.thinking && u.chess.turn() === u.you && !u.chess.isGameOver();
      if (running && !document.hidden) {
        u.clockMs = Math.max(0, (u.clockMs ?? 18e5) - Math.min(dt, 1000));
        if (u.clockMs <= 0) {
          u.over = true;
          S.say('Out of time. You lose.');
          window.dispatchEvent(new CustomEvent('spar-end', { detail: { res: 'loss', how: 'time' } }));
          S.save();
        } else if (now - saveAt > 5000) { saveAt = now; S.save(); }   // keep the clock if the page is closed
      }
      clockT.textContent = fmt(u.clockMs ?? 18e5);
      clock.classList.toggle('ticking', running);
      clock.classList.toggle('low', (u.clockMs ?? 18e5) < 60e3);
    }
    setInterval(tick, 200); tick();
    window.addEventListener('pagehide', () => { if (S.u.serious && !S.u.over) S.save(); });

    // log qualifying games for the batches on the chess page
    window.addEventListener('spar-end', ev => {
      const u = S.u, res = ev.detail?.res;
      if (!res || u.hold || u.fromPos) return;
      if (!(u.serious || !u.evalUsed)) return;              // the live eval was used: not logged
      if (u.tookBack) return;                                // a takeback was used: not logged
      const moves = u.chess.history();
      if (moves.length < MIN_PLIES) return;
      const log = getLog();
      if (log.some(g => g.id === u.gid)) return;            // already saved (a restored finished game)
      const kind = u.oppInGame;
      const rating = kind === 'rodent' ? (u.rodentEloInGame || 3000) : kind === 'maia' ? u.maiaEloInGame : S.patriciaElo(u.levelInGame);
      const name = ($('spar-opp-name')?.textContent || kind).trim();
      log.push({ id: u.gid, date: Date.now(), you: u.you, moves: moves.join(' '), res, how: ev.detail?.how || '',
        mode: u.serious ? 'serious' : 'noeval', clockLeft: u.serious ? Math.round(u.clockMs) : null,
        opp: { kind, name: kind === 'rodent' ? `${name} (Rodent)` : name, rating } });
      try { localStorage.setItem(LOG, JSON.stringify(log.slice(-MAX_LOG))); } catch (_) {}
    });
  }
  if (window.__spar) setup(); else window.addEventListener('spar-ready', setup, { once: true });

  // Game over on the board, chess.com style: Winner / Checkmate / Timeout / Resigned / Draw on the kings
  window.addEventListener('spar-end', ev => {
    setTimeout(() => {
      try {
        const sp = window.__spar && window.__spar.u, d = ev.detail || {};
        if (!sp || !sp.cg || !window.Brilliant || !window.Brilliant.gameEnd) return;
        const you = sp.you === 'b' ? 'black' : 'white', them = you === 'white' ? 'black' : 'white', c = sp.chess;
        const winner = d.res === 'win' ? you : d.res === 'loss' ? them : null;
        const how = d.how || (c && c.isCheckmate && c.isCheckmate() ? 'mate' : c && c.isStalemate && c.isStalemate() ? 'stalemate' : winner ? 'resign' : 'draw');
        window.Brilliant.gameEnd(sp.cg, { winner, how }, 'spar:' + (sp.gid || '') + ':' + Date.now());
      } catch (e) {}
    }, 350);
  });
})();
