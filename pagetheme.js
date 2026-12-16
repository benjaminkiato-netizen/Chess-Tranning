/* Page style for every page of the site: "Default" or "Terminal" (black screen, monospace text,
   green prompt, like a Linux terminal). Saved in this browser; pick it from 🎨 on the chess pages
   or from the small >_ button on the other pages. Load this in <head>, before the page draws. */
(() => {
  const KEY = "site.pageTheme";
  const STYLES = [
    { id: "default", name: "Default" },
    { id: "terminal", name: "Terminal" }
  ];
  const get = () => { try { return localStorage.getItem(KEY) || "default"; } catch (e) { return "default"; } };
  const FONT = `"JetBrains Mono","Fira Code","Cascadia Mono","Ubuntu Mono","DejaVu Sans Mono",Consolas,Menlo,ui-monospace,monospace`;

  const css = document.createElement("style");
  css.id = "pt-terminal-css";
  css.textContent = `
html.pt-term, html.pt-term:root, html.pt-term:root[data-theme] {
  --t-bg:#0a0c0a; --t-panel:#0f130f; --t-panel2:#141a14; --t-line:#1f331f; --t-fg:#d4dcd4; --t-muted:#7d947d;
  --t-acc:#50fa7b; --t-red:#ff5f5f; --t-yel:#f1fa8c; --t-org:#ffb86c; --t-cyan:#8be9fd;
  --bg:var(--t-bg) !important; --panel:var(--t-panel) !important; --panel2:var(--t-panel2) !important; --panel-2:var(--t-panel2) !important;
  --surface:var(--t-panel) !important; --surface2:var(--t-panel2) !important; --line:var(--t-line) !important;
  --fg:var(--t-fg) !important; --text:var(--t-fg) !important; --muted:var(--t-muted) !important;
  --accent:var(--t-acc) !important; --accent-2:#8affa6 !important; --accent-fg:#06140a !important;
  --good:var(--t-acc) !important; --bad:var(--t-red) !important; --warn:var(--t-yel) !important;
  --green:var(--t-acc) !important; --green-bg:rgba(80,250,123,.12) !important; --red:var(--t-red) !important; --red-bg:rgba(255,95,95,.12) !important;
  --yellow:var(--t-yel) !important; --orange:var(--t-org) !important; --gold:var(--t-yel) !important; --blue:var(--t-cyan) !important;
  --trade:var(--t-acc) !important; --trade-red:var(--t-red) !important; --lib:#bd93f9 !important; --thai:var(--t-org) !important;
  --done:var(--t-acc) !important; --doing:var(--t-yel) !important; --drop:var(--t-red) !important; --todo:var(--t-muted) !important; --buffer:var(--t-acc) !important;
  --display:${FONT} !important; --body:${FONT} !important; --mono:${FONT} !important;
  color-scheme:dark !important;
}
html.pt-term body { background:var(--t-bg) !important; color:var(--t-fg) !important; font-family:${FONT} !important; }
html.pt-term :is(body, button, input, select, textarea, h1, h2, h3, h4, h5, h6, p, span, div, a, label, td, th, summary, b, strong, small, li) { font-family:${FONT}; }
html.pt-term :is(h1, h2, h3) { letter-spacing:0 !important; font-weight:700; }
/* the prompt and the blinking cursor on page titles */
html.pt-term h1::before { content:"~$ "; color:var(--t-acc); font-weight:700; }
html.pt-term h1::after { content:"▌"; color:var(--t-acc); margin-left:4px; animation:pt-blink 1.05s steps(1) infinite; font-weight:400; }
@keyframes pt-blink { 50% { opacity:0; } }
/* square-ish corners and thin green-grey borders, like terminal windows */
html.pt-term :is(button, input, select, textarea, dialog, details, .card, .panel, .row, .list, .seg) { border-radius:3px !important; }
html.pt-term :is(input, select, textarea) { background:#050705 !important; color:var(--t-fg) !important; border-color:var(--t-line) !important; caret-color:var(--t-acc); }
html.pt-term :is(input, select, textarea):focus { outline:1px solid var(--t-acc) !important; outline-offset:0; }
html.pt-term button:focus-visible, html.pt-term a:focus-visible { outline:1px dashed var(--t-acc) !important; outline-offset:2px; }
html.pt-term a { color:var(--t-cyan); }
html.pt-term ::selection { background:var(--t-acc); color:#06140a; }
html.pt-term * { scrollbar-color:#2a4a2a var(--t-bg); scrollbar-width:thin; }
html.pt-term ::-webkit-scrollbar { width:9px; height:9px; background:var(--t-bg); }
html.pt-term ::-webkit-scrollbar-thumb { background:#2a4a2a; border-radius:0; }
/* faint scanlines over the whole page (clicks go through) */
html.pt-term body::after { content:""; position:fixed; inset:0; pointer-events:none; z-index:2147483000;
  background:repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px); mix-blend-mode:multiply; opacity:.35; }
html.pt-term h1 { text-shadow:0 0 8px rgba(80,250,123,.25); }
/* the >_ switch on pages without the 🎨 picker */
.pt-switch { position:fixed; left:12px; bottom:12px; z-index:2147483001; font:700 12px ${FONT}; padding:5px 9px; border-radius:4px;
  border:1px solid #2b313a; background:#16191e; color:#9aa3af; cursor:pointer; opacity:.65; }
.pt-switch:hover { opacity:1; }
html.pt-term .pt-switch { background:#050705; color:var(--t-acc); border-color:var(--t-line); }
.pt-menu { position:fixed; left:12px; bottom:44px; z-index:2147483001; background:#16191e; border:1px solid #2b313a; border-radius:6px; padding:6px; display:flex; flex-direction:column; gap:4px; font:13px ${FONT}; }
.pt-menu button { text-align:left; background:none; border:0; color:#e6e9ee; padding:6px 10px; border-radius:4px; cursor:pointer; font:inherit; }
.pt-menu button.on, .pt-menu button:hover { background:#22272e; }
html.pt-term .pt-menu { background:#050705; border-color:var(--t-line); }
html.pt-term .pt-menu button { color:var(--t-fg); }
/* the 🎨 picker itself, in terminal style */
html.pt-term #bt-dialog { background:#050705 !important; border-color:var(--t-line) !important; font-family:${FONT} !important; border-radius:4px !important; }
html.pt-term #bt-dialog h2 { color:var(--t-acc) !important; }
html.pt-term #bt-dialog h2::before { content:"# "; }`;
  document.head.appendChild(css);

  function apply(id) {
    document.documentElement.classList.toggle("pt-term", id === "terminal");
    document.querySelectorAll("[data-pagestyle]").forEach(b => b.classList.toggle("on", b.dataset.pagestyle === id));
  }
  function set(id) { try { localStorage.setItem(KEY, id); } catch (e) {} apply(id); }
  apply(get());
  window.addEventListener("storage", e => { if (e.key === KEY) apply(get()); });
  window.PageTheme = { get, set, list: STYLES };

  // pages without the 🎨 picker get a small >_ switch in the bottom-left corner
  document.addEventListener("DOMContentLoaded", () => {
    if (window.BoardTheme) return;
    const sw = document.createElement("button");
    sw.className = "pt-switch"; sw.type = "button"; sw.textContent = ">_"; sw.title = "Page style";
    let menu = null;
    sw.onclick = () => {
      if (menu) { menu.remove(); menu = null; return; }
      menu = document.createElement("div"); menu.className = "pt-menu";
      menu.innerHTML = STYLES.map(s => `<button data-pagestyle="${s.id}" class="${s.id === get() ? "on" : ""}">${s.id === "terminal" ? ">_ " : "◻ "}${s.name}</button>`).join("");
      menu.onclick = e => { const b = e.target.closest("[data-pagestyle]"); if (b) { set(b.dataset.pagestyle); menu.remove(); menu = null; } };
      document.body.appendChild(menu);
    };
    document.body.appendChild(sw);
  });
})();
