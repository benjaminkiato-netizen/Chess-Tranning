// ======================================================================
// Trading videos: your YouTube recordings in the journal.
//  - Videos tab: import a whole channel or playlists (with a free YouTube API key), or paste video links;
//    watch any video and drop timestamps tagged Winner / Loser / Misc-missed, each with a note.
//  - Moments tab: every timestamp from every video in one place, grouped Winners / Losers / Misc-missed,
//    notes editable next to them; click one and the video opens at that moment.
// Saved in the journal's own storage (kv "videos"), so it syncs and backs up with the rest of the journal.
// The API key stays in this browser only (localStorage "ytApiKey").
// Uses the journal page's helpers: S, $, esc, kvGet, kvSet, ytAPI, ytParse, fmtVS, toast, uid, money, enrich, tday.
// ======================================================================
const VKINDS = { win: { label: "Winner", key: "1" }, loss: { label: "Loser", key: "2" }, misc: { label: "Misc / missed", key: "3" } };
let V = null, vSaveT = 0, vYT = null, vHost = null, vTick = 0, vState = { sel: null, pl: "", q: "", only: "", mk: "all", mq: "", mpl: "" };

async function vLoad() {
  if (V) return V;
  V = (await kvGet("videos")) || { v: 1, vids: {}, pls: {} };
  V.vids ||= {}; V.pls ||= {};
  if (!V.migrated) { vMigrate(); V.migrated = true; await vSave(true); }
  return V;
}
function vSave(now) {
  clearTimeout(vSaveT);
  const go = () => kvSet("videos", V);
  if (now) return go();
  vSaveT = setTimeout(go, 400);
}
const vList = () => Object.values(V.vids);
const vThumb = id => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
const vDayFmt = d => d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No date";

function vAdd(id, o = {}) {   // add or update a video, keeping its timestamps
  const v = V.vids[id] || (V.vids[id] = { id, title: "", date: "", pls: [], stamps: [] });
  if (o.title && (!v.title || v.tmpTitle)) { v.title = o.title; delete v.tmpTitle; }
  if (o.tmpTitle && !v.title) { v.title = o.tmpTitle; v.tmpTitle = true; }
  if (o.date && !v.date) v.date = o.date;
  if (o.pl && !v.pls.includes(o.pl)) v.pls.push(o.pl);
  return v;
}

// earlier session videos and per-trade videos come along, with their timestamps
function vMigrate() {
  const kindOf = t => { const n = enrich(t).net; return n > 0 ? "win" : n < 0 ? "loss" : "misc"; };
  for (const [day, sess] of Object.entries(S.sessions || {})) {
    const y = ytParse(sess.link); if (!y) continue;
    const v = vAdd(y.id, { tmpTitle: `Session ${vDayFmt(day)}`, date: day });
    const trades = S.trades.filter(t => tday(enrich(t)) === day);
    for (const t of trades) {
      const at = sessTradeTime(sess, enrich(t)); if (!at) continue;
      v.stamps.push({ id: uid(), s: at.s, k: kindOf(t), note: `${t.dir} · ${money(enrich(t).net)}${t.notes ? " · " + t.notes : ""}`.slice(0, 300) });
    }
    for (const x of sess.stamps || []) v.stamps.push({ id: uid(), s: x.s, k: "misc", note: x.label || "" });
  }
  for (const t of S.trades) {
    const y = ytParse(t.link); if (!y) continue;
    const day = tday(enrich(t));
    const v = vAdd(y.id, { tmpTitle: `Trade ${vDayFmt(day)}`, date: day });
    for (const x of t.stamps || []) v.stamps.push({ id: uid(), s: x.s, k: kindOf(t), note: x.label || "" });
  }
}

