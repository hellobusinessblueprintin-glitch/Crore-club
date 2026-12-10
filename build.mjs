// Crore Club static site generator. No dependencies: `node build.mjs` → dist/
// SITE_URL sets the public address (no trailing slash). Default: GitHub Pages project URL.
import fs from 'node:fs';
import path from 'node:path';

const SITE = (process.env.SITE_URL || 'https://hellobusinessblueprintin-glitch.github.io/Crore-club').replace(/\/$/, '');
const BASE = new URL(SITE + '/').pathname; // "/crore-club/" or "/"
const OUT = 'dist';
const DATA = JSON.parse(fs.readFileSync('data/movies.json', 'utf8'));
const UPDATED = DATA.updated;
const NAME = 'Crore Club';

// ---------- helpers ----------
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const u = p => BASE + p.replace(/^\//, '');
const abs = p => SITE + '/' + p.replace(/^\//, '');
const cr = v => {
  v = +v || 0;
  if (v > 0 && v < 1) return '₹' + Math.round(v * 100) + ' L';
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: v >= 100 ? 0 : 2, maximumFractionDigits: 2 }) + ' Cr';
};
const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const dayDate = (f, n) => { const t = pd(f.release); t.setUTCDate(t.getUTCDate() + n - 1); return t; };
const fmtD = t => t.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const fmtLong = t => t.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const iso = t => t.toISOString().slice(0, 10);
const pct = (a, b) => (b ? (a - b) / b * 100 : null);
const chg = c => c == null ? '<span class="mute">—</span>' : `<span class="${c >= 0 ? 'up' : 'down'}">${c >= 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(1)}%</span>`;
const sum = (a, k) => a.reduce((s, d) => s + (+d[k] || 0), 0);
const round2 = v => Math.round(v * 100) / 100;

// ---------- film maths ----------
const TIERS = [
  { k: 'disaster', name: 'Disaster', ic: '💥', c: '#8a8a8a' },
  { k: 'flop', name: 'Flop', ic: '📉', c: '#b9b2b4' },
  { k: 'below', name: 'Below Average', ic: '😐', c: '#ffb38a' },
  { k: 'avg', name: 'Average', ic: '💰', c: '#ff8a3d' },
  { k: 'hit', name: 'Hit', ic: '⭐', c: '#1fbf6b' },
  { k: 'sup', name: 'Superhit', ic: '🚀', c: '#2f8cff' },
  { k: 'blk', name: 'Blockbuster', ic: '👑', c: '#ffc81e' },
];
function calc(f) {
  const days = [...(f.days || [])].filter(d => d && d.n).sort((a, b) => a.n - b.n);
  const net = round2((+f.earlierNet || 0) + sum(days, 'net'));
  const allGross = days.every(d => d.gross != null);
  const gross = allGross ? round2((+f.earlierGross || 0) + sum(days, 'gross')) : null;
  const overseas = +f.overseasGross || 0;
  const ww = gross != null && overseas ? round2(gross + overseas) : null;
  const last = days[days.length - 1] || null;
  const prev = last && days.find(d => d.n === last.n - 1);
  const fromStart = !(+f.earlierDays);
  const span = (a, b) => { if (!fromStart) return null; const s = days.filter(d => d.n >= a && d.n <= b); return s.length === b - a + 1 ? round2(sum(s, 'net')) : null; };
  const cost = (+f.budget || 0) + (+f.pa || 0);
  const cps = cost ? [
    { k: 'avg', name: 'Budget recovered', ic: '💰', t: cost, c: '#ff8a3d' },
    { k: 'hit', name: 'Hit', ic: '⭐', t: cost * (+f.hitX || 1.5), c: '#1fbf6b' },
    { k: 'sup', name: 'Superhit', ic: '🚀', t: cost * (+f.supX || 2), c: '#2f8cff' },
    { k: 'blk', name: 'Blockbuster', ic: '👑', t: cost * (+f.blkX || 3), c: '#ffc81e' },
  ] : [];
  let tier = null;
  if (cost) {
    const r = net / cost;
    tier = r >= (+f.blkX || 3) ? TIERS[6] : r >= (+f.supX || 2) ? TIERS[5] : r >= (+f.hitX || 1.5) ? TIERS[4] : r >= 1 ? TIERS[3] : r >= 0.75 ? TIERS[2] : r >= 0.5 ? TIERS[1] : TIERS[0];
  }
  const running0 = !f.verdict || f.verdict === 'Running';
  // While a film is still running, never call it a flop: below cost it is simply "recovering".
  if (tier && running0 && net < cost) tier = { k: 'rec', name: 'Recovering budget', ic: '🎬', c: '#f1c9d1' };
  const running = !f.verdict || f.verdict === 'Running';
  const final = running ? null : TIERS.find(t => t.name.toLowerCase() === String(f.verdict).toLowerCase()) || { name: f.verdict, ic: '🎬', c: '#ddd' };
  const next = cps.find(c => net < c.t) || null;
  const recent = days.slice(-3); const pace = recent.length ? sum(recent, 'net') / recent.length : 0;
  return { days, net, gross, overseas, ww, last, prev, cost, cps, tier, final, running, next, pace, fromStart,
    opening: span(1, 1), weekend: span(1, 3), week1: span(1, 7) };
}
const films = DATA.films.map(f => ({ f, ...calc(f) }));
const slugMain = f => `${f.id}-box-office-collection/`;
const slugDay = (f, n) => `${f.id}-box-office-collection-day-${n}/`;
const slugBudget = f => `${f.id}-budget-hit-or-flop/`;
const slugOtt = f => `${f.id}-ott-release-date/`;
const slugAdv = f => `${f.id}-advance-booking/`;
const UPCOMING = (DATA.upcoming || []).map(f => ({ ...f, abook: [...(f.abook || [])].sort((a, b) => (a.t < b.t ? -1 : 1)) }));
const lastAb = f => (f.abook && f.abook.length ? f.abook[f.abook.length - 1] : null);
const blockPct = a => (a && a.gross && a.clean != null ? Math.max(0, Math.round((a.gross - a.clean) / a.gross * 100)) : null);
const fmtT = t => { const [d, hm] = String(t).split('T'); const [h, m] = (hm || '00:00').split(':').map(Number); return `${fmtD(pd(d))}, ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'} IST`; };
const num = v => (+v || 0).toLocaleString('en-IN');
const TODAY = pd(UPDATED);
const daysTo = f => Math.round((pd(f.release) - TODAY) / 864e5);
const whenTxt = f => { const n = daysTo(f); return n <= 0 ? 'Released' : n === 1 ? 'Releases tomorrow' : `Releases in ${n} days`; };

