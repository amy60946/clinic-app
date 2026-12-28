// İki dönem karşılaştırması: tek kural (src/lib/periodCompare.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countP, comparePeriods } from '../src/lib/periodCompare.ts';
import { behaviorStrip } from '../src/lib/behaviorStrip.ts';
import { addDays } from '../src/lib/metrics.ts';

test('binom: yüzlerce olayda taşmaz', () => {
  for (const [a, b] of [[800, 400], [1500, 1200], [5000, 1], [20000, 20000]]) {
    const p = countP(a, b);
    assert.ok(Number.isFinite(p) && p >= 0 && p <= 1, `${a} ↔ ${b}: ${p}`);
  }
  assert.ok(countP(800, 400) < 1e-20);
  assert.equal(comparePeriods('n', 400, 800, 400, 800, true).tone, 'good');
});

test('eşikler: %29,99 belirgin değil, %30 belirgin; iki dönemde de en az 3 olay', () => {
  assert.equal(comparePeriods('dk', 7, 10, 3, 3, true).tone, 'good');            // tam %30, ondalık hata yok
  assert.equal(comparePeriods('dk', 7.001, 10, 3, 3, true).tone, 'neutral');
  assert.equal(comparePeriods('dk', 0.7, 1, 3, 3, true).tone, 'good');
  assert.equal(comparePeriods('dk', 2, 10, 2, 3, true).tone, null);
  assert.equal(comparePeriods('n', 40, 2, 40, 2, true).tone, null);
  assert.equal(comparePeriods('n', 0, 0, 0, 0, true).tone, null);
});

test('rastlantı: 3 → 10 tek yönde sınırda, iki yönde yön yazılmaz', () => {
  const r = comparePeriods('n', 10, 3, 10, 3, true);
  assert.deepEqual(r, { tone: 'neutral', dir: 'same', chance: true });
});

test('şerit: karar yuvarlanmamış ortalamayla, ekrandaki değer yuvarlanmış', () => {
  const T = '2026-12-28';
  const D = (back, m) => ({ day: addDays(T, -back), count: null, duration_min: m });
  // 6,96 ↔ 10 = %30,4 (yuvarlanınca 7 ↔ 10 tam eşik); 7,04 ↔ 10 = %29,6 (yuvarlanınca 7 ↔ 10 yanlışlıkla eşikte)
  const strip = (a) => behaviorStrip('duration', [...a.map((m, k) => D(k + 1, m)), D(15, 10), D(16, 10), D(17, 10)], new Set(), '2026-10-01', T, true);
  assert.equal(strip([7.04, 7.04, 7.04]).tone, 'neutral');
  assert.equal(strip([6.96, 6.96, 6.96]).tone, 'good');
  assert.equal(strip([7.04, 7.04, 7.04]).last, 7);
});