// a date in the title wins ("11/28/2026", "2026-11-28", "Nov 28 2026"); otherwise the publish date
function vDateFrom(title, published) {
  const M = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const iso = (y, m, d) => (y < 100 ? 2000 + y : y) + "-" + pad(m) + "-" + pad(d);
  let m = title.match(/\b(20\d\d)[-./](\d{1,2})[-./](\d{1,2})\b/); if (m) return iso(+m[1], +m[2], +m[3]);
  m = title.match(/\b(\d{1,2})[-./](\d{1,2})[-./](\d{2,4})\b/); if (m && +m[1] <= 12) return iso(+m[3], +m[1], +m[2]);
  m = title.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/i); if (m) return iso(+m[3], M[m[1].toLowerCase()], +m[2]);
  if (published) { const d = new Date(published); if (!isNaN(d)) return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  return "";
}

// ---------------- YouTube Data API (free key) ----------------
async function yt(path, params) {
  const key = localStorage.getItem("ytApiKey");
  if (!key) throw new Error("Add your YouTube API key first.");
  const u = new URL("https://www.googleapis.com/youtube/v3/" + path);
  for (const [k, v] of Object.entries({ ...params, key })) if (v != null) u.searchParams.set(k, v);
  const r = await fetch(u); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message?.replace(/<[^>]+>/g, "") || "YouTube said no (" + r.status + ")");
  return j;
}
async function ytPaged(path, params, each) {
  let token = null, n = 0;
  do { const j = await yt(path, { ...params, maxResults: 50, pageToken: token }); for (const it of j.items || []) { each(it); n++; } token = j.nextPageToken; } while (token);
  return n;
}
async function importPlaylist(plId, title, say) {
  const name = title || V.pls[plId]?.title || "Playlist";
  let added = 0;
  await ytPaged("playlistItems", { part: "snippet,contentDetails", playlistId: plId }, it => {
    const id = it.contentDetails?.videoId, t = it.snippet?.title || "";
    if (!id || /^(private|deleted) video$/i.test(t)) return;
    const had = !!V.vids[id];
    vAdd(id, { title: t, date: vDateFrom(t, it.contentDetails.videoPublishedAt || it.snippet.publishedAt), pl: plId });
    if (!had) added++;
  });
  V.pls[plId] = { title: name };   // only once it was read
  say && say(`${name}: ${added} new`);
  return added;
}
async function importChannel(input, say) {
  let q = {};
  const h = input.match(/@([\w.\-·]+)/), c = input.match(/(UC[\w-]{22})/), u = input.match(/youtube\.com\/(?:user|c)\/([\w.-]+)/i);
  if (c) q.id = c[1]; else if (h) q.forHandle = "@" + h[1]; else if (u) q.forUsername = u[1];
  else if (/^[\w.-]+$/.test(input)) q.forHandle = "@" + input;   // just the name, without the @
  else throw new Error("That doesn't look like a channel or playlist link. Paste something like youtube.com/@yourname");
  say("Looking up your channel...");
  let ch = (await yt("channels", { part: "snippet,contentDetails", ...q })).items?.[0];
  if (!ch && q.forUsername) ch = (await yt("channels", { part: "snippet,contentDetails", forHandle: "@" + q.forUsername })).items?.[0];
  if (!ch) throw new Error("YouTube couldn't find that channel. Open your channel on YouTube and copy the link from the address bar.");
  say(`Found "${ch.snippet?.title || "your channel"}". Reading playlists...`);
  const pls = [];
  await ytPaged("playlists", { part: "snippet", channelId: ch.id }, p => pls.push({ id: p.id, title: p.snippet.title }));
  let added = 0;
  for (const p of pls) { say(`Reading "${p.title}"...`); added += await importPlaylist(p.id, p.title); }
  say("Reading all uploads...");   // videos that aren't in any playlist
  const up = ch.contentDetails?.relatedPlaylists?.uploads;
  if (up) {
    await ytPaged("playlistItems", { part: "snippet,contentDetails", playlistId: up }, it => {
      const id = it.contentDetails?.videoId, t = it.snippet?.title || "";
      if (!id || /^(private|deleted) video$/i.test(t)) return;
      if (!V.vids[id]) added++;
      vAdd(id, { title: t, date: vDateFrom(t, it.contentDetails.videoPublishedAt || it.snippet.publishedAt) });
    });
  }
  return { added, playlists: pls.length };
}
async function importLinks(text) {   // no key needed: one video link per line
  const ids = [...new Set(text.split(/\s+/).map(x => ytParse(x)?.id).filter(Boolean))];
  let added = 0;
  for (const id of ids) {
    if (!V.vids[id]) added++;
    let title = "";
    try { const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id)); if (r.ok) title = (await r.json()).title || ""; } catch (e) {}
    vAdd(id, title ? { title, date: vDateFrom(title) } : { tmpTitle: "Video " + id });
  }
  return { added, total: ids.length };
}