// ---------- page shell ----------
const pages = [];
function page({ p, title, desc, body, schema = [], crumbs = [] }) {
  const canon = abs(p);
  const bc = crumbs.length ? [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', p: '' }, ...crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.p) })) }] : [];
  const ld = [...schema, ...bc].map(s => `<script type="application/ld+json">${JSON.stringify(s).replace(/</g, '\\u003c')}</script>`).join('');
  const html = `<!DOCTYPE html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canon)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canon)}"><meta property="og:site_name" content="${NAME}"><meta name="twitter:card" content="summary">
<meta name="theme-color" content="#c4122f"><link rel="icon" href="${u('assets/icon.svg')}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@500;700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${u('assets/style.css')}">${ld}</head><body>
<header class="top"><div class="wrap"><a class="logo" href="${u('')}"><span class="coin">₹</span>${NAME}</a>
<nav><a href="${u('')}">Today</a><a href="${u('upcoming/')}">Upcoming</a><a href="${u('films/')}">Films</a><a href="${u('compare/')}">Compare</a><a href="${u('records/')}">Records</a></nav></div></header>
${crumbs.length ? `<nav class="crumbs wrap" aria-label="Breadcrumb"><a href="${u('')}">Home</a>${crumbs.map(c => ` › <a href="${u(c.p)}">${esc(c.name)}</a>`).join('')}</nav>` : ''}
<main>${body}</main>
<footer class="foot"><div class="wrap"><p>India net is collection after GST, India gross includes it. All figures are trade estimates in ₹ crore unless a producer has confirmed them, and can be revised. Budgets are reported figures. Verdicts use the ${NAME} scale (see <a href="${u('methodology/')}">how we calculate</a>).</p>
<p><a href="${u('methodology/')}">Methodology &amp; sources</a> · <a href="${u('about/')}">About</a> · <a href="${u('privacy/')}">Privacy</a> · Updated ${esc(fmtLong(pd(UPDATED)))}</p></div></footer>
</body></html>`;
  pages.push({ p, html });
}

// ---------- components ----------
const tierChip = (t, prefix = '') => t ? `<span class="tier" style="background:${t.c}">${t.ic} ${prefix}${esc(t.name)}</span>` : '<span class="tier" style="background:#ddd">❔ Budget not reported</span>';
const verdictChip = x => x.final ? tierChip(x.final, 'Final: ') : tierChip(x.tier, x.tier && x.tier.k !== 'rec' ? 'Trending: ' : '');
function xp(x) {
  if (!x.cost) return '<p class="sm mute">Budget not reported yet.</p>';
  const scale = Math.max(x.cps[3].t * 1.05, x.net);
  return `<div class="xp" role="img" aria-label="${Math.round(x.net / x.cost * 100)}% of budget recovered"><i style="width:${Math.min(100, x.net / scale * 100).toFixed(1)}%;background-color:${x.tier.c}"></i>${x.cps.map(c => `<s style="left:${(c.t / scale * 100).toFixed(1)}%"></s>`).join('')}</div>
<p class="next">${x.next ? `${esc(cr(x.next.t - x.net))} to ${esc(x.next.name)} ${x.next.ic}` : '👑 Blockbuster target cleared'}</p>`;
}
function card(x) {
  return `<a class="box pcard" href="${u(slugMain(x.f))}"><div class="row">${verdictChip(x)}<span class="sm mute">${esc(x.f.lang)}</span></div>
<h3>${esc(x.f.title)}</h3><div class="row"><span class="total">${esc(cr(x.net))}</span><span class="sm mute">${x.last ? 'Day ' + x.last.n : ''}${x.cost ? ' · budget ' + esc(cr(x.cost)) : ''}</span></div>${xp(x)}</a>`;
}
function barChart(f, days, hi) {
  if (!days.length) return '';
  const W = 800, H = 300, pb = 30, pt = 34, pl = 6, mx = Math.max(...days.map(d => +d.net || 0)) || 1;
  const bw = (W - pl * 2) / days.length, gap = Math.min(14, bw * .28);
  const peak = days.reduce((a, b) => (+b.net > +a.net ? b : a));
  const step = Math.ceil(days.length / 12);
  const bars = days.map((d, i) => {
    const h = Math.max(2, d.net / mx * (H - pb - pt)), x = pl + i * bw + gap / 2, y = H - pb - h, w = bw - gap, on = hi ? d.n === hi : i === days.length - 1;
    const lab = (d === peak || on) ? `<text x="${(x + w / 2).toFixed(1)}" y="${(y - 10).toFixed(1)}" text-anchor="middle" class="cl">${esc(cr(d.net))}</text>` : '';
    const dl = (i % step === 0 || on) ? `<text x="${(x + w / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="cd">D${d.n}</text>` : '';
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${on ? '#ffc81e' : '#ff4d6d'}" stroke="#1a0a0e" stroke-width="2.5"/>${lab}${dl}`;
  }).join('');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Day-wise India net collection of ${esc(f.title)}">${bars}</svg><figcaption class="sm mute">Day-wise India net, ₹ crore</figcaption></figure>`;
}
function dayTable(x, upto) {
  const f = x.f, rows = x.days.filter(d => !upto || d.n <= upto);
  let run = +f.earlierNet || 0;
  const body = rows.map(d => { run += d.net; const p = x.days.find(q => q.n === d.n - 1);
    return `<tr${upto === d.n ? ' class="hl"' : ''}><td><a href="${u(slugDay(f, d.n))}">Day ${d.n}</a></td><td>${esc(fmtD(dayDate(f, d.n)))}</td><td class="n"><b>${esc(cr(d.net))}</b></td><td class="n">${d.gross != null ? esc(cr(d.gross)) : '—'}</td><td class="n">${chg(p ? pct(d.net, p.net) : null)}</td><td class="n">${d.occ != null ? d.occ.toFixed(1) + '%' : '—'}</td><td class="n">${esc(cr(round2(run)))}</td></tr>`; }).reverse().join('');
  const early = +f.earlierNet ? `<tr><td colspan="2">Days 1–${esc(f.earlierDays)} (earlier)</td><td class="n"><b>${esc(cr(f.earlierNet))}</b></td><td class="n">${+f.earlierGross ? esc(cr(f.earlierGross)) : '—'}</td><td></td><td></td><td class="n">${esc(cr(f.earlierNet))}</td></tr>` : '';
  return `<div class="box scroll"><table class="dt"><thead><tr><th>Day</th><th>Date</th><th class="n">India net</th><th class="n">India gross</th><th class="n">Change</th><th class="n">Occupancy</th><th class="n">Running total</th></tr></thead><tbody>${body}${early}</tbody></table></div>`;
}
function summary(x) {
  const r = [['Opening day', x.opening], ['First weekend (Days 1–3)', x.weekend], ['First week (Days 1–7)', x.week1], [`India net (${x.last ? x.last.n : 0} days)`, x.net], ['India gross', x.gross], ['Overseas gross', x.overseas || null], ['Worldwide gross', x.ww]];
  return `<div class="box"><table><tbody>${r.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${v == null ? '<span class="mute">—</span>' : esc(cr(v))}</b></td></tr>`).join('')}</tbody></table></div>`;
}
function levelMap(x) {
  if (!x.cost) return '<p class="mute">The budget hasn\'t been reported yet, so there are no targets.</p>';
  const scale = Math.max(x.cps[3].t * 1.05, x.net);
  return `<div class="road" role="img" aria-label="Progress toward Blockbuster"><i style="width:${Math.min(100, x.net / scale * 100).toFixed(1)}%"></i>${x.cps.map(c => `<span class="flag" style="left:${(c.t / scale * 100).toFixed(1)}%">${c.ic}</span>`).join('')}<span class="me" style="left:${Math.min(97, Math.max(3, x.net / scale * 100)).toFixed(1)}%">🎬</span></div>
