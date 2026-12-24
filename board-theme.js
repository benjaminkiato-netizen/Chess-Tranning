/* Board colors and piece set for every board on the site (chess page, Chess Lab, preview boards).
 * Board: sets --sq-l / --sq-d on <html>; the board CSS reads those.
 * Pieces: sets --pc-wk … --pc-bp (read by chess-lab/pieces.css) and BoardTheme.pieceUrl(k) for <img> boards.
 * Choices are saved as chesslab.boardTheme / chesslab.pieceSet, so ☁ Sync carries them to your other browsers.
 * Load in <head> so boards never flash the old look. BoardTheme.open() shows the picker.
 */
(() => {
  'use strict';
  const KEY = 'chesslab.boardTheme', PKEY = 'chesslab.pieceSet', V = 26;
  const BASE = new URL('chess-lab/pieces/', document.currentScript ? document.currentScript.src : location.href).href;
  const THEMES = [
    { id: 'classic', name: 'Classic Green', l: '#eed5a4', d: '#355a31' },
    { id: 'blue', name: 'Blue', l: '#bed8f8', d: '#264675' },
    { id: 'gray', name: 'Gray', l: '#d1d1d2', d: '#403f44' },
    { id: 'brown', name: 'Brown', l: '#edd2b3', d: '#5f4130' },
    { id: 'purple', name: 'Purple', l: '#d9c3ef', d: '#4b2d6e' },
    { id: 'red', name: 'Red', l: '#f3d7ba', d: '#761d1d' },
    { id: 'teal', name: 'Teal', l: '#bae5d8', d: '#145756' },
    { id: 'bw', name: 'Black & White', l: '#e3e3e3', d: '#2c2c2b' },
    { id: 'darkgreen', name: 'Dark Green', l: '#c3e4ae', d: '#1d4a1e' },
    { id: 'slate', name: 'Slate', l: '#c1cfdb', d: '#2f4252' },
    { id: 'iceblue', name: 'Ice Blue', l: '#e2e2e2', d: '#7690c6' },
    { id: 'sage', name: 'Sage', l: '#e9e5d4', d: '#6a994f' },
    { id: 'taupe', name: 'Taupe', l: '#f2e2c9', d: '#7d6d61' },
    { id: 'amber', name: 'Amber', l: '#d29141', d: '#6a6f52' },
    { id: 'lemon', name: 'Lemon', l: '#feef51', d: '#6ca7ac' },
    { id: 'sand', name: 'Sand', l: '#dfc29a', d: '#8a6f54' },   // tan and mid brown, from Dede's screenshot
    { id: 'linen', name: 'Linen', l: '#ebddb6', d: '#908f91', tex: 'linen' },   // cream and grey with a woven cloth texture
  ];
  const SETS = [
    { id: 'classic', name: 'Classic' },   // the site's original pieces
    { id: 'flat', name: 'Flat' },
    { id: 'soft', name: 'Soft', top: '-5%' },    // its images are already placed in the square
    { id: 'cartoon', name: 'Cartoon' },   // Dede's cartoon set: thick outlines, grey and charcoal
  ];
  const KEYS = ['w', 'b'].flatMap((c) => [...'kqrbnp'].map((p) => c + p));
  const read = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
  const curSet = () => { const s = read(PKEY, 'soft'); return SETS.some((x) => x.id === s) ? s : 'soft'; };
  const pieceUrl = (k, set) => `${BASE}${set || curSet()}/${k}.png?v=${V}`;

  function applyBoard(id) {
    const t = THEMES.find((x) => x.id === id) || THEMES[0];
    const s = document.documentElement.style;
    s.setProperty('--sq-l', t.l); s.setProperty('--sq-d', t.d);
    document.documentElement.classList.toggle('bt-tex', !!t.tex);   // cloth texture over the squares
    document.querySelectorAll('.bt-swatch[data-id]').forEach((b) => b.classList.toggle('on', b.dataset.id === t.id));
  }
  function applyPieces(set) {
    const s = document.documentElement.style;
    for (const k of KEYS) s.setProperty(`--pc-${k}`, `url("${pieceUrl(k, set)}")`);
    // how far each set's image is lifted so its pieces sit in the middle of the square
    s.setProperty('--pc-top', (SETS.find(x => x.id === set) || {}).top || '-15%');
    // boards drawn with <img> (chess page mini boards and play board): swap them in place
    document.querySelectorAll('img').forEach((im) => {
      const m = /chess-lab\/pieces\/(?:[a-z]+\/)?([wb][kqrbnp])\.png/.exec(im.getAttribute('src') || '');
      if (m && !im.closest('.door, #bt-dialog')) im.src = pieceUrl(m[1], set);
    });
    document.querySelectorAll('.bt-swatch[data-set]').forEach((b) => b.classList.toggle('on', b.dataset.set === set));
  }
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
  applyBoard(read(KEY, 'sand'));
  applyPieces(curSet());
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) applyBoard(read(KEY, 'sand'));
    if (e.key === PKEY) applyPieces(curSet());
  });

  function checker(t) { return `background-color:${t.l};background-image:conic-gradient(${t.d} 0 25%,transparent 0 50%,${t.d} 0 75%,transparent 0)`; }
  function open() {
    let d = document.getElementById('bt-dialog');
    if (!d) {
      const css = document.createElement('style');
      css.textContent = `
#bt-dialog{background:#16191e;color:#e6e9ee;border:1px solid #2b313a;border-radius:14px;padding:18px;width:min(580px,calc(100vw - 24px));font:14px/1.4 system-ui,sans-serif}
#bt-dialog::backdrop{background:rgba(0,0,0,.55)}
#bt-dialog h2{margin:0 0 10px;font-size:15px;text-transform:uppercase;letter-spacing:.08em;color:#9aa3af}
#bt-dialog h2:not(:first-child){margin-top:18px}
.bt-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
@media (max-width:520px){.bt-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
.bt-swatch{background:none;border:2px solid transparent;border-radius:10px;padding:6px;cursor:pointer;color:inherit;font:600 12px system-ui,sans-serif;display:flex;flex-direction:column;gap:6px;align-items:center}
.bt-swatch:hover{border-color:#3a414b}
.bt-swatch.on{border-color:#8b7cf6}
.bt-swatch i{display:block;width:100%;aspect-ratio:1;border-radius:6px;background-size:50% 50%}
.bt-swatch i{position:relative;overflow:hidden}
.bt-swatch i.bt-wear-worn::after{content:"";position:absolute;inset:0;background:var(--bt-grime) 0 0/200% 200%;mix-blend-mode:multiply;opacity:.7}
.bt-swatch .bt-pcs{display:grid;grid-template-columns:1fr 1fr;width:100%;aspect-ratio:2/1;border-radius:6px;overflow:hidden}
.bt-pcs span{background:var(--sq-l,#eed5a4);display:flex;align-items:flex-end;justify-content:center}
.bt-pcs span:nth-child(2){background:var(--sq-d,#355a31)}
.bt-pcs img{width:100%;height:100%;object-fit:contain}
.bt-row{display:flex;justify-content:flex-end;margin-top:16px}
.bt-pg{display:flex !important;align-items:center;justify-content:center;font:700 15px ui-monospace,Consolas,monospace;aspect-ratio:2/1 !important}
.bt-pg-default{background:#1c1f24;color:#e6e9ee}
.bt-pg-cocoa{background:radial-gradient(90% 70% at 50% 0,#3a2c21,transparent 70%),#241c17;color:#e2c49a;border:1px solid #463a2f}
.bt-pg-boron{background:radial-gradient(90% 70% at 50% 0,rgba(63,227,207,.35),transparent 60%),linear-gradient(180deg,#06283a,#021019);color:#8ff3e6;border:1px solid rgba(86,214,226,.3)}
.bt-row button{background:#22272e;color:#e6e9ee;border:1px solid #2b313a;border-radius:8px;padding:8px 14px;font:600 14px system-ui,sans-serif;cursor:pointer}`;
      document.head.appendChild(css);
      d = document.createElement('dialog'); d.id = 'bt-dialog';
      d.innerHTML = `${window.PageTheme ? `<h2>Page</h2><div class="bt-grid">${window.PageTheme.list.map((p) =>
        `<button class="bt-swatch${p.id === window.PageTheme.get() ? ' on' : ''}" data-pagestyle="${p.id}"><i class="bt-pg bt-pg-${p.id}">${p.id === 'boron' ? '🌊' : p.id === 'cocoa' ? '☕' : 'Aa'}</i>${p.name}</button>`).join('')}</div>` : ''}<h2>Board</h2><div class="bt-grid">${THEMES.map((t) =>
        `<button class="bt-swatch" data-id="${t.id}"><i class="${t.tex ? "bt-tex-" + t.tex : ""}" style="${checker(t)}"></i>${t.name}</button>`).join('')}</div>
        <h2>Pieces</h2><div class="bt-grid">${SETS.map((s) =>
        `<button class="bt-swatch" data-set="${s.id}"><span class="bt-pcs"><span><img alt="" src="${pieceUrl('wn', s.id)}"></span><span><img alt="" src="${pieceUrl('bk', s.id)}"></span></span>${s.name}</button>`).join('')}</div>
        <h2>Finish</h2><div class="bt-grid">${[['worn', 'Worn'], ['clean', 'Clean']].map(([id, name]) =>
        `<button class="bt-swatch" data-wear="${id}"><i class="bt-wear-${id}" style="${checker(THEMES.find((x) => x.id === read(KEY, 'sand')) || THEMES[0])}"></i>${name}</button>`).join('')}</div>
        <h2>Coordinates</h2><div class="bt-grid">${[['frame', 'Outside, framed'], ['inside', 'On the squares']].map(([id, name]) =>
        `<button class="bt-swatch" data-frame="${id}"><i class="bt-fr bt-fr-${id}" style="${checker(THEMES.find((x) => x.id === read(KEY, 'sand')) || THEMES[0])}"></i>${name}</button>`).join('')}</div>
        <div class="bt-row"><button id="bt-done">Done</button></div>`;
      d.addEventListener('click', (e) => {
        const b = e.target.closest('.bt-swatch');
        if (b && b.dataset.id) {
          save(KEY, b.dataset.id); applyBoard(b.dataset.id);
          const t = THEMES.find((x) => x.id === b.dataset.id) || THEMES[0];
          d.querySelectorAll('.bt-swatch[data-wear] i').forEach((i) => { i.style.cssText = checker(t); });
        }
        if (b && b.dataset.set) { save(PKEY, b.dataset.set); applyPieces(b.dataset.set); }
        if (b && b.dataset.wear) { save(WKEY, b.dataset.wear); applyWear(b.dataset.wear); }
        if (b && b.dataset.frame) { save(FKEY, b.dataset.frame); applyFrame(b.dataset.frame); }
        if (b && b.dataset.pagestyle && window.PageTheme) window.PageTheme.set(b.dataset.pagestyle);
        if (e.target.id === 'bt-done' || e.target === d) d.close();
      });
      document.body.appendChild(d);
    }
    applyBoard(read(KEY, 'sand')); applyPieces(curSet()); applyWear(curWear()); applyFrame(curFrame());
    d.querySelectorAll('.bt-swatch[data-wear] i').forEach((i) => { i.style.cssText = checker(THEMES.find((x) => x.id === read(KEY, 'sand')) || THEMES[0]); });
    d.showModal();
  }
  /* Drag feel, on every chessground board: the piece you pick up lifts (a little bigger, with a shadow),
     the cursor is a hand, and the square you'd drop it on gets an outline that follows you. */
  const feel = document.createElement('style');
  feel.textContent = `
    .cg-wrap piece{cursor:grab}
    .cg-wrap piece.dragging{cursor:grabbing;filter:drop-shadow(0 8px 7px rgba(0,0,0,.45))}
    .cg-wrap piece.dragging::before{transform:scale(1.12);transform-origin:50% 70%}
    .cg-wrap cg-board.bt-dragging, .cg-wrap cg-board.bt-dragging piece{cursor:grabbing}
    .bt-hover{position:absolute;width:12.5%;height:12.5%;pointer-events:none;z-index:3;
      box-shadow:inset 0 0 0 4px rgba(255,255,255,.7);border-radius:2px}`;
  document.head.appendChild(feel);
  /* Coordinates like ChessSigma: rank numbers in the top-left of the a-file squares, file letters in the
     bottom-right of the first-rank squares, sized with the board, in the colour of the opposite square. */
  const coords = document.createElement('style');
  coords.textContent = `
    .cg-wrap cg-container{container-type:size}
    .cg-wrap coords{opacity:1 !important;font:500 clamp(10px, 2.4cqw, 22px)/1 "IBM Plex Sans", system-ui, sans-serif !important;text-shadow:none !important}
    .cg-wrap coords.ranks{left:0 !important;top:0 !important;width:12.5% !important;height:100% !important;align-items:flex-start !important}
    .cg-wrap coords.ranks coord{transform:none !important;padding:.3em 0 0 .32em;text-align:left}
    .cg-wrap coords.files{left:0 !important;bottom:0 !important;width:100% !important;height:12.5% !important;align-items:flex-end;text-align:right !important}
    .cg-wrap coords.files coord{padding:0 .32em .28em 0;flex:1 1 0 !important}
    .cg-wrap coords coord{text-transform:lowercase !important}`;
  document.head.appendChild(coords);
  /* Wear: a faint layer of dirt and grime over every board's squares (under the pieces), so boards don't
     look factory-clean. Multiplied onto the square colours, so it shows on light squares and barely on dark
     ones, like real dirt. (Now a dust photo, chess-lab/textures/dust.jpg, screened on top; 🎨 has a Clean / Worn switch (chesslab.boardWear). */
  const WKEY = 'chesslab.boardWear';
  const grimeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" preserveAspectRatio="none">
