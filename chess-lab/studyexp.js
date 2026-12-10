/* Study: opening explorer column — Masters or Lichess database for the position on the board.
   Uses the Lichess token saved in Settings (or the explorer relay), same as the ①–⑤ marks. */
(() => {
  const $ = id => document.getElementById(id);
  const study = $("study"), body = $("sx-body"), openEl = $("sx-open"), seg = $("sx-db");
  if (!study || !body) return;
  const K_ON = "chesslab.sxOn", K_DB = "chesslab.sxDb";
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let on = get(K_ON, "1") === "1", db = get(K_DB, "lichess");
  const token = () => { try { return JSON.parse(localStorage.getItem("dailyPuzzleDrill.v1") || "{}").token || ""; } catch (e) { return ""; } };
  const relay = () => { try { return (localStorage.getItem("chesslab.explorerRelay") || "").replace(/\/+$/, ""); } catch (e) { return ""; } };

  function show() {
    study.classList.toggle("sx-on", on); $("sx-show").hidden = on;
    seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === db));
    window.dispatchEvent(new Event("resize"));            // let the board resize
    if (on) { last = null; tick(); }
  }
  $("sx-hide").onclick = () => { on = false; put(K_ON, "0"); show(); };
  $("sx-show").onclick = () => { on = true; put(K_ON, "1"); show(); };
  seg.addEventListener("click", e => { const b = e.target.closest("button[data-v]"); if (!b) return; db = b.dataset.v; put(K_DB, db); show(); });

  const cache = new Map(); let last = null, timer = 0, waitUntil = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(n);
  function bar(w, d, b) {
    const t = w + d + b || 1, pw = 100 * w / t, pd = 100 * d / t, pb = 100 - pw - pd, lab = p => p >= 12 ? Math.round(p) + "%" : "";
    return `<div class="sx-bar"><span class="w" style="width:${pw}%">${lab(pw)}</span><span class="d" style="width:${pd}%">${lab(pd)}</span><span class="b" style="width:${pb}%">${lab(pb)}</span></div>`;
  }
  async function load(fen) {
    const key = db + "|" + fen;
    if (cache.has(key)) return cache.get(key);
    const r = relay(), t = token();
    if (db === "lichess" && !r && !t) return { err: "notoken" };
    if (db === "masters" && !t && !r) return { err: "notoken" };
    const q = new URLSearchParams(db === "masters" ? { fen, moves: "15", topGames: "8" }
      : { variant: "standard", fen, speeds: "blitz,rapid,classical", ratings: "1600,1800,2000,2200,2500", moves: "15", topGames: "6", recentGames: "0" });
    const url = r ? `${r}/${db}?${q}` : `https://explorer.lichess.org/${db}?${q}`;
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(url, { signal: ctl.signal, headers: r ? {} : { Authorization: "Bearer " + t } });
      if (res.status === 401) return { err: "badtoken" };
      if (res.status === 429) { waitUntil = Date.now() + 60000; return { err: "busy" }; }
      if (!res.ok) return { err: "Lichess error " + res.status };
      const j = await res.json(); cache.set(key, j); return j;
    } catch (e) { return { err: e.name === "AbortError" ? "Lichess took too long to reply." : "No reply from Lichess." }; }
    finally { clearTimeout(to); }
  }
  function paint(j) {
    if (j.err) {
      body.innerHTML = `<div class="sx-msg">${j.err === "notoken" ? "Add your Lichess token on the Chess page (⚙ Settings) to see the explorer — Lichess requires it."
        : j.err === "badtoken" ? "Lichess didn't accept your token. Make a new one on the Chess page (⚙ Settings)."
        : j.err === "busy" ? "Lichess says too many requests — trying again in a minute." : esc(j.err)}</div>`;
      openEl.textContent = ""; return;
    }
    openEl.textContent = j.opening ? `${j.opening.eco} ${j.opening.name}` : "";
    const tot = (j.white || 0) + (j.draws || 0) + (j.black || 0);
    if (!tot) { body.innerHTML = `<div class="sx-msg">No ${db === "masters" ? "master" : "Lichess"} games from this position.</div>`; return; }
    const rows = (j.moves || []).map(m => { const n = m.white + m.draws + m.black;
      return `<tr class="mv" data-uci="${esc(m.uci)}" title="Play ${esc(m.san)}"><td class="san">${esc(m.san)}</td><td class="n">${Math.round(100 * n / tot)}%</td><td class="n">${fmt(n)}</td><td>${bar(m.white, m.draws, m.black)}</td></tr>`; }).join("");
    const games = (j.topGames || []).slice(0, 8).map(g => {
      const res = g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : "½-½";
      return `<a href="https://lichess.org/${esc(g.id)}" target="_blank" rel="noopener"><span>${esc(g.white.name)} <span class="r">${g.white.rating || ""}</span> – ${esc(g.black.name)} <span class="r">${g.black.rating || ""}</span></span><span class="r">${res} · ${g.year || ""}</span></a>`; }).join("");
    body.innerHTML = `<table class="sx-tbl"><tr><th>Move</th><th class="n">%</th><th class="n">Games</th><th>White / Draw / Black</th></tr>${rows}
      <tr class="sum"><td>Σ</td><td class="n">100%</td><td class="n">${fmt(tot)}</td><td>${bar(j.white, j.draws, j.black)}</td></tr></table>`
      + (games ? `<div class="sx-games"><h4>Top games</h4>${games}</div>` : "");
  }
  body.addEventListener("click", e => {
    const tr = e.target.closest("tr.mv[data-uci]"); if (!tr || !window.__studyPlay) return;
    let u = tr.dataset.uci; const fix = { e1h1: "e1g1", e1a1: "e1c1", e8h8: "e8g8", e8a8: "e8c8" };
    if (fix[u] && /K|k/.test((window.__studyFen() || "").split(" ")[0])) u = fix[u];   // explorer writes castling as king-takes-rook
    window.__studyPlay([u]);
  });
  async function tick() {
    if (!on || !window.__studyFen || !study.classList.contains("active") || document.hidden) return;
    if (Date.now() < waitUntil) return;
    const fen = window.__studyFen(); if (fen === last) return; last = fen;
    const mine = fen;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!cache.has(db + "|" + mine)) body.style.opacity = ".55";
      const j = await load(mine);
      if (mine !== last) return;
      body.style.opacity = ""; paint(j);
      if (j.err === "busy") last = null;
    }, 250);
  }
  setInterval(tick, 300);
  show();
})();