<div class="cps">${x.cps.map(c => { const done = x.net >= c.t, togo = c.t - x.net, eta = !done && x.running && x.pace > 0 ? Math.ceil(togo / x.pace) : null;
    return `<div class="cp${done ? ' done' : ''}"><span class="ic" style="background:${c.c}">${c.ic}</span><div><b>${esc(c.name)}</b><div class="sm mute">Target ${esc(cr(c.t))}${c.k === 'avg' ? '' : ' · ' + (c.t / x.cost) + '× cost'}</div></div><div class="r">${done ? '✅ Cleared' : esc(cr(togo)) + ' to go' + (eta ? `<div class="sm mute">~${eta} days at current pace</div>` : '')}</div></div>`; }).join('')}</div>`;
}
const sources = f => (f.sources || []).length ? `<p class="sm src">Sources: ${(f.sources).map(s => /^https:\/\//.test(s.url) ? `<a href="${esc(s.url)}" rel="nofollow noopener">${esc(s.name)}</a>` : esc(s.name)).join(' · ')}</p>` : '';
const faqLd = qa => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const faqHtml = qa => `<section class="box faq"><h2 class="h3">Quick answers</h2>${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
const movieLd = f => ({ '@context': 'https://schema.org', '@type': 'Movie', name: f.title, inLanguage: f.lang, datePublished: f.release, url: abs(slugMain(f)) });
const relLinks = x => `<nav class="rel box"><b>More on ${esc(x.f.title)}:</b> <a href="${u(slugMain(x.f))}">Box office collection</a>${x.f.abook && x.f.abook.length ? ` · <a href="${u(slugAdv(x.f))}">Advance booking</a>` : ''} · <a href="${u(slugBudget(x.f))}">Budget, hit or flop</a>${x.f.ott ? ` · <a href="${u(slugOtt(x.f))}">OTT release date</a>` : ''} · <a href="${u('compare/?f=' + x.f.id)}">Compare</a></nav>`;

// ---------- film pages ----------
for (const x of films) {
  const f = x.f, L = x.last;
  const lastTxt = L ? `${cr(L.net)} on Day ${L.n} (${fmtD(dayDate(f, L.n))})` : 'no figures yet';
  const qa = [
    [`What is the total box office collection of ${f.title}?`, `${f.title} has collected ${cr(x.net)} India net${x.gross != null ? ` (${cr(x.gross)} gross)` : ''} in ${L ? L.n : 0} days${x.ww ? `, and ${cr(x.ww)} gross worldwide` : ''}. These are trade estimates.`],
    [`How much did ${f.title} collect on its latest day?`, L ? `${f.title} collected ${lastTxt}.` : 'No figures yet.'],
    [`What is the budget of ${f.title}?`, x.cost ? `${f.title}'s reported budget is ${cr(x.cost)} (${f.budgetNote || 'reported'}).` : 'The budget has not been reported.'],
    [`Is ${f.title} a hit or flop?`, x.final ? `${f.title}'s final verdict is ${x.final.name}.` : x.tier ? (x.tier.k === 'rec' ? `${f.title} is still running and has recovered ${Math.round(x.net / x.cost * 100)}% of its reported budget so far, so it's too early for a verdict.` : `${f.title} is still running and currently trending ${x.tier.name} on the ${NAME} scale, at ${Math.round(x.net / x.cost * 100)}% of its reported budget.`) : 'Its budget is not reported, so no verdict yet.'],
  ];
  if (x.opening != null) qa.splice(1, 0, [`What was ${f.title}'s Day 1 collection?`, `${f.title} opened with ${cr(x.opening)} India net on ${fmtLong(pd(f.release))}.`]);
  page({
    p: slugMain(f), crumbs: [{ name: 'Films', p: 'films/' }, { name: f.title, p: slugMain(f) }],
    title: `${f.title} Box Office Collection Day ${L ? L.n : 1}: ${cr(x.net)} | Day-Wise Report`,
    desc: `${f.title} box office collection day-wise: ${lastTxt}. Total ${cr(x.net)} India net. Budget, hit or flop verdict, occupancy and worldwide figures.`,
    schema: [movieLd(f), faqLd(qa)],
    body: `<section class="band fh"><div class="wrap">${verdictChip(x)}
<h1>${esc(f.title)} box office collection</h1>
<p class="answer">${esc(f.title)} has collected <b>${esc(cr(x.net))} India net</b> in ${L ? L.n : 0} days. Latest: ${esc(lastTxt)}${x.prev && L ? `, ${pct(L.net, x.prev.net) >= 0 ? 'up' : 'down'} ${Math.abs(pct(L.net, x.prev.net)).toFixed(1)}% on the day before` : ''}.</p>
<p class="meta">${esc(f.lang)} · Released ${esc(fmtLong(pd(f.release)))}${x.cost ? ` · Budget ${esc(cr(x.cost))} (${esc(f.budgetNote || 'reported')})` : ''}</p>
<div class="box"><h2 class="h3">Level map</h2>${levelMap(x)}</div></div></section>
<section class="band"><div class="wrap">
<h2>Day-wise collection</h2><div class="box">${barChart(f, x.days)}</div>
<div class="g2">${dayTable(x)}${summary(x)}</div>
${relLinks(x)}${faqHtml(qa)}${sources(f)}</div></section>`
  });

  // day pages
  x.days.forEach((d, i) => {
    const p = x.days.find(q => q.n === d.n - 1), nx = x.days.find(q => q.n === d.n + 1);
    const runNet = round2((+f.earlierNet || 0) + sum(x.days.filter(q => q.n <= d.n), 'net'));
    const c = p ? pct(d.net, p.net) : null;
    const rank = 1 + x.days.filter(q => q.net > d.net).length;
    const qa2 = [
      [`How much did ${f.title} collect on Day ${d.n}?`, `${f.title} collected ${cr(d.net)} India net on Day ${d.n} (${fmtLong(dayDate(f, d.n))})${d.gross != null ? `, ${cr(d.gross)} gross` : ''}.`],
      [`What is ${f.title}'s total collection after ${d.n} days?`, `${cr(runNet)} India net after ${d.n} days.`],
    ];
    page({
      p: slugDay(f, d.n), crumbs: [{ name: 'Films', p: 'films/' }, { name: f.title, p: slugMain(f) }, { name: `Day ${d.n}`, p: slugDay(f, d.n) }],
      title: `${f.title} Box Office Collection Day ${d.n}: ${cr(d.net)} India Net`,
      desc: `${f.title} Day ${d.n} box office collection: ${cr(d.net)} India net on ${fmtLong(dayDate(f, d.n))}${c != null ? `, ${c >= 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(1)}% from Day ${d.n - 1}` : ''}. Total ${cr(runNet)} after ${d.n} days.`,
      schema: [faqLd(qa2)],
      body: `<section class="band fh"><div class="wrap">
<h1>${esc(f.title)} box office collection Day ${d.n}</h1>
<p class="answer">${esc(f.title)} collected <b>${esc(cr(d.net))} India net</b> on Day ${d.n}, ${esc(fmtLong(dayDate(f, d.n)))}${c != null ? `, ${c >= 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(1)}% from Day ${d.n - 1}` : ''}. Its total is now <b>${esc(cr(runNet))}</b>.</p>
<div class="stats"><div class="box stat"><span>Day ${d.n} India net</span><b>${esc(cr(d.net))}</b></div><div class="box stat"><span>Day ${d.n} India gross</span><b>${d.gross != null ? esc(cr(d.gross)) : '—'}</b></div><div class="box stat"><span>Total after ${d.n} days</span><b>${esc(cr(runNet))}</b></div><div class="box stat"><span>Occupancy · shows</span><b>${d.occ != null ? d.occ.toFixed(1) + '%' : '—'}</b><span>${d.shows ? d.shows.toLocaleString('en-IN') + ' shows' : ''}</span></div></div>
<p class="meta">Day ${d.n} ranks #${rank} of the ${x.days.length} days tracked for ${esc(f.title)}.${x.cost ? ` After Day ${d.n} it had recovered ${Math.round(runNet / x.cost * 100)}% of its ${esc(cr(x.cost))} budget.` : ''}</p>
</div></section>
<section class="band"><div class="wrap"><div class="box">${barChart(f, x.days.filter(q => q.n <= d.n), d.n)}</div>
<nav class="pn">${p ? `<a class="btn" href="${u(slugDay(f, p.n))}">← Day ${p.n}</a>` : '<span></span>'}${nx ? `<a class="btn" href="${u(slugDay(f, nx.n))}">Day ${nx.n} →</a>` : ''}</nav>
${dayTable(x, d.n)}${relLinks(x)}${faqHtml(qa2)}${sources(f)}</div></section>`
    });
  });

  // budget page
  const r = x.cost ? Math.round(x.net / x.cost * 100) : null;
  const qa3 = [
    [`What is the budget of ${f.title}?`, x.cost ? `${cr(x.cost)} (${f.budgetNote || 'reported'}).` : 'Not reported yet.'],
    [`Is ${f.title} hit or flop?`, x.final ? `Final verdict: ${x.final.name}.` : x.tier ? (x.tier.k === 'rec' ? `Still running, with ${r}% of the budget recovered so far. Too early for a verdict.` : `Still running. At ${r}% of budget it is trending ${x.tier.name}.`) : 'No verdict until the budget is reported.'],
    ...(x.cost ? [[`How much does ${f.title} need to be a hit?`, `${cr(x.cps[1].t)} India net for Hit, ${cr(x.cps[2].t)} for Superhit and ${cr(x.cps[3].t)} for Blockbuster on the ${NAME} scale.`]] : []),
  ];
  page({
    p: slugBudget(f), crumbs: [{ name: 'Films', p: 'films/' }, { name: f.title, p: slugMain(f) }, { name: 'Budget & verdict', p: slugBudget(f) }],
    title: `${f.title} Budget and Box Office Verdict: Hit or Flop?`,
    desc: `${f.title} budget ${x.cost ? cr(x.cost) : 'not reported'} vs ${cr(x.net)} India net collection. ${x.final ? 'Verdict: ' + x.final.name : x.tier ? (x.tier.k === 'rec' ? 'Still recovering its budget' : 'Trending ' + x.tier.name) : ''}. Targets for Hit, Superhit and Blockbuster.`,
    schema: [movieLd(f), faqLd(qa3)],
    body: `<section class="band fh"><div class="wrap">${verdictChip(x)}
<h1>${esc(f.title)} budget: hit or flop?</h1>
<p class="answer">${x.cost ? `Made on a reported <b>${esc(cr(x.cost))}</b>, ${esc(f.title)} has collected <b>${esc(cr(x.net))} India net</b>, ${r}% of its budget. ` : ''}${esc(qa3[1][1])}</p>
<div class="box"><h2 class="h3">Level map</h2>${levelMap(x)}</div></div></section>
<section class="band"><div class="wrap"><div class="box"><h2 class="h3">How the verdict works</h2><p>We compare India net collection with the reported cost (production${+f.pa ? ' + print and advertising' : ''}). Below 0.5× is Disaster, 0.5–0.75× Flop, 0.75–1× Below Average, 1× to ${+f.hitX || 1.5}× Average, ${+f.hitX || 1.5}× Hit, ${+f.supX || 2}× Superhit and ${+f.blkX || 3}× Blockbuster. OTT, satellite and music rights also earn money for producers but are rarely disclosed, so they are not counted. Trade analysts use different rules, so other sites may give a different verdict.</p></div>
${relLinks(x)}${faqHtml(qa3)}${sources(f)}</div></section>`
  });

  if (f.ott) {
    const o = f.ott;
    page({
      p: slugOtt(f), crumbs: [{ name: 'Films', p: 'films/' }, { name: f.title, p: slugMain(f) }, { name: 'OTT release', p: slugOtt(f) }],
      title: `${f.title} OTT Release Date${o.platform ? ' on ' + o.platform : ''}`,
      desc: `${f.title} OTT release: ${o.platform || 'platform not confirmed'}, ${o.date ? (o.confirmed ? 'streaming from ' : 'expected around ') + fmtLong(pd(o.date)) : 'date not announced'}.`,
      body: `<section class="band fh"><div class="wrap"><h1>${esc(f.title)} OTT release date</h1><p class="answer">${esc(o.platform ? `${f.title} will stream on ${o.platform}` : `${f.title}'s streaming partner has not been confirmed`)}${o.date ? esc(`, ${o.confirmed ? 'from' : 'expected around'} ${fmtLong(pd(o.date))}`) : ''}.${o.note ? ' ' + esc(o.note) : ''}</p></div></section><section class="band"><div class="wrap">${relLinks(x)}${sources(f)}</div></section>`
    });
  }
}


