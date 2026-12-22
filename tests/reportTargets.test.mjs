// Sayısal hedefler (rapor.md §15): durum sırası, dizi kuralı, plan ve grafik bağı, aile içeriğine sızmama
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend } from '../src/lib/trendCore.ts';
import { sampleTrendInput, sampleTargets, SAMPLE_BEHAVIORS } from '../src/lib/trendSample.ts';
import { targetRows, targetRow, targetTopics, targetText, parseTarget, statusText, reviewText } from '../src/lib/reportTargets.ts';
import { actionPlan } from '../src/lib/reportPlan.ts';
import { behaviorChart } from '../src/lib/trendCharts.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';
import { trendContent } from '../src/lib/trendShare.ts';

const TODAY = '2026-12-22';
const src = (targets) => ({ ...sampleTrendInput(TODAY, 'Deniz', { phase2: true }), targets });
const trend = (targets) => buildTrend({ ...src(targets), today: TODAY, weeks: 12, child: 'Deniz' });
const goal = (over = {}) => ({ id: 'g', behavior_id: SAMPLE_BEHAVIORS.screen, routine_id: null, measure: 'frequency', bound: 'max', value: 3, streak_weeks: 3, review_on: '2027-01-31', ...over });
const base = trend([]);
const card = base.behaviors.find((c) => c.id === SAMPLE_BEHAVIORS.screen);
// Denetimli rapor: aynı davranışın haftalık değerleri elle verilir
const fake = (values, over = {}, extra = {}) => {
  const c = { ...card, values, hollow: values.map(() => false), result: 'good', compared: { a: [8, 8, 8], b: [4, 4, 4] }, ...extra };
  const t = { ...base, behaviors: [c], routines: null };
  return targetRow(t, targetTopics(t)[0], goal({ measure: c.main, ...over }));
};

test('hedef yoksa ya da tablo yoksa ek ve çizgi yok; rapor aynı', () => {
  const none = trend(null);
  assert.deepEqual(targetRows(none), []);
  const o = { view: 'u', child: 'Deniz', age: '7 yaş', clinician: 'Dr.', prepared: TODAY };
  assert.equal(buildTrendHtml(none, o), buildTrendHtml(base, o));
  assert.ok(!buildTrendHtml(none, o).includes('Sayısal hedefler'));
});

test('örnek: başlangıç ve son dönem raporun karşılaştırdığı değerler', () => {
  const t = trend(sampleTargets(TODAY)), rows = targetRows(t);
  assert.equal(rows.length, 3);
  const r = rows.find((x) => x.topic.kind === 'routine'), c = t.routines.compare.find((x) => x.id === 'sample-r-morning');
  assert.equal(r.now, `%${Math.round(c.b)}`);
  for (const x of rows) assert.ok(!['stale', 'few'].includes(x.status), x.topic.title);
});

test('durum sırası', () => {
  assert.equal(fake([8, 8, 8, 5, 3, 3, 2]).status, 'reached');
  assert.equal(fake([8, 8, 8, 5, 4, 3, 3], {}, { compared: { a: [8], b: [3, 3] } }).status, 'level');
  assert.equal(fake([8, 8, 8, 5, 4, 4, 3]).status, 'closer');
  assert.equal(statusText(fake([8, 8, 8, 5, 4, 4, 3])), 'Yaklaşıyor · 1 / 3 hafta');
  assert.equal(fake([2, 2, 5, 5], {}, { result: 'bad' }).status, 'away');
  assert.equal(fake([5, 5, 5, 5], {}, { result: 'same' }).status, 'same');
  assert.equal(fake([1, 1, 1], {}, { result: 'few', compared: null }).status, 'few');
  assert.equal(fake([1, 1, 1], {}, { result: 'few', compared: null }).start, 'Az veri');
});

