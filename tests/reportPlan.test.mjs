// Rapor standardı (ortak sozlesme/rapor.md §14): eylem planı, sayısal özet, NAP güven aralığı, evre kopması, baskı içeriği.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend, buildDayView, cdc, nap } from '../src/lib/trendCore.ts';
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

test('grafik: uzman sütununda ilk evre adlandırılır, tarih yazılır', () => {
  const t = long(), c = t.behaviors.find((b) => b.phases.length === 1), s = behaviorChart(c, t.weeks, 'u').shapes;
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

/* Codex incelemesi, 22 Aralık 2026 */
test('kayıtsız hafta 0 olay sayılmaz', () => {
  const r = src(), cut = '2026-11-23';
  const t = buildTrend({ ...r, weeks: 12, incidents: r.incidents.filter((i) => i.occurred_at < cut), completions: r.completions.filter((c) => c.date < cut && (c.reviewed_at ?? '') < cut),
    events: [], noneDays: (r.noneDays ?? []).filter((d) => d.day < cut), abc: [] });
  for (const b of t.behaviors) assert.deepEqual(b.values.slice(-4), [null, null, null, null], b.title);
});

test('plan: olumsuz değişim düşmez, kapalı kayıtta kayıt sürdür denmez, dönem kısaysa kayıt eksik denmez', () => {
  const t = long(), bad = t.behaviors.find((c) => c.title === 'Kardeşine vurma');
  const many = { ...t, behaviors: [...Array(6).keys()].map((k) => ({ ...bad, id: `b${k}`, title: `D${k}`, definition: '' })) };
  assert.equal(actionPlan(many).filter((x) => x.kind === 'bad').length, 6);
  const off = { ...t, behaviors: t.behaviors.map((c) => ({ ...c, logging: false })) };
  assert.ok(!actionPlan(off).some((x) => /kayıt da aynı biçimde/.test(x.action)));
  const w4 = actionPlan(buildTrend({ ...src(), weeks: 4 })).filter((x) => x.kind === 'few');
  assert.ok(w4.some((x) => /Bu rapor 4 haftalık/.test(x.basis))); assert.ok(!w4.some((x) => /aksadığını/.test(x.action) ));
});

test('CDC boş haftalarda takvim konumunu kullanır; süren eğilim değişim sayılmaz', () => {
  const c = cdc([10, 9, 8], [6, 5, 4, 3, 2], true, [0, 1, 2], [7, 8, 9, 10, 11]);
  assert.equal(c.beyond, 0); assert.equal(c.baseTrend, 'good');
  assert.deepEqual(cdc([8, 9, 8], [3, 3, 3, 3, 3], true), cdc([8, 9, 8], [3, 3, 3, 3, 3], true, [0, 1, 2], [3, 4, 5, 6, 7]));
});

test('"Bugün olmadı" işaretli davranış "kayıt yok" değildir; yedi olumsuz davranışın hepsi planda', () => {
  const r = src(), id = r.behaviors[1].id;
  const t = buildTrend({ ...r, weeks: 12, incidents: r.incidents.filter((i) => i.behavior_id !== id), noneDays: [{ day: '2026-12-01', behavior_id: id }, { day: '2026-12-02', behavior_id: id }] });
  assert.ok(t.emptyBehaviors.some((x) => /2 gün "Bugün olmadı" işaretli/.test(x)));
  const l = long(), bad = l.behaviors.find((c) => c.title === 'Kardeşine vurma');
  const p = actionPlan({ ...l, behaviors: [...Array(8).keys()].map((k) => ({ ...bad, id: `b${k}`, title: `D${k}` })) });
  assert.equal(p.length, PLAN_MAX); for (let k = 0; k < 8; k++) assert.ok(p.some((x) => x.topic.includes(`D${k}`)), `D${k}`);
});

test('gün görünümünün sayısal özeti yalnız raporun günlerini sayar', () => {
  const d = days(); for (const r of numberTables(d)[0].rows) assert.ok(Number(r[1].split(' / ')[1]) <= 14, r.join());
});

test('davranış yokken rutin karşılaştırması varsa "Karşılaştırma yok" yazmaz', () => {
  const h = buildTrendHtml(buildTrend({ ...src(), behaviors: [], weeks: 12 }), { ...opts, view: 'u' });
  assert.ok(!h.includes('Yok: kayıt kısa'));
});

test('grafik: dar genişlikte evre adları çakışmaz', () => {
  const t = long(), c = { ...t.behaviors.find((b) => b.phases.length === 1) };
  for (const W of [300, 320, 640]) for (const index of [2, 5, 9, 11]) {
    const s = behaviorChart({ ...c, phases: [{ ...c.phases[0], index }] }, t.weeks, 'u', W).shapes.filter((x) => x.t === 'text' && x.y === 25);
    if (s.length < 2) continue;
    const box = (x) => { const w = x.s.length * 5.9; return x.anchor === 'end' ? [x.x - w, x.x] : x.anchor === 'middle' ? [x.x - w / 2, x.x + w / 2] : [x.x, x.x + w]; };
    const [a, b] = s.map(box).sort((p, q) => p[0] - q[0]); assert.ok(a[1] <= b[0] + 1, `${W} ${index}`);
  }
});

test('yarılar arasında kayıtsız hafta varsa metin "kayıtlı hafta" der', () => {
  const r = src(), b = { ...r.behaviors[0], started_at: '2026-01-01T09:00:00Z' }, w = long().weeks, vals = [10, 10, null, 10, 10, 3, 3, null, 3, 3, null, null];
  const incidents = vals.flatMap((v, k) => (v ? [{ behavior_id: b.id, occurred_at: `${w[k].start}T15:00:00Z`, created_at: `${w[k].start}T15:00:00Z`, count: v, duration_min: null, strategy: null, response: null }] : []));
  const c = buildTrend({ ...r, weeks: 12, behaviors: [b], incidents, completions: [], events: [], abc: [], noneDays: [], phases: [] }).behaviors[0];
  assert.deepEqual(c.values, vals); assert.match(c.family, /son 4 kayıtlı haftada/); assert.match(c.evaluation[0], /son 4 kayıtlı haftada/);
});

test('haftalık süre grafiği: süresi yazılmamış olay "kayıt yok" sayılmaz', () => {
  const s = src(), id = buildTrend({ ...s, weeks: 12 }).behaviors.find((b) => b.main === 'duration').id;
  // yalnız bir haftanın süreleri eksik: baskının açıklaması iki olasılığı da yazar
  const wk = buildTrend({ ...s, weeks: 12 }).weeks[6], w = wk.start ?? wk;
  const day = (x) => new Date(Date.parse(x) + 180 * 60e3).toISOString().slice(0, 10), end = new Date(Date.parse(w) + 6 * 864e5).toISOString().slice(0, 10);
  const one = buildTrend({ ...s, weeks: 12, incidents: s.incidents.map((i) => (i.behavior_id === id && day(i.occurred_at) >= w && day(i.occurred_at) <= end ? { ...i, duration_min: null } : i)) });
  const k = one.behaviors.find((b) => b.id === id);
  assert.equal(k.values[6], null);
  assert.ok(behaviorChart(k, one.weeks, 'u').alt.includes('7. hafta kayıt yok ya da süre yazılmamış'));
  assert.ok(buildTrendHtml(one, { ...opts, view: 'u' }).includes('kayıt yok (süre grafiğinde: ya da süre yazılmamış)'));
});

// iPhone ve iPad baskısı `break-after: avoid`i uygulamaz: başlık, ilk içeriğiyle aynı bölünmez kutuda olmazsa sayfa dibinde yalnız kalır (27 Aralık 2026)
test('baskı: her bölüm başlığı ilk içeriğiyle aynı bölünmez kutuda', () => {
  for (const view of ['u', 'a']) {
    const h = buildTrendHtml(long(), { ...opts, view });
    assert.match(h, /\n\.keep,[^{]*\{break-inside:avoid/);
    const lone = [...h.matchAll(/(.{0,60})<h2>([^<]*)/gs)].filter((m) => !/(<div class="keep">|<section class="bol yorum">|<section class="ekler yeni">)$/.test(m[1])).map((m) => m[2]);
    assert.deepEqual(lone, []);
    assert.equal((h.match(/<div\b/g) ?? []).length, (h.match(/<\/div>/g) ?? []).length);
  }
});
