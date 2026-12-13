// Hedef davranış kartı hapı (src/lib/behaviorPill.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/metrics.ts';
import { behaviorPill } from '../src/lib/behaviorPill.ts';

const TODAY = '2026-12-12';
const I = (back, response = null, strategy = '') => ({ occurred_at: `${addDays(TODAY, -back)}T18:00:00+03:00`, response, strategy });

test('olay yok', () => {
  const p = behaviorPill([], TODAY, true);
  assert.equal(p.tier, 'Kayıt yok');
  assert.equal(p.line, 'Son 2 hafta: 0 olay');
  assert.equal(p.advice.length, 1);
});

test('azalan davranış: iki dönem, tepki ve strateji', () => {
  const inc = [
    ...[1, 2, 3, 5].map((d, k) => I(d, k < 3 ? 5 : 2, 'Zamanlayıcı')),
    ...[6, 8, 9, 10].map((d) => I(d, 2, 'Uyarı')),
    ...Array.from({ length: 13 }, (_, k) => I(15 + k)),
  ];
  const p = behaviorPill(inc, TODAY, true);
  assert.equal(p.tier, 'Erken sinyal');
  // 8'e 13 fark %30'un üstünde ama iki Poisson oranının kesin testinde p ≈ ,19: rastlantı dışı sayılmaz, renk yok (13 Aralık 2026)
  assert.equal(p.tone, 'neutral');
  assert.equal(p.line, "Son 2 hafta: 8 olay (önceki 2 hafta 13) · olumlu tepki 8 olayın üçünde");
  assert.ok(p.evaluation[0].endsWith('Fark rastlantıyla açıklanabilecek kadar küçük.'));
  assert.match(p.evaluation.join(' '), /"Zamanlayıcı" uygulandığında/);
  assert.match(p.advice[0], /"Zamanlayıcı" stratejisini sürdürmeyi/);
});

test('artırılacak davranışta azalma kırmızı; kısa veride renk yok', () => {
  const inc = [...[1, 2, 3].map((d) => I(d)), ...Array.from({ length: 12 }, (_, k) => I(15 + k))];
  assert.equal(behaviorPill(inc, TODAY, false).tone, 'bad');
  // 3'e 6: %50 fark ama p ≈ ,25 → renk yok
  assert.equal(behaviorPill([...[1, 2, 3].map((d) => I(d)), ...[15, 16, 17, 18, 19, 20].map((d) => I(d))], TODAY, false).tone, 'neutral');
  assert.equal(behaviorPill([I(1), I(2)], TODAY, true).tone, 'neutral');
  assert.equal(behaviorPill([I(1), I(2)], TODAY, true).tier, 'İlk izlenim');
});

test('iki dönemin sayı farkı: koşullu binom testi', async () => {
  const { countShift } = await import('../src/lib/behaviorPill.ts');
  assert.ok(Math.abs(countShift(3, 15) - 988 / 262144) < 1e-12);
  assert.ok(countShift(8, 13) > 0.15 && countShift(8, 13) < 0.2);
  assert.equal(countShift(0, 0), 1);
  assert.equal(countShift(5, 5) > 0.5, true);
});

test('azalan davranış: belirgin düşüş yeşil', () => {
  const inc = [...[1, 2, 3].map((d) => I(d)), ...Array.from({ length: 15 }, (_, k) => I(15 + (k % 13)))];
  assert.equal(behaviorPill(inc, TODAY, true).tone, 'good');
});

test('NAP: tam ayrışma 100, değişim yok 50, eşitlik yarım', async () => {
  const { nap } = await import('../src/lib/trendCore.ts');
  assert.equal(nap([5, 6, 7], [1, 2], true), 100);
  assert.equal(nap([5, 6, 7], [1, 2], false), 0);
  assert.equal(nap([3, 3], [3, 3], true), 50);
  assert.equal(nap([], [1], true), null);
});
