// Rapor sayıları ham kayıtla aynı mı? Beklenen değerler burada, uygulama kodundan bağımsız (yardim/raporCocugu.mjs), sözleşmeden (ortak rapor.md
// §2.1, §2.3, §3.3) yeniden hesaplanır; sonra rapor nesnesi, grafik, aileye giden içerik, baskı ve kartlarla karşılaştırılır.
// Kayıtlar tohumlu rastgeledir: her çalıştırmada aynı 300 çocuk. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend } from '../src/lib/trendCore.ts';
import { behaviorChart, routineChart, chartSvg } from '../src/lib/trendCharts.ts';
import { trendContent } from '../src/lib/trendShare.ts';
import { contentProblem } from '../src/lib/report.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';
import { routineBoard } from '../src/lib/routineCards.ts';

import { child, expected, add, planned, trDate, half, pct } from './yardim/raporCocugu.mjs';

const kids = Array.from({ length: 300 }, (_, k) => child(k + 1));
const each = (f) => kids.forEach((x, k) => { const t = buildTrend(x); f(x, t, expected(x), `çocuk ${k + 1} (${x.today}, ${x.weeks} hafta)`); });
// Grafikteki noktanın eksen yazılarına göre değeri (yükseklik → sayı)
const axis = (c) => { const g = c.shapes.filter((s) => s.t === 'text' && s.anchor === 'end').map((s) => [s.y - 4, parseFloat(String(s.s).replace('%', '').replace(',', '.'))]).filter((p) => !Number.isNaN(p[1]));
  const [a, b] = [g[0], g[g.length - 1]]; return (y) => a[1] + ((y - a[0]) * (b[1] - a[1])) / (b[0] - a[0]); };

test('pencere: dünden geriye ilk pazar, pazartesiden başlayan haftalar', () => each((x, t, e, who) => {
  assert.equal(t.end, e.end, who); assert.deepEqual(t.weeks.map((w) => [w.start, w.end]), e.W.slice(-t.weeks.length), who);
}));

test('hedef davranış: haftalık değer ham kayıtla aynı', () => {
  let n = 0;
  each((x, t, e, who) => t.behaviors.forEach((c) => {
    const exp = e.beh[c.id].vals.slice(-t.weeks.length); n += exp.filter((v) => v !== null).length;
    assert.equal(c.main, e.beh[c.id].main, who); assert.deepEqual(c.values, exp, `${who} ${c.title} (${c.main})`);
  }));
  assert.ok(n > 1000, `karşılaştırılan hafta ${n}`);
});

test('hedef davranış grafiği: sütunun yüksekliği eksendeki sayıyı verir; 0 ve "kayıt yok" ayrı çizilir', () => each((x, t, e, who) => t.behaviors.forEach((c) => {
  for (const view of ['u', 'a']) {
    const g = behaviorChart(c, t.weeks, view), val = axis(g);
    const bars = g.shapes.filter((s) => s.t === 'path' && /^M[\d.]+ [\d.]+V/.test(s.d)).map((s) => { const m = s.d.match(/V([\d.]+)q0 (-[\d.]+)/); return val(+m[1] + +m[2]); });
    const pos = c.values.filter((v) => v !== null && v > 0);
    assert.equal(bars.length, pos.length, `${who} ${c.title}`);
    const top = Math.max(...g.shapes.filter((s) => s.t === 'text' && s.anchor === 'end').map((s) => parseFloat(String(s.s).replace(',', '.'))).filter((v) => !Number.isNaN(v)));
    bars.forEach((v, k) => assert.ok(Math.abs(v - pos[k]) <= Math.max(0.03 * top, 0.02), `${who} ${c.title}: grafik ${v.toFixed(2)}, kayıt ${pos[k]}`));
    assert.equal(g.shapes.filter((s) => s.t === 'circle').length, c.values.filter((v) => v === 0).length, `${who} sıfır haftalar`);
  }
})));

