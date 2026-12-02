// Rodent bot picker: every personality is a card, grouped by the strength you gave it.
// Picking a card selects that personality and moves the strength slider to its saved rating;
// moving the slider saves the rating for whoever is selected. Saved in chesslab.rodentElos (synced).
// Stars for beating a bot: ★ with the live eval on, ★★ with it never on, ★★★ in Serious mode
// (30-minute clock, no eval, no takebacks). Stars hold while the bot's rating is no higher than the one you beat.
(function () {
  const KEY = 'chesslab.rodentElos';
  const PICS = 'chesslab.rodentPics2';  // (rodentPics, the earlier choices, is no longer read)   // your own picture choices: personality -> portrait number (0 = initials)
  // portraits drawn for a named bot (file bots/<id>.png), then the unnamed set (bots/f01.png ... f16.png)
  const SET2 = ['cloe', 'deborah', 'defender', 'dynamic', 'fischer', 'grumpy', 'pawnsacker', 'alekhine',
    'karpov', 'kasparov', 'kortchnoi', 'larsen', 'lasker', 'morphy', 'petrosian', 'tal',
    'amanda', 'rubinstein', 'simple', 'spassky', 'spitfire', 'steinitz', 'strangler', 'swapper', 'partisan',
    'tarrasch', 'topalov', 'marshall', 'pedrita', 'preston', 'reti', 'bosboom', 'ampere', 'anand', 'anderssen', 'botvinnik', 'nimzowitsch'];
  const NAMED = SET2;
  const FACES = [...NAMED, ...Array.from({ length: 16 }, (_, i) => i + 1)];
  const DEF_PICS = Object.fromEntries(SET2.map(n => [n, n]));   // these start with their portrait; the rest with initials
  const face = n => typeof n === 'string' ? `bots/${n}.png?v=3` : `bots/f${String(n).padStart(2, '0')}.png?v=1`;
  const WINS = 'chesslab.rodentWins';   // per personality: {stars: highest rating beaten that way} (0 = full strength)
  const ELOS = [800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200, 2300, 2400, 2500, 2600, 2700, 2800, 0]; // 0 = full strength
  const BANDS = [
    ['Not rated yet', e => e === undefined],
    ['Beginner', e => e > 0 && e < 1200],
    ['Intermediate', e => e >= 1200 && e < 1600],
    ['Advanced', e => e >= 1600 && e < 2000],
    ['Expert', e => e >= 2000 && e < 2400],
    ['Master', e => e === 0 || e >= 2400],
  ];
  const $ = id => document.getElementById(id);
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
  const put = (k, m) => { try { localStorage.setItem(k, JSON.stringify(m)); } catch (_) {} };
  const load = () => get(KEY), save = m => put(KEY, m);
  const strength = e => e === 0 ? 9999 : e;           // full strength counts as the top
  const tiers = w => w === undefined ? {} : typeof w === 'number' ? { 2: w } : w;   // older saves were no-eval wins
  const starsOf = (id, elos, wins) => {
    if (elos[id] === undefined) return 0;
    const t = tiers(wins[id]);
    return [3, 2, 1].find(n => t[n] !== undefined && strength(t[n]) >= strength(elos[id])) || 0;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const label = e => e === undefined ? 'set' : e === 0 ? 'Full' : String(e);
  const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

  let field, sel, slider, box, picker, bandsEl, open = {};
  const picOf = id => { const m = get(PICS); return m[id] !== undefined ? m[id] : (DEF_PICS[id] || 0); };

  function initials(name) {
    const w = name.replace(/[^\p{L} ]/gu, '').trim().split(/\s+/);
    return (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase();
  }

  function render() {
    if (!sel.options.length) return;
    const elos = load(), wins = get(WINS), cur = sel.value;
    const bots = [...sel.options].map(o => ({ id: o.value, name: o.textContent, famous: o.parentElement.label === 'Famous players' }));
    bandsEl.innerHTML = BANDS.map(([title, test]) => {
      const list = bots.filter(b => test(elos[b.id]))
        .sort((a, b) => ((elos[a.id] || 9999) - (elos[b.id] || 9999)) || a.name.localeCompare(b.name));
      if (!list.length) return '';
      const isOpen = open[title] ?? (title !== 'Not rated yet' || list.some(b => b.id === cur) || list.length === bots.length);
      return `<details class="rb-band"${isOpen ? ' open' : ''} data-band="${esc(title)}"><summary><b>${esc(title)}</b><span>${list.length} bot${list.length === 1 ? '' : 's'}</span></summary><div class="rb-grid">` +
        list.map(b => {
          const e = elos[b.id];
          return `<button type="button" class="rb-bot${b.id === cur ? ' on' : ''}" data-id="${esc(b.id)}" title="${esc(b.name)}">` +
            (picOf(b.id) ? `<span class="rb-av pic" style="--h:${hue(b.id)}"><img src="${face(picOf(b.id))}" alt="" loading="lazy"></span>`
              : `<span class="rb-av" style="--h:${hue(b.id)}">${esc(initials(b.name))}</span>`) +
            (() => { const n = starsOf(b.id, elos, wins); return n ? `<span class="rb-stars" aria-label="${n} star${n > 1 ? 's' : ''}">${'★'.repeat(n)}<span class="dim">${'★'.repeat(3 - n)}</span></span>` : ''; })() +
            `<span class="rb-name">${esc(b.name)}</span>` +
            `<span class="rb-elo${e === undefined ? ' unset' : ''}">${label(e)}</span></button>`;
        }).join('') + '</div></details>';
    }).join('');
  }

  function renderPicker() {
    if (!picker || picker.hidden) return;
    const id = sel.value, cur = picOf(id), name = sel.selectedOptions[0]?.textContent || id;
    picker.innerHTML = `<div class="rb-pk-head"><b>Picture for ${esc(name)}</b><button type="button" data-close>Done</button></div><div class="rb-pk-grid">` +
      `<button type="button" class="rb-pk${cur === 0 ? ' on' : ''}" data-pic="0"><span class="rb-av" style="--h:${hue(id)}">${esc(initials(name))}</span></button>` +
      FACES.map(f => `<button type="button" class="rb-pk${cur === f ? ' on' : ''}" data-pic="${f}"><span class="rb-av pic" style="--h:${hue(id)}"><img src="${face(f)}" alt="" loading="lazy"></span></button>`).join('') + '</div>';
  }

  function pick(id) {
    sel.value = id;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const e = load()[id];
    if (e !== undefined) {
      const i = ELOS.indexOf(e);
      if (i >= 0 && +slider.value !== i) { slider.value = i; slider.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    render();
  }

  function setup() {
    field = $('rodent-field'); sel = $('rodent-pers'); slider = $('level');
    if (!field || !sel || !slider) return;
    box = document.createElement('div');
    box.id = 'rodent-bots';
    box.className = 'rodent-bots' + (field.classList.contains('hidden') ? ' hidden' : '');
    field.after(box);
    const tools = document.createElement('div');
    tools.className = 'rb-tools';
    tools.innerHTML = '<button type="button" class="rb-change">🖼 Change picture</button>';
    picker = document.createElement('div'); picker.className = 'rb-picker'; picker.hidden = true;
    bandsEl = document.createElement('div'); bandsEl.className = 'rb-bands';
    box.append(tools, picker, bandsEl);
    tools.addEventListener('click', () => { picker.hidden = !picker.hidden; renderPicker(); });
    picker.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) { picker.hidden = true; return; }
      const b = e.target.closest('[data-pic]'); if (!b) return;
      const v = b.dataset.pic, m = get(PICS); m[sel.value] = /^\d+$/.test(v) ? +v : v; put(PICS, m); renderPicker(); render();
    });
    field.classList.add('rb-has-grid');

    box.addEventListener('click', e => { const b = e.target.closest('.rb-bot'); if (b) pick(b.dataset.id); });
    box.addEventListener('toggle', e => { const d = e.target.closest('.rb-band'); if (d) open[d.dataset.band] = d.open; }, true);

    // the slider saves the rating of the selected personality while Rodent is the opponent
    slider.addEventListener('input', () => {
      if (field.classList.contains('hidden') || !sel.value) return;
      const e = ELOS[+slider.value]; if (e === undefined) return;
      const m = load(); if (m[sel.value] === e) return;
      m[sel.value] = e; save(m); render();
    });
    sel.addEventListener('change', () => { render(); renderPicker(); });

    // follow the Rodent field showing/hiding, and the personality list being filled in
    new MutationObserver(() => { box.classList.toggle('hidden', field.classList.contains('hidden')); render(); })
      .observe(field, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(() => {
      render();
      const e = load()[sel.value];   // first load: put the slider on the selected bot's rating
      if (e !== undefined && ELOS[+slider.value] !== e) { slider.value = ELOS.indexOf(e); slider.dispatchEvent(new Event('input', { bubbles: true })); }
    }).observe(sel, { childList: true });
    window.addEventListener('storage', ev => { if (ev.key === KEY || ev.key === WINS || ev.key === PICS) render(); });
    // a clean win (checkmate, live eval never on) earns the stars at that rating
    window.addEventListener('spar-end', ev => {
      const S = window.__spar, u = S && S.u;
      if (!u || ev.detail?.res !== 'win' || u.oppInGame !== 'rodent' || u.hold || u.fromPos) return;
      const pers = u.rodentPersInGame, elo = u.rodentEloInGame; if (!pers || elo === undefined) return;
      const n = u.serious ? 3 : u.evalUsed ? 1 : 2;
      const m = get(WINS), t = tiers(m[pers]);
      if (t[n] === undefined || strength(elo) > strength(t[n])) { t[n] = elo; m[pers] = t; put(WINS, m); }
      render();
    });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
