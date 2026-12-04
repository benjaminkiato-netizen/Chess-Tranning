// ======================================================================
// Reports tab (like Tradervue's reports): the detailed numbers for all trades, winning days and losing days
// side by side, then Days/Times charts (day of week, time of day, how long trades lasted, month of year).
// A winning day = a trading day that finished green; a losing day = one that finished red.
// Uses the journal page's helpers: S, $, esc, allEnriched, tday, money, cls, pct, pvOf, acctById.
// ======================================================================
const RP = { cmp: "days", bucket: 60, range: "all" };

// ---- small maths helpers
const rpMean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
const rpSd = a => { if (a.length < 2) return NaN; const m = rpMean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
function rpBetacf(a, b, x) {   // continued fraction for the incomplete beta function
  let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del;
    if (Math.abs(del - 1) < 3e-12) break;
  }
  return h;
}
function rpLgamma(z) { const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let x = z, y = z, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const c of g) s += c / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
function rpIbeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(rpLgamma(a + b) - rpLgamma(a) - rpLgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * rpBetacf(a, b, x) / a : 1 - bt * rpBetacf(b, a, 1 - x) / b; }
// chance that an average this far from zero shows up by luck alone (two-sided t-test on trade P&L)
function rpRandomChance(P) { const n = P.length, sd = rpSd(P); if (n < 3 || !(sd > 0)) return NaN; const t = rpMean(P) / (sd / Math.sqrt(n)), df = n - 1; return rpIbeta(df / 2, 0.5, df / (df + t * t)); }
// K-ratio (Kestner, 2003): slope of the cumulative P&L line ÷ (its standard error × number of trades)
function rpKRatio(P) { const n = P.length; if (n < 3) return NaN; let c = 0; const y = P.map(v => c += v), x = y.map((_, i) => i + 1);
  const mx = rpMean(x), my = rpMean(y); let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
  const b = sxy / sxx; let sse = 0; for (let i = 0; i < n; i++) sse += (y[i] - (my + b * (x[i] - mx))) ** 2;
  const se = Math.sqrt(sse / (n - 2) / sxx); return se > 0 ? b / (se * n) : NaN; }
const rpHold = t => t.exitTime && !t.noTime ? (new Date(t.exitTime) - new Date(t.entryTime)) / 1000 : null;
const rpDur = s => { if (!isFinite(s)) return "–"; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; };
const rpComm = t => t.commission != null ? +t.commission : (+acctById(t.accountId).commission || 0) * (t.qty || 1);
const rpQty = t => t.qty || 1;

function rpStats(T, nDays) {
  // wins / losses / scratch use the journal's own result (scratch = breakeven, within your BE ticks)
  const P = T.map(t => t.net), W = T.filter(t => t.result === "Win"), L = T.filter(t => t.result === "Loss"), Sc = T.filter(t => t.result === "BE");
  const tot = P.reduce((a, v) => a + v, 0), gp = T.filter(t => t.net > 0).reduce((a, t) => a + t.net, 0), gl = -T.filter(t => t.net < 0).reduce((a, t) => a + t.net, 0);
  let cw = 0, cl = 0, mw = 0, ml = 0;
  [...T].sort((a, b) => a.date - b.date).forEach(t => { if (t.result === "Win") { cw++; cl = 0; mw = Math.max(mw, cw); } else if (t.result === "Loss") { cl++; cw = 0; ml = Math.max(ml, cl); } else { cw = 0; cl = 0; } });
  const qty = T.reduce((a, t) => a + rpQty(t), 0), sd = rpSd(P), n = T.length;
  const wr = n ? W.length / n : NaN, avgW = W.length ? W.reduce((a, t) => a + t.net, 0) / W.length : NaN, avgL = L.length ? L.reduce((a, t) => a + t.net, 0) / L.length : NaN;
  const R = isFinite(avgW) && isFinite(avgL) && avgL < 0 ? avgW / -avgL : NaN;
  const hW = W.map(rpHold).filter(v => v != null), hL = L.map(rpHold).filter(v => v != null), hS = Sc.map(rpHold).filter(v => v != null);
  const mfe = T.filter(t => t.mfePts != null), mae = T.filter(t => t.maePts != null);
  const ptsMoney = (list, f) => list.length ? `${rpMean(list.map(f)).toFixed(2)} pts <span class="mut">(${money(rpMean(list.map(t => f(t) * pvOf(t) * rpQty(t))))})</span>` : "–";
  return {
    n, days: nDays, tot, avgDay: nDays ? tot / nDays : NaN, vol: nDays ? qty / nDays : NaN, perC: qty ? tot / qty : NaN, avgT: n ? tot / n : NaN,
    w: W.length, l: L.length, sc: Sc.length, mw, ml, holdS: rpMean(hS), wr, avgW, avgL, sd, rnd: rpRandomChance(P), k: rpKRatio(P),
    sqn: n >= 2 && sd > 0 ? Math.sqrt(Math.min(n, 100)) * rpMean(P) / sd : NaN,
    kelly: isFinite(R) && R > 0 ? wr - (1 - wr) / R : NaN, holdW: rpMean(hW), holdL: rpMean(hL),
    pf: gl > 0 ? gp / gl : gp > 0 ? Infinity : NaN, big: n ? Math.max(...P) : NaN, small: n ? Math.min(...P) : NaN,
    mfe: ptsMoney(mfe, t => t.mfePts), mae: ptsMoney(mae, t => t.maePts), comm: T.reduce((a, t) => a + rpComm(t), 0)
  };
}