// ---------------- shared player ----------------
// Pop-out: with "Pop-out player" on, the video plays in a small always-on-top window (Chrome, Edge, Brave:
// Document Picture-in-Picture). Browsers without it (Firefox) get a mini player pinned to the corner instead.
// Either way the timestamp buttons keep working.
let vPip = null, vLastT = 0, vMountArgs = null;
const vPopOn = () => { try { return localStorage.getItem("journal.vidPop") === "1"; } catch (e) { return false; } };
const vPopToggle = on => { try { localStorage.setItem("journal.vidPop", on ? "1" : "0"); } catch (e) {} };
async function vPipWindow() {
  if (vPip && !vPip.closed) return vPip;
  if (!window.documentPictureInPicture || !navigator.userActivation?.isActive) return null;   // needs a click to open
  try {
    const w = await documentPictureInPicture.requestWindow({ width: 640, height: 360 });
    const st = w.document.createElement("style");
    st.textContent = "html,body{margin:0;height:100%;background:#000}#pipHost,#pipHost>*,#pipHost iframe{position:fixed;inset:0;width:100%!important;height:100%!important;border:0}";
    w.document.head.append(st);
    const host = w.document.createElement("div"); host.id = "pipHost"; w.document.body.append(host);
    // the player talks to the page through messages; pass the ones arriving in the small window back to the page
    w.addEventListener("message", e => window.dispatchEvent(new MessageEvent("message", { data: e.data, origin: e.origin, source: e.source })));
    w.addEventListener("pagehide", () => {   // closed: put the video back in the page where it was
      vPip = null; const a = vMountArgs;
      if (a && document.body.contains(a.el)) { const t = vLastT; vYT = null; vMountIn(a.el, a.el, a.id, t, () => { try { vYT.playVideo(); } catch (e) {} }); }
    });
    vPip = w; return w;
  } catch (e) { return null; }
}
function vMount(el, id, start, onReady) {
  vMountArgs = { el, id };
  if (vPopOn()) {
    const pip = vPip && !vPip.closed ? Promise.resolve(vPip) : vPipWindow();
    return pip.then(w => {
      if (w) {
        el.classList.remove("vfloat");
        el.innerHTML = `<div class="vid-popped"><span>▶ Playing in the pop-out window</span><button type="button" class="btn sm" data-popback>Bring it back</button></div>`;
        el.querySelector("[data-popback]").onclick = () => { vPopToggle(false); try { vPip.close(); } catch (e) {} };
        return vMountIn(w.document.getElementById("pipHost"), el, id, start, onReady);
      }
      el.classList.toggle("vfloat", !window.documentPictureInPicture);   // Firefox and others: mini player in the corner
      return vMountIn(el, el, id, start, onReady);
    });
  }
  el.classList.remove("vfloat");
  if (vPip && !vPip.closed) { const w = vPip; vPip = null; try { w.close(); } catch (e) {} }
  return vMountIn(el, el, id, start, onReady);
}
function vMountIn(target, pageEl, id, start, onReady) {
  try { vYT && vYT.destroy(); } catch (e) {}
  vYT = null; vHost = pageEl; target.innerHTML = '<div></div>';
  return ytAPI().then(YT => {
    if (!document.body.contains(pageEl)) return;
    vYT = new YT.Player(target.firstChild, { videoId: id, playerVars: { start: Math.max(0, Math.floor(start || 0)), rel: 0, modestbranding: 1, playsinline: 1, autoplay: vPopOn() ? 1 : 0 },
      events: { onReady: () => { if (start) { try { vYT.seekTo(start, true); } catch (e) {} } onReady && onReady(); } } });
  }).catch(() => { target.innerHTML = `<p class="hint" style="padding:16px;color:#fff">Couldn't load YouTube's player. <a href="https://youtu.be/${id}?t=${Math.floor(start || 0)}" target="_blank" rel="noopener">Open on YouTube ↗</a></p>`; });
}
setInterval(() => { try { if (vYT && vYT.getCurrentTime) vLastT = vYT.getCurrentTime() || vLastT; } catch (e) {} }, 1000);
const vPopSwitch = () => `<label class="vid-pop" title="Play videos in a small window that stays on top of everything"><input type="checkbox" data-pop ${vPopOn() ? "checked" : ""}> Pop-out player</label>`;
function vPopWire(root, remount) {
  const c = root.querySelector("[data-pop]"); if (!c) return;
  c.onchange = () => { vPopToggle(c.checked); remount && remount(); };
}
const vNow = () => { try { return vYT && vYT.getCurrentTime ? vYT.getCurrentTime() : 0; } catch (e) { return 0; } };
const vSeek = s => { try { vYT.seekTo(s, true); vYT.playVideo(); } catch (e) {} };