test('kayıtsız ve eksik kayıtlı hafta hedefe ulaşmış sayılmaz', () => {
  assert.equal(fake([8, 3, 3, null]).run, 0);
  assert.equal(fake([8, 3, null, 3, 3]).run, 2);
  assert.equal(fake([8, 3, 3, 3], {}, { hollow: [false, false, true, false] }).run, 1);
  assert.notEqual(fake([null, null, null]).status, 'reached');
});

test('ölçüm ya da yön değişince eski hedef kullanılmaz', () => {
  assert.equal(fake([1, 1, 1], { measure: 'duration' }, { main: 'frequency' }).status, 'stale');
  const t = trend([goal({ bound: 'min' })]);
  assert.equal(targetRows(t)[0].status, 'stale');
  assert.equal(t.behaviors.find((c) => c.id === SAMPLE_BEHAVIORS.screen).target, null);
});

test('artırılacak davranışta en az; yüzde yazılan değerle karşılaştırılır', () => {
  const r = fake([1, 4, 5, 5], { bound: 'min', value: 4 }, { downGood: false });
  assert.equal(r.status, 'reached');
  assert.equal(targetText(goal({ measure: 'rate', bound: 'min', value: 80, streak_weeks: 1 })), 'En az %80, 1 hafta');
  assert.equal(targetText(goal()), 'En çok 3 olay, art arda 3 hafta');
});

test('günü geçmiş hedef', () => {
  const r = fake([8, 8, 4, 4], { review_on: '2026-12-01' });
  assert.ok(reviewText(r).endsWith('günü geçti'));
  assert.ok(!reviewText(fake([3, 3, 3], { review_on: '2026-12-01' })).includes('geçti'));
});

test('plan: hedefin günü ve cümlesi; günü geçmişse planın kendi günü', () => {
  const id = SAMPLE_BEHAVIORS.screen, main = card.main, plain = actionPlan(base).find((p) => p.ref === id);
  assert.ok(plain, 'örnekte bu davranışın plan satırı var');
  const g = goal({ measure: main, review_on: '2027-01-31' });
  const p = actionPlan(trend([g])).find((x) => x.ref === id);
  assert.equal(p.on, '2027-01-31');
  assert.ok(p.check.startsWith('Hedef: en çok 3') && p.check.endsWith(plain.check));
  const late = actionPlan(trend([{ ...g, review_on: '2026-12-01' }])).find((x) => x.ref === id);
  assert.equal(late.on, plain.on);
  assert.ok(late.check.startsWith('Hedef: '));
});

test('grafik: uzmanda çizgi, ailede yok; aile içeriği ve baskısı değişmez', () => {
  const t = trend(sampleTargets(TODAY).map((g) => (g.behavior_id ? { ...g, measure: base.behaviors.find((c) => c.id === g.behavior_id).main } : g)));
  const c = t.behaviors.find((x) => x.id === SAMPLE_BEHAVIORS.screen);
  const has = (v) => behaviorChart(c, t.weeks, v).shapes.some((s) => s.t === 'text' && s.s.startsWith('Hedef '));
  assert.equal(has('u'), true);
  assert.equal(has('a'), false);
  assert.deepEqual(trendContent(t, { child: 'Deniz', v2: true }), trendContent(base, { child: 'Deniz', v2: true }));
  const o = { view: 'a', child: 'Deniz', age: '7 yaş', clinician: 'Dr.', prepared: TODAY };
  assert.equal(buildTrendHtml(t, o), buildTrendHtml(base, o));
  assert.ok(buildTrendHtml(t, { ...o, view: 'u' }).includes('<h2>Sayısal hedefler</h2>'));
});

test('form değeri', () => {
  assert.equal(parseTarget('2,5', 'duration'), 2.5);
  assert.equal(parseTarget('0', 'frequency'), 0);
  assert.equal(parseTarget('101', 'rate'), null);
  for (const x of ['', '-1', '1,25', 'üç', '1000']) assert.equal(parseTarget(x, 'frequency'), null);
});