function rpRange(T) {
  if (RP.range === "all") return T;
  const now = new Date(), d = new Date(now); if (RP.range === "30") d.setDate(d.getDate() - 30); else if (RP.range === "90") d.setDate(d.getDate() - 90);
  else if (RP.range === "ytd") { d.setMonth(0, 1); d.setHours(0, 0, 0, 0); }
  return T.filter(t => t.date >= d);
}

// horizontal bar chart, one or two series (winning days / losing days)
function rpHBars(title, cats, series, fmt) {
  const vals = series.flatMap(s => s.vals), mx = Math.max(0, ...vals), mn = Math.min(0, ...vals), span = (mx - mn) || 1;
  const z = (0 - mn) / span * 100;
  const rows = cats.map((c, i) => `<div class="rp-row"><span class="rp-cat">${esc(c)}</span><div class="rp-track"><i class="rp-zero" style="left:${z}%"></i>` +
    series.map(s => { const v = s.vals[i] || 0, left = (Math.min(0, v) - mn) / span * 100, w = Math.abs(v) / span * 100;
      return `<b class="rp-bar ${s.cls}" style="left:${left}%;width:${Math.max(w, v ? .6 : 0)}%" title="${esc(s.name)}: ${fmt(v)}"></b>`; }).join("") +
    `</div><span class="rp-val">${series.map(s => `<span class="${s.cls}-t">${s.vals[i] ? fmt(s.vals[i]) : "–"}</span>`).join(" ")}</span></div>`).join("");
  return `<div class="card rp-chart"><h3>${title}</h3>${rows}</div>`;
}