// ======================================================================
// Videos tab
// ======================================================================
async function renderVideos(m) {
  m.innerHTML = '<div class="card hint">Loading your videos...</div>';
  await vLoad();
  const all = vList();
  const hasKey = !!localStorage.getItem("ytApiKey");
  m.innerHTML = `
  <div class="card vid-imp">
    <div class="vid-imp-hd"><h3 style="margin:0">🎬 Your trading videos</h3>${vPopSwitch()}<span class="hint">${all.length} video${all.length === 1 ? "" : "s"} · ${all.reduce((n, v) => n + v.stamps.length, 0)} timestamps</span></div>
    <details ${all.length ? "" : "open"}><summary>Import from YouTube</summary>
      <div class="vid-imp-body">
        <label class="hint">YouTube API key (free, stays in this browser) <input type="password" id="vKey" placeholder="AIza..." value="${hasKey ? "••••••••" : ""}" autocomplete="off"></label>
        <p class="hint" style="margin:2px 0 10px">Get one in 2 minutes: <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">turn on the YouTube Data API ↗</a> (make a project if asked), then <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credentials → Create credentials → API key ↗</a>.</p>
        <div class="vid-row"><textarea id="vChan" rows="3" placeholder="Playlist links, one per line (unlisted playlists work)&#10;or your channel link: youtube.com/@yourname"></textarea><button class="btn primary" id="vGo">Import</button></div>
        <p class="hint" style="margin:4px 0 0">Unlisted playlists: paste all their links at once, one per line. A channel link brings in your public playlists and public uploads. Importing again only adds what's new; your timestamps stay.</p>
        <details style="margin-top:10px"><summary class="hint">No key? Paste video links instead</summary>
          <textarea id="vLinks" rows="4" placeholder="One YouTube link per line"></textarea><button class="btn" id="vLinksGo" style="margin-top:6px">Add videos</button></details>
        <div id="vMsg" class="vid-msg"></div>
      </div></details>
  </div>
  ${all.length ? `<div class="vid-grid">
    <div class="card vid-side">
      <div class="vid-filt">
        <input type="search" id="vQ" placeholder="Search titles" value="${esc(vState.q)}">
        <select id="vPl"><option value="">All playlists</option>${Object.entries(V.pls).sort((a, b) => a[1].title.localeCompare(b[1].title)).map(([id, p]) => `<option value="${esc(id)}" ${vState.pl === id ? "selected" : ""}>${esc(p.title)}</option>`).join("")}</select>
        <select id="vOnly"><option value="">All videos</option><option value="todo" ${vState.only === "todo" ? "selected" : ""}>No timestamps yet</option><option value="done" ${vState.only === "done" ? "selected" : ""}>Has timestamps</option></select>
      </div>
      <div class="vid-list" id="vList"></div>
    </div>
    <div class="card vid-main" id="vMain"></div>
  </div>` : ""}`;

  // import
  const key = $("#vKey", m), msg = t => { $("#vMsg", m).textContent = t; };
  const saveKey = () => { const k = key.value.trim(); if (k && !/^•+$/.test(k)) localStorage.setItem("ytApiKey", k); };
  key.oninput = saveKey;
  key.onchange = () => { const k = key.value.trim(); if (k && !/^•+$/.test(k)) { localStorage.setItem("ytApiKey", k); key.value = "••••••••"; msg("Key saved in this browser."); } else if (!k) { localStorage.removeItem("ytApiKey"); msg("Key removed."); } };
  $("#vGo", m).onclick = async () => {
    saveKey();
    const s = $("#vChan", m).value.trim();
    if (!localStorage.getItem("ytApiKey")) { msg("⚠ Paste your API key in the box above first."); key.focus(); return; }
    if (!s) { msg("⚠ Paste your channel link (youtube.com/@yourname) or a playlist link first."); $("#vChan", m).focus(); return; }
    const b = $("#vGo", m); b.disabled = true; b.textContent = "Importing..."; msg("Starting...");
    try {
      const ids = [...new Set([...s.matchAll(/[?&]list=([\w-]+)/g)].map(x => x[1]))];
      if (ids.length) {
        let n = 0, bad = [];
        for (const [i, id] of ids.entries()) {
          msg(`Reading playlist ${i + 1} of ${ids.length}...`);
          try { const t = await yt("playlists", { part: "snippet", id }).catch(() => null); n += await importPlaylist(id, t?.items?.[0]?.snippet?.title); await vSave(true); }
          catch (e) { bad.push(`${i + 1} (${e.message})`); }
        }
        msg(`Done: ${n} new video${n === 1 ? "" : "s"} from ${ids.length - bad.length} playlist${ids.length - bad.length === 1 ? "" : "s"}.${bad.length ? " Couldn't read playlist " + bad.join(", ") + ". Is it private?" : ""}`);
        if (bad.length === ids.length) throw new Error($("#vMsg", m).textContent.replace(/^Done: 0 new videos from 0 playlists\. /, ""));
      }
      else { const r = await importChannel(s, msg); await vSave(true); msg(`Done: ${r.added} new video${r.added === 1 ? "" : "s"} from ${r.playlists} playlist${r.playlists === 1 ? "" : "s"} and your uploads.`); }
      const done = $("#vMsg", m).textContent; await renderVideos(m); toast(done, 6000);
    } catch (e) { const t = /failed to fetch|networkerror/i.test(e.message) ? "Couldn't reach YouTube. Check your internet, then try again." : e.message; msg("⚠ " + t); toast("⚠ " + t, 8000); }
    finally { if (document.body.contains(b)) { b.disabled = false; b.textContent = "Import"; } }
  };
  $("#vLinksGo", m).onclick = async () => { msg("Adding..."); const r = await importLinks($("#vLinks", m).value); await vSave(true); await renderVideos(m); toast(`Added ${r.added} new of ${r.total} link${r.total === 1 ? "" : "s"}.`); };
  if (!all.length) return;

  // list
  const shown = () => vList().filter(v => (!vState.pl || v.pls.includes(vState.pl)) && (!vState.q || v.title.toLowerCase().includes(vState.q.toLowerCase()))
    && (!vState.only || (vState.only === "todo" ? !v.stamps.length : v.stamps.length))).sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.title.localeCompare(b.title));
  const drawList = () => {
    const L = shown();
    $("#vList", m).innerHTML = L.map(v => { const c = { win: 0, loss: 0, misc: 0 }; v.stamps.forEach(x => c[x.k]++);
      return `<button type="button" class="vid-item ${v.id === vState.sel ? "on" : ""}" data-id="${v.id}"><img loading="lazy" src="${vThumb(v.id)}" alt=""><span><b>${esc(v.title)}</b><small>${vDayFmt(v.date)}${v.stamps.length ? ` · <i class="w">${c.win}W</i> <i class="l">${c.loss}L</i> <i class="m">${c.misc}M</i>` : ""}</small></span></button>`; }).join("") || '<p class="hint">No videos match.</p>';
  };
  drawList();
  $("#vQ", m).oninput = e => { vState.q = e.target.value; drawList(); };
  $("#vPl", m).onchange = e => { vState.pl = e.target.value; drawList(); };
  $("#vOnly", m).onchange = e => { vState.only = e.target.value; drawList(); };
  $("#vList", m).onclick = e => { const b = e.target.closest("[data-id]"); if (!b) return; vState.sel = b.dataset.id; rememberView(); drawList(); drawMain(); };
  if (!V.vids[vState.sel]) vState.sel = shown()[0]?.id || null;
  drawList();

  // player + timestamps
  function drawMain(start) {
    const v = V.vids[vState.sel], el = $("#vMain", m);
    if (!v) { el.innerHTML = '<p class="hint">Pick a video.</p>'; return; }
    const dayTrades = v.date ? S.trades.filter(t => tday(enrich(t)) === v.date) : [];
    const net = dayTrades.reduce((n, t) => n + enrich(t).net, 0);
    el.innerHTML = `<div class="vid-hd"><div><b class="vid-title">${esc(v.title)}</b>
        <div class="hint">${v.pls.map(p => esc(V.pls[p]?.title || "")).filter(Boolean).join(" · ") || "Not in a playlist"}</div></div>
        <label class="hint vid-date">Session date <input type="date" id="vDate" value="${esc(v.date)}"></label></div>
      ${dayTrades.length ? `<div class="hint" style="margin:-4px 0 8px">That day in your journal: ${dayTrades.length} trade${dayTrades.length > 1 ? "s" : ""}, <span class="${cls(net)}">${money(net)}</span> · <a href="#" id="vDay">open the day</a></div>` : ""}
      <div class="yt-frame" id="vFrame"></div>
      <div class="vid-add">
        <input type="text" id="vNote" placeholder="Note (optional): what happened, what you saw..." maxlength="500">
        ${Object.entries(VKINDS).map(([k, x]) => `<button type="button" class="btn sm vk-${k}" data-add="${k}" title="Key ${x.key}">+ ${x.label}</button>`).join("")}
      </div>
      <p class="hint" style="margin:6px 0 0">Pause on the moment, type a note if you want, then press a button (or the 1 / 2 / 3 keys). The time is taken from the video.</p>
      <div class="vid-stamps" id="vStamps"></div>`;
    vMount($("#vFrame", el), v.id, start || 0);
    clearInterval(vTick);
    vTick = setInterval(() => { if (!document.body.contains(el)) { clearInterval(vTick); return; } el.querySelectorAll("[data-add]").forEach(b => b.textContent = `+ ${VKINDS[b.dataset.add].label}${vYT ? " at " + fmtVS(vNow()) : ""}`); }, 500);
    const drawStamps = () => {
      v.stamps.sort((a, b) => a.s - b.s);
      $("#vStamps", el).innerHTML = v.stamps.map(x => `<div class="vid-stamp" data-sid="${x.id}">
          <button type="button" class="vid-t" data-seek="${x.s}">▶ ${fmtVS(x.s)}</button>
          <button type="button" class="vid-k vk-${x.k}" data-cycle title="Click to change">${VKINDS[x.k].label}</button>
          <input type="text" class="vid-n" value="${esc(x.note)}" placeholder="Add a note" maxlength="500">
          <button type="button" class="x" data-rm title="Remove">✕</button></div>`).join("") || '<p class="hint">No timestamps in this video yet.</p>';
    };
    drawStamps();
    const add = k => { if (!vYT) return; v.stamps.push({ id: uid(), s: Math.floor(vNow()), k, note: $("#vNote", el).value.trim() }); $("#vNote", el).value = ""; vSave(); drawStamps(); drawList(); };
    el.querySelectorAll("[data-add]").forEach(b => b.onclick = () => add(b.dataset.add));
    $("#vNote", el).onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); add("misc"); } };
    $("#vDate", el).onchange = e => { v.date = e.target.value; vSave(); drawList(); drawMain(vNow()); };
    const dl = $("#vDay", el); if (dl) dl.onclick = e => { e.preventDefault(); S.dayFilter = v.date; setView("log"); };
    $("#vStamps", el).onclick = e => {
      const row = e.target.closest("[data-sid]"); if (!row) return; const x = v.stamps.find(y => y.id === row.dataset.sid);
      if (e.target.closest("[data-seek]")) vSeek(x.s);
      else if (e.target.closest("[data-cycle]")) { const ks = Object.keys(VKINDS); x.k = ks[(ks.indexOf(x.k) + 1) % ks.length]; vSave(); drawStamps(); drawList(); }
      else if (e.target.closest("[data-rm]")) { if (!x.note || confirm("Remove this timestamp and its note?")) { v.stamps = v.stamps.filter(y => y !== x); vSave(); drawStamps(); drawList(); } }
    };
    $("#vStamps", el).oninput = e => { const row = e.target.closest("[data-sid]"); if (row && e.target.classList.contains("vid-n")) { v.stamps.find(y => y.id === row.dataset.sid).note = e.target.value; vSave(); } };
    vKeys = k => add(k);
  }
  drawMain(vState.seek); vState.seek = null;
  vPopWire(m, () => { if (V.vids[vState.sel]) vMount($("#vFrame", m), vState.sel, vLastT); });
}
let vKeys = null;
document.addEventListener("keydown", e => {
  if (S.view !== "videos" || !vKeys || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest("input,textarea,select,[contenteditable]")) return;
  const k = Object.keys(VKINDS).find(k => VKINDS[k].key === e.key); if (k) { e.preventDefault(); vKeys(k); }
});

