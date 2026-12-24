/* Page style for every page of the site: "Default" or "Boron" (an aquatic look inspired by the
   Boron in X4: Foundations — deep ocean blues, glassy teal panels, bioluminescent aqua and violet
   glows, soft rounded shapes, drifting light). Saved in this browser; pick it from 🎨 on the chess
   pages or from the small ◐ button on the other pages. Load this in <head>, before the page draws. */
(() => {
  // the chess pages keep their own style (Cocoa by default); every other page has a separate one (Default unless you pick another)
  const CHESS = /(?:chess\.html|scout\.html|\/chess-lab\/)/i.test(location.pathname);
  const KEY = CHESS ? "site.pageTheme" : "site.pageTheme.other", FALLBACK = CHESS ? "cocoa" : "default";
  const STYLES = [
    { id: "default", name: "Default" },
    { id: "boron", name: "Boron" },
    { id: "cocoa", name: "Cocoa" }
  ];
  // new defaults (Dec 2026): Cocoa page, Sand board, clean finish. Switched over once in every browser; after that your own picks stay.
  try {
    if (!localStorage.getItem("site.defaults.v1")) {
      localStorage.setItem("site.pageTheme", "cocoa"); localStorage.setItem("chesslab.boardTheme", "sand"); localStorage.setItem("chesslab.boardWear", "clean");
      localStorage.setItem("site.defaults.v1", "1");
    }
  } catch (e) {}
  const get = () => { try { const v = localStorage.getItem(KEY); return STYLES.some(s => s.id === v) ? v : FALLBACK; } catch (e) { return FALLBACK; } };

  const css = document.createElement("style");
  css.id = "pt-boron-css";
  css.textContent = `
html.pt-boron, html.pt-boron:root, html.pt-boron:root[data-theme] {
  --b-deep:#021019; --b-bg:#041a26; --b-panel:rgba(9,52,70,.55); --b-panel2:rgba(14,72,94,.55); --b-line:rgba(86,214,226,.22);
  --b-fg:#e2f7fb; --b-muted:#86b6c4; --b-aqua:#3fe3cf; --b-aqua2:#8ff3e6; --b-violet:#b892ff; --b-pink:#ff8fcf; --b-red:#ff7a8a; --b-gold:#ffd88a;
  --bg:var(--b-bg) !important; --panel:var(--b-panel) !important; --panel2:var(--b-panel2) !important; --panel-2:var(--b-panel2) !important;
  --surface:var(--b-panel) !important; --surface2:var(--b-panel2) !important; --line:var(--b-line) !important;
  --fg:var(--b-fg) !important; --text:var(--b-fg) !important; --muted:var(--b-muted) !important;
  --accent:var(--b-aqua) !important; --accent-2:var(--b-violet) !important; --accent-fg:#022029 !important;
  --good:var(--b-aqua) !important; --bad:var(--b-red) !important; --warn:var(--b-gold) !important;
  --green:var(--b-aqua) !important; --green-bg:rgba(63,227,207,.13) !important; --red:var(--b-red) !important; --red-bg:rgba(255,122,138,.13) !important;
  --yellow:var(--b-gold) !important; --orange:#ffb38a !important; --gold:var(--b-gold) !important; --blue:#6fc8ff !important;
  --trade:var(--b-aqua) !important; --trade-red:var(--b-red) !important; --lib:var(--b-violet) !important; --thai:var(--b-pink) !important;
  --done:var(--b-aqua) !important; --doing:var(--b-gold) !important; --drop:var(--b-red) !important; --todo:var(--b-muted) !important; --buffer:var(--b-aqua) !important;
  color-scheme:dark !important;
}
/* the deep sea: dark blue fading down, light shafts from above, slowly drifting caustics */
html.pt-boron body {
  color:var(--b-fg) !important;
  background:
    radial-gradient(120% 70% at 50% -10%, rgba(63,227,207,.16), transparent 60%),
    radial-gradient(60% 40% at 85% 15%, rgba(184,146,255,.10), transparent 70%),
    linear-gradient(180deg, #06283a 0%, #041a26 45%, #021019 100%) fixed !important;
  background-color:var(--b-deep) !important;
}
html.pt-boron body::before { content:""; position:fixed; inset:-20%; pointer-events:none; z-index:-1;
  background:
    radial-gradient(closest-side, rgba(143,243,230,.07), transparent) 0 0/220px 180px,
    radial-gradient(closest-side, rgba(143,243,230,.05), transparent) 110px 90px/260px 210px;
  animation:pt-drift 38s linear infinite; mix-blend-mode:screen; }
@keyframes pt-drift { to { transform:translate(220px, 180px); } }
/* rising bubbles in the corner of the screen */
html.pt-boron body::after { content:""; position:fixed; right:4vw; bottom:-40px; width:120px; height:100vh; pointer-events:none; z-index:-1;
  background:
    radial-gradient(circle, rgba(143,243,230,.35) 0 2px, transparent 3px) 10px 0/40px 140px,
    radial-gradient(circle, rgba(184,146,255,.30) 0 3px, transparent 4px) 30px 60px/60px 200px,
    radial-gradient(circle, rgba(143,243,230,.25) 0 1.5px, transparent 2.5px) 70px 20px/50px 110px;
  animation:pt-rise 22s linear infinite; opacity:.7; }
@keyframes pt-rise { to { background-position:10px -1400px, 30px -1940px, 70px -1080px; } }
@media (prefers-reduced-motion:reduce) { html.pt-boron body::before, html.pt-boron body::after { animation:none; } }
/* glassy, rounded panels with a soft aqua rim */
html.pt-boron :is(.card, .panel, .gm-list, .list, details, dialog, .tile, .hub-card) {
  backdrop-filter:blur(10px) saturate(1.2); -webkit-backdrop-filter:blur(10px) saturate(1.2);
  border-color:var(--b-line) !important; box-shadow:0 0 0 1px rgba(63,227,207,.06) inset, 0 10px 30px rgba(0,10,20,.35); }
html.pt-boron :is(.card, .panel, dialog) { border-radius:18px !important; }
html.pt-boron :is(button, select, input, textarea) { border-radius:12px !important; }
html.pt-boron :is(input, select, textarea) { background:rgba(2,24,34,.7) !important; color:var(--b-fg) !important; border-color:var(--b-line) !important; caret-color:var(--b-aqua); }
html.pt-boron :is(input, select, textarea):focus { outline:none !important; box-shadow:0 0 0 2px rgba(63,227,207,.45), 0 0 14px rgba(63,227,207,.25) !important; }
html.pt-boron button.primary, html.pt-boron .primary { background:linear-gradient(135deg, #3fe3cf, #6fc8ff) !important; color:#022029 !important; border-color:transparent !important;
  box-shadow:0 0 16px rgba(63,227,207,.35); }
html.pt-boron button:hover { box-shadow:0 0 12px rgba(63,227,207,.22); }
/* bioluminescent titles */
html.pt-boron :is(h1, h2) { text-shadow:0 0 18px rgba(63,227,207,.28); }
html.pt-boron h1 { color:#c9fbf3 !important; }
html.pt-boron a { color:var(--b-aqua2); }
html.pt-boron ::selection { background:rgba(184,146,255,.55); color:#fff; }
html.pt-boron * { scrollbar-color:rgba(63,227,207,.35) transparent; scrollbar-width:thin; }
html.pt-boron ::-webkit-scrollbar { width:10px; height:10px; background:transparent; }
html.pt-boron ::-webkit-scrollbar-thumb { background:rgba(63,227,207,.3); border-radius:10px; }
/* Cocoa: warm dark brown, cream text, tan and gold accents, soft rounded cards (like the Chessiro review screen) */
html.pt-cocoa, html.pt-cocoa:root, html.pt-cocoa:root[data-theme] {
  --c-bg:#241c17; --c-panel:#2f261f; --c-panel2:#3a2f26; --c-line:#463a2f; --c-fg:#f3e9dc; --c-muted:#ab9b89;
  --c-tan:#e2c49a; --c-gold:#f2c14e; --c-green:#7fbf4d; --c-red:#e0705e;
  --bg:var(--c-bg) !important; --panel:var(--c-panel) !important; --panel2:var(--c-panel2) !important; --panel-2:var(--c-panel2) !important;
  --surface:var(--c-panel) !important; --surface2:var(--c-panel2) !important; --line:var(--c-line) !important;
  --fg:var(--c-fg) !important; --text:var(--c-fg) !important; --muted:var(--c-muted) !important;
  --accent:var(--c-tan) !important; --accent-2:var(--c-gold) !important; --accent-fg:#2a1f16 !important;
  --good:var(--c-green) !important; --bad:var(--c-red) !important; --warn:var(--c-gold) !important;
  --green:var(--c-green) !important; --green-bg:rgba(127,191,77,.14) !important; --red:var(--c-red) !important; --red-bg:rgba(224,112,94,.14) !important;
  --yellow:var(--c-gold) !important; --orange:#e9a25f !important; --gold:var(--c-gold) !important; --blue:#8fb7d9 !important;
  --trade:var(--c-green) !important; --trade-red:var(--c-red) !important; --lib:#c9a0dc !important;
  --done:var(--c-green) !important; --doing:var(--c-gold) !important; --drop:var(--c-red) !important; --todo:var(--c-muted) !important; --buffer:var(--c-green) !important;
  color-scheme:dark !important;
}
html.pt-cocoa body { color:var(--c-fg) !important; background:radial-gradient(90% 60% at 50% -10%, #3a2c21 0%, transparent 70%), var(--c-bg) !important; }
html.pt-cocoa :is(.card, .panel, .gm-list, .list, details, dialog, .tile, .hub-card) { border-color:var(--c-line) !important; box-shadow:0 8px 24px rgba(10,5,2,.35); }
html.pt-cocoa :is(.card, .panel, dialog) { border-radius:16px !important; }
html.pt-cocoa :is(button, select, input, textarea) { border-radius:10px !important; }
html.pt-cocoa :is(input, select, textarea) { background:#1d1612 !important; color:var(--c-fg) !important; border-color:var(--c-line) !important; caret-color:var(--c-tan); }
html.pt-cocoa :is(input, select, textarea):focus { outline:none !important; box-shadow:0 0 0 2px rgba(226,196,154,.45) !important; }
html.pt-cocoa button.primary, html.pt-cocoa .primary { background:var(--c-tan) !important; color:#2a1f16 !important; border-color:transparent !important; }
html.pt-cocoa a { color:var(--c-tan); }
html.pt-cocoa ::selection { background:rgba(242,193,78,.45); color:#fff; }
html.pt-cocoa * { scrollbar-color:#5a4a3c transparent; scrollbar-width:thin; }
html.pt-cocoa ::-webkit-scrollbar { width:10px; height:10px; background:transparent; }
html.pt-cocoa ::-webkit-scrollbar-thumb { background:#5a4a3c; border-radius:10px; }
html.pt-cocoa .pt-switch { background:#2f261f; color:var(--c-tan); border-color:var(--c-line); }
html.pt-cocoa .pt-menu { background:#2f261f; border-color:var(--c-line); }
html.pt-cocoa .pt-menu button { color:var(--c-fg); }
html.pt-cocoa .pt-menu button.on, html.pt-cocoa .pt-menu button:hover { background:#3a2f26; }
html.pt-cocoa #bt-dialog { background:#2a211b !important; border-color:var(--c-line) !important; border-radius:16px !important; }
html.pt-cocoa #bt-dialog h2 { color:var(--c-tan) !important; }
/* the ◐ switch on pages without the 🎨 picker */
.pt-switch { position:fixed; left:12px; bottom:12px; z-index:2147483001; font:700 13px system-ui,sans-serif; padding:5px 9px; border-radius:8px;
  border:1px solid #2b313a; background:#16191e; color:#9aa3af; cursor:pointer; opacity:.65; }
.pt-switch:hover { opacity:1; }
html.pt-boron .pt-switch { background:rgba(4,26,38,.8); color:var(--b-aqua); border-color:var(--b-line); }
.pt-menu { position:fixed; left:12px; bottom:46px; z-index:2147483001; background:#16191e; border:1px solid #2b313a; border-radius:10px; padding:6px; display:flex; flex-direction:column; gap:4px; font:13px system-ui,sans-serif; }
.pt-menu button { text-align:left; background:none; border:0; color:#e6e9ee; padding:6px 10px; border-radius:6px; cursor:pointer; font:inherit; }
.pt-menu button.on, .pt-menu button:hover { background:#22272e; }
html.pt-boron .pt-menu { background:rgba(4,26,38,.92); border-color:var(--b-line); backdrop-filter:blur(8px); }
html.pt-boron .pt-menu button { color:var(--b-fg); }
html.pt-boron .pt-menu button.on, html.pt-boron .pt-menu button:hover { background:rgba(63,227,207,.14); }
/* the 🎨 picker in Boron style */
html.pt-boron #bt-dialog { background:rgba(4,26,38,.94) !important; border-color:var(--b-line) !important; border-radius:18px !important; backdrop-filter:blur(10px); }
html.pt-boron #bt-dialog h2 { color:var(--b-aqua) !important; }`;
  document.head.appendChild(css);

  function apply(id) {
    document.documentElement.classList.remove("pt-term");
    document.documentElement.classList.toggle("pt-boron", id === "boron");
    document.documentElement.classList.toggle("pt-cocoa", id === "cocoa");
    document.querySelectorAll("[data-pagestyle]").forEach(b => b.classList.toggle("on", b.dataset.pagestyle === id));
  }
  function set(id) { try { localStorage.setItem(KEY, id); } catch (e) {} apply(id); }
  apply(get());
  window.addEventListener("storage", e => { if (e.key === KEY) apply(get()); });
  window.PageTheme = { get, set, list: STYLES };

  // pages without the 🎨 picker get a small ◐ switch in the bottom-left corner
  document.addEventListener("DOMContentLoaded", () => {
    if (window.BoardTheme) return;
    const sw = document.createElement("button");
    sw.className = "pt-switch"; sw.type = "button"; sw.textContent = "◐"; sw.title = "Page style";
    let menu = null;
    sw.onclick = () => {
      if (menu) { menu.remove(); menu = null; return; }
      menu = document.createElement("div"); menu.className = "pt-menu";
      menu.innerHTML = STYLES.map(s => `<button data-pagestyle="${s.id}" class="${s.id === get() ? "on" : ""}">${s.id === "boron" ? "🌊 " : s.id === "cocoa" ? "☕ " : "◻ "}${s.name}</button>`).join("");
      menu.onclick = e => { const b = e.target.closest("[data-pagestyle]"); if (b) { set(b.dataset.pagestyle); menu.remove(); menu = null; } };
      document.body.appendChild(menu);
    };
    document.body.appendChild(sw);
  });
})();