function renderReports(m) {
  const all = rpRange(allEnriched());
  if (!all.length) { m.innerHTML = propCard() + `<div class="empty card">No trades${RP.range === "all" ? " yet" : " in this period"}.</div>` + rpControls(); rpWire(m); return; }
  // winning / losing days
  const byDay = {}; all.forEach(t => { const k = tday(t); (byDay[k] = byDay[k] || []).push(t); });
  const dayNet = Object.fromEntries(Object.entries(byDay).map(([k, L]) => [k, L.reduce((a, t) => a + t.net, 0)]));
  const wDays = Object.keys(dayNet).filter(k => dayNet[k] > 0), lDays = Object.keys(dayNet).filter(k => dayNet[k] < 0);
  const onW = all.filter(t => dayNet[tday(t)] > 0), onL = all.filter(t => dayNet[tday(t)] < 0);
  const A = rpStats(all, Object.keys(byDay).length), Wd = rpStats(onW, wDays.length), Ld = rpStats(onL, lDays.length);
  const f2 = v => isFinite(v) ? v.toFixed(2) : v === Infinity ? "∞" : "–";
  const pctOr = v => isFinite(v) ? (v * 100).toFixed(1) + "%" : "–";
  const mon = v => isFinite(v) ? `<span class="${cls(v)}">${money(v)}</span>` : "–";
  const rows = [
    ["Total gain / loss", s => mon(s.tot)], ["Average daily gain / loss", s => mon(s.avgDay)], ["Trading days", s => s.days],
    ["Average daily volume", s => isFinite(s.vol) ? s.vol.toFixed(1) + " contracts" : "–"], ["Average per-contract gain / loss", s => mon(s.perC)],
    ["Average trade gain / loss", s => mon(s.avgT)], ["Total number of trades", s => s.n],
    ["Winning trades", s => s.n ? `${s.w} <span class="mut">(${pctOr(s.w / s.n)})</span>` : "–"], ["Losing trades", s => s.n ? `${s.l} <span class="mut">(${pctOr(s.l / s.n)})</span>` : "–"],
    ["Scratch trades", s => s.n ? `${s.sc} <span class="mut">(${pctOr(s.sc / s.n)})</span>` : "–", "Breakeven trades: within your breakeven ticks (Settings)."],
    ["Max consecutive wins", s => s.n ? s.mw : "–"], ["Max consecutive losses", s => s.n ? s.ml : "–"],
    ["Average winning trade", s => mon(s.avgW)], ["Average losing trade", s => mon(s.avgL)],
    ["Trade P&L standard deviation", s => isFinite(s.sd) ? money(s.sd) : "–"],
    ["Probability of random chance", s => pctOr(s.rnd), "Chance your average result is just luck (t-test). Under 5% = very unlikely to be luck."],
    ["K-ratio", s => f2(s.k), "How steady the equity curve climbs (Kestner). Higher is smoother; negative = falling."],
    ["System Quality Number (SQN)", s => f2(s.sqn), "Van Tharp's score: √trades (max 100) × average ÷ spread. 1.6–2 okay, 2–3 good, 3+ excellent."],
    ["Kelly percentage", s => pctOr(s.kelly), "Win rate − loss rate ÷ (avg win ÷ avg loss). Above 0 = positive edge. Not a sizing tip."],
    ["Average hold time (winning trades)", s => rpDur(s.holdW)], ["Average hold time (losing trades)", s => rpDur(s.holdL)], ["Average hold time (scratch trades)", s => rpDur(s.holdS)],
    ["Profit factor", s => f2(s.pf)], ["Largest gain", s => mon(s.big)], ["Largest loss", s => mon(s.small)],
    ["Average position MFE", s => s.mfe, "How far trades went your way at best (from NinjaTrader)."], ["Average position MAE", s => s.mae, "How far trades went against you at worst."],
    ["Total commissions & fees", s => s.n ? money(-s.comm) : "–"]
  ];
  const table = `<div class="card rp-table"><table><thead><tr><th></th><th class="r">All trades</th><th class="r pos">Winning days <span class="mut">(${wDays.length})</span></th><th class="r neg">Losing days <span class="mut">(${lDays.length})</span></th></tr></thead><tbody style="cursor:default">` +
    rows.map(([lab, f, help]) => `<tr><td>${lab}${help ? ` <button type="button" class="rp-help" title="What is this?">?</button><div class="rp-tip" hidden>${esc(help)}</div>` : ""}</td><td class="r num">${f(A)}</td><td class="r num">${f(Wd)}</td><td class="r num">${f(Ld)}</td></tr>`).join("") + `</tbody></table></div>`;

  // Days / Times charts
  const groups = RP.cmp === "days" ? [{ name: "Winning days", cls: "rp-w", T: onW }, { name: "Losing days", cls: "rp-l", T: onL }] : [{ name: "All trades", cls: "rp-a", T: all }];
  const chartPair = (label, cats, keyOf) => {
    const count = groups.map(g => ({ ...g, vals: cats.map((_, i) => g.T.filter(t => keyOf(t) === i).length) }));
    const perf = groups.map(g => ({ ...g, vals: cats.map((_, i) => g.T.filter(t => keyOf(t) === i).reduce((a, t) => a + t.net, 0)) }));
    return `<div class="rp-pair">${rpHBars("Trade distribution by " + label, cats, count, v => String(v))}${rpHBars("Performance by " + label, cats, perf, v => money(v))}</div>`;
  };
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dowKey = t => new Date(tday(t) + "T12:00:00").getDay();
  const usedDow = [...new Set(all.map(dowKey))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const B = RP.bucket, timed = all.filter(t => !t.noTime);
  const mins = t => t.date.getHours() * 60 + t.date.getMinutes();
  const slots = [...new Set(timed.map(t => Math.floor(mins(t) / B)))].sort((a, b) => a - b);
  const hm = v => { const h = Math.floor(v / 60), mi = v % 60; return `${(h % 12) || 12}:${String(mi).padStart(2, "0")}${h < 12 ? "am" : "pm"}`; };
  const DUR = [[60, "under 1:00"], [120, "1:00 – 1:59"], [300, "2:00 – 4:59"], [600, "5:00 – 9:59"], [1200, "10:00 – 19:59"], [2400, "20:00 – 39:59"], [3600, "40:00 – 59:59"], [7200, "1:00:00 – 1:59:59"], [14400, "2:00:00 – 3:59:59"], [Infinity, "4:00:00 and over"]];
  const durKey = t => { const h = rpHold(t); return h == null ? -1 : DUR.findIndex(([lim]) => h < lim); };
  const usedDur = [...new Set(all.map(durKey).filter(i => i >= 0))].sort((a, b) => a - b);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monKey = t => +tday(t).slice(5, 7) - 1;
  const usedMon = [...new Set(all.map(monKey))].sort((a, b) => a - b);
  const remap = (used, key) => t => used.indexOf(key(t));
  const charts =
    chartPair("day of week", usedDow.map(d => DOW[d]), remap(usedDow, dowKey)) +
    `<div class="rp-sub"><span class="hint">Time of day (your local time, trade entry):</span> ${[60, 30, 15].map(b => `<button type="button" class="btn sm ${RP.bucket === b ? "on" : ""}" data-bucket="${b}">${b === 60 ? "1-hour" : b + "-min"}</button>`).join("")}</div>` +
    (slots.length ? chartPair("time of day", slots.map(s => hm(s * B)), remap(slots, t => t.noTime ? -1 : Math.floor(mins(t) / B))) : `<p class="hint">No trade times to chart.</p>`) +
    (usedDur.length ? chartPair("intraday duration", usedDur.map(i => DUR[i][1]), remap(usedDur, durKey)) : `<p class="hint">Duration charts need trades with exit times (NinjaTrader or Tradovate imports).</p>`) +
    chartPair("month of year", usedMon.map(i => MON[i]), remap(usedMon, monKey));

  m.innerHTML = propCard() + rpControls() + table +
    `<div class="rp-head"><h2>Days / Times</h2><div class="seg" id="rpCmp"><button type="button" data-cmp="days" class="${RP.cmp === "days" ? "on" : ""}">Winning vs losing days</button><button type="button" data-cmp="all" class="${RP.cmp === "all" ? "on" : ""}">All trades</button></div>
      ${RP.cmp === "days" ? `<span class="hint"><i class="rp-key rp-w"></i> trades on winning days <i class="rp-key rp-l"></i> trades on losing days</span>` : ""}</div>` + charts;
  rpWire(m);
}
function rpControls() {
  return `<div class="rp-top"><span class="hint">Period:</span><div class="seg" id="rpRange">${[["all", "All time"], ["ytd", "This year"], ["90", "Last 90 days"], ["30", "Last 30 days"]].map(([v, l]) => `<button type="button" data-range="${v}" class="${RP.range === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <span class="hint">Winning day = a trading day that finished green. The account picker at the top applies.</span></div>`;
}
function rpWire(m) {
  m.querySelectorAll(".rp-help").forEach(b => b.onclick = e => { e.stopPropagation(); const t = b.nextElementSibling, open = t.hidden; m.querySelectorAll(".rp-tip").forEach(x => x.hidden = true); m.querySelectorAll(".rp-help").forEach(x => x.classList.remove("on")); t.hidden = !open; b.classList.toggle("on", open); });
  m.querySelectorAll("[data-range]").forEach(b => b.onclick = () => { RP.range = b.dataset.range; render(); });
  m.querySelectorAll("[data-cmp]").forEach(b => b.onclick = () => { RP.cmp = b.dataset.cmp; render(); });
  m.querySelectorAll("[data-bucket]").forEach(b => b.onclick = () => { RP.bucket = +b.dataset.bucket; render(); });
}
