// Spar: a "My games" view next to "New game", listing your finished Spar games (chesslab.sparLog),
// with a Review button that opens the game in Game Review. These no longer appear in the chess page's Games list.
(function () {
  const LOG = 'chesslab.sparLog';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const getLog = () => { try { return JSON.parse(localStorage.getItem(LOG) || '[]') || []; } catch (_) { return []; } };
  let view = (() => { try { return localStorage.getItem('chesslab.sparView') || 'play'; } catch (_) { return 'play'; } })();

  const side = document.querySelector('#spar .side');
  if (!side) return;
  const cards = [...side.children];
  const seg = document.createElement('div');
  seg.className = 'seg sl-seg';
  seg.innerHTML = `<button data-v="play" type="button">Play</button><button data-v="games" type="button">My games <span class="sl-n"></span></button>`;
  const list = document.createElement('div');
  list.className = 'card sl-card';
  side.prepend(seg); side.appendChild(list);

  const css = document.createElement('style');
  css.textContent = `
.sl-seg{display:grid;grid-template-columns:1fr 1fr;margin-bottom:12px} .sl-seg button{padding:8px} .sl-n{color:var(--muted);font-size:12px;margin-left:4px}
.sl-card[hidden],#spar .side > .card[hidden]{display:none}
.sl-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px} .sl-head h2{margin:0}
.sl-sum{color:var(--muted);font-size:13px}
.sl-filter{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap} .sl-filter button{padding:4px 10px;font-size:12.5px}
.sl-list{display:flex;flex-direction:column;max-height:min(68vh,720px);overflow:auto;margin:0 -4px;padding:0 4px}
.sl-row{display:grid;grid-template-columns:22px minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:9px 4px;border-top:1px solid var(--line)}
.sl-row:first-child{border-top:0}
.sl-res{width:20px;height:20px;border-radius:5px;display:grid;place-items:center;color:#fff;font:800 13px/1 system-ui}
.sl-res.win{background:#81b64c} .sl-res.loss{background:#e02828} .sl-res.draw{background:#8b8987}
.sl-opp{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sl-meta{color:var(--muted);font-size:12px;display:flex;gap:8px;flex-wrap:wrap}
.sl-sq{display:inline-block;width:10px;height:10px;border-radius:2px;border:1px solid var(--muted);vertical-align:-1px;margin-right:3px}
.sl-sq.w{background:#f2f2f2} .sl-sq.b{background:#444}
.sl-tag{font-size:11px;padding:1px 6px;border-radius:4px;background:var(--panel-2);color:var(--muted)}
.sl-date{color:var(--muted);font-size:12px;white-space:nowrap}
.sl-rev{padding:5px 10px;font-size:12.5px}
.sl-empty{color:var(--muted);font-size:14px;padding:10px 0}`;
  document.head.appendChild(css);

  let filter = 'all';
  function render() {
    const all = getLog().slice().reverse();
    seg.querySelector('.sl-n').textContent = all.length || '';
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    cards.forEach(c => { c.hidden = view === 'games'; });
    list.hidden = view !== 'games';
    if (view !== 'games') return;
    const G = all.filter(g => filter === 'all' || g.res === filter);
    const n = r => all.filter(g => g.res === r).length;
    list.innerHTML = `<div class="sl-head"><h2>My Spar games</h2><span class="sl-sum">${n('win')}W ${n('draw')}D ${n('loss')}L</span></div>
      <div class="seg sl-filter">${[['all', 'All'], ['win', 'Wins'], ['loss', 'Losses'], ['draw', 'Draws']].map(([k, l]) => `<button data-f="${k}" class="${filter === k ? 'on' : ''}" type="button">${l}</button>`).join('')}</div>
      <div class="sl-list">${G.map(g => {
        const plies = (g.moves || '').split(' ').filter(Boolean).length, d = new Date(g.date);
        const how = { mate: 'checkmate', resign: 'resigned', time: 'on time', stalemate: 'stalemate', draw: 'draw' }[g.how] || g.how || '';
        return `<div class="sl-row" data-id="${esc(g.id)}">
          <span class="sl-res ${g.res}">${g.res === 'win' ? '+' : g.res === 'loss' ? '−' : '='}</span>
          <span><div class="sl-opp">${esc(g.opp?.name || 'Engine')} <span class="sl-date">(${esc(g.opp?.rating ?? '?')})</span></div>
            <div class="sl-meta"><span><i class="sl-sq ${g.you === 'b' ? 'b' : 'w'}"></i>${g.you === 'b' ? 'Black' : 'White'}</span><span>${Math.ceil(plies / 2)} moves</span>${how ? `<span>${esc(how)}</span>` : ''}<span class="sl-tag">${g.mode === 'serious' ? 'Serious' : 'No eval'}</span></div></span>
          <span class="sl-date">${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
          <button class="sl-rev" type="button">Review</button></div>`;
      }).join('') || `<div class="sl-empty">${all.length ? 'No games match that filter' : 'Finished Spar games played without the eval or takebacks show up here'}</div>`}</div>`;
  }
  seg.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; view = b.dataset.v; try { localStorage.setItem('chesslab.sparView', view); } catch (_) {} render(); };
  list.onclick = e => {
    const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; render(); return; }
    const r = e.target.closest('.sl-row'); if (!r || !e.target.closest('.sl-rev')) return;
    const g = getLog().find(x => String(x.id) === r.dataset.id); if (g) review(g);
  };
  function review(g) {
    const ms = (g.moves || '').split(' ').filter(Boolean); let pgn = '';
    ms.forEach((m, i) => { pgn += (i % 2 ? '' : (i / 2 + 1) + '. ') + m + ' '; });
    const opp = g.opp?.name || 'Engine', res = g.res === 'win' ? (g.you === 'b' ? '0-1' : '1-0') : g.res === 'loss' ? (g.you === 'b' ? '1-0' : '0-1') : '1/2-1/2';
    const W = g.you === 'b' ? opp : 'You', B = g.you === 'b' ? 'You' : opp;
    const text = `[Event "Spar"]\n[White "${W}"]\n[Black "${B}"]\n[Result "${res}"]\n\n${pgn.trim()} ${res}`;
    document.querySelector('.tab[data-tab="review"]')?.click();
    setTimeout(() => {
      document.querySelector(`#side-seg [data-v="${g.you === 'b' ? 'b' : 'w'}"]`)?.click();
      const inp = $('pgn-input'); if (inp) inp.value = text;
      $('pgn-go')?.click();
    }, 60);
  }
  window.addEventListener('storage', e => { if (e.key === LOG) render(); });
  window.addEventListener('spar-end', () => setTimeout(render, 500));
  render();
})();