test('rutin: haftalık onay oranı, ilk ve son 4 hafta ham kayıtla aynı', () => {
  let n = 0;
  each((x, t, e, who) => {
    if (!t.routines) return;
    const W = e.W.slice(-t.weeks.length), rate = ({ a, p }) => (p ? (100 * a) / p : null);
    for (const l of [...t.routines.lines, ...t.routines.hidden]) {
      const ts = x.tasks.filter((k) => (k.routine_id ?? '') === (/^r\d/.test(l.id) ? l.id : ''));
      W.forEach(([a, b], k) => { const w = rate(e.ap(ts, a, b)); n++; assert.ok(w === null ? l.rates[k] === null : Math.abs(l.rates[k] - w) < 1e-9, `${who} ${l.title} ${a}: rapor ${l.rates[k]}, kayıt ${w}`); });
    }
    for (const s of t.routines.steps) {
      // sayımlar: son 4 hafta; kısa görünümde rozetle aynı aralık (izlemenin başından düne)
      const from = t.span.short ? t.span.start : W[Math.max(0, W.length - 4)][0], to = t.span.short ? t.span.end : e.end;
      const task = x.tasks.find((k) => k.id === s.id), z = e.ap([task], from, to);
      assert.deepEqual([s.approved, s.planned], [z.a, z.p], `${who} ${s.title} dönem sayımı`);
      if (s.last !== null) assert.ok(Math.abs(s.last - (100 * z.a) / z.p) < 1e-9, `${who} ${s.title} oran`);
      const st = { declined: 0, rejected: 0, pending: 0 }; let none = 0;
      for (let d = from; d <= to; d = add(d, 1)) if (planned(task, d) && !e.silent(d)) { const c = x.completions.find((q) => q.task_id === task.id && q.date === d); if (!c) none++; else if (c.status !== 'approved') st[c.status === 'retry' ? 'rejected' : c.status]++; }
      assert.deepEqual([s.declined, s.rejected, s.pending, s.unmarked], [st.declined, st.rejected, st.pending, none], `${who} ${s.title} sayım`);
      assert.equal(s.approved + s.declined + s.rejected + s.pending + s.unmarked, s.planned, `${who} ${s.title} toplam`);
    }
  });
  assert.ok(n > 1500, `karşılaştırılan hafta ${n}`);
});