// ---------- advance booking ----------
function abBox(f, final) {
  const a = lastAb(f); if (!a) return '';
  const bp = blockPct(a);
  return `<div class="stats"><div class="box stat"><span>${final ? 'Final advance' : 'Advance gross'}</span><b>${esc(cr(a.gross))}</b></div><div class="box stat"><span>Without block seats</span><b>${a.clean != null ? esc(cr(a.clean)) : '—'}</b></div><div class="box stat"><span>Tickets booked</span><b>${esc(num(a.tickets))}</b></div><div class="box stat"><span>Shows · cities</span><b>${esc(num(a.shows))}</b><span>${a.cities ? esc(a.cities) + '+ cities' : ''}</span></div></div>
${bp != null ? `<div class="box"><div class="row"><b>Organic vs block bookings</b><span class="sm mute">as of ${esc(fmtT(a.t))}</span></div><div class="split" role="img" aria-label="${100 - bp}% organic, ${bp}% block seats"><i style="width:${100 - bp}%"></i></div><p class="sm" style="margin:8px 0 0"><b>${100 - bp}%</b> from regular ticket sales · <b>${bp}%</b> from block seats (seats held in bulk, which may not all be sold to the public). Source: Sacnilk's published split.</p></div>` : ''}`;
}
function abTrend(f) {
  const s = f.abook || []; if (s.length < 2) return '';
  const W = 800, H = 260, pl = 10, pb = 30, pt = 30, mx = Math.max(...s.map(a => a.gross)) || 1;
  const X = i => pl + i / (s.length - 1) * (W - pl * 2 - 60) + 30, Y = v => H - pb - v / mx * (H - pt - pb);
  const pts = s.map((a, i) => `${X(i).toFixed(1)},${Y(a.gross).toFixed(1)}`).join(' ');
  return `<figure class="chart box"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Advance booking growth"><polyline points="${pts}" fill="none" stroke="#ff4d6d" stroke-width="5" stroke-linejoin="round"/>${s.map((a, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(a.gross).toFixed(1)}" r="7" fill="#ffc81e" stroke="#1a0a0e" stroke-width="2.5"/>${i === s.length - 1 || i === 0 ? `<text x="${X(i).toFixed(1)}" y="${(Y(a.gross) - 14).toFixed(1)}" text-anchor="middle" class="cl">${esc(cr(a.gross))}</text>` : ''}`).join('')}</svg><figcaption class="sm mute">Advance gross over time, ₹ crore</figcaption></figure>`;
}
function abTable(f) {
  const s = [...(f.abook || [])].reverse(); if (!s.length) return '';
  return `<div class="box scroll"><table class="dt"><thead><tr><th>Updated</th><th class="n">Gross</th><th class="n">Without block</th><th class="n">Tickets</th><th class="n">Shows</th></tr></thead><tbody>${s.map(a => `<tr><td>${esc(fmtT(a.t))}</td><td class="n"><b>${esc(cr(a.gross))}</b></td><td class="n">${a.clean != null ? esc(cr(a.clean)) : '—'}</td><td class="n">${esc(num(a.tickets))}</td><td class="n">${esc(num(a.shows))}</td></tr>`).join('')}</tbody></table></div>`;
}
const advSubjects = [...UPCOMING.map(f => ({ f, released: false })), ...films.filter(x => x.f.abook && x.f.abook.length).map(x => ({ f: x.f, released: true }))];
for (const { f, released } of advSubjects) {
  const a = lastAb(f);
  const ans = a ? `${f.title} has sold ${cr(a.gross)} gross in advance bookings${a.clean != null ? ` (${cr(a.clean)} without block seats)` : ''} from ${num(a.tickets)} tickets across ${num(a.shows)} shows, as of ${fmtT(a.t)}.` : `Advance booking for ${f.title} hasn't opened yet. This page updates once it does.`;
  const qa = [[`What is ${f.title}'s advance booking collection?`, ans], [`When does ${f.title} release?`, `${f.title} ${released ? 'released' : 'releases'} in theatres on ${fmtLong(pd(f.release))}${f.lang ? ' in ' + f.lang : ''}.`]];
  page({
    p: slugAdv(f), crumbs: [{ name: 'Upcoming', p: 'upcoming/' }, { name: `${f.title} advance booking`, p: slugAdv(f) }],
    title: `${f.title} Advance Booking${a ? ': ' + cr(a.gross) + (released ? ' (Final)' : ' Sold') : ''} | Release ${fmtD(pd(f.release))}`,
    desc: `${f.title} advance booking report: ${ans} Releases ${fmtLong(pd(f.release))}.`,
    schema: [{ '@context': 'https://schema.org', '@type': 'Movie', name: f.title, inLanguage: f.lang, datePublished: f.release, url: abs(slugAdv(f)) }, faqLd(qa)],
    body: `<section class="band fh"><div class="wrap"><span class="tier" style="background:#fff">🎟 ${esc(released ? 'Released ' + fmtD(pd(f.release)) : whenTxt(f) + ' · ' + fmtD(pd(f.release)))}</span>
<h1>${esc(f.title)} advance booking</h1><p class="answer">${esc(ans)}</p><p class="meta">${esc(f.lang)}${f.lang ? ' · ' : ''}Release ${esc(fmtLong(pd(f.release)))}${+f.budget ? ' · Budget ' + esc(cr(f.budget)) : ''}</p>
${abBox(f, released)}</div></section>
<section class="band"><div class="wrap">${abTrend(f)}${abTable(f)}
${released ? `<nav class="rel box"><b>Now in theatres:</b> <a href="${u(slugMain(f))}">${esc(f.title)} box office collection</a></nav>` : ''}${faqHtml(qa)}${sources(f)}</div></section>`
  });
}
function upCard(f) {
  const a = lastAb(f);
  return `<a class="box pcard" href="${u(slugAdv(f))}"><div class="row"><span class="tier" style="background:#ffc81e">🎟 ${esc(whenTxt(f))}</span><span class="sm mute">${esc(f.lang)}</span></div><h3>${esc(f.title)}</h3>
<div class="row"><span class="total">${a ? esc(cr(a.gross)) : '—'}</span><span class="sm mute">${a ? 'advance · ' + esc(num(a.tickets)) + ' tickets' : 'bookings not open yet'}</span></div><p class="next">Releases ${esc(fmtLong(pd(f.release)))}</p></a>`;
}
{
  const ups = UPCOMING.filter(f => daysTo(f) > 0).sort((a, b) => pd(a.release) - pd(b.release) || ((lastAb(b) || {}).gross || 0) - ((lastAb(a) || {}).gross || 0));
  const groups = {}; ups.forEach(f => (groups[f.release] = groups[f.release] || []).push(f));
  const ranked = ups.filter(lastAb).sort((a, b) => lastAb(b).gross - lastAb(a).gross);
  const mx = Math.max(...ranked.map(f => lastAb(f).gross), 0.01);
  const lanes = ranked.slice(0, 8).map((f, i) => `<a class="lane" href="${u(slugAdv(f))}"><span class="rank">${i + 1}</span><b>${esc(f.title)}</b><span class="track"><i style="width:${Math.max(3, lastAb(f).gross / mx * 92).toFixed(1)}%"></i></span><span class="v">${esc(cr(lastAb(f).gross))}<small>${esc(fmtD(pd(f.release)))}</small></span></a>`).join('');
  page({
    p: 'upcoming/', crumbs: [{ name: 'Upcoming', p: 'upcoming/' }],
    title: `Upcoming Movies & Advance Booking Live | ${NAME}`,
    desc: `Upcoming Indian and Hollywood releases with release dates and live advance booking: gross, tickets sold, shows and block-seat share. Updated several times a day.`,
    body: `<section class="band hero"><div class="wrap"><h1>Upcoming releases &amp; advance booking</h1><p class="lead">Release calendar and pre-sales for films opening soon. Advance figures are updated several times a day.</p>
<div class="race"><div class="rhead"><span>🎟 Advance booking race</span><span>Gross so far</span></div>${lanes || '<p>No bookings open yet.</p>'}</div></div></section>
<section class="band">${Object.entries(groups).map(([d, fs]) => `<div class="wrap" style="margin-bottom:28px"><h2>${esc(fmtLong(pd(d)))}</h2><div class="cards">${fs.map(upCard).join('')}</div></div>`).join('') || '<div class="wrap"><p>No upcoming releases listed yet.</p></div>'}</section>`
  });
}

