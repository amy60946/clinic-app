// Konu kartı (src/lib/topics.ts; kullanıcı kararı 7 Aralık 2026): hedef davranış ve rutin aynı kapalı kartla. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { routineBoard } from '../src/lib/routineCards.ts';
import { buildPrep } from '../src/lib/prepCore.ts';
import { trendTopics, sparkValues, hasLine, pinnedTopic, neighbor } from '../src/lib/topics.ts';
import { stripValue, stripUnit, stripAlt } from '../src/lib/behaviorStrip.ts';

const TODAY = '2026-12-02';
const input = sampleTrendInput(TODAY);
const trend = buildTrend(input);
const board = routineBoard(input.tasks, input.completions, trend, TODAY);
const topics = trendTopics(trend, board);

test('örnek aile: hedef davranışlar önce, rutinler sonra; sayılar rapor ve Ev Rutinleri ile aynı', () => {
  assert.equal(topics.behaviors.length, trend.behaviors.length);
  assert.deepEqual(topics.routines.map((t) => t.title), board.cards.map((c) => c.title));
  assert.deepEqual(topics.all.map((t) => t.id), [...trend.behaviors.map((c) => `b:${c.id}`), ...board.cards.map((c) => `r:${c.id}`)]);
  topics.behaviors.forEach((t, i) => {
    const c = trend.behaviors[i];
    assert.equal(t.title, c.title);
    // HD1 (15 Aralık 2026): değer, birim ve etiket son 14 günün şeridinden (kart, pencere, Davranış menüsü ve hap aynı kaynak)
    assert.equal(t.strip, c.strip);
    assert.equal(t.value, stripValue(c.strip));
    assert.equal(t.valueNote, stripUnit(c.strip));
    assert.equal(t.tag?.text ?? null, c.strip.tag);
    assert.equal(t.good, c.strip.tone === 'good' ? true : c.strip.tone === 'bad' ? false : null);
    assert.equal(t.label, stripAlt(`${c.title}, ${t.sub}`, c.strip));
    assert.match(t.sub, /(Sıklık|ABC|Süre).* · (azaltılacak|artırılacak)$/);
    const pair = c.r2 ? [c.r2.m0, c.r2.m1] : c.medians;
    assert.equal(t.change === null, !pair);
    if (t.change) assert.match(t.change, / → /);
  });
  topics.routines.forEach((t, i) => {
    const card = board.cards[i];
    assert.equal(t.value, card.week === null ? '–' : `%${card.week}`);
    assert.equal(t.sub, card.sub);
    assert.equal(t.change, card.first !== null && card.last !== null ? `%${card.first} → %${card.last}` : null);
    assert.deepEqual(t.series, card.rates);
    const cmp = trend.routines.compare.find((x) => x.id === card.id);
    assert.equal(t.tag, cmp.tag);
  });
  for (const t of topics.all) assert.ok(!/undefined|NaN|null/.test(`${t.label} ${t.value} ${t.sub} ${t.change ?? ''}`), t.label);
});

test('rutinin kendi Bulgu ve Öneri cümleleri bölümün toplamını verir', () => {
  const R = trend.routines;
  assert.deepEqual(R.compare.flatMap((c) => c.evaluation), R.evaluation);
  assert.deepEqual(R.compare.flatMap((c) => c.advice), R.advice);
  assert.ok(R.compare.every((c) => typeof c.id === 'string'));
});

test('küçük çizgi: oran olduğu gibi, sayı en büyüğe göre; tek hafta çizgi sayılmaz', () => {
  assert.deepEqual(sparkValues({ series: [10, null, 49.6], scale: 'pct' }), [10, null, 50]);
  assert.deepEqual(sparkValues({ series: [2, 4, null, 0], scale: 'max' }), [50, 100, null, 0]);
  assert.deepEqual(sparkValues({ series: [0, 0], scale: 'max' }), [0, 0]);
  assert.equal(hasLine({ series: [null, 3, null] }), false);
  assert.equal(hasLine({ series: [1, null, 3] }), false);
  assert.equal(hasLine({ series: [1, null, 3, 2] }), true);
});

test('iğne ve komşu konu', () => {
  const [a, b] = topics.all;
  assert.equal(pinnedTopic(topics.all, a.id), a);
  assert.equal(pinnedTopic(topics.all, 'b:yok'), null);
  assert.equal(pinnedTopic(topics.all, null), null);
  assert.equal(neighbor(topics.all, a.id, 1), b);
  assert.equal(neighbor(topics.all, a.id, -1), null);
  assert.equal(neighbor(topics.all, topics.all[topics.all.length - 1].id, 1), null);
});

test('Hazırlık › Bak: hedef davranış ve rutin satırları konu kimliği taşır, adım satırı taşımaz', () => {
  const prep = buildPrep(input, { now: `${TODAY}T09:00:00Z`, session: null, lastNote: null, pendingSuggestions: [], pendingRequest: false, lastReport: null }, trend);
  const ids = new Set(topics.all.map((t) => t.id));
  const refs = prep.look.filter((l) => l.ref);
  assert.ok(refs.length > 0);
  for (const l of refs) assert.ok(ids.has(l.ref), `${l.name}: ${l.ref}`);
});
