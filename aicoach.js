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
/* one Coach panel (Chessiro style): header, the explanation, suggested questions, answers, the question box */
.side.gm #gcoach{flex-direction:column !important;align-items:stretch !important;gap:12px !important;background:color-mix(in srgb,var(--fg) 5%,var(--surface));border:1px solid var(--line);border-radius:16px;padding:14px 16px}
.side.gm #gcoach::before{display:none !important;content:none !important}
#aiCoach{display:none}
.side.gm #aiCoach{display:contents}
.side.gm #gcoach .ai-h{order:-1}
.side.gm #gcoach .coach-card{order:0;background:none !important;border:0 !important;padding:0 !important;min-height:0 !important;box-shadow:none !important}
.side.gm #gcoach .coach-card::before{display:none !important}
.side.gm #gcoach .coach-card, .side.gm #gcoach .coach-card *{color:var(--fg) !important}
.side.gm #gcoach .coach-card a{color:var(--accent) !important}
.side.gm #gcoach.ai-on .coach-top{display:none}
.side.gm #gcoach .coach-text p, .side.gm #gcoach .coach-ai{font-size:15px !important;line-height:1.6;margin:0}
.side.gm #gcoach .coach-ai b{font-weight:700}
.side.gm #gcoach .coach-note{color:var(--muted) !important;font-style:italic}
.side.gm #gcoach .ai-chips{order:1}
.side.gm #gcoach .ai-out{order:2}
.side.gm #gcoach .ai-row{order:3}
.side.gm #gcoach .ai-set{order:4}
#aiCoach .ai-chips{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
#aiCoach .ai-chips:empty{display:none}
#aiCoach .ai-chips button{background:color-mix(in srgb,var(--fg) 7%,transparent);border:1px solid var(--line);color:var(--fg);border-radius:9px;padding:6px 12px;font-size:13.5px;cursor:pointer;text-align:left}
#aiCoach .ai-chips button:hover{border-color:var(--muted)}
#aiCoach .ai-title{font-size:16px}
#aiCoach .ai-h{display:flex;align-items:center;gap:8px;font-weight:700}
#aiCoach .ai-h .dot{width:8px;height:8px;border-radius:50%;background:var(--muted);flex:none}
#aiCoach .ai-h .dot.ok{background:#7fbf4d} #aiCoach .ai-h .dot.bad{background:#e0705e}
#aiCoach .ai-h{white-space:nowrap}
#aiCoach .ai-h button#aiExplain{margin-left:4px}
#aiCoach .ai-h small{font-weight:400;color:var(--muted);font-size:12px;margin-left:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;max-width:60%}
#aiCoach .ai-h button{background:none;border:0;color:var(--muted);cursor:pointer;font-size:15px;padding:2px 4px}
#aiCoach .ai-out{font-size:14px;line-height:1.55;max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px}
#aiCoach .ai-out:empty{display:none}
#aiCoach .ai-msg.you{align-self:flex-end;background:color-mix(in srgb,var(--fg) 9%,transparent);border-radius:10px;padding:6px 10px;max-width:90%}
#aiCoach .ai-msg.bot{white-space:pre-wrap;font-size:14.5px}
#aiCoach .ai-msg.err{color:#e0705e;white-space:pre-wrap;font-size:13px}
#aiCoach .ai-row{display:flex;gap:6px}
#aiCoach .ai-row input{flex:1;min-width:0;padding:10px 12px}
#aiCoach .ai-row button,#aiCoach .ai-go{white-space:nowrap}
#aiCoach .ai-go{font-weight:700}
#aiCoach .ai-set{display:flex;flex-direction:column;gap:8px;font-size:13px;border-top:1px solid var(--line);padding-top:10px}
#aiCoach .ai-set[hidden]{display:none}
#aiCoach .ai-set label{display:flex;flex-direction:column;gap:4px;color:var(--muted)}
#aiCoach .ai-set p{margin:0;color:var(--muted);font-size:12.5px}
#aiCoach .ai-set code{font-size:12px}
#gpCoach .coach-ai{white-space:pre-wrap}
#gpCoach .coach-ai.err, #gpCoach .coach-ai.err *{color:#e0705e !important}`;
  document.head.appendChild(css);

  const card = document.createElement("div"); card.id = "aiCoach";
  card.innerHTML = `
    <div class="ai-h"><span class="dot" id="aiDot"></span><span class="ai-title">Coach</span><small id="aiModel"></small><button id="aiVoice" title="Read explanations aloud">🔇</button><button id="aiExplain" title="Write a new explanation for this move">↻</button><button id="aiGear" title="Settings">⚙</button></div>
    <div class="ai-chips" id="aiChips"></div>
    <div class="ai-out" id="aiOut"></div>
    <form class="ai-row" id="aiForm" autocomplete="off"><input id="aiIn" placeholder="Ask about this position…"><button id="aiSend" title="Send">➤</button></form>
    <div class="ai-set" id="aiSet" hidden>
      <label>Ollama address<input id="aiUrl"></label>
      <label>Model<select id="aiModelSel"></select></label>
      <label>Voice<select id="aiVoiceSel"></select></label>
      <label>Speed <input type="range" id="aiRate" min="0.7" max="1.6" step="0.1"></label>
      <div class="ai-row"><button type="button" id="aiTest">Test connection</button><button type="button" id="aiVoiceTest">🔊 Test voice</button></div>
      <p id="aiSetMsg"></p>
      <p>Coach version: <b id="aiVer"></b></p>
      <p>Runs on your own computer with <b>Ollama</b>. Allow this site once: set the Windows environment variable <code>OLLAMA_ORIGINS</code> to <code>${esc(location.origin)}</code>, then quit and restart Ollama.</p>
    </div>`;
  const $ = id => card.querySelector("#" + id);

  // keep the card right under the review buttons, wherever the page moves them
  const gco = document.getElementById("gcoach");
  (gco || document.querySelector("#drill .side")).appendChild(card);
  const side = document.querySelector("#drill .side");

  // split into sentences without breaking move numbers ("29... Ne4", "30. Rf4") or "e.g."
  const WJ = "\u2060";
  function sentences(t) {
    const prot = String(t).replace(/\b(\d+)\.(\.\.)?\s+(?=\**(?:O-O|[KQRBN][a-h1-8x]|[a-h][1-8x]))/g, (m, n, d) => `${n}.${d || ""}${WJ}`).replace(/\b(e\.g|i\.e|vs)\.\s/gi, m => m.trimEnd() + WJ);
    return prot.split(/(?<=[.!?])\s+(?=[A-Za-z*"(])/).map(x => x.split(WJ).join(" ").trim()).filter(Boolean);
  }

  /* ---------- voice: the browser's own text-to-speech (free, works offline) ---------- */
  const TTS = window.speechSynthesis;
  if (cfg.voiceOn === undefined) cfg.voiceOn = false;
  if (!cfg.rate) cfg.rate = 1.05;
  const voices = () => (TTS ? TTS.getVoices() : []).filter(v => /^en/i.test(v.lang));
  // Piper: natural AI voices that run inside the browser (downloaded once, then offline). Default: hfc_female.
  const PIPER = [["en_US-hfc_female-medium", "Piper · hfc_female (natural)"], ["en_US-amy-medium", "Piper · amy"], ["en_US-lessac-high", "Piper · lessac (high quality)"],
    ["en_US-ryan-high", "Piper · ryan (male, high quality)"], ["en_US-hfc_male-medium", "Piper · hfc_male (male)"], ["en_GB-jenny_dioco-medium", "Piper · jenny (British)"]];
  if (!cfg.voice || !cfg.piperDefault) { cfg.voice = "piper:en_US-hfc_female-medium"; cfg.piperDefault = 1; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }   // hfc_female becomes the voice once; your later picks stay
  const isPiper = () => /^piper:/.test(cfg.voice || "");
  function pickVoice() {
    const V = voices(); if (!V.length) return null;
    return V.find(v => v.name === cfg.voice) || V.find(v => /natural|online/i.test(v.name) && /en-US/i.test(v.lang)) || V.find(v => /en-US/i.test(v.lang)) || V[0];
  }
  function fillVoices() {
    const sel = $("aiVoiceSel"), V = voices(), cur = pickVoice();
    sel.innerHTML = `<optgroup label="Natural AI voices (download once, then offline)">${PIPER.map(([id, n]) => `<option value="piper:${id}"${cfg.voice === "piper:" + id ? " selected" : ""}>${esc(n)}</option>`).join("")}</optgroup>`
      + `<optgroup label="This browser's voices">${V.map(v => `<option value="${esc(v.name)}"${!isPiper() && cur && v.name === cur.name ? " selected" : ""}>${esc(v.name)}</option>`).join("")}</optgroup>`;
  }
  if (TTS) TTS.onvoiceschanged = fillVoices;
  // chess notation read naturally: "Nf3" -> "knight f3", "exd5" -> "e takes d5", "O-O" -> "castles"
  const PIECE = { K: "king", Q: "queen", R: "rook", B: "bishop", N: "knight" };
  const speakable = t => t.replace(/\*+/g, "")
    .replace(/\bO-O-O\b/g, "castles queenside").replace(/\bO-O\b/g, "castles")
    .replace(/\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])(=[QRBN])?([+#]?)/g, (m, p, d, x, sq, pr, ck) => `${PIECE[p]}${d ? " " + d : ""}${x ? " takes" : ""} ${sq}${ck === "+" ? ", check" : ck === "#" ? ", checkmate" : ""}`)
    .replace(/\b([a-h])x([a-h][1-8])(=([QRBN]))?([+#]?)/g, (m, f, sq, pr, p, ck) => `${f} takes ${sq}${p ? " promoting to " + PIECE[p] : ""}${ck === "+" ? ", check" : ""}`)
    .replace(/(\d+)\.\.\./g, "move $1 for black,").replace(/\+(\d)/g, "plus $1").replace(/(\s)-(\d)/g, "$1minus $2");
  // ---- Piper playback: one sentence at a time, the next one prepared while the current one plays ----
  let piperMod = null, piperSess = null, piperVoice = null, playTok = 0, audioEl = null;
  async function piperSession(onProgress) {
    const id = cfg.voice.slice(6);
    if (piperSess && piperVoice === id) return piperSess;
    if (piperSess && piperVoice !== id) throw new Error("reload");     // the library keeps one voice per page
    piperMod = piperMod || await import(new URL("piper/piper-tts-web.js", location.href).href);
    piperVoice = id;
    piperSess = new piperMod.TtsSession({ voiceId: id, progress: p => { if (p && p.total && p.url && !/inference/.test(p.url)) onProgress && onProgress(Math.round(100 * p.loaded / p.total)); } });
    try { await piperSess.waitReady; }
    catch (e) { piperSess = null; piperVoice = null; try { piperMod.TtsSession._instance = null; } catch (x) {} throw e; }   // try again from scratch next time
    return piperSess;
  }
  function voiceStatus(t) { const el = $("aiSetMsg"); if (el && t) el.textContent = t; $("aiVoice").title = t || (cfg.voiceOn ? "Voice on: click to mute" : "Read explanations aloud"); }
  async function piperSpeak(text) {
    const tok = ++playTok;
    const parts = sentences(text);
    let sess;
    try { sess = await piperSession(pc => { if (tok === playTok) voiceStatus(`Downloading the ${cfg.voice.slice(6)} voice… ${pc}% (only the first time)`); }); }
    catch (e) {
      if (e.message === "reload") { voiceStatus("Reload the page to switch to the new voice."); return; }
      voiceStatus("The natural voice couldn't load (" + (e.message || e) + "), so the browser voice is used."); browserSpeak(text); return;
    }
    if (tok !== playTok) return;
    voiceStatus("");
    let next = sess.predict(parts[0]);
    for (let i = 0; i < parts.length; i++) {
      let blob; try { blob = await next; } catch (e) { return; }
      if (tok !== playTok) return;
      if (i + 1 < parts.length) next = sess.predict(parts[i + 1]);      // prepare the next sentence while this one plays
      const url = URL.createObjectURL(blob);
      await new Promise(res => {
        audioEl = new Audio(url); audioEl.playbackRate = cfg.rate || 1; audioEl.preservesPitch = true;
        audioEl.onended = audioEl.onerror = () => { URL.revokeObjectURL(url); res(); };
        audioEl.play().catch(() => res());
      });
      if (tok !== playTok) return;
    }
  }
  function browserSpeak(t) {
    if (!TTS) return;
    TTS.cancel();
    const u = new SpeechSynthesisUtterance(t); const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = cfg.rate; TTS.speak(u);
  }
  function speak(t) {
    if (!cfg.voiceOn || !t) return;
    hush();
    if (isPiper()) { piperSpeak(speakable(t)); return; }
    if (!TTS) return;
    const u = new SpeechSynthesisUtterance(speakable(t)); const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = cfg.rate; TTS.speak(u);
  }
  function hush() { playTok++; if (audioEl) { try { audioEl.pause(); } catch (e) {} audioEl = null; } if (TTS) TTS.cancel(); }
  function paintVoice() { $("aiVoice").textContent = cfg.voiceOn ? "🔊" : "🔇"; $("aiVoice").title = cfg.voiceOn ? "Voice on: click to mute" : "Read explanations aloud"; }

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
  // facts are worked out once per position (and again only when the analysis changes); everything else reuses them
  const memo = new Map();
  function currentKey() {
    if (typeof curGame === "undefined" || !curGame || typeof mainline === "undefined" || !mainline) return null;
    const P = Math.max(0, typeof gPly === "number" && gPly >= 0 ? gPly : (typeof viewIdx === "number" ? viewIdx : 0));
    const fenNow = (typeof positions !== "undefined" && positions[viewIdx]) ? positions[viewIdx].fen : mainline[P]?.fen;
    return `${curGame.id}|${P}|${fenNow}`;
  }
  function facts() {
    if (typeof curGame === "undefined" || !curGame || typeof mainline === "undefined" || !mainline) return null;
    const P = Math.max(0, typeof gPly === "number" && gPly >= 0 ? gPly : (typeof viewIdx === "number" ? viewIdx : 0));
    const fenNow = (typeof positions !== "undefined" && positions[viewIdx]) ? positions[viewIdx].fen : mainline[P]?.fen;
    const A = typeof gAnalysis === "function" ? gAnalysis(curGame) : null;
    const live = typeof sfFen !== "undefined" && sfFen === fenNow && typeof sfDepth === "number" ? Math.floor(sfDepth / 4) : 0;
    const mk = `${curGame.id}|${P}|${fenNow}|${A?.evals?.length || 0}|${A?.cls ? A.cls.length : 0}|${live}`;
    if (memo.has(mk)) return memo.get(mk);
    const f = buildFacts();
    if (memo.size > 300) memo.clear();
    memo.set(mk, f); return f;
  }
  function buildFacts() {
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
    // a line of SAN moves starting at ply `from` (0 = White's first move), numbered and with each side named
    const numbered = (list, from) => list.map((m, i) => { const k = from + i, n = Math.floor(k / 2) + 1, w = k % 2 === 0;
      const side = w ? "White" : "Black";
      return `${w ? n + "." : (i === 0 ? n + "..." : "")} ${m} (${side}, ${side === youAre ? "you" : "your opponent"})`.trim(); }).join(" ");
    // where every piece stands, from a FEN (small models misread FENs)
    const pieces = fen => { const N = { k: "King", q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "pawn" }, out = { w: [], b: [] };
      fen.split(" ")[0].split("/").forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; }
        const sq = "abcdefgh"[f] + (8 - r), c = ch === ch.toUpperCase() ? "w" : "b"; out[c].push(`${N[ch.toLowerCase()]} ${sq}`); f++; } });
      const ORD = ["King", "Queen", "Rook", "Bishop", "Knight", "pawn"], sort = a => a.sort((x, y) => ORD.indexOf(x.split(" ")[0]) - ORD.indexOf(y.split(" ")[0]) || x.localeCompare(y));
      return `White: ${sort(out.w).join(", ")}. Black: ${sort(out.b).join(", ")}.`; };
    const L = [];
    L.push(`Game: ${pn(curGame.players.white)} plays White, ${pn(curGame.players.black)} plays Black. "You" (the person you are talking to) played ${youAre}; the other player is "your opponent".`);
    if (curGame.opening?.name) L.push(`Opening: ${curGame.opening.eco || ""} ${curGame.opening.name}`.trim());
    L.push(`Moves so far: ${numbered(sans, 0) || "(none, starting position)"}`);
    let kind = null, isTop = false;
    if (P > 0) {
      const mover = P % 2 === 1 ? "White" : "Black", byYou = mover === youAre;
      kind = typeof moveKind === "function" ? moveKind(P) : (A?.cls?.[P - 1] || null);
      const bestSan = e?.variation?.split(" ")[0];
      isTop = bestSan === gSan[P - 1] || ["best", "brill", "only"].includes(kind);
      L.push(`MOVE BEING DISCUSSED: ${Math.ceil(P / 2)}${P % 2 ? "." : "..."} ${gSan[P - 1]}, played by ${mover} (${byYou ? "you" : "your opponent"}).`);
      L.push(`Evaluation before this move: ${evs(before)}. After it: ${evs(e)}. (Positive numbers favour White, negative favour Black.)`);
      const KIND = { brill: "Brilliant (a sacrifice that is also one of the best moves)", best: "Best move (Stockfish's top choice)", only: "Only move (everything else loses ground)", good: "Good (Stockfish's second choice, nearly as good)", ok: "OK (playable, a little weaker than the best)", inacc: "Inaccuracy", mist: "Mistake", blun: "Blunder" };
      if (e?.judgment) L.push(`Stockfish's verdict on ${gSan[P - 1]}: ${e.judgment.name}. ${e.judgment.comment || ""}`);
      else if (kind && KIND[kind]) L.push(`Stockfish's verdict on ${gSan[P - 1]}: ${KIND[kind]}.`);
      if (isTop) L.push(`${gSan[P - 1]} WAS Stockfish's top choice here, so there is no better move to compare it with.`);
      else if (e?.variation) L.push(`Stockfish's best line INSTEAD of ${gSan[P - 1]} (what ${byYou ? "you" : "your opponent"} should have played; its first move is ${mover}'s): ${numbered(e.variation.split(" ").slice(0, 8), P - 1)}`);
    }
    // facts worked out by the chess rules (chessfacts.js), so the model doesn't have to read the board itself
    if (P > 0 && window.ChessFacts) {
      const fb = mainline[P - 1]?.fen, fa = mainline[P]?.fen, CF = [];
      const one = (title, fen, san) => { try { const r = fen && san && ChessFacts.move(fen, san); if (r) CF.push(`${title}:\n  - ${r.facts.join("\n  - ")}`); } catch (e) {} };
      one(`The move played, ${gSan[P - 1]}`, fb, gSan[P - 1]);
      const best = e?.variation?.split(" ")[0];
      if (best && best !== gSan[P - 1] && !isTop) one(`Stockfish's better move instead, ${best}`, fb, best);
      const reply = A?.evals?.[P]?.variation?.split(" ")[0] || null;
      if (reply && !isTop) one(`The opponent's best reply after ${gSan[P - 1]}, ${reply}`, fa, reply);
      if (reply && !isTop) CF.push(`Stockfish's best continuation after ${gSan[P - 1]}: ${numbered(A.evals[P].variation.split(" ").slice(0, 6), P)}`);
      if (gSan[P] && gSan[P] !== reply && !isTop) one(`What was actually played next, ${gSan[P]}`, fa, gSan[P]);
      const who = c => c === youAre ? "you" : "your opponent";
      for (let i = 0; i < CF.length; i++) CF[i] = CF[i].replace(/(^|- )(White|Black) (moves|castles|captures|promotes)/g, (x, a, c, v) => `${a}${c} (${who(c)}) ${v}`);
      L.push(`WHO IS WHO: you are ${youAre}, your opponent is ${youAre === "White" ? "Black" : "White"}. ${(P % 2 === 0) === (youAre === "White") ? "It is YOUR move now" : "It is your OPPONENT's move now"} (${P % 2 === 0 ? "White" : "Black"} to move).`);
      if (CF.length) L.push(`CHESS FACTS (checked by the rules of chess; these are true):\n${CF.join("\n")}`);
    }
    // the live engine panel, when it has searched this position deeper than the game analysis did
    try {
      const deep = typeof LOCAL_DEPTH === "number" ? LOCAL_DEPTH : 16;
      if (fenNow && typeof sfFen !== "undefined" && sfFen === fenNow && sfDepth > deep && sfLines.filter(Boolean).length) {
        const l = sfLines.filter(Boolean)[0], stm = fenNow.split(" ")[1];
        const ev = l.type === "mate" ? (l.val === 0 ? "checkmate" : `mate in ${Math.abs(l.val)} for ${l.val > 0 ? "White" : "Black"}`) : `${l.val > 0 ? "+" : ""}${(l.val / 100).toFixed(2)}`;
        const line = sanLine(fenNow, l.pv || [], 8);
        L.push(`LIVE STOCKFISH (deeper search, depth ${sfDepth}) for the current position: evaluation ${ev}${line.length ? `; best line: ${num(line, fenNow)}` : ""}. When you talk about the current position, use THIS evaluation (it replaces the shallower numbers above).`);
      }
    } catch (e) {}
    if (fenNow) { L.push(`Pieces on the board now: ${pieces(fenNow)}`); L.push(`FEN: ${fenNow}. ${fenNow.split(" ")[1] === "w" ? "White" : "Black"} to move.`); }
    const byYou = P > 0 ? ((P % 2 === 1 ? "w" : "b") === color) : true;
    return { key: `${curGame.id}|${P}|${fenNow}`, text: L.join("\n"), P, kind, isTop, early: P <= 12, byYou };
  }
  const SYSTEM = `You are a friendly, clear chess coach talking directly to a club player rated about 1500. Call them "you" and the other player "your opponent"; never say "the student" or "the user". Explain ideas in plain English: threats, piece activity, king safety, pawn structure, tactics. Keep answers short (3 to 5 sentences) unless asked for more. Put the 2 to 4 most important squares, pieces or ideas in **double asterisks** (for example **d5**, **king safety**); no other formatting, no headings or lists.
Only use the facts you are given about this game and Stockfish's lines. Every move in the facts is labelled with who plays it (White or Black); keep that straight, and remember that Stockfish's best line is what the mover should have played instead.
Build your explanation from the CHESS FACTS. Don't claim anything about a move that isn't in them: don't call a move "developing", "attacking", "a threat" or "a pin" unless the facts say so, don't say a file is opened, closed or half-open and don't talk about pawn structure unless the facts say so, and never describe moves from "Moves so far" as if they are still to come. Do not invent other moves or long variations; if you mention a move, it must be one from the game or from Stockfish's lines. If you are not sure, say so. Be concrete: every sentence should name a piece, a square or a move from the facts (for example "the knight on e4 attacks the pawn on f2"). Never use empty phrases like "improves piece activity", "controls the center", "challenges the center", "prepares further action", "creates pressure" or "gives more options". Don't repeat the verdict ("is the best move") more than once. Speak as the coach in your own voice: never mention Stockfish, "the engine" or "the computer", and never quote evaluation numbers (like +0.3 or -2.5); say "White is better", "Black is winning", "this loses a piece" instead. Never say the game is over or already won unless it is checkmate; a forced mate or a big advantage still has to be played out ("White is winning" / "White has a forced mate"). Write moves in normal chess notation (like Nf3, exd5), never as UCI (like g1f3); translate any UCI moves you are given.`;

  /* ---------- AI explanation inside the coach bubble ---------- */
  const bubble = new Map();   // position key -> {text, err}
  // When the AI is connected, the bubble's text is the AI's explanation (the badge/move line on top and your own
  // note stay); it's written automatically for each move you land on and kept, so stepping back shows it at once.
  let autoT = 0;
  function chips(f) {
    const c = $("aiChips"); if (!aiOk || !f || f.P < 1) { c.innerHTML = ""; return; }
    const A = typeof gAnalysis === "function" ? gAnalysis(curGame) : null, e = A?.evals?.[f.P - 1];
    const bad = e?.judgment && !/best|great|brilliant|good/i.test(e.judgment.name || "");
    const Q = [bad ? "What should I have played instead, and why?" : "What is the main idea behind this move?", "What's the plan from here?", `What does ${gSan[f.P - 1]} open up for me?`];
    if (c.dataset.k === f.key) return; c.dataset.k = f.key;
    c.innerHTML = Q.map(q => `<button type="button">${esc(q)}</button>`).join("");
  }
  function paintBubble() {
    const box = document.getElementById("gpCoach"); if (!box) return;
    if (gco) gco.classList.toggle("ai-on", aiOk);
    box.querySelector(".coach-ai")?.remove();
    const key = currentKey(), P = typeof gPly === "number" ? gPly : 0, b = key && bubble.get(key), own = P < 0 && ownMove();
    if (own && aiOk) { box.innerHTML = `<div class="coach-text"></div>`; }
    if (!aiOk || !key || (P < 1 && !own) || (!own && !box.querySelector(".coach-top"))) { if (b && P >= 1) addAI(box, b); if (P < 1) $("aiChips").innerHTML = ""; return; }
    const txt = box.querySelector(".coach-text");
    if (txt) [...txt.children].forEach(c => { if (!c.classList.contains("coach-note") && !c.classList.contains("coach-own")) c.remove(); });
    addAI(box, b || { text: "…" });
    // the chess facts (and the suggested questions that use them) are only worked out once you stop on a move
    clearTimeout(autoT); autoT = setTimeout(() => {
      if (currentKey() !== key) return;
      // still analysing and not at this move yet: wait, otherwise the coach guesses without the verdict and lines
      if (!own && P >= 1) { const A = typeof gAnalysis === "function" ? gAnalysis(curGame) : null;
        if (!A?.evals || A.evals.length < P || !A.evals[P - 1]) { const d = box.querySelector(".coach-ai"); if (d) d.textContent = "I'll explain this move as soon as the analysis reaches it."; return; } }
      const f = facts(); try { if (!own) chips(f); else $("aiChips").innerHTML = ""; } catch (e) {}
      if (f && !bubble.has(key)) explain();
    }, 450);
  }
  const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>");
  function addAI(box, b) {
    const d = document.createElement("div"); d.className = "coach-ai" + (b.err ? " err" : "");
    d.innerHTML = md(b.text);
    const t = box.querySelector(".coach-text") || box; t.insertBefore(d, t.querySelector(".coach-note"));
  }
  if (typeof renderCoach === "function") {
    const orig = renderCoach;
    renderCoach = function () { const r = orig.apply(this, arguments); try { paintBubble(); } catch (e) {} return r; };
  }

  /* ---------- Stockfish checks for "what if" questions and for moves you try on the board ---------- */
  const PW = { king: "k", queen: "q", rook: "r", bishop: "b", knight: "n", horse: "n", pawn: "p" };
  // which legal move(s) a question is about: written moves ("Rxf4"), or words ("take the pawn with my rook", "knight to e4")
  function resolveMoves(question, fen) {
    let g; try { g = new Chess(fen); } catch (e) { return []; }
    const legal = g.moves({ verbose: true }), strip = x => x.replace(/[+#?!]/g, "");
    const toks = question.match(/\b(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|[a-h]x[a-h][1-8](=[QRBN])?)[+#]?/g) || [];
    for (const t of toks) { const m = legal.find(x => strip(x.san) === strip(t)); if (m) return [m]; }
    const q = question.toLowerCase();
    const mine = (/(?:with (?:my|the|a)|\bmy|move (?:my|the)|play (?:my|the))\s+(king|queen|rook|bishop|knight|horse|pawn)/.exec(q) || [])[1];
    const took = (/(?:take|takes|taking|capture|captures|capturing|grab|win|trade for|exchange for)\s+(?:the|his|her|their|that|this|a|an)?\s*(king|queen|rook|bishop|knight|horse|pawn)/.exec(q) || [])[1];
    const sqs = q.match(/\b[a-h][1-8]\b/g) || [];
    const castle = /castl/.test(q) ? (/queen ?side|long/.test(q) ? "q" : "k") : null;
    if (!mine && !took && !sqs.length && !castle) return [];
    let c = legal;
    if (castle) c = c.filter(m => m.flags.includes(castle));
    if (mine) c = c.filter(m => m.piece === PW[mine]);
    if (took) c = c.filter(m => m.captured === PW[took]);
    if (sqs.length) { const t = c.filter(m => sqs.includes(m.to)); c = t.length ? t : c.filter(m => sqs.includes(m.from)); }
    if (!took && /\b(take|capture|grab)\b/.test(q)) c = c.filter(m => m.captured);
    return c.length && c.length <= 4 ? c : [];
  }
  const pawns = (cp, mate, stm) => { // a Stockfish score (side to move's view) as text from White's view
    if (mate != null) { const w = (stm === "w") === (mate > 0); return `mate in ${Math.abs(mate)} for ${w ? "White" : "Black"}`; }
    const v = (stm === "w" ? cp : -cp) / 100; return `${v > 0 ? "+" : ""}${v.toFixed(2)}`;
  };
  const whiteCp = (r, stm) => r.mate != null ? ((stm === "w") === (r.mate > 0) ? 10000 : -10000) : (stm === "w" ? r.cp : -r.cp);
  function sanLine(fen, pv, n) { const c = new Chess(fen), out = []; for (const u of (pv || []).slice(0, n)) { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }); if (!m) break; out.push(m.san); } return out; }
  const num = (list, fen) => { const k0 = (+fen.split(" ")[5] - 1) * 2 + (fen.split(" ")[1] === "b" ? 1 : 0);
    return list.map((m, i) => { const k = k0 + i, n = Math.floor(k / 2) + 1, w = k % 2 === 0; return `${w ? n + "." : i === 0 ? n + "..." : ""} ${m} (${w ? "White" : "Black"})`.trim(); }).join(" "); };
  // Stockfish verdict + rule facts for each candidate move from fenBefore
  async function engineCheck(fenBefore, moves, label) {
    engineCheck.lead = "";
    if (typeof SFQ === "undefined" || !moves.length) return "";
    const stm = fenBefore.split(" ")[1], side = stm === "w" ? "White" : "Black", other = stm === "w" ? "Black" : "White";
    const base = await SFQ.eval(fenBefore, 900), baseW = whiteCp(base, stm);
    const bestSan = sanLine(fenBefore, [base.best], 1)[0];
    const out = [`STOCKFISH CHECK (${label}). Position before: ${side} to move, evaluation ${pawns(base.cp, base.mate, stm)} with the best move ${bestSan}.`];
    for (const m of moves) {
      const c = new Chess(fenBefore); const mv = c.move(m.san); if (!mv) continue;
      const fa = c.fen(), r = await SFQ.eval(fa, 900), rW = whiteCp(r, fa.split(" ")[1]);
      const drop = ((stm === "w" ? baseW - rW : rW - baseW)) / 100;
      const verdict = mv.san === bestSan || drop < 0.3 ? "about as good as the best move (a fine move)" : drop < 1 ? "a little worse than the best move" : drop < 2.5 ? "clearly worse: a MISTAKE" : `a BLUNDER: ${side} loses a lot`;
      out.push(`If ${side} plays ${mv.san}: the evaluation becomes ${pawns(r.cp, r.mate, fa.split(" ")[1])} (it was ${pawns(base.cp, base.mate, stm)}). Verdict: ${verdict}.`);
      const short = mv.san === bestSan || drop < 0.3 ? "about as good as the best move" : drop < 1 ? "a little worse than the best move" : drop < 2.5 ? "a mistake" : "a blunder";
      engineCheck.lead = verdictLine(short, mv.san, mv.san !== bestSan ? bestSan : null);
      const line = sanLine(fa, r.pv, 6); if (line.length) out.push(`  ${other}'s best answer and the likely continuation: ${num(line, fa)}`);
      try { const f1 = ChessFacts.move(fenBefore, mv.san); if (f1) out.push(`  Facts about ${mv.san}:\n    - ${f1.facts.join("\n    - ")}`); } catch (e) {}
      try { if (line[0]) { const f2 = ChessFacts.move(fa, line[0]); if (f2) out.push(`  Facts about ${other}'s reply ${line[0]}:\n    - ${f2.facts.join("\n    - ")}`); } } catch (e) {}
    }
    return out.join("\n");
  }
  // what each side does in Stockfish's main lines, in plain words ("develops the bishop to f4, castles queenside")
  function describeLine(fen, pv, plies) {
    const c = new Chess(fen), out = { w: [], b: [] }, k0 = (+fen.split(" ")[5] - 1) * 2 + (fen.split(" ")[1] === "b" ? 1 : 0);
    const NM = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
    (pv || []).slice(0, plies).forEach((u, i) => {
      const before = c.fen(), m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || "q" }); if (!m) return;
      const k = k0 + i, n = Math.floor(k / 2) + 1, tag = `${n}${m.color === "w" ? "." : "..."} ${m.san}`;
      const home = m.color === "w" ? "1" : "8";
      let what = m.flags.includes("k") ? "castles kingside" : m.flags.includes("q") ? "castles queenside"
        : m.captured ? `takes the ${NM[m.captured]} on ${m.to}`
        : (m.piece === "n" || m.piece === "b") && m.from[1] === home ? `develops the ${NM[m.piece]} to ${m.to}`
        : m.piece === "p" ? `pawn to ${m.to}` : m.piece === "r" ? `rook to ${m.to}` : m.piece === "k" ? `king to ${m.to}` : `${NM[m.piece]} to ${m.to}`;
      if (c.in_check()) what += " with check";
      out[m.color].push(`${tag} (${what})`);
    });
    return out;
  }
  async function planFacts() {
    const fenNow = (typeof positions !== "undefined" && positions[viewIdx]) ? positions[viewIdx].fen : null; if (!fenNow) return "";
    let lines = [];
    if (typeof sfFen !== "undefined" && sfFen === fenNow && sfDepth >= 14) lines = sfLines.filter(Boolean).slice(0, 3).map(l => l.pv);
    else if (typeof SFQ !== "undefined") { const r = await SFQ.eval(fenNow, 1500); if (r?.pv?.length) lines = [r.pv]; }
    if (!lines.length) return "";
    const out = ["STOCKFISH'S PLANS from the current position (its top lines, turned into plain moves; base any plan on these):"];
    lines.forEach((pv, i) => { const d = describeLine(fenNow, pv, 10);
      out.push(`  Line ${i + 1}: White: ${d.w.join(", ") || "-"}. Black: ${d.b.join(", ") || "-"}.`); });
    return out.join("\n");
  }
  // a general chess question (opening theory, rules, ideas) rather than one about the position on the board
  const isGeneralQ = q => !/\b(this|here|now|current|position|my move|your move|i play|should i|can i|what if|instead|next move|plan from)\b/i.test(q)
    && /\b(opening|gambit|defen[cs]e|variation|system|attack|game|how do|what is a|what are|explain|rule|en passant|castl\w*|stalemate|endgame|principle|theory)\b/i.test(q);
  const isPlanQ = q => /\b(plan|plans|idea|ideas|strateg\w*|what should (i|white|black)|what (do|does) (i|white|black) (do|play)|next|aim|goal|setup|set up)\b/i.test(q);

  // short verdict lines, rotated so the same sentence doesn't come back every move
  let vTurn = 0;
  function verdictLine(kind, san, better) {
    const b = better ? `**${better}**` : null, pick = a => a[vTurn++ % a.length];
    if (/about as good|best|brilliant|only|good/i.test(kind) && !/little|bit/i.test(kind)) return pick(["Good move.", "Spot on.", "Nice, that's the right idea.", "Strong choice.", "That works well."]);
    if (/little|bit|ok/i.test(kind)) return b ? pick([`Playable, but ${b} was a bit better.`, `Not bad; ${b} was slightly stronger.`, `Fine, though ${b} was a touch better.`]) : pick(["Playable.", "Fine, not the sharpest."]);
    if (/inaccura/i.test(kind)) return b ? pick([`Slightly off: ${b} was better.`, `A small slip; ${b} was the move.`]) : "A small slip.";
    if (/mistake/i.test(kind)) return b ? pick([`Mistake: ${b} was the move.`, `That's a mistake; ${b} was better.`, `Not this one: ${b} was needed.`]) : pick(["That's a mistake.", "Mistake."]);
    return b ? pick([`Blunder: ${b} was the move.`, `That's a big one; ${b} was needed.`, `Ouch, a blunder. ${b} was the move.`]) : pick(["Blunder.", "That's a big mistake."]);
  }

  // the move you tried yourself on the board (off the game), if that's where you are
  function ownMove() {
    if (typeof gPly !== "number" || gPly >= 0 || typeof positions === "undefined" || !(viewIdx > 0)) return null;
    const a = positions[viewIdx - 1], b = positions[viewIdx]; if (!a || !b || !b.lm) return null;
    try { const c = new Chess(a.fen); const m = c.move({ from: b.lm[0], to: b.lm[1], promotion: "q" }); return m ? { fenBefore: a.fen, fen: b.fen, move: m } : null; } catch (e) { return null; }
  }

  /* ---------- fact check on the AI's answer: drop sentences the facts don't back up ---------- */
  const MOVE_RE = /\b(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?)[+#]?/g;
  function checkText(txt, factsAll) {
    const low = factsAll.toLowerCase(), clean = m => m.replace(/[+#]/g, "");
    const allowed = new Set((factsAll.match(MOVE_RE) || []).map(clean));
    // the facts listed under each move ("The move played, Qd3:" / "Facts about Ne4:" followed by "- …" lines)
    const block = {}; let cur = null;
    for (const line of factsAll.split("\n")) {
      const h = /(?:,|about|reply) ([^\s:,]+):\s*$/.exec(line.trim());
      if (h) { cur = clean(h[1]); block[cur] = ""; continue; }
      if (cur && /^\s*-/.test(line)) block[cur] += line.toLowerCase() + "\n"; else if (!/^\s*-/.test(line)) cur = null;
    }
    const lines = low.split("\n");
    const discussed = ((/MOVE BEING DISCUSSED: \d+\.+ ?([^\s,]+)/.exec(factsAll) || [])[1] || "").replace(/[+#]/g, "") || null;
    const moverSide = ((/MOVE BEING DISCUSSED: [^\n]*played by (White|Black)/.exec(factsAll) || [])[1] || "").toLowerCase() || null;
    const ownerOf = sq => { const w = /white: ([^.]*)\./.exec(boardLine || ""), b = /black: ([^.]*)\./.exec(boardLine || "");
      if (w && new RegExp(`\\b${sq}\\b`).test(w[1])) return "white"; if (b && new RegExp(`\\b${sq}\\b`).test(b[1])) return "black"; return null; };
    // who plays each move in the facts ("15. Bb5 (White)"): a set of sides per move
    const moveSide = {};
    for (const m of factsAll.matchAll(/([^\s(),:]+) \((White|Black)(?:,[^)]*)?\)/g)) { const k = m[1].replace(/[+#]/g, ""); (moveSide[k] ||= new Set()).add(m[2].toLowerCase()); }
    const verdictWord = ((/stockfish's verdict on [^:]+: ([^.(]+)/.exec(low) || [])[1] || "").trim();
    const youAre = (/"you" \(the person you are talking to\) played (white|black)/.exec(low) || [])[1] || null;
    // which squares have pawns now (from "Pieces on the board now: … pawn e4, …")
    const boardLine = lines.find(l => l.startsWith("pieces on the board now")) || "";
    const pawnSq = new Set([...boardLine.matchAll(/pawn ([a-h][1-8])/g)].map(m => m[1]));
    const anySq = new Set([...boardLine.matchAll(/(?:king|queen|rook|bishop|knight|pawn) ([a-h][1-8])/g)].map(m => m[1]));
    const pawnMoves = new Set([...factsAll.matchAll(/(?:,|about|reply|DISCUSSED: \d+\.+) ([a-h](?:x[a-h])?[1-8](?:=[QRBN])?)[+#]?(?::|,| played)/g)].map(m => m[1]));
    // a pawn move counts as named when it's written as a move: in bold, or right after "move"/"play(s|ed)"/"reply"
    const pawnRefs = s => [...s.matchAll(/(?:(?<!\b(?:on|to|at|from|of|the|square|squares|and|pawn|knight|bishop|rook|queen|king|towards?) )\*\*([a-h](?:x[a-h])?[1-8])[+#]?\*\*|\b(?:move|moves|play|plays|played|playing|reply|push|pushing)\s+([a-h](?:x[a-h])?[1-8])\b)/gi)].map(m => m[1] || m[2]);
    const sents = sentences(txt);
    let dropped = 0;
    const keep = sents.filter(s0 => {
      const s = s0.replace(/\*\*/g, ""), sl = s.toLowerCase(), moves = [...(s.match(MOVE_RE) || []).map(clean), ...pawnRefs(s0)];
      if (!moves.length && discussed && /^(it|this move|this|that move)\b/i.test(s.trim())) moves.push(discussed);   // "It gains a pawn" = the move being discussed
      const bad = (() => {
        if (moves.some(m => !allowed.has(m) && !pawnMoves.has(m) && !new RegExp(`\\b${m}\\b`).test(factsAll))) return true;                                       // a move that isn't in the game or Stockfish's lines
        const own = moves.map(m => block[m] || "").join("\n");
        if (/\bdevelop/.test(sl) && moves.length && !/develops a/.test(own)) return true;          // "Ne4 develops…" without the fact
        if (/\bblock/.test(sl) && !/block/.test(low)) return true;
        // "attacks/pressures the knight on e4" when that knight belongs to the side making the move
        if (moverSide && /(attack|pressure|target|threat|hits?\b)/.test(sl)) {
          const vi = sl.search(/(attack|pressure|target|threat|hits?\b)/);
          for (const m of sl.matchAll(/\b(king|queen|rook|bishop|knight|pawn) on ([a-h][1-8])\b/g)) {
            if (m.index < vi) continue;   // the piece doing the attacking, not the one attacked
            const owner = ownerOf(m[2]);
            if (owner && owner === moverSide && moves.length <= 1 && (!moves.length || moves[0] === discussed)) return true;
          }
        }
        // mate claims: "checkmate on d8", "delivers mate", "threatens mate" need a real mate (or mate in 1) in the facts;
        // "mate in N" needs that N in the facts
        if (/checkmat|\bmate\b/.test(sl)) {
          const realMate = /it is checkmate|mate in 1 for/.test(low);
          if (/(?:checkmate|\bmate)\s+(?:on|at)\s+[a-h][1-8]|deliver\w*\s+(?:a\s+)?(?:check)?mate|threat\w*\s+(?:to\s+)?(?:deliver\s+)?(?:check)?mate|\bis (?:check)?mate\b|\bwith (?:check)?mate\b/.test(sl) && !realMate) return true;
          for (const m of sl.matchAll(/mate in (\d+)/g)) if (!new RegExp(`mate in ${m[1]}\\b`).test(low)) return true;
        }
        // "you can win it with Bb5" when Bb5 is the opponent's move (and the other way round): each move is matched
        // to the nearest "you" / "your opponent" before it in the sentence
        if (youAre) {
          const them = youAre === "white" ? "black" : "white", plain = s0.replace(/\*\*/g, "");
          const refs = [...plain.matchAll(/\b(your opponent|the opponent|opponent|they|white|black|you)\b(?!'s|’s)/gi)].map(m => ({ i: m.index, who: /opponent|they/i.test(m[1]) ? them : /^white$/i.test(m[1]) ? "white" : /^black$/i.test(m[1]) ? "black" : youAre }));
          for (const m of plain.matchAll(MOVE_RE)) {
            const mv = clean(m[0]), sides = moveSide[mv]; if (!sides || sides.size !== 1) continue;
            const before = refs.filter(r => r.i < m.index && m.index - r.i < 60).pop(); if (!before) continue;
            const between = plain.slice(before.i, m.index);
            if (/\b(after|against|allows?|lets?|answer(?:ed|s)? by|met by|reply|replies)\b/i.test(between.split(/\b(?:you|your|opponent|they|white|black)\b/i).pop())) continue;   // "after Bb5", "allows Bb5"
            if (!sides.has(before.who)) return true;
          }
        }
        // verdict words must match the real verdict for the move being discussed
        if (verdictWord && (!moves.length || moves.includes(discussed))) {
          const saysGood = /\b(best move|good move|excellent|strong move|great move|brilliant|fine move|top choice|correct move)\b/.test(sl) && !/\b(not|wasn't|isn't|instead)\b/.test(sl);
          const saysBad = /\b(mistake|blunder|inaccura\w*|bad move|weak move|error)\b/.test(sl) && !/\b(not a|wasn't a|isn't a|no)\b/.test(sl);
          const bad = /inaccura|mistake|blunder/.test(verdictWord), good = /best|brilliant|only|good|great/.test(verdictWord);
          if ((saysGood && bad) || (saysBad && good)) return true;
        }
        // "a queen on d7": a piece named on a square must be there (piece list), or be named on that square in the facts
        for (const m of sl.matchAll(/\b(king|queen|rook|bishop|knight|pawn)s?\s+(?:on|at)\s+([a-h][1-8])\b/g)) {
          const [, pc, sq] = m;
          const there = low.includes(`${pc} ${sq}`) || low.includes(`${pc} on ${sq}`) || new RegExp(`${pc} from [a-h][1-8] to ${sq}`).test(low)
            || (pc === "queen" && new RegExp(`promoting on ${sq}|${sq}=q`).test(low) && /\b(will|would|can|could|next|threat|threaten|about to|soon)\b/.test(sl));
          if (!there) return true;
        }
        // pawn claims about the board now: "pawns on e4 and d4", "the e4 and d4 pawns", "control the center with e4 and d4"
        if (boardLine) {
          const sqList = t => t.match(/[a-h][1-8]/g) || [];
          const now = [], centre = [];
          for (const m of sl.matchAll(/\bpawns?\s+on\s+((?:[a-h][1-8])(?:\s*(?:,|and|&)\s*[a-h][1-8])*)/g)) now.push(...sqList(m[1]));
          for (const m of sl.matchAll(/\b((?:[a-h][1-8])(?:\s*(?:,|and|&)\s*[a-h][1-8])+)\s+pawns\b/g)) now.push(...sqList(m[1]));
          // "control the center with e4 and d4": two squares named for central control means pawns standing there now
          if (/\b(cent(er|re)|control)\b/.test(sl)) for (const m of sl.matchAll(/\b(?:with|by|using)\s+(?:the\s+|your\s+|its\s+|his\s+|her\s+)?(?:pawns?\s+(?:on\s+)?)?((?:[a-h][1-8])(?:\s*(?:,|and|&)\s*[a-h][1-8])+)/g)) centre.push(...sqList(m[1]));
          if (centre.some(q => !pawnSq.has(q))) return true;
          if (!/\b(will|would|could|can|after|then|next|later)\b/.test(sl) && now.some(q => !pawnSq.has(q))) return true;
        }
        // "fxe3 captures Black's queen": what a named move captures must match its facts ("capturing the bishop on e3")
        for (const m of sl.matchAll(/\b(?:captur\w*|takes?|taking|wins?|winning|grabs?|gains?|gaining)\s+(?:the\s+|a\s+|an\s+|black's\s+|white's\s+|your\s+|their\s+|his\s+|her\s+|the opponent's\s+|opponent's\s+)?(king|queen|rook|bishop|knight|pawn)\b/g)) {
          if (!moves.length) continue;
          const pc = m[1], own = moves.map(mv => block[mv] || "").join("\n");
          if (!new RegExp(`capturing the ${pc}|takes the ${pc}|attacks the ${pc}`).test(own) && !new RegExp(`capturing the ${pc}`).test(low)) return true;
        }
        // "completes the promotion" / "promoted": only if the move really promotes
        if (/\b(complet\w*|finish\w*)\b[^.]*promot|\bpromoted\b|\bnew queen\b|\bbecomes a queen\b/.test(sl)) {
          const own = moves.map(m => block[m] || "").join("\n");
          if (!/promoting to/.test(moves.length ? own : low)) return true;
        }
        if (/\bpin/.test(sl) && !/\bpins\b/.test(low)) return true;
        if (/\bfork/.test(sl) && !/fork/.test(low)) return true;
        if (/\bskewer/.test(sl) && !/skewer/.test(low)) return true;
        for (const f of sl.match(/\b[a-h]-file/g) || []) {                                      // file claims must be in the facts (under the move named, if one is)
          if (!low.includes(f)) return true;
          if (moves.length && !moves.some(mv => (block[mv] || "").includes(f))) return true;
          // ...and for the right side: "opens the b-file for your rook" when the facts say it's half-open for Black
          const sides = new Set(lines.filter(l => l.includes(f + " is now")).map(l => (/for (white|black)/.exec(l) || [])[1]).filter(Boolean));
          const said = /\b(your|you)\b/.test(sl) ? youAre : /\b(opponent|their)\b/.test(sl) ? (youAre === "white" ? "black" : "white") : (/\bfor white\b|white's/.test(sl) ? "white" : /\bfor black\b|black's/.test(sl) ? "black" : null);
          if (said && sides.size && !sides.has(said)) return true;
        }
        if (/half-open|open file|opens (up )?the|closes the/.test(sl) && !/-file/.test(low)) return true;
        // "Ne4 attacks the rook on f3": the attack must be listed under that move's facts (or, with no move named, somewhere)
        for (const m of sl.matchAll(/(?:attack\w*|pressure (?:on|against)|puts? pressure on|target\w*|hits?|threaten\w*|goes? after|eyes)\s+(?:(?:the|white's|black's|your|my|their|his|her|its|an?)\s+)?(?:\w+\s+)?(?:on\s+)?([a-h][1-8])/g)) {
          const sq = m[1], hit = l => new RegExp(`attacks the \\w+ on ${sq}|on ${sq} is attacked|attacked by[^;]*on ${sq}`).test(l);
          const own = l => /-\s+(the \w+ on [a-h][1-8] |it |this is a fork)/.test(l) && new RegExp(`attacks the \\w+ on ${sq}`).test(l) && !/loose pieces|is attacked by/.test(l);
          if (moves.length ? !moves.some(mv => (block[mv] || "").split("\n").some(own)) : !lines.some(hit)) return true;
        }
        return false;
      })();
      if (bad) dropped++;
      return !bad;
    });
    return { text: keep.join(" ").trim(), dropped };
  }

  // no "Stockfish says…" and no evaluation numbers in what the player reads or hears
  function scrub(t) {
    t = t.replace(/\s*\((?:eval(?:uation)?:?\s*)?[+\-−]?\d+\.\d+(?:\s*(?:→|->|to)\s*[+\-−]?\d+\.\d+)?\)/gi, "")     // "(+0.30 → -0.20)"
      .replace(/,?\s*\b(?:with|at) an? (?:evaluation|eval|score) of\s+[+\-−]?\d+\.\d+/gi, "")                     // "with an evaluation of +2.47"
      .replace(/\b(?:according to|per) (?:stockfish|the engine)\s*,?\s*/gi, "")
      .replace(/\b(?:stockfish|the engine) (?:suggests|recommends|prefers)(?: that)?\s*/gi, "the best idea is that ")
      .replace(/\b(?:stockfish|the engine) (?:says|thinks|shows)(?: that)?\s*/gi, "")
      .replace(/\bstockfish's\s+/gi, "the ").replace(/\bthe engine's\s+/gi, "the ")
      .replace(/\bstockfish\b/gi, "the best line");
    const parts = sentences(t);
    return parts
      .filter(x => !/\b(evaluation|eval)\b[^.]*[+\-−]?\d+\.\d|[+\-−]?\d+\.\d+\s*(→|->|to)\s*[+\-−]?\d+\.\d+/i.test(x))   // pure numbers talk
      .map(x => x.replace(/^(\**)([a-z])/, (m, b, c) => b + c.toUpperCase()))                                   // capital letter at the start
      .join(" ").replace(/\s{2,}/g, " ").trim();
  }

  // filler that sounds like chess but says nothing about this move: dropped unless the sentence names a square
  const VAGUE = /\b\w+'s activity|\bactivity of (?:the|its|your)|piece activity|improv\w* (?:the |its |your |their |his |her )?(?:position|activity|coordination|pieces?\b)|challeng\w* (?:\w+ )?cent(?:er|re)|control(?:s|ling)? (?:of )?the cent(?:er|re)|further action|key squares|strong (?:position|middle ?game)|more active|(?:gives?|giving) (?:you|white|black|them|him|her)? ?(?:a |more )?(?:initiative|control|options|flexibility)|creat\w* (?:threats|pressure|tension|chances)|solid move|is the best move because|maintains? (?:the )?balance|stays? flexible|good structure|keeps? (?:the )?(?:tension|pressure)/i;
  function dropVague(t) {
    let n = 0;
    const keep = sentences(t).filter(x => { const v = VAGUE.test(x) && !/\b[a-h][1-8]\b/.test(x.replace(/\*\*[^*]+\*\*/g, "")); if (v) n++; return !v; });
    return { text: keep.join(" "), dropped: n };
  }
  // when the AI only had filler: the facts about the move itself, in plain sentences
  function factsSummary(f) {
    const m = /The move played, ([^:\n]+):\n((?:\s+-[^\n]*\n?)+)/.exec(f.text); if (!m) return "";
    const lines = m[2].split("\n").map(x => x.replace(/^\s*-\s*/, "").trim()).filter(Boolean)
      .filter(x => !/loose pieces too/.test(x)).slice(0, 3)
      .map(x => x.replace(/ \((?:its first move|it is defended|from)[^)]*\)/g, "").replace(/^it /, `**${m[1]}** `).replace(/^(white|black) \(you\) (\w+)s\b/i, "you $2").replace(/^(white|black) \(your opponent\) /i, "your opponent "));
    return lines.map(x => x[0].toUpperCase() + x.slice(1) + (/[.!?]$/.test(x) ? "" : ".")).join(" ");
  }

  /* ---------- conversation ---------- */
  let convo = [], convoKey = "", busy = null, bBusy = null;
  function add(cls, text) { const d = document.createElement("div"); d.className = "ai-msg " + cls; d.textContent = text;
    if (cls === "bot") Object.defineProperty(d, "textContent", { set(v) { d.innerHTML = md(v); }, get() { return d.innerText; } }); $("aiOut").appendChild(d); $("aiOut").scrollTop = $("aiOut").scrollHeight; return d; }
  function resetIfMoved() {
    const f = facts(); if (!f) return null;
    if (f.key !== convoKey) { convo = []; convoKey = f.key; $("aiOut").innerHTML = ""; if (bBusy) bBusy.abort(); hush(); }
    return f;
  }
  async function ask(question, showQ, inBubble, extraP, useLead) {
    const f = resetIfMoved(); if (!f) return;
    if (!inBubble && busy) busy.abort();
    if (inBubble && bBusy) bBusy.abort();
    if (showQ) add("you", question);
    // "Explain this move" writes into the coach bubble; typed questions go in this card
    let out;
    if (inBubble) {
      const rec = { text: "…" }; bubble.set(f.key, rec);
      let raf = 0;
      const quick = () => { raf = 0; const el = document.querySelector("#gpCoach .coach-ai"); const g = currentKey();
        if (el && g === f.key) el.innerHTML = md(rec.text); else if (g === f.key) paintBubble(); };
      out = { set textContent(v) { rec.text = v; if (!raf) raf = requestAnimationFrame(quick); }, get textContent() { return rec.text; }, remove() { bubble.delete(f.key); paintBubble(); }, set className(v) { rec.err = /err/.test(v); paintBubble(); } };
      paintBubble();
    } else out = add("bot", "…");
    const ctl = new AbortController(); if (inBubble) bBusy = ctl; else busy = ctl;
    let extra = "";
    let lead = "";
    if (extraP) { out.textContent = "Checking with Stockfish…"; try { extra = await extraP; } catch (e) {} if (ctl.signal.aborted) { out.remove(); return; } out.textContent = "…"; if (useLead) lead = engineCheck.lead || ""; }
    if (lead) { out.textContent = lead.replace(/\*\*/g, "") + " …"; extra += "\nThe player already sees this verdict line written by the site: \"" + lead.replace(/\*\*/g, "") + "\". Do NOT say whether the move is good, bad, fine, best, worse, a mistake or a blunder, and don't name a better move: only explain WHY, using the reply line and the facts, in 2 or 3 sentences."; }
    const factsAll = f.text + (extra ? "\n" + extra : "");
    const msgs = [{ role: "system", content: SYSTEM + "\n\nFACTS ABOUT THE GAME:\n" + f.text + (extra ? "\n\n" + extra + "\nThe STOCKFISH CHECK is the truth about these moves: follow its verdict exactly (if it says MISTAKE or BLUNDER, say so plainly and explain why using the reply line and facts). STOCKFISH'S PLANS show what the strongest play looks like: describe a plan only from those moves (which pieces develop where, where the king castles, which pawn moves), in 2 to 4 sentences." : "") }, ...convo, { role: "user", content: question }];
    let txt = "";
    // until the first words arrive: say what's happening (the first answer also loads the model into memory)
    const t0 = Date.now(), wait = setInterval(() => {
      if (txt) return;
      const s = Math.round((Date.now() - t0) / 1000);
      out.textContent = s < 4 ? "…" : `Thinking… ${s}s${s >= 10 ? " (the first answer also loads the model, so it can take up to a minute)" : ""}${s >= 45 ? `\nStill waiting: ${cfg.model} may be too big for your graphics card. An 8B model like qwen3:8b is much faster.` : ""}`;
    }, 1000);
    try {
      const r = await fetch(api("/api/chat"), { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ model: cfg.model, messages: msgs, stream: true, options: { temperature: 0.15, num_predict: inBubble ? 260 : 500, repeat_penalty: 1.18, repeat_last_n: 256 } }, /qwen3|deepseek-r1|gpt-oss|magistral/i.test(cfg.model) ? { think: false } : {})) });
      if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error(`Ollama answered ${r.status}${r.status === 403 ? ": this site isn't allowed yet (set OLLAMA_ORIGINS, see ⚙)" : r.status === 404 ? `: model "${cfg.model}" isn't installed (ollama pull ${cfg.model})` : ""} ${t.slice(0, 200)}`); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "", looped = false;
      // a sentence coming back a second time means the model is stuck in a loop: stop it there
      const isLooping = t => { const seen = new Set(); for (const x of sentences(t).slice(0, -1)) { const k = x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); if (k.length > 12 && seen.has(k)) return true; seen.add(k); } return false; };
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        if (looped) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
          const j = JSON.parse(line); if (j.error) throw new Error(j.error);
          txt += j.message?.content || ""; out.textContent = txt.replace(/<think>[\s\S]*?<\/think>/g, "").trimStart() || "…";
          $("aiOut").scrollTop = $("aiOut").scrollHeight;
          if (isLooping(txt)) { looped = true; try { rd.cancel(); } catch (e) {} break; }
        }
      }
      if (looped) { try { ctl.abort(); } catch (e) {} const end = Math.max(txt.lastIndexOf(". "), txt.lastIndexOf("! "), txt.lastIndexOf("? ")); if (end > 0) txt = txt.slice(0, end + 1); }
      // never show a sentence twice
      { const seen = new Set(); txt = sentences(txt).filter(x => { const k = x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); if (seen.has(k)) return false; seen.add(k); return true; }).join(" "); }
      txt = txt.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      if (lead) {   // the verdict is the site's line; drop any sentence where the AI re-judges the move
        const parts = sentences(txt);
        const kept = parts.filter(x => !/\b(best move|as good as|worse than|better than|was better|fine move|good move|bad move|mistake|blunder|inaccura\w*|strong move|weak move)\b/i.test(x.replace(/\*\*/g, "")));
        txt = kept.join(" ");
      }
      txt = scrub(txt);
      const general = !inBubble && isGeneralQ(question);
      const vg = general ? { text: txt, dropped: 0 } : dropVague(txt); txt = vg.text;
      const chk = general ? { text: txt, dropped: 0 } : checkText(txt, factsAll); chk.dropped += vg.dropped;
      if (!chk.text.trim() && inBubble && !lead) chk.text = factsSummary(f);   // nothing solid left: show the move's facts instead
      if (chk.dropped) {
        const v = /Stockfish's verdict on (\S+): ([^.(]+)/.exec(f.text), bm = /Stockfish's better move instead, ([^:\s]+):/.exec(f.text);
        const vword = v ? v[2].trim().replace(/ \(.*$/, "").toLowerCase() : "";
        const vlead = inBubble && v && !lead ? verdictLine(/best|brilliant|only/.test(vword) ? "best" : /^good/.test(vword) ? "good" : /^ok/.test(vword) ? "ok" : vword, v[1], bm ? bm[1] : null) : "";
        const left = sentences(chk.text).length;
        txt = [left < 2 ? vlead : "", chk.text].filter(Boolean).join(" ") || (lead ? "" : "The coach's explanation didn't match the position, so it was hidden. Press ↻ to try again or ask a question.");
        out.textContent = txt + `\n\n(fact check: removed ${chk.dropped} sentence${chk.dropped > 1 ? "s" : ""} that the position didn't back up)`;
      }
      if (!chk.dropped && !lead) out.textContent = txt;   // the cleaned-up answer replaces the raw stream
      if (lead) { txt = (lead + " " + txt).trim(); if (!chk.dropped) out.textContent = txt; else out.textContent = txt + `\n\n(fact check: removed ${chk.dropped} sentence${chk.dropped > 1 ? "s" : ""} that the position didn't back up)`; }
      if (!inBubble) convo.push({ role: "user", content: question }, { role: "assistant", content: txt });
      speak(txt);
      setDot(true);
    } catch (e) {
      if (e.name === "AbortError") { if (!inBubble && txt.trim()) { out.textContent = scrub(txt) + " (stopped)"; } else out.remove(); return; }
      out.className = "ai-msg err";
      out.textContent = /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? `Can't reach Ollama at ${cfg.url}. Make sure it's running and OLLAMA_ORIGINS includes ${location.origin} (see ⚙).` : (e.message || String(e));
      setDot(false, "error");
    } finally { clearInterval(wait); if (busy === ctl) busy = null; if (bBusy === ctl) bBusy = null; }
  }

  function explain() {
    const f = facts(); if (!f) return;
    const own = ownMove();
    if (own) { ask(`I tried ${own.move.san} on the board instead of the game move. Explain why it scores the way it does, using the STOCKFISH CHECK reply line and facts.`, false, true, engineCheck(own.fenBefore, [own.move], "the move you tried on the board"), true); return; }
    let q;
    if (f.P < 1) q = "Give a short overview of this opening position and the main plans for each side.";
    else if (f.isTop || ["good", "ok"].includes(f.kind)) q = `In 2 or 3 sentences, explain what the move being discussed does and why it is ${f.isTop ? "the best move" : "a good move"} here${f.early ? " (it's the opening, so keep it to the main idea)" : ""}. Don't compare it with other moves and don't talk about later moves.`;
    else if (!f.byYou) q = "Your opponent's move was a mistake. In 2 or 3 sentences, explain what it lets YOU do: use your best reply and the line after it from the facts (for example a piece that can now be won, and how). End with one short sentence on what to look for when an opponent plays a move like this.";
    else q = "Explain the move being discussed: what was the idea, what does it allow (use the opponent's best reply and the line after it), and why is the better move stronger? End with a one-sentence lesson.";
    ask(q, false, true);
  }
  $("aiExplain").onclick = () => { const f = facts(); if (f) bubble.delete(f.key); explain(); };
  $("aiVoice").onclick = () => {
    if (!TTS) { alert("This browser has no built-in voice."); return; }
    cfg.voiceOn = !cfg.voiceOn; saveCfg(); paintVoice();
    if (cfg.voiceOn) { const f = facts(), b = f && bubble.get(f.key); if (b && !b.err && b.text !== "…") speak(b.text); } else hush();
  };
  $("aiVoiceSel").onchange = e => { cfg.voice = e.target.value; saveCfg(); hush(); if (isPiper() && piperSess && piperVoice !== cfg.voice.slice(6)) voiceStatus("Reload the page to switch to the new voice."); };
  $("aiRate").oninput = e => { cfg.rate = +e.target.value; saveCfg(); };
  $("aiVoiceTest").onclick = () => { const on = cfg.voiceOn; cfg.voiceOn = true; speak("White plays knight f3, attacking the pawn on e5 and getting ready to castle."); cfg.voiceOn = on; };
  // a question that mentions a move ("what if I take the pawn with my rook?") gets that move checked by Stockfish first.
  // If it's your opponent's turn on the board, "I" means instead of the move you just played.
  function questionCheck(q) {
    const f = facts(); if (!f) return null;
    const own = ownMove(), fenNow = (typeof positions !== "undefined" && positions[viewIdx]) ? positions[viewIdx].fen : null; if (!fenNow) return null;
    const me = color, iWant = /\b(i|my|me)\b/i.test(q);
    let fen = fenNow;
    if (iWant && fenNow.split(" ")[1] !== me) fen = own ? own.fenBefore : (f.P > 0 ? mainline[f.P - 1]?.fen : fenNow);
    let moves = resolveMoves(q, fen);
    if (!moves.length && fen !== fenNow) { fen = fenNow; moves = resolveMoves(q, fen); }
    if (moves.length) return engineCheck(fen, moves, "the move(s) in the question");
    return isPlanQ(q) ? planFacts() : null;
  }
  $("aiChips").onclick = ev => { const b = ev.target.closest("button"); if (b) ask(b.textContent, true, false, questionCheck(b.textContent)); };
  $("aiForm").onsubmit = ev => {
    ev.preventDefault();
    if (busy) { busy.abort(); busy = null; $("aiSend").textContent = "➤"; return; }          // ■ = stop the answer
    const q = $("aiIn").value.trim(); if (!q) return; $("aiIn").value = ""; ask(q, true, false, questionCheck(q));
  };
  setInterval(() => { const b = $("aiSend"); const want = busy ? "■" : "➤"; if (b.textContent !== want) { b.textContent = want; b.title = busy ? "Stop the answer" : "Send"; } }, 300);
  $("aiGear").onclick = () => { $("aiSet").hidden = !$("aiSet").hidden; if (!$("aiSet").hidden) { $("aiUrl").value = cfg.url; $("aiRate").value = cfg.rate; fillVoices(); check(); } };
  $("aiUrl").onchange = e => { cfg.url = e.target.value.trim() || "http://localhost:11434"; saveCfg(); check(); };
  $("aiModelSel").onchange = e => { cfg.model = e.target.value; saveCfg(); setDot(true); };
  $("aiTest").onclick = () => check();
  // moving to another move clears the old conversation
  const moved = () => { const k = currentKey(); if (k && k !== convoKey && !busy) { convo = []; $("aiOut").innerHTML = ""; convoKey = k; hush(); } };
  window.addEventListener("keyup", () => { if (convo.length || $("aiOut").childElementCount) moved(); });
  document.addEventListener("click", ev => { if (ev.target.closest(".mv[data-ply], #nav button, .gp-graph")) setTimeout(moved, 50); });
  setDot(null, cfg.model); paintVoice();
  $("aiVer").textContent = ((document.currentScript && document.currentScript.src) || [...document.scripts].map(x => x.src).find(x => /aicoach\.js/.test(x)) || "").split("v=")[1] || "?";
  // quietly see whether Ollama is there when a review opens
  let checked = false;
  new MutationObserver(() => { if (!checked && side && side.classList.contains("gm")) { checked = true; check(); } }).observe(side, { attributes: true, attributeFilter: ["class"] });
})();
