// Hedef davranış kartı hapı (src/lib/behaviorPill.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/metrics.ts';
import { behaviorPill as pill } from '../src/lib/behaviorPill.ts';
import { behaviorStrip } from '../src/lib/behaviorStrip.ts';
import { countP } from '../src/lib/periodCompare.ts';

const TODAY = '2026-12-12';
const I = (back, response = null, strategy = '') => ({ occurred_at: `${addDays(TODAY, -back)}T18:00:00+03:00`, response, strategy });
// Ekranla aynı yol: hap sayıları şeritten alır
const behaviorPill = (inc, today, downGood, { main = 'abc', start = '2026-10-01', logging = true } = {}) =>
  pill(inc, today, behaviorStrip(main, inc.map((i) => ({ day: i.occurred_at.slice(0, 10), count: i.count ?? null, duration_min: i.duration_min ?? null })), new Set(), start, today, downGood), logging);

test('olay yok', () => {
  const p = behaviorPill([], TODAY, true);
  assert.equal(p.tier, 'Kayıt yok');
  assert.equal(p.line, 'Son 14 gün: 0 olay (önceki 14 gün 0)');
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
  assert.equal(p.line, "Son 14 gün: 8 olay (önceki 14 gün 13) · olumlu tepki 8 olayın üçünde");
  assert.ok(p.evaluation[0].endsWith('Fark rastlantıyla açıklanabilecek kadar küçük.'));
  assert.match(p.evaluation.join(' '), /"Zamanlayıcı" uygulandığında/);
  assert.match(p.advice[0], /"Zamanlayıcı" stratejisini aileyle gözden geçirin/);
});

test('artırılacak davranışta azalma kırmızı; kısa veride renk yok', () => {
  const inc = [...[1, 2, 3].map((d) => I(d)), ...Array.from({ length: 12 }, (_, k) => I(15 + k))];
  assert.equal(behaviorPill(inc, TODAY, false).tone, 'bad');
  // 3'e 6: %50 fark ama p ≈ ,25 → renk yok
  assert.equal(behaviorPill([...[1, 2, 3].map((d) => I(d)), ...[15, 16, 17, 18, 19, 20].map((d) => I(d))], TODAY, false).tone, 'neutral');
  assert.equal(behaviorPill([I(1), I(2)], TODAY, true).tone, 'neutral');
  assert.equal(behaviorPill([I(1), I(2)], TODAY, true).tier, 'İlk izlenim');
});

test('iki dönemin sayı farkı: koşullu binom testi, iki yönlü', () => {
  assert.ok(Math.abs(countP(3, 15) - 2 * 988 / 262144) < 1e-12);
  assert.equal(countP(3, 15), countP(15, 3));
  assert.ok(countP(8, 13) > 0.35 && countP(8, 13) < 0.4);
  assert.equal(countP(0, 0), 1);
  assert.equal(countP(5, 5), 1);
});

test('metin nedeni doğru söyler: rastlantı ile küçük fark ayrı', () => {
  const many = (n, back) => Array.from({ length: n }, () => I(back));
  // 500 → 400: binom testinde anlamlı ama %30 eşiğinin altında; "rastlantı" denmez
  const small = behaviorPill([...many(400, 3), ...many(500, 20)], TODAY, true);
  assert.equal(small.tone, 'neutral');
  assert.match(small.evaluation[0], /belirgin değişim sayılacak kadar büyük değil\.$/);
  // süre: sınama yok, "rastlantı" denmez
  const D = (back, m) => ({ ...I(back), duration_min: m });
  const dk = behaviorPill([D(1, 12), D(2, 12), D(3, 12), D(15, 10), D(16, 10), D(17, 10)], TODAY, true, { main: 'duration' });
  assert.equal(dk.tone, 'neutral');
  assert.doesNotMatch(dk.evaluation[0], /rastlantı/);
});

test('sıklıkta yazılan sayılar toplanır, bugün sayılmaz', () => {
  const p = behaviorPill([{ ...I(5), count: 8 }, { ...I(0), count: 2 }], TODAY, true, { main: 'frequency' });
  assert.equal(p.line, 'Son 14 gün: 8 olay (önceki 14 gün 0)');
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