test('aileye giden içerik ve baskı: aynı sayılar, sunucu kurallarına uygun, bozuk metin yok', () => each((x, t, e, who) => {
  const v2 = trendContent(t, { child: 'Deniz', v2: true }), v1 = trendContent(t, { child: 'Deniz' });
  assert.equal(contentProblem(v2), null, who); assert.equal(contentProblem(v1), null, who);
  const ser = v2.sections.filter((s) => s.type === 'series' && s.unit !== '%');
  assert.equal(ser.length, t.behaviors.length, who);
  ser.forEach((s, k) => { const id = t.behaviors[k].id; assert.deepEqual(s.weeks, e.W.slice(-t.weeks.length).map((w) => w[0]), who);
    assert.deepEqual(s.lines[0].values, e.beh[id].vals.slice(-t.weeks.length).map((v) => (v === null ? null : Math.round(v * 2) / 2)), `${who} ${id}`); });
  const tabs = v1.sections.filter((s) => s.type === 'table' && /^Haftalık kayıt/.test(s.title));
  const want = t.behaviors.map((c) => e.beh[c.id].vals.slice(-t.weeks.length).filter((v) => v !== null).map(half)).filter((r) => r.length);
  assert.deepEqual(tabs.map((s) => s.rows.map((r) => r[1])), want, who);
  const pr = v2.sections.find((s) => s.type === 'series' && s.unit === '%');
  if (pr) pr.lines.forEach((l, k) => assert.deepEqual(l.values, t.routines.lines[k].rates.map((v) => (v === null ? null : pct(v))), `${who} ${l.name}`));
  for (const view of ['u', 'a']) assert.doesNotMatch(buildTrendHtml(t, { child: 'Deniz', age: '8 yaş', clinician: 'X', prepared: x.today, partial: false, view }), /NaN|undefined|Infinity|\[object/, `${who} ${view}`);
  assert.doesNotMatch(JSON.stringify([v1, v2]), /NaN|undefined|Infinity/, who);
  if (t.routines?.lines.length) assert.doesNotMatch(chartSvg(routineChart(t.routines.lines, t.weeks)), /NaN|undefined/, who);
}));

test('Rutin kartı: son 7 tam gün ve haftalık çizgi ham kayıtla ve raporla aynı', () => each((x, t, e, who) => {
  for (const c of routineBoard(x.tasks, x.completions, t, x.today).cards) {
    const ts = c.steps.map((s) => s.task), w = e.ap(ts, add(x.today, -7), add(x.today, -1));
    assert.deepEqual([c.weekApproved, c.weekPlanned], [w.a, w.p], `${who} ${c.title} son 7 gün`);
    if (w.p) assert.equal(c.week, pct((100 * w.a) / w.p), `${who} ${c.title}`);
    const l = t.routines && [...t.routines.lines, ...t.routines.hidden].find((q) => q.id === c.id);
    if (l) assert.deepEqual(c.rates, l.rates.map((v) => (v === null ? null : pct(v))), `${who} ${c.title} çizgi`);
  }
}));

test('davranış şeridi: tamamlanmış son 14 gün, bugün sayılmaz', () => each((x, t, e, who) => {
  for (const c of t.behaviors) {
    const s = c.strip, from = add(x.today, -s.span), mine = x.incidents.filter((i) => i.behavior_id === c.id && trDate(i.occurred_at) >= from && trDate(i.occurred_at) < x.today);
    if (s.kind === 'n') assert.equal(s.last, c.main === 'frequency' ? mine.reduce((n, i) => n + (i.count ?? 1), 0) : mine.length, `${who} ${c.title}`);
    else { const m = mine.map((i) => i.duration_min).filter((v) => v !== null); const w = m.length ? m.reduce((a, b) => a + b, 0) / m.length : null; assert.ok(w === null ? s.last === null : Math.abs(s.last - w) <= 0.05 + 1e-9, `${who} ${c.title}: ${s.last} / ${w}`); }
  }
}));

test('adım sınıfı: ilk 4 ve son 4 haftanın oranından, sözleşmedeki eşiklerle', () => {
  const seen = {};
  each((x, t, e, who) => {
    const W = e.W.slice(-t.weeks.length);
    for (const s of t.routines?.steps ?? []) {
      const task = x.tasks.find((k) => k.id === s.id), i0 = Math.max(0, W.findIndex(([, b]) => b >= task.start_date));
      if (W.length < 8 || i0 > W.length - 8 || (task.end_date && task.end_date < e.end) || !task.recurring) continue;
      const a = e.ap([task], W[i0][0], W[i0 + 3][1]), z = e.ap([task], W[W.length - 4][0], e.end);
      if (a.p < 10 || z.p < 10) { assert.equal(s.cls, null, `${who} ${s.title}: az veri`); continue; }
      const f = (100 * a.a) / a.p, l = (100 * z.a) / z.p, d = l - f;
      const cls = l >= 80 ? 'Yerleşen' : d >= 10 ? 'Gelişen' : l < 60 ? 'Desteğe ihtiyaç duyan' : d <= -10 ? 'Gerileyen' : 'Değişmedi';
      seen[cls] = (seen[cls] ?? 0) + 1;
      assert.ok(Math.abs(s.first - f) < 1e-9, `${who} ${s.title} ilk 4 hafta: ${s.first} / ${f}`);
      assert.equal(s.cls, cls, `${who} ${s.title}: ${f} → ${l}`);
    }
  });
  assert.ok(Object.keys(seen).length === 5, JSON.stringify(seen));
});