// ======================================================================
// Moments tab: every timestamp, grouped Winners / Losers / Misc-missed
// ======================================================================
async function renderMoments(m) {
  vKeys = null;
  m.innerHTML = '<div class="card hint">Loading...</div>';
  await vLoad();
  const rows = [];
  for (const v of vList()) for (const x of v.stamps) rows.push({ v, x });
  const count = k => rows.filter(r => r.x.k === k).length;
  m.innerHTML = `<div class="mom-grid">
    <div>
      <div class="card mom-top">
        <div class="seg" id="mKind">${[["all", "All", rows.length], ...Object.entries(VKINDS).map(([k, x]) => [k, x.label === "Winner" ? "Winners" : x.label === "Loser" ? "Losers" : x.label, count(k)])].map(([k, l, n]) => `<button type="button" data-k="${k}" class="${vState.mk === k ? "on" : ""} ${k !== "all" ? "vk-" + k : ""}">${l} <b>${n}</b></button>`).join("")}</div>
        <div class="vid-filt"><input type="search" id="mQ" placeholder="Search notes and titles" value="${esc(vState.mq)}">
          <select id="mPl"><option value="">All playlists</option>${Object.entries(V.pls).sort((a, b) => a[1].title.localeCompare(b[1].title)).map(([id, p]) => `<option value="${esc(id)}" ${vState.mpl === id ? "selected" : ""}>${esc(p.title)}</option>`).join("")}</select></div>
      </div>
      <div id="mList"></div>
    </div>
    <div class="card mom-player"><div style="display:flex;justify-content:flex-end;margin:-4px 0 6px">${vPopSwitch()}</div><div class="yt-frame" id="mFrame"><p class="hint" style="padding:16px;color:#fff">Click a moment to watch it here.</p></div>
      <div id="mNow" class="hint" style="margin-top:8px"></div></div>
  </div>`;
  vPopWire(m, () => { const f = $("#mFrame", m); if (vHost === f && vMountArgs) vMount(f, vMountArgs.id, vLastT); });
  if (!rows.length) { $("#mList", m).innerHTML = `<div class="card hint">No timestamps yet. Open the <a href="#" id="mToV">Videos</a> tab, pick a video and tag moments as Winner, Loser or Misc / missed.</div>`; $("#mToV", m).onclick = e => { e.preventDefault(); setView("videos"); }; return; }
  const drawList = () => {
    const q = vState.mq.toLowerCase();
    const L = rows.filter(r => (vState.mk === "all" || r.x.k === vState.mk) && (!vState.mpl || r.v.pls.includes(vState.mpl))
      && (!q || r.x.note.toLowerCase().includes(q) || r.v.title.toLowerCase().includes(q)))
      .sort((a, b) => (b.v.date || "").localeCompare(a.v.date || "") || a.v.title.localeCompare(b.v.title) || a.x.s - b.x.s);
    const kinds = vState.mk === "all" ? Object.keys(VKINDS) : [vState.mk];
    $("#mList", m).innerHTML = kinds.map(k => { const G = L.filter(r => r.x.k === k); if (!G.length) return "";
      return `<section class="card mom-sec"><h3 class="mom-h vk-${k}">${k === "win" ? "Winners" : k === "loss" ? "Losers" : "Misc / missed"} <span class="hint">${G.length}</span></h3>` +
        G.map(({ v, x }) => `<div class="mom-row ${vState.cur === x.id ? "on" : ""}" data-vid="${v.id}" data-sid="${x.id}">
          <button type="button" class="mom-play" data-play title="Watch this moment"><img loading="lazy" src="${vThumb(v.id)}" alt=""><span>▶ ${fmtVS(x.s)}</span></button>
          <div class="mom-info"><b>${esc(v.title)}</b><small>${vDayFmt(v.date)}</small></div>
          <textarea class="mom-note" rows="2" placeholder="Notes: what you saw, what you'd do next time" maxlength="2000">${esc(x.note)}</textarea>
          <button type="button" class="vid-k vk-${x.k}" data-cycle title="Click to change">${VKINDS[x.k].label}</button></div>`).join("") + "</section>"; }).join("") || '<div class="card hint">Nothing matches.</div>';
  };
  drawList();
  $("#mKind", m).onclick = e => { const b = e.target.closest("[data-k]"); if (!b) return; vState.mk = b.dataset.k; m.querySelectorAll("#mKind button").forEach(x => x.classList.toggle("on", x === b)); drawList(); };
  $("#mQ", m).oninput = e => { vState.mq = e.target.value; drawList(); };
  $("#mPl", m).onchange = e => { vState.mpl = e.target.value; drawList(); };
  const find = row => { const v = V.vids[row.dataset.vid]; return { v, x: v.stamps.find(y => y.id === row.dataset.sid) }; };
  $("#mList", m).onclick = e => {
    const row = e.target.closest("[data-sid]"); if (!row) return; const { v, x } = find(row);
    if (e.target.closest("[data-play]")) {
      vState.cur = x.id; m.querySelectorAll(".mom-row").forEach(r => r.classList.toggle("on", r === row));
      $("#mNow", m).innerHTML = `<b>${esc(v.title)}</b> · ${fmtVS(x.s)} · <span class="vk-${x.k}">${VKINDS[x.k].label}</span> · <a href="#" id="mOpen">open in Videos</a>`;
      $("#mOpen", m).onclick = ev => { ev.preventDefault(); vState.sel = v.id; vState.seek = x.s; setView("videos"); };
      const frame = $("#mFrame", m), playing = vHost === frame && vYT && vYT.getVideoData && (() => { try { return vYT.getVideoData().video_id; } catch (er) { return ""; } })();
      if (playing === v.id) vSeek(x.s); else vMount(frame, v.id, x.s, () => { try { vYT.playVideo(); } catch (er) {} });
      if (window.innerWidth < 900) $("#mFrame", m).scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (e.target.closest("[data-cycle]")) {
      const ks = Object.keys(VKINDS); x.k = ks[(ks.indexOf(x.k) + 1) % ks.length]; vSave(); drawList();
      m.querySelectorAll("#mKind [data-k]").forEach(b => { if (b.dataset.k !== "all") b.querySelector("b").textContent = count(b.dataset.k); });
    }
  };
  $("#mList", m).oninput = e => { if (!e.target.classList.contains("mom-note")) return; const { x } = find(e.target.closest("[data-sid]")); x.note = e.target.value; vSave(); };
}