<filter id="m" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="4" seed="11"/>
<feColorMatrix values="0 0 0 0 .32 0 0 0 0 .25 0 0 0 0 .16 1.7 0 0 0 -.82"/></filter>
<filter id="s" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4"/>
<feColorMatrix values="0 0 0 0 .26 0 0 0 0 .2 0 0 0 0 .13 0 0 2.2 0 -1.22"/></filter>
<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="2"/>
<feColorMatrix values="0 0 0 0 .18 0 0 0 0 .14 0 0 0 0 .1 0 5 0 0 -3.3"/></filter>
<rect width="600" height="600" filter="url(#m)"/><rect width="600" height="600" filter="url(#s)"/><rect width="600" height="600" filter="url(#g)"/></svg>`;
  /* cloth texture (Linen board): a grey texture laid over the square colours with overlay blending,
     one tile per 2×2 squares so it lines up with the checkerboard; the dust layer is left off for it */
  const tex = document.createElement('style');
  const texUrl = new URL('chess-lab/textures/linen.png?v=1', document.currentScript ? document.currentScript.src : location.href).href;
  tex.textContent = `
    html.bt-tex cg-board{background-image:url("${texUrl}"),conic-gradient(var(--sq-d) 0 25%,transparent 0 50%,var(--sq-d) 0 75%,transparent 0) !important;
      background-size:25% 25%,25% 25% !important;background-blend-mode:overlay,normal !important;background-color:var(--sq-l) !important}
    html.bt-tex .sq, html.bt-tex .mb i{background-image:url("${texUrl}");background-size:200% 200%;background-blend-mode:overlay}
    html.bt-tex cg-board::before, html.bt-tex .op-board::before, html.bt-tex .board:not(.cgb)::after, html.bt-tex .mb::after{display:none}
    .bt-swatch i.bt-tex-linen{background-image:url("${texUrl}"),conic-gradient(#908f91 0 25%,transparent 0 50%,#908f91 0 75%,transparent 0) !important;background-size:50% 50%,50% 50% !important;background-blend-mode:overlay,normal}`;
  document.head.appendChild(tex);
  const wear = document.createElement('style');
  wear.textContent = `
    :root{--bt-dust:url("${new URL('chess-lab/textures/dust.jpg?v=1', document.currentScript ? document.currentScript.src : location.href).href}")}
    .board:not(.cgb), .mb{position:relative}
    /* dust: a photo of white specks on black, screened over the squares so only the specks show */
    cg-board::before, .op-board::before, .board:not(.cgb)::after, .mb::after{content:"";position:absolute;inset:0;pointer-events:none;
      background:var(--bt-dust) center/cover no-repeat;mix-blend-mode:screen;opacity:.55}
    /* a thin dark line around every square, like a printed board */
    cg-board::after, .op-board::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:1;
      background:linear-gradient(to right, rgba(0,0,0,.5) 1px, transparent 1px) 0 0/12.5% 100%,
                 linear-gradient(to bottom, rgba(0,0,0,.5) 1px, transparent 1px) 0 0/100% 12.5%;
      box-shadow:inset 0 0 0 1px rgba(0,0,0,.55)}
    .board:not(.cgb)::after, .mb::after{z-index:0}
    html.bt-clean cg-board::before, html.bt-clean .op-board::before, html.bt-clean .board:not(.cgb)::after, html.bt-clean .mb::after{display:none}`;
  document.head.appendChild(wear);
  const applyWear = (v) => {
    document.documentElement.classList.toggle('bt-clean', v === 'clean');
    document.querySelectorAll('.bt-swatch[data-wear]').forEach((b) => b.classList.toggle('on', b.dataset.wear === v));
  };
  const curWear = () => (read(WKEY, 'clean') === 'worn' ? 'worn' : 'clean');   // clean board unless you pick Worn
  applyWear(curWear());
  window.addEventListener('storage', (e) => { if (e.key === WKEY) applyWear(curWear()); });
  /* Frame: a wooden border round the board with the coordinates outside the squares (default), or the old
     look with the letters and numbers printed on the edge squares. The board shrinks inside its box to make
     room, so nothing around it moves. Clicks and drags still line up: chessground measures the board itself. */
  const FKEY = 'chesslab.boardFrame';
  const frame = document.createElement('style');
  frame.textContent = `
    html.bt-frame .cg-wrap{background:linear-gradient(160deg,#6a5544,#4f3f33);border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.08)}
    html.bt-frame .cg-wrap cg-container{left:2.76% !important;top:2.76% !important;width:94.48% !important;height:94.48% !important}
    html.bt-frame .cg-wrap cg-board{border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
    html.bt-frame .cg-wrap coords{color:#e2cfae !important;font-weight:600 !important;font-size:clamp(8px, 1.6cqw, 14px) !important}
    html.bt-frame .cg-wrap coords coord{color:#e2cfae !important;padding:0 !important}
    html.bt-frame .cg-wrap coords.ranks{left:-2.92% !important;width:2.92% !important;align-items:center !important;justify-content:center}
    html.bt-frame .cg-wrap coords.ranks coord{display:flex;align-items:center;justify-content:center;text-align:center}
    html.bt-frame .cg-wrap coords.files{bottom:-2.92% !important;height:2.92% !important;align-items:center !important;text-align:center !important}
    html.bt-frame .cg-wrap coords.files coord{display:flex;align-items:center;justify-content:center}
    .bt-swatch i.bt-fr{display:grid;place-items:center;font:700 12px system-ui;color:#e2cfae}
    .bt-swatch i.bt-fr-frame{box-shadow:inset 0 0 0 7px #5b4a3c}`;
  document.head.appendChild(frame);
  const curFrame = () => (read(FKEY, 'frame') === 'inside' ? 'inside' : 'frame');
  const applyFrame = (v) => {
    document.documentElement.classList.toggle('bt-frame', v === 'frame');
    document.querySelectorAll('.bt-swatch[data-frame]').forEach((b) => b.classList.toggle('on', b.dataset.frame === v));
    window.dispatchEvent(new Event('resize'));
  };
  applyFrame(curFrame());
  window.addEventListener('storage', (e) => { if (e.key === FKEY) applyFrame(curFrame()); });
  let hoverEl = null, hoverBoard = null;
  const clearHover = () => { if (hoverEl) hoverEl.remove(); if (hoverBoard) hoverBoard.classList.remove('bt-dragging'); hoverEl = hoverBoard = null; };
  document.addEventListener('pointermove', (e) => {
    const p = document.querySelector('.cg-wrap piece.dragging');
    if (!p) { if (hoverEl) clearHover(); return; }
    const board = p.parentElement, r = board.getBoundingClientRect();
    const col = Math.floor((e.clientX - r.left) / (r.width / 8)), row = Math.floor((e.clientY - r.top) / (r.height / 8));
    if (col < 0 || col > 7 || row < 0 || row > 7) { if (hoverEl) hoverEl.style.display = 'none'; return; }
    if (hoverBoard !== board) { clearHover(); hoverBoard = board; board.classList.add('bt-dragging'); }
    if (!hoverEl) { hoverEl = document.createElement('div'); hoverEl.className = 'bt-hover'; board.appendChild(hoverEl); }
    hoverEl.style.display = ''; hoverEl.style.left = col * 12.5 + '%'; hoverEl.style.top = row * 12.5 + '%';
  }, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, () => setTimeout(clearHover, 0), { passive: true });

  window.BoardTheme = { open, pieceUrl, themes: THEMES, sets: SETS };
})();
