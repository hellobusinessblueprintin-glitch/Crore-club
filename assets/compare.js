{
  const D = JSON.parse(document.getElementById('cdata').textContent);
  const C = ['#ff4d6d', '#2f8cff', '#1fbf6b'];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cr = v => (v > 0 && v < 1) ? '₹' + Math.round(v * 100) + ' L' : '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: v >= 100 ? 0 : 2 }) + ' Cr';
  const pick = document.getElementById('pick'), svg = document.getElementById('cs'), lg = document.getElementById('lg'), ct = document.getElementById('ct');
  const q = new URLSearchParams(location.search).get('f');
  const first = q && D.find(d => d.id === q) ? q : (D[0] && D[0].id);
  const second = (D.find(d => d.id !== first) || {}).id || '';
  const init = [first, second, ''];
  pick.innerHTML = [0, 1, 2].map(i => `<label class="sm"><b>Film ${i + 1}</b><br><select id="s${i}"><option value="">—</option>${D.map(d => `<option value="${esc(d.id)}">${esc(d.t)}</option>`).join('')}</select></label>`).join('');
  [0, 1, 2].forEach(i => { const s = document.getElementById('s' + i); s.value = init[i] || ''; s.onchange = draw; });
  const series = f => { let run = f.en; const pts = f.e ? [[f.e, run]] : [[0, 0]]; for (const [n, v] of f.d) { run += v; pts.push([n, run]); } return pts; };
  function draw() {
    const sel = [0, 1, 2].map(i => D.find(d => d.id === document.getElementById('s' + i).value)).filter(Boolean);
    const S = sel.map(f => ({ f, p: series(f) }));
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
    const maxX = Math.max(7, ...S.flatMap(s => s.p.map(p => p[0]))), maxY = Math.max(1, ...S.flatMap(s => s.p.map(p => p[1])));
    const pl = W < 520 ? 44 : 64, pr = 14, pt = 14, pb = 30, X = n => pl + n / maxX * (W - pl - pr), Y = v => H - pb - v / maxY * (H - pt - pb);
    const ticks = [0, .25, .5, .75, 1].map(t => `<line x1="${pl}" x2="${W - pr}" y1="${Y(maxY * t)}" y2="${Y(maxY * t)}" stroke="currentColor" opacity=".12"/><text x="${pl - 6}" y="${Y(maxY * t) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".7">${esc(cr(maxY * t))}</text>`).join('');
    const xt = Array.from({ length: 6 }, (_, i) => Math.round(maxX * i / 5)).map(n => `<text x="${X(n)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="currentColor" opacity=".7">D${n}</text>`).join('');
    const lines = S.map((s, i) => `<polyline points="${s.p.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${C[i]}" stroke-width="4" stroke-linejoin="round"/>${s.p.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="3.5" fill="${C[i]}"/>`).join('')}`).join('');
    svg.innerHTML = ticks + xt + lines;
    lg.innerHTML = S.map((s, i) => `<span><i style="background:${C[i]}"></i>${esc(s.f.t)} · ${esc(cr(s.p[s.p.length - 1][1]))}</span>`).join('');
    const days = [...new Set(S.flatMap(s => s.f.d.map(x => x[0])))].sort((a, b) => a - b);
    ct.innerHTML = S.length ? `<table><thead><tr><th>Day</th>${S.map(s => `<th class="n">${esc(s.f.t)}</th>`).join('')}</tr></thead><tbody>${days.map(n => `<tr><td>Day ${n}</td>${S.map(s => { const v = s.f.d.find(x => x[0] === n); return `<td class="n">${v ? esc(cr(v[1])) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>` : '';
  }
  const ro = new ResizeObserver(draw); ro.observe(svg);
}
