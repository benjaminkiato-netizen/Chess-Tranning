/* Game Review in three columns (like the Chessiro review screen):
   left   — Evaluation graph, engine lines, both players' accuracy and how each side's moves were classified
   centre — top player bar, a horizontal "who's better" bar, the board, then the move buttons and a strip of moves
   right  — the coach note for the current move, the game summary and key moments, and the game picker
   It only moves the existing cards around (they keep their ids, so everything in app.js keeps working)
   and adds the player bars, the horizontal eval bar and the comparison card. Under 1250px wide it falls
   back to the old two-column layout. */
(() => {
  const rv = document.getElementById("review"); if (!rv) return;
  const right = rv.querySelector("aside.side"), boardCol = rv.querySelector(".board-col"), boardRow = rv.querySelector(".board-row");
  if (!right || !boardCol || !boardRow) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const css = document.createElement("style");
  css.textContent = `
#review.rv3 { --ev: 0px; --l3: 330px; --side: 360px; gap: 18px;
  --bsz: min(860px, calc(100vh - var(--hdr) - 36px - 196px), calc(100vw - var(--l3) - var(--side) - 32px - 40px)); }
#review.rv3 .evalbar { display: none; }
#review.rv3 .rv-left { flex: 0 0 var(--l3); width: var(--l3); }
#review.rv3 .rv-left .card.compact .players, #review.rv3 .rv-left .card.compact .navrow { display: none; }
.rv3-h { font-size: 11.5px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); margin: 0 0 6px; display: flex; justify-content: space-between; align-items: center; }
#review.rv3 #graph { height: 110px; }
/* player bars above and below the board */
.rv3-pl { display: flex; align-items: center; gap: 10px; padding: 6px 4px; }
.rv3-pl .av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; background: var(--panel-2); color: var(--text); flex: none; }
.rv3-pl .av.you { background: var(--accent); color: var(--accent-fg, #1a1a1a); }
.rv3-pl .nm { font-weight: 700; }
.rv3-pl .rt { font-size: 12px; color: var(--muted); background: var(--panel-2); border-radius: 6px; padding: 1px 7px; margin-left: 2px; }
.rv3-pl .another { margin-left: auto; }
/* horizontal eval bar */
.rv3-eval { position: relative; height: 30px; border-radius: 9px; background: #2a211b; border: 1px solid var(--line); overflow: hidden; margin: 2px 0 8px; }
.rv3-eval i { position: absolute; left: 0; top: 0; bottom: 0; background: #fbefdc; transition: width .25s ease; }
.rv3-eval.flipped i { left: auto; right: 0; }
.rv3-eval span { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-weight: 700; font-size: 13.5px; color: #2a1f16; mix-blend-mode: normal; }
.rv3-eval.flipped span { left: auto; right: 12px; }
.rv3-eval b { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); font: 700 12px ui-monospace, Menlo, monospace; color: var(--text); background: var(--panel-2); border-radius: 6px; padding: 2px 7px; }
.rv3-eval b:empty { display: none; }
.rv3-eval.flipped b { right: auto; left: 12px; }
/* buttons + move strip under the board */
.rv3-under { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
.rv3-under .navrow { display: flex; gap: 6px; margin: 0; flex: none; }
#review.rv3 .rv3-under #moves-card { flex: 1; min-width: 0; padding: 6px 10px; margin: 0; }
#review.rv3 .rv3-under #rv-moves { display: flex; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; max-height: none; gap: 2px; align-items: center; scrollbar-width: thin; }
#review.rv3 .rv3-under #rv-moves li { display: flex; align-items: center; gap: 2px; flex: none; }
#review.rv3 .rv3-under #rv-moves .num { padding: 3px 2px 3px 8px; font-size: 12px; }
#review.rv3 .rv3-under #rv-moves .mv { white-space: nowrap; }
/* comparison card */
.rv3-cmp .who { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; text-align: center; gap: 6px; margin-bottom: 8px; }
.rv3-cmp .who .av { width: 40px; height: 40px; margin: 0 auto 4px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; background: var(--panel-2); }
.rv3-cmp .who .av.you { background: var(--accent); color: var(--accent-fg, #1a1a1a); }
.rv3-cmp .who .n { font-size: 12.5px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rv3-cmp .vs { font-size: 11px; color: var(--muted); }
.rv3-cmp .row3 { display: grid; grid-template-columns: 1fr 1.3fr 1fr; align-items: center; text-align: center; padding: 5px 0; }
.rv3-cmp .row3 .k { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); font-weight: 700; }
.rv3-cmp .row3 .v { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
.rv3-cmp .row3 .vs2 { font-size: 17px; }
.rv3-cmp hr { border: 0; border-top: 1px solid var(--line); margin: 8px 0; }
.rv3-cmp .cls { display: grid; grid-template-columns: 1fr 1.6fr 1fr; align-items: center; row-gap: 7px; font-size: 13.5px; }
.rv3-cmp .cls .c { text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
.rv3-cmp .cls .c.z { color: var(--muted); font-weight: 400; opacity: .6; }
.rv3-cmp .cls .l { display: flex; align-items: center; gap: 8px; }
.rv3-cmp .cls .dot { width: 16px; height: 16px; border-radius: 50%; display: grid; place-items: center; color: #fff; font: 800 9px system-ui, sans-serif; flex: none; }
.rv3-cmp .cls-h { text-align: center; font-size: 11.5px; letter-spacing: .1em; text-transform: uppercase; color: var(--muted); font-weight: 700; margin-bottom: 8px; }
/* right column: the move note reads as the coach */
#review.rv3 #move-card .rv3-h { margin-bottom: 8px; }
#review.rv3 #summary-card #stats { display: none; }
@media (max-width: 1249px) {
  #review.rv3 { --ev: 34px; --side: 380px; flex-wrap: wrap; --bsz: min(900px, calc(100vh - var(--hdr) - 36px - 196px), calc(100vw - var(--side) - 32px - 20px)); }
  #review.rv3 .rv-left { order: 3; flex: 1 1 100%; width: auto; max-height: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); align-items: start; }
}`;
  document.head.appendChild(css);

  rv.classList.add("rv3");
  // left column
  const left = document.createElement("aside"); left.className = "side rv-left";
  rv.insertBefore(left, boardCol);
  const compact = $("rv-top-name").closest(".card");
  const navrow = compact.querySelector(".navrow"), another = $("rv-another");
  left.appendChild(compact);
  compact.insertAdjacentHTML("afterbegin", `<div class="rv3-h"><span>Evaluation</span></div>`);
  // engine lines card (rvlines.js puts it after the card holding "↺ Other"; keep it in the left column)
  const keepLines = () => { const l = rv.querySelector(".card.rvl"); if (l && l.parentElement !== left) compact.after(l); };
  keepLines(); new MutationObserver(keepLines).observe(rv, { childList: true, subtree: true });
  const cmp = document.createElement("div"); cmp.className = "card rv3-cmp hidden"; left.appendChild(cmp);

  // centre: players, eval bar, board, buttons + moves
  const top = document.createElement("div"); top.className = "rv3-pl top";
  const bot = document.createElement("div"); bot.className = "rv3-pl bot";
  const ev = document.createElement("div"); ev.className = "rv3-eval"; ev.innerHTML = `<i style="width:50%"></i><span>Equal</span><b></b>`;
  boardRow.before(top); top.after(ev); boardRow.after(bot);
  const under = document.createElement("div"); under.className = "rv3-under"; bot.after(under);
  under.appendChild(navrow); under.appendChild($("moves-card"));
  // coach header on the move card
  $("move-card").insertAdjacentHTML("afterbegin", `<div class="rv3-h"><span>🧑‍🏫 Coach</span></div>`);

  // player bars mirror the names app.js writes (they swap when you flip the board)
  function players() {
    const part = s => { const m = /^(.*?)\s*\((\d+)\)\s*$/.exec(s || ""); return m ? [m[1], m[2]] : [s || "", ""]; };
    const bar = (el, nameId, avId) => {
      const [n, r] = part($(nameId).textContent), av = $(avId);
      el.innerHTML = `<span class="av${av.classList.contains("you") ? " you" : ""}">${esc(av.textContent)}</span><span class="nm">${esc(n)}</span>${r ? `<span class="rt">${r}</span>` : ""}`;
    };
    bar(top, "rv-top-name", "rv-top-av"); bar(bot, "rv-bot-name", "rv-bot-av");
    const o = document.createElement("button"); o.className = "another" + (another.classList.contains("hidden") ? " hidden" : ""); o.textContent = another.textContent; o.title = another.title;
    o.onclick = () => another.click(); top.appendChild(o);
  }
  new MutationObserver(players).observe(another, { attributes: true });
  ["rv-top-name", "rv-bot-name", "rv-top-av", "rv-bot-av"].forEach(id => new MutationObserver(players).observe($(id), { childList: true, characterData: true, subtree: true, attributes: true }));
  players();

  // horizontal eval bar, from the hidden vertical one (fill height = White's share)
  function evalBar() {
    const h = parseFloat($("evalfill").style.height) || 50, txt = $("evaltext").textContent.trim(), fl = $("evalbar").classList.contains("flipped");
    ev.classList.toggle("flipped", fl);
    ev.querySelector("i").style.width = h + "%";
    ev.querySelector("b").textContent = txt;
    let label = "Equal";
    const m = /^([+-])?M(\d+)/.exec(txt), v = parseFloat(txt);
    if (m || /^#/.test(txt)) label = (m && m[1] === "-") || /^#-/.test(txt) ? "Black is winning" : "White is winning";
    else if (!isNaN(v)) { const a = Math.abs(v), side = v > 0 ? "White" : "Black"; label = a < .5 ? "Equal" : a < 1.5 ? `${side} is slightly better` : a < 3 ? `${side} is better` : `${side} is winning`; }
    ev.querySelector("span").textContent = txt ? label : "Equal";
  }
  new MutationObserver(evalBar).observe($("evalfill"), { attributes: true });
  new MutationObserver(evalBar).observe($("evaltext"), { childList: true, characterData: true, subtree: true });
  new MutationObserver(evalBar).observe($("evalbar"), { attributes: true });

  // comparison card: accuracy, rating and every move class for both sides
  const CLS = [["brilliant", "Brilliant", "#19aaa4", "!!"], ["only", "Only move", "#2f7fd1", "!"], ["best", "Best", "#2f9a48", "★"], ["good", "Good", "#5fae4e", "👍"], ["ok", "OK", "#a6cf8c", "✓"],
    ["inaccuracy", "Inaccuracy", "#e6b422", "?!"], ["mistake", "Mistake", "#e5862a", "?"], ["blunder", "Blunder", "#cc3333", "??"]];
  let shown = null;
  function compare() {
    const L = window.__rvL, A = L && L.analysis, S = L && L.summary;
    if (!A || !S || !L.game) { cmp.classList.add("hidden"); shown = null; return; }
    if (shown === A) return; shown = A;
    const H = L.game.headers || {}, you = L.side;
    const acc = c => Math.round(c === you ? S.accuracy : S.oppAccuracy);
    const cnt = (c, t) => A.moves.filter(m => m.color === c && m.tag === t).length;
    const side = c => ({ n: (c === "w" ? H.White : H.Black) || (c === "w" ? "White" : "Black"), r: (c === "w" ? H.WhiteElo : H.BlackElo) || "–" });
    const W = side("w"), B = side("b");
    cmp.innerHTML = `
      <div class="who"><div><div class="av${you === "w" ? " you" : ""}">${esc(W.n[0] || "W").toUpperCase()}</div><div class="n" title="${esc(W.n)}">${esc(W.n)}</div></div><span class="vs">vs</span>
        <div><div class="av${you === "b" ? " you" : ""}">${esc(B.n[0] || "B").toUpperCase()}</div><div class="n" title="${esc(B.n)}">${esc(B.n)}</div></div></div>
      <div class="row3"><span class="v">${acc("w")}%</span><span class="k">Accuracy</span><span class="v">${acc("b")}%</span></div>
      <div class="row3"><span class="v vs2">${esc(W.r)}</span><span class="k">Rating</span><span class="v vs2">${esc(B.r)}</span></div>
      <hr><div class="cls-h">Move classification</div>
      <div class="cls">${CLS.map(([t, lab, bg, ic]) => { const a = cnt("w", t), b = cnt("b", t);
        return `<span class="c${a ? "" : " z"}">${a}</span><span class="l"><span class="dot" style="background:${bg}">${ic}</span>${lab}</span><span class="c${b ? "" : " z"}">${b}</span>`; }).join("")}</div>`;
    cmp.classList.remove("hidden");
  }
  window.addEventListener("rv-pos", () => { compare(); });
  new MutationObserver(compare).observe($("summary-card"), { attributes: true, attributeFilter: ["class"] });
})();
