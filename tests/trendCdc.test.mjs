// Muhafazakâr çift ölçüt (CDC; Fisher, Kelley ve Lomas 2003) ve Bulgu / Öneri'ye etkisi (src/lib/trendCore.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cdc, binomNeed, buildTrend } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';

test('binom ölçütü: tek yönlü p < ,05 için gereken hafta (Fisher ve ark. tablosuyla aynı)', () => {
  assert.deepEqual([5, 6, 7, 8, 9, 10, 12, 15, 20].map((n) => binomNeed(n)), [5, 6, 7, 7, 8, 9, 10, 12, 15]);
  assert.ok(binomNeed(4) > 4, '4 hafta ile ölçüt karşılanamaz');
});

test('yatay başlangıç, belirgin düşüş → sistematik', () => {
  const c = cdc([8, 9, 8, 9, 8], [4, 3, 4, 3, 3], true);
  assert.equal(c.met, true);
  assert.equal(c.beyond, 5);
  assert.equal(c.baseTrend, 'flat');
});

test('başlangıçta zaten düşüş varsa sürmesi sistematik sayılmaz', () => {
  const c = cdc([10, 9, 8, 7, 6], [5, 5, 4, 4, 3], true);
  assert.equal(c.baseTrend, 'good');
  assert.equal(c.met, false);
});

test('artırılacak davranış: yön tersine çalışır', () => {
  assert.equal(cdc([1, 2, 1, 2, 1], [5, 6, 5, 6, 6], false).met, true);
  assert.equal(cdc([1, 2, 1, 2, 1], [5, 6, 5, 6, 6], true).met, false);
});

test('az veri: önceki dönem 3 haftadan kısaysa hesap yok', () => {
  assert.equal(cdc([5, 6], [1, 1, 1, 1, 1], true), null);
});

test('rapor: olumlu ama kesin değilse Bulgu çekinceli, Öneri izlemeyle; olumsuz bulgu çekincesiz', () => {
  const t = buildTrend({ ...sampleTrendInput('2026-12-13', 'Deniz'), weeks: 12 });
  const good = t.behaviors.find((c) => c.title === 'Ekranı kapatırken ağlama');
  assert.equal(good.result, 'good');
  assert.equal(good.evidence, 'tentative');
  assert.ok(good.evaluation.some((x) => /henüz kesin değil/.test(x)));
  assert.match(good.advice[0], /2–3 hafta sonra yeniden karşılaştırın/);
  assert.ok(good.details.some((d) => d.lines.some((l) => /Değişim ölçütü \(çift ölçüt, CDC\)/.test(l))));
  const bad = t.behaviors.find((c) => c.title === 'Kardeşine vurma');
  assert.equal(bad.result, 'bad');
  assert.ok(!bad.evaluation.some((x) => /henüz kesin değil/.test(x)));
});

test('rapor: uzun dönemde ölçüt karşılanınca çekince yok', () => {
  const t = buildTrend({ ...sampleTrendInput('2026-12-13', 'Deniz'), weeks: 16 });
  const c = t.behaviors.find((x) => x.title === 'Ekranı kapatırken ağlama');
  assert.equal(c.evidence, 'systematic');
  assert.ok(!c.evaluation.some((x) => /henüz kesin değil/.test(x)));
});