// ---------- home ----------
{
  const live = films.filter(x => x.last);
  const latest = live.reduce((m, x) => { const t = dayDate(x.f, x.last.n); return t > m ? t : m; }, new Date(0));
  const today = live.filter(x => +dayDate(x.f, x.last.n) === +latest).sort((a, b) => b.last.net - a.last.net);
  const mx = Math.max(...today.map(x => x.last.net), 0.01);
  const lanes = today.map((x, i) => `<a class="lane" href="${u(slugDay(x.f, x.last.n))}"><span class="rank">${i + 1}</span><b>${esc(x.f.title)}</b><span class="track"><i style="width:${Math.max(3, x.last.net / mx * 92).toFixed(1)}%"></i></span><span class="v">${esc(cr(x.last.net))}<small>Day ${x.last.n}</small></span></a>`).join('');
  page({
    p: '', title: `Box Office Collection Today (${fmtLong(latest)}) | ${NAME}`,
    desc: `Today's box office collection for every Indian film in theatres: day-wise India net, totals, budgets and hit or flop verdicts, updated daily.`,
    schema: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: NAME, url: abs('') }],
    body: `<section class="band hero"><div class="wrap"><h1>Box office collection today</h1>
<p class="lead">Every Indian film in theatres, updated daily. India net figures for ${esc(fmtLong(latest))}.</p>
<div class="race"><div class="rhead"><span>🏎 Today's race · ${esc(fmtD(latest))}</span><span>India net</span></div>${lanes || '<p>No figures yet.</p>'}</div></div></section>
${(() => { const soon = UPCOMING.filter(f => daysTo(f) > 0).sort((a, b) => pd(a.release) - pd(b.release) || ((lastAb(b) || {}).gross || 0) - ((lastAb(a) || {}).gross || 0)).slice(0, 6); return soon.length ? `<section class="band"><div class="wrap"><h2>🎟 Releasing soon</h2><div class="cards">${soon.map(upCard).join('')}</div><p style="margin-top:18px"><a class="btn" href="${u('upcoming/')}">All upcoming &amp; advance booking →</a></p></div></section>` : ''; })()}
<section class="band"><div class="wrap"><h2>🏆 Leaderboard</h2><div class="cards">${[...films].sort((a, b) => b.net - a.net).map(card).join('')}</div>
<p style="margin-top:22px"><a class="btn" href="${u('compare/')}">Compare films head to head →</a> <a class="btn ghost" href="${u('records/')}">Records &amp; clubs →</a></p></div></section>`
  });
}

