/* AI coach for the chess page's Game Review, running on YOUR computer through Ollama (nothing leaves your PC).
   - "Explain this move" asks the model why the move on the board was good or bad.
   - The box under it asks anything about the position; follow-up questions keep the conversation until you move on.
   The model is only given facts from this game and from Stockfish (position, moves so far, the move played,
   evaluations, Stockfish's best line and verdict) and is told not to invent other lines.
   Settings (saved in this browser only, never synced): Ollama address (default http://localhost:11434) and model.
   Ollama must allow this site: set OLLAMA_ORIGINS to https://benjaminkiato-netizen.github.io and restart it.
   Loaded after the page's main script, so it can read its game state (curGame, gPly, mainline, gSan, …). */
(() => {
  const KEY = "aicoach.v1";
  const load = () => { try { return Object.assign({ url: "http://localhost:11434", model: "qwen3:8b", open: true }, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return { url: "http://localhost:11434", model: "qwen3:8b", open: true }; } };
  let cfg = load();
  const saveCfg = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const css = document.createElement("style");
  css.textContent = `
#aiCoach{display:none;flex-direction:column;gap:10px;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--surface);order:2}
.side.gm #aiCoach{display:flex}
#aiCoach .ai-h{display:flex;align-items:center;gap:8px;font-weight:700}
#aiCoach .ai-h .dot{width:8px;height:8px;border-radius:50%;background:var(--muted);flex:none}
#aiCoach .ai-h .dot.ok{background:#7fbf4d} #aiCoach .ai-h .dot.bad{background:#e0705e}
#aiCoach .ai-h{white-space:nowrap}
#aiCoach .ai-h small{font-weight:400;color:var(--muted);font-size:12px;margin-left:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;max-width:60%}
#aiCoach .ai-h button{background:none;border:0;color:var(--muted);cursor:pointer;font-size:15px;padding:2px 4px}
#aiCoach .ai-out{font-size:14px;line-height:1.55;max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}
#aiCoach .ai-out:empty{display:none}
#aiCoach .ai-msg.you{align-self:flex-end;background:color-mix(in srgb,var(--fg) 9%,transparent);border-radius:10px;padding:6px 10px;max-width:90%}
#aiCoach .ai-msg.bot{white-space:pre-wrap}
#aiCoach .ai-msg.err{color:#e0705e;white-space:pre-wrap;font-size:13px}
#aiCoach .ai-row{display:flex;gap:6px}
#aiCoach .ai-row input{flex:1;min-width:0}
#aiCoach .ai-row button,#aiCoach .ai-go{white-space:nowrap}
#aiCoach .ai-go{font-weight:700}
#aiCoach .ai-set{display:flex;flex-direction:column;gap:8px;font-size:13px;border-top:1px solid var(--line);padding-top:10px}
#aiCoach .ai-set[hidden]{display:none}
#aiCoach .ai-set label{display:flex;flex-direction:column;gap:4px;color:var(--muted)}
#aiCoach .ai-set p{margin:0;color:var(--muted);font-size:12.5px}
#aiCoach .ai-set code{font-size:12px}
#gpCoach .coach-ai{margin-top:6px;white-space:pre-wrap;font-size:14px;line-height:1.5}
#gpCoach .coach-ai b{display:block;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#6b6965 !important;margin-bottom:2px}
#gpCoach .coach-ai.err{color:#b4442f !important}`;
  document.head.appendChild(css);

  const card = document.createElement("div"); card.id = "aiCoach";
  card.innerHTML = `
    <div class="ai-h"><span class="dot" id="aiDot"></span>🤖 AI coach <small id="aiModel"></small><button id="aiGear" title="Settings">⚙</button></div>
    <button class="ai-go" id="aiExplain" title="The coach bubble explains every move by itself; this writes a new explanation">↻ Explain again</button>
    <div class="ai-out" id="aiOut"></div>
    <form class="ai-row" id="aiForm" autocomplete="off"><input id="aiIn" placeholder="Ask about this position…"><button id="aiSend" title="Send">➤</button></form>
    <div class="ai-set" id="aiSet" hidden>
      <label>Ollama address<input id="aiUrl"></label>
      <label>Model<select id="aiModelSel"></select></label>
      <div class="ai-row"><button type="button" id="aiTest">Test connection</button></div>
      <p id="aiSetMsg"></p>
      <p>Runs on your own computer with <b>Ollama</b>. Allow this site once: set the Windows environment variable <code>OLLAMA_ORIGINS</code> to <code>${esc(location.origin)}</code>, then quit and restart Ollama.</p>
    </div>`;
  const $ = id => card.querySelector("#" + id);

  // keep the card right under the review buttons, wherever the page moves them
  const place = () => { const b = document.getElementById("rvBtns"); if (b && b.nextElementSibling !== card) b.after(card); };
  place();
  const side = document.querySelector("#drill .side");
  if (side) new MutationObserver(place).observe(side, { childList: true });
  new MutationObserver(place).observe(document.getElementById("drill"), { childList: true, subtree: false });

  /* ---------- talking to Ollama ---------- */
  const api = p => cfg.url.replace(/\/+$/, "") + p;
  async function models() {
    const r = await fetch(api("/api/tags"));
    if (!r.ok) throw new Error("Ollama answered " + r.status + (r.status === 403 ? " (this site isn't allowed yet: set OLLAMA_ORIGINS, see ⚙)" : ""));
    return ((await r.json()).models || []).map(m => m.name);
  }
  let aiOk = false;
  function setDot(ok, txt) { if (ok === true && !aiOk) { aiOk = true; refreshCoach(); } else if (ok === false) aiOk = false; $("aiDot").className = "dot " + (ok ? "ok" : ok === false ? "bad" : ""); $("aiModel").textContent = txt || cfg.model; }
  // redraw the page's coach bubble (it calls our hook below)
  function refreshCoach() { try { if (typeof setView === "function" && typeof viewIdx === "number" && typeof mode !== "undefined" && mode === "game") setView(viewIdx); } catch (e) {} }
  async function check() {
    try {
      const list = await models();
      const sel = $("aiModelSel");
      sel.innerHTML = list.map(n => `<option${n === cfg.model ? " selected" : ""}>${esc(n)}</option>`).join("") || `<option>${esc(cfg.model)}</option>`;
      if (list.length && !list.includes(cfg.model)) { cfg.model = list[0]; saveCfg(); sel.value = cfg.model; }
      setDot(true); $("aiSetMsg").textContent = list.length ? `Connected · ${list.length} model${list.length === 1 ? "" : "s"} installed.` : "Connected, but no models yet. In a terminal run: ollama pull qwen3:8b";
      return true;
    } catch (e) {
      setDot(false, "not connected");
      $("aiSetMsg").textContent = "Can't reach Ollama at " + cfg.url + ". Is it running, and is OLLAMA_ORIGINS set? (" + (e.message || e) + ")";
      return false;
    }
  }

  /* ---------- what the model is told about the position (facts only) ---------- */
  function facts() {
    if (typeof curGame === "undefined" || !curGame || typeof mainline === "undefined" || !mainline) return null;
    const P = Math.max(0, typeof gPly === "number" && gPly >= 0 ? gPly : (typeof viewIdx === "number" ? viewIdx : 0));
    const fenNow = (typeof positions !== "undefined" && positions[viewIdx]) ? positions[viewIdx].fen : mainline[P]?.fen;
    const A = typeof gAnalysis === "function" ? gAnalysis(curGame) : null, e = P > 0 ? A?.evals?.[P - 1] : null;
    const pn = p => (p?.user?.name || p?.user?.id || "Anonymous") + (p?.rating ? ` (${p.rating})` : "");
    const youAre = color === "w" ? "White" : "Black";
    const sans = gSan.slice(0, P);
    let moves = ""; for (let i = 0; i < sans.length; i += 2) moves += `${i / 2 + 1}. ${sans[i]}${sans[i + 1] ? " " + sans[i + 1] : ""} `;
    const evs = x => !x ? "?" : x.mate !== undefined ? `mate in ${Math.abs(x.mate)} for ${x.mate > 0 ? "White" : "Black"}` : `${x.eval > 0 ? "+" : ""}${(x.eval / 100).toFixed(2)} (White's view, in pawns)`;
    const before = P > 1 ? A?.evals?.[P - 2] : null;
    const L = [];
    L.push(`Game: ${pn(curGame.players.white)} (White) vs ${pn(curGame.players.black)} (Black). The student played ${youAre}.`);
    if (curGame.opening?.name) L.push(`Opening: ${curGame.opening.eco || ""} ${curGame.opening.name}`.trim());
    L.push(`Moves so far: ${moves.trim() || "(none, starting position)"}`);
    if (P > 0) {
      const mover = P % 2 === 1 ? "White" : "Black";
      L.push(`Move being discussed: ${Math.ceil(P / 2)}${P % 2 ? "." : "..."} ${gSan[P - 1]} played by ${mover}${mover === youAre ? " (the student)" : " (the opponent)"}.`);
      L.push(`Evaluation before the move: ${evs(before)}. After the move: ${evs(e)}.`);
      if (e?.judgment) L.push(`Stockfish's verdict: ${e.judgment.name}. ${e.judgment.comment || ""}`);
      if (e?.variation) L.push(`Stockfish's best line instead (from the position before the move): ${e.variation.split(" ").slice(0, 8).join(" ")}`);
    }
    if (fenNow) L.push(`Current position (FEN): ${fenNow}. ${fenNow.split(" ")[1] === "w" ? "White" : "Black"} to move.`);
    if (typeof sfLines !== "undefined" && typeof sfFen !== "undefined" && sfFen === fenNow && sfLines.filter(Boolean).length) {
      L.push("Stockfish's top lines from the current position (UCI moves): " + sfLines.filter(Boolean).slice(0, 3).map(l => `[${l.type === "mate" ? "mate " + l.val : (l.val / 100).toFixed(2)}] ${(l.pv || []).slice(0, 6).join(" ")}`).join(" | "));
    }
    return { key: `${curGame.id}|${P}|${fenNow}`, text: L.join("\n"), P };
  }
  const SYSTEM = `You are a friendly, clear chess coach for a club player rated about 1500. Explain ideas in plain English: threats, piece activity, king safety, pawn structure, tactics. Keep answers short (3 to 6 sentences) unless asked for more.
Only use the facts you are given about this game and Stockfish's lines. Do not invent other moves or long variations; if you mention a move, it must be one from the game or from Stockfish's lines. If you are not sure, say so. Write moves in normal chess notation (like Nf3, exd5), never as UCI (like g1f3); translate any UCI moves you are given.`;

  /* ---------- AI explanation inside the coach bubble ---------- */
  const bubble = new Map();   // position key -> {text, err}
  // When the AI is connected, the bubble's text is the AI's explanation (the badge/move line on top and your own
  // note stay); it's written automatically for each move you land on and kept, so stepping back shows it at once.
  let autoT = 0;
  function paintBubble() {
    const box = document.getElementById("gpCoach"); if (!box) return;
    box.querySelector(".coach-ai")?.remove();
    const f = facts(), b = f && bubble.get(f.key);
    if (!aiOk || !f || f.P < 1 || !box.querySelector(".coach-top")) { if (b && f && f.P >= 1) addAI(box, b); return; }
    const txt = box.querySelector(".coach-text");
    if (txt) [...txt.children].forEach(c => { if (!c.classList.contains("coach-note") && !c.classList.contains("coach-own")) c.remove(); });
    if (b) { addAI(box, b); return; }
    addAI(box, { text: "…" });
    clearTimeout(autoT); autoT = setTimeout(() => { const g = facts(); if (g && g.key === f.key && !bubble.has(f.key)) explain(); }, 450);
  }
  function addAI(box, b) {
    const d = document.createElement("div"); d.className = "coach-ai" + (b.err ? " err" : "");
    d.appendChild(document.createTextNode(b.text));
    const t = box.querySelector(".coach-text") || box; t.insertBefore(d, t.querySelector(".coach-note"));
  }
  if (typeof renderCoach === "function") {
    const orig = renderCoach;
    renderCoach = function () { const r = orig.apply(this, arguments); try { paintBubble(); } catch (e) {} return r; };
  }

  /* ---------- conversation ---------- */
  let convo = [], convoKey = "", busy = null, bBusy = null;
  function add(cls, text) { const d = document.createElement("div"); d.className = "ai-msg " + cls; d.textContent = text; $("aiOut").appendChild(d); $("aiOut").scrollTop = $("aiOut").scrollHeight; return d; }
  function resetIfMoved() {
    const f = facts(); if (!f) return null;
    if (f.key !== convoKey) { convo = []; convoKey = f.key; $("aiOut").innerHTML = ""; if (bBusy) bBusy.abort(); }
    return f;
  }
  async function ask(question, showQ, inBubble) {
    const f = resetIfMoved(); if (!f) return;
    if (!inBubble && busy) busy.abort();
    if (inBubble && bBusy) bBusy.abort();
    if (showQ) add("you", question);
    // "Explain this move" writes into the coach bubble; typed questions go in this card
    let out;
    if (inBubble) {
      const rec = { text: "…" }; bubble.set(f.key, rec);
      out = { set textContent(v) { rec.text = v; paintBubble(); }, get textContent() { return rec.text; }, remove() { bubble.delete(f.key); paintBubble(); }, set className(v) { rec.err = /err/.test(v); paintBubble(); } };
      paintBubble();
    } else out = add("bot", "…");
    const msgs = [{ role: "system", content: SYSTEM + "\n\nFACTS ABOUT THE GAME:\n" + f.text }, ...convo, { role: "user", content: question }];
    const ctl = new AbortController(); if (inBubble) bBusy = ctl; else busy = ctl;
    let txt = "";
    // until the first words arrive: say what's happening (the first answer also loads the model into memory)
    const t0 = Date.now(), wait = setInterval(() => {
      if (txt) return;
      const s = Math.round((Date.now() - t0) / 1000);
      out.textContent = s < 4 ? "…" : `Thinking… ${s}s${s >= 10 ? " (the first answer also loads the model, so it can take up to a minute)" : ""}${s >= 45 ? `\nStill waiting: ${cfg.model} may be too big for your graphics card. An 8B model like qwen3:8b is much faster.` : ""}`;
    }, 1000);
    try {
      const r = await fetch(api("/api/chat"), { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ model: cfg.model, messages: msgs, stream: true, options: { temperature: 0.4 } }, /qwen3|deepseek-r1|gpt-oss|magistral/i.test(cfg.model) ? { think: false } : {})) });
      if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error(`Ollama answered ${r.status}${r.status === 403 ? ": this site isn't allowed yet (set OLLAMA_ORIGINS, see ⚙)" : r.status === 404 ? `: model "${cfg.model}" isn't installed (ollama pull ${cfg.model})` : ""} ${t.slice(0, 200)}`); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
          const j = JSON.parse(line); if (j.error) throw new Error(j.error);
          txt += j.message?.content || ""; out.textContent = txt.replace(/<think>[\s\S]*?<\/think>/g, "").trimStart() || "…";
          $("aiOut").scrollTop = $("aiOut").scrollHeight;
        }
      }
      txt = txt.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      if (!inBubble) convo.push({ role: "user", content: question }, { role: "assistant", content: txt });
      setDot(true);
    } catch (e) {
      if (e.name === "AbortError") { out.remove(); return; }
      out.className = "ai-msg err";
      out.textContent = /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? `Can't reach Ollama at ${cfg.url}. Make sure it's running and OLLAMA_ORIGINS includes ${location.origin} (see ⚙).` : (e.message || String(e));
      setDot(false, "error");
    } finally { clearInterval(wait); if (busy === ctl) busy = null; if (bBusy === ctl) bBusy = null; }
  }

  function explain() {
    const f = facts(); if (!f) return;
    ask(f.P > 0 ? "Explain the move being discussed: what was the idea, and why is it good or bad compared with Stockfish's best line? What should the student learn from it?" : "Give a short overview of this opening position and the main plans for each side.", false, true);
  }
  $("aiExplain").onclick = () => { const f = facts(); if (f) bubble.delete(f.key); explain(); };
  $("aiForm").onsubmit = ev => { ev.preventDefault(); const q = $("aiIn").value.trim(); if (!q) return; $("aiIn").value = ""; ask(q, true); };
  $("aiGear").onclick = () => { $("aiSet").hidden = !$("aiSet").hidden; if (!$("aiSet").hidden) { $("aiUrl").value = cfg.url; check(); } };
  $("aiUrl").onchange = e => { cfg.url = e.target.value.trim() || "http://localhost:11434"; saveCfg(); check(); };
  $("aiModelSel").onchange = e => { cfg.model = e.target.value; saveCfg(); setDot(true); };
  $("aiTest").onclick = () => check();
  // moving to another move clears the old conversation
  window.addEventListener("keyup", () => { if (convo.length || $("aiOut").childElementCount) { const f = facts(); if (f && f.key !== convoKey && !busy) { convo = []; $("aiOut").innerHTML = ""; convoKey = f.key; } } });
  document.addEventListener("click", ev => { if (ev.target.closest(".mv[data-ply], #nav button, .gp-graph")) setTimeout(() => { const f = facts(); if (f && f.key !== convoKey && !busy) { convo = []; $("aiOut").innerHTML = ""; convoKey = f.key; } }, 50); });
  setDot(null, cfg.model);
  // quietly see whether Ollama is there when a review opens
  let checked = false;
  new MutationObserver(() => { if (!checked && side && side.classList.contains("gm")) { checked = true; check(); } }).observe(side, { attributes: true, attributeFilter: ["class"] });
})();
