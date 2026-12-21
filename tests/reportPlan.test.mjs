// Rapor standardı (ortak sozlesme/rapor.md §14): eylem planı, sayısal özet, NAP güven aralığı, evre kopması, baskı içeriği.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend, buildDayView, nap } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { behaviorChart } from '../src/lib/trendCharts.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';
import { actionPlan, hasComparison, methodNotes, napCI, numberTables, PLAN_MAX, refsFor } from '../src/lib/reportPlan.ts';

const TODAY = '2026-12-22';
const src = () => sampleTrendInput(TODAY, 'Deniz', { phase2: true, latest: true });
const long = () => buildTrend({ ...src(), weeks: 12 });
// yeni danışan: yalnız son 12 gün
const days = () => { const r = src(), from = '2026-12-10', at = `${from}T08:00:00Z`;
  return buildDayView({ ...r, behaviors: r.behaviors.map((b) => ({ ...b, started_at: at, created_at: at })), tasks: r.tasks.map((t) => ({ ...t, start_date: from })),
    incidents: r.incidents.filter((i) => i.occurred_at >= from), completions: r.completions.filter((c) => c.date >= from), phases: [] }).trend; };
const opts = { child: 'Deniz', age: '9 yaş', clinician: 'Uzman', prepared: TODAY };

test('NAP %95 güven aralığı: Newcombe denkleminin kökleri, NAP içinde kalır', () => {
  const cases = [[[20, 20, 26, 25, 22, 23], [28, 25, 24, 27, 30, 30, 29], 11 / 12], [[4, 3, 4, 3, 4, 7, 5, 2, 3, 2], [5, 9, 7, 9, 7, 5, 9, 11, 11, 10, 9], 53 / 55]];
  for (const [A, B, N] of cases) {
    assert.ok(Math.abs(nap(A, B, false) / 100 - N) < 1e-9);
    const [lo, hi] = napCI(A, B, false).map((x) => x / 100);
    assert.ok(lo < N && N < hi && lo > 0 && hi < 1);
    const m = A.length, n = B.length, h = (m + n) / 2 - 1, z = 1.959964;
    for (const x of [lo, hi]) assert.ok(Math.abs(m * n * (N - x) ** 2 * (2 - x) * (1 + x) - z * z * x * (1 - x) * (2 + h + (1 + 2 * h) * x * (1 - x))) < 1e-6);
  }
  const full = napCI([8, 8, 7, 7], [3, 3, 2, 2], true);
  assert.equal(full[1], 100); assert.ok(full[0] > 40 && full[0] < 100);
  assert.equal(napCI([1, 1, 1], [5, 5, 5], true)[0], 0);
  assert.equal(napCI([], [1], true), null);
});

test('eylem planı: olumsuz değişim önce, her satırda dayanak, iş, kişi, gün ve ölçüt; en çok 6 satır', () => {
  const t = long(), p = actionPlan(t);
  assert.ok(p.length > 0 && p.length <= PLAN_MAX);
  assert.equal(p[0].kind, 'bad'); assert.equal(p[0].topic, 'Kardeşine vurma');
  for (const x of p) { for (const k of ['topic', 'basis', 'action', 'who', 'check']) assert.ok(x[k].length > 3, `${x.kind}.${k}`); assert.ok(x.on > TODAY); }
  assert.ok(p.some((x) => x.kind === 'record' && /tanım/.test(x.basis)));   // tanımı yazılmamış davranış
  assert.ok(p.some((x) => x.topic === 'Çanta hazırlama adımı'));
});

test('eylem planı ve notlarda nedensellik, tanı, puan ya da kaygı dili yok', () => {
  for (const t of [long(), buildTrend({ ...src(), weeks: 4 }), days()]) {
    const text = [...actionPlan(t).flatMap((x) => [x.basis, x.action, x.check]), ...numberTables(t).map((x) => x.note)].join(' ');
    assert.doesNotMatch(text, /işe yara|etkili|düzeldi|sayesinde|endişe|tanı koy|puanı|undefined|NaN|null/);
  }
});

test('sayısal özet: uzun dönemde NAP aralığı ve CDC, kısa dönemde yalnız sayım', () => {
  const t = long();
  assert.ok(hasComparison(t));
  const row = numberTables(t)[0].rows.find((r) => r[0].startsWith('Ekranı kapatırken'));
  assert.match(row[1], /^7,5 \(7–8\) n=4$/); assert.match(row[4], /^%100 \[\d+–100\]$/); assert.match(row[5], /en az/);
  const w4 = buildTrend({ ...src(), weeks: 4 });
  assert.ok(!hasComparison(w4)); assert.ok(!numberTables(w4)[0].columns.join().includes('NAP'));
  const d = days();
  assert.ok(numberTables(d)[0].columns.includes('Kayıtlı gün'));
});

test('kaynak numaraları metinle eşleşir', () => {
  for (const t of [long(), buildTrend({ ...src(), weeks: 4 })]) {
    const cited = new Set([...JSON.stringify(methodNotes(t)).matchAll(/\[(\d)\]/g)].map((m) => Number(m[1])));
    const listed = new Set(refsFor(t).map((r) => r.n));
    for (const n of cited) assert.ok(listed.has(n), String(n));
  }
});

test('grafik: veri çizgisi müdahale işaretinde kesilir, ilk evre adlandırılır, tarih yazılır', () => {
  const t = long(), c = t.behaviors.find((b) => b.phases.length === 1), s = behaviorChart(c, t.weeks, 'u').shapes;
  const path = s.find((x) => x.t === 'path');
  assert.equal((path.d.match(/M/g) ?? []).length, 2);
  const texts = s.filter((x) => x.t === 'text').map((x) => x.s);
  assert.ok(texts.includes('Müdahale öncesi')); assert.ok(texts.some((x) => /^\d+ (Eyl|Eki)$/.test(x)));
});

test('baskı: uzman sürümünde plan, tanım, sayısal özet ve kaynaklar var; aile sürümünde yok', () => {
  const t = long(), u = buildTrendHtml(t, { ...opts, view: 'u', clinicianNote: 'Kendi <b>görüşüm</b>' }), a = buildTrendHtml(t, { ...opts, view: 'a' });
  for (const x of ['Eylem planı', 'Sayısal özet', 'Tanım:', 'Ölçüm, yöntem ve kaynaklar', 'Veri kaynağı']) { assert.ok(u.includes(x), x); assert.ok(!a.includes(x), `aile: ${x}`); }
  assert.ok(u.includes('Kendi &lt;b&gt;görüşüm&lt;/b&gt;')); assert.ok(!u.includes('class="cizgi"'));
  assert.ok(buildTrendHtml(t, { ...opts, view: 'u' }).includes('class="cizgi"'));
  const evil = buildTrendHtml(t, { ...opts, child: 'A"}</style><script>x', view: 'u' });
  assert.ok(!evil.includes('<script>')); assert.equal(evil.split('</style>').length, 2);
});