// ---------- films index ----------
page({
  p: 'films/', crumbs: [{ name: 'Films', p: 'films/' }],
  title: `All Films: Box Office Collections 2026 | ${NAME}`, desc: 'Box office collection reports for every film we track, newest releases first.',
  body: `<section class="band"><div class="wrap"><h1 class="h1">All films</h1><div class="cards">${[...films].sort((a, b) => pd(b.f.release) - pd(a.f.release)).map(card).join('')}</div></div></section>`
});

// ---------- records ----------
{
  const openers = films.filter(x => x.opening != null).sort((a, b) => b.opening - a.opening);
  const bestDay = films.flatMap(x => x.days.map(d => ({ x, d }))).sort((a, b) => b.d.net - a.d.net).slice(0, 10);
  const top = [...films].sort((a, b) => b.net - a.net);
  const club = c => films.filter(x => x.net >= c).map(x => { let run = 0, hit = null; if (x.fromStart) for (const d of x.days) { run += d.net; if (run >= c) { hit = d.n; break; } } return { x, hit }; }).sort((a, b) => (a.hit ?? 1e9) - (b.hit ?? 1e9));
  const clubTbl = c => { const r = club(c); return `<div class="box"><h3 class="h3">₹${c.toLocaleString('en-IN')} Cr club</h3>${r.length ? `<table><tbody>${r.map(({ x, hit }) => `<tr><td><a href="${u(slugMain(x.f))}">${esc(x.f.title)}</a></td><td class="n">${hit ? `in ${hit} days` : '<span class="mute">days not tracked</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">No film tracked here yet.</p>'}</div>`; };
  page({
    p: 'records/', crumbs: [{ name: 'Records', p: 'records/' }],
    title: `Box Office Records 2026: Top Openers, ₹100 Cr & ₹1000 Cr Clubs | ${NAME}`,
    desc: 'Highest opening days, biggest single days, top grossers of 2026 and the fastest films into the ₹100 crore, ₹500 crore and ₹1000 crore clubs (India net).',
    body: `<section class="band"><div class="wrap"><h1 class="h1">Records &amp; clubs</h1><p class="lead">From the films ${NAME} tracks (India net). Older films are being added.</p>
<div class="g3">${[100, 500, 1000].map(clubTbl).join('')}</div>
<div class="g2" style="margin-top:22px"><div class="box"><h2 class="h3">Top opening days</h2><table><tbody>${openers.map((x, i) => `<tr><td>${i + 1}</td><td><a href="${u(slugDay(x.f, 1))}">${esc(x.f.title)}</a></td><td class="n"><b>${esc(cr(x.opening))}</b></td></tr>`).join('') || '<tr><td class="mute">—</td></tr>'}</tbody></table></div>
<div class="box"><h2 class="h3">Biggest single days</h2><table><tbody>${bestDay.map(({ x, d }, i) => `<tr><td>${i + 1}</td><td><a href="${u(slugDay(x.f, d.n))}">${esc(x.f.title)} · Day ${d.n}</a></td><td class="n"><b>${esc(cr(d.net))}</b></td></tr>`).join('')}</tbody></table></div></div>
<div class="box" style="margin-top:22px"><h2 class="h3">Top grossers 2026 (tracked)</h2><table><tbody>${top.map((x, i) => `<tr><td>${i + 1}</td><td><a href="${u(slugMain(x.f))}">${esc(x.f.title)}</a></td><td>${esc(x.f.lang)}</td><td class="n"><b>${esc(cr(x.net))}</b></td></tr>`).join('')}</tbody></table></div></div></section>`
  });
}

// ---------- compare ----------
{
  const cmp = films.map(x => ({ id: x.f.id, t: x.f.title, e: +x.f.earlierDays || 0, en: +x.f.earlierNet || 0, d: x.days.map(d => [d.n, d.net]) }));
  page({
    p: 'compare/', crumbs: [{ name: 'Compare', p: 'compare/' }],
    title: `Compare Box Office Collections Head to Head | ${NAME}`, desc: 'Pick up to three films and compare their day-wise and cumulative India net box office collections on one chart.',
    body: `<section class="band"><div class="wrap"><h1 class="h1">Head to head</h1><p class="lead">Pick up to three films. Lines show the running India net total by day.</p>
<div class="box"><div class="pick" id="pick"></div><div class="lg" id="lg"></div><div class="cfig"><svg id="cs" role="img" aria-label="Running total comparison"></svg></div><div class="scroll" id="ct"></div></div></div></section>
<script id="cdata" type="application/json">${JSON.stringify(cmp).replace(/</g, '\\u003c')}</script><script src="${u('assets/compare.js')}" defer></script>`
  });
}

// ---------- static info pages ----------
page({ p: 'methodology/', crumbs: [{ name: 'Methodology', p: 'methodology/' }], title: `How We Calculate Box Office Figures | ${NAME}`, desc: `Where ${NAME}'s numbers come from, what India net and gross mean, and how verdicts are worked out.`,
  body: `<section class="band"><div class="wrap prose box"><h1 class="h1">Methodology &amp; sources</h1>
<h2 class="h3">Where the numbers come from</h2><p>Daily collections are trade estimates compiled from public box office trackers (mainly Sacnilk) and producer announcements, cross-checked where possible. Every film page links its sources. Estimates are revised as final figures come in, and producers' own figures are often higher.</p>
<h2 class="h3">Net vs gross</h2><p><b>India net</b> is the ticket money after GST. <b>India gross</b> includes GST. <b>Worldwide gross</b> is India gross plus overseas gross.</p>
<h2 class="h3">Budgets</h2><p>Budgets are as reported by trade analysts and media, and often vary. We show the source and range where they differ.</p>
<h2 class="h3">Verdicts</h2><p>We compare lifetime India net with the reported cost: under 0.5× Disaster, 0.5–0.75× Flop, 0.75–1× Below Average, 1–1.5× Average, 1.5× Hit, 2× Superhit, 3× Blockbuster. A film still running shows a "Trending" verdict; the final verdict is set when its run ends. Other trade sources use different formulas.</p>
<h2 class="h3">Corrections</h2><p>Spotted a wrong number? Tell us through the contact on the About page and we'll fix it.</p></div></section>` });
page({ p: 'about/', crumbs: [{ name: 'About', p: 'about/' }], title: `About ${NAME}`, desc: `${NAME} tracks Indian box office collections daily, with clear budgets and verdicts.`,
  body: `<section class="band"><div class="wrap prose box"><h1 class="h1">About ${NAME}</h1><p>${NAME} is an independent tracker of Indian box office collections across Hindi, Telugu, Tamil, Kannada, Malayalam and other languages. Pages are updated every day with day-wise India net, gross, occupancy, budgets and verdicts.</p><p>We also post daily box office Shorts on YouTube.</p></div></section>` });
page({ p: 'privacy/', crumbs: [{ name: 'Privacy', p: 'privacy/' }], title: `Privacy Policy | ${NAME}`, desc: `${NAME} privacy policy.`,
  body: `<section class="band"><div class="wrap prose box"><h1 class="h1">Privacy policy</h1><p>${NAME} does not ask for or store personal information. The site uses Google Fonts. If advertising (such as Google AdSense) or analytics is added, those services may use cookies to show ads and measure visits; Google's use of advertising cookies lets it and its partners serve ads based on visits to this and other sites. You can opt out of personalised advertising at <a href="https://adssettings.google.com" rel="nofollow">Google Ad Settings</a>.</p><p>Last updated ${esc(fmtLong(pd(UPDATED)))}.</p></div></section>` });

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
for (const { p, html } of pages) { const dir = path.join(OUT, p); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'index.html'), html); }
fs.cpSync('assets', path.join(OUT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(OUT, '404.html'), pages.find(x => x.p === '').html.replace(/<main>[\s\S]*<\/main>/, `<main><section class="band"><div class="wrap"><h1 class="h1">Page not found</h1><p><a class="btn" href="${u('')}">Go to today's box office →</a></p></div></section></main>`));
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(x => `<url><loc>${esc(abs(x.p))}</loc><lastmod>${UPDATED}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${abs('sitemap.xml')}\n`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log(`Built ${pages.length} pages → ${OUT}/ (base ${BASE})`);
