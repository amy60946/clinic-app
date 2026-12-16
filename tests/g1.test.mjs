import test from 'node:test';
import assert from 'node:assert/strict';
import { approvedText, countText, dayCells, markCells, routineHead, weekCells } from '../src/lib/g1.ts';

// G1 hücreleri ve metinleri (kullanıcı kararı 15 Aralık 2026). 15 Aralık 2026 Salı.
const T = '2026-12-15';

test('gün hücreleri: pay, plansız, bugün, pazartesi boşluğu', () => {
  const c = dayCells([
    { date: '2026-12-12', a: 1, p: 4 }, { date: '2026-12-13', a: 0, p: 4 }, { date: '2026-12-14', a: 0, p: 0 }, { date: T, a: 1, p: 2 },
  ], T);
  assert.equal(c[0].v, 0.25);
  assert.equal(c[0].tip, '12 Ara Cmt · 1 / 4 adım');
  assert.equal(c[0].label, '12 Aralık Cumartesi, 4 adımdan biri onaylandı');
  assert.equal(c[0].weekend, true);
  assert.equal(c[1].v, 0);
  assert.equal(c[2].v, null);
  assert.equal(c[2].gap, true);                      // pazartesi
  assert.equal(c[2].label, '14 Aralık Pazartesi, planlı değil');
  assert.equal(c[3].today, true);
  assert.match(c[3].tip, /bugün, sayılmaz/);
  assert.equal(c[0].gap, false);
});

test('adım işaretleri ikili; hafta hücreleri ve "bu hafta"', () => {
  const m = markCells(['ok', 'miss', 'off', 'ok'], ['2026-12-12', '2026-12-13', '2026-12-14', T], T);
  assert.deepEqual(m.map((x) => x.v), [1, 0, null, null]);
  assert.equal(m[1].tip, '13 Ara Paz · onay yok');
  const w = weekCells([{ start: '2026-11-30', a: 5, p: 7 }, { start: '2026-12-07', a: 0, p: 0 }], { a: 1, p: 4, days: 1 });
  assert.equal(w[0].tip, 'Hafta 30 Kas · 5 / 7 adım');
  assert.equal(w[1].v, null);
  assert.equal(w[2].thisWeek, true);
  assert.equal(w[2].gap, true);
  assert.equal(weekCells([{ start: '2026-12-07', a: 7, p: 7 }], null, 'gün')[0].label, '7 Aralık haftası, 7 günün hepsi onaylandı');
});

test('sayı biçimi ve kapalı kartın sayısı', () => {
  assert.equal(countText(6, 7, 'pct'), '%86');
  assert.equal(countText(6, 7, 'frac'), '6 / 7');
  assert.equal(countText(null, null, 'pct'), '–');
  assert.equal(countText(0, 0, 'frac'), '–');
  assert.equal(approvedText(0, 3), '3 adımdan hiçbiri onaylanmadı');
  assert.equal(approvedText(15, 27), "27 adımdan 15'i onaylandı");
  const big = routineHead({ week: 56, weekApproved: 15, weekPlanned: 27, nextPlanned: null }, T);
  assert.deepEqual([big.big, big.note], ['%56', '15 / 27 adım · son 7 gün']);
  const few = routineHead({ week: 100, weekApproved: 1, weekPlanned: 1, nextPlanned: null }, T);
  assert.deepEqual([few.big, few.note], ['1 / 1', 'adım · son 7 gün']);
  const none = routineHead({ week: null, weekApproved: 0, weekPlanned: 0, nextPlanned: '2026-12-19' }, T);
  assert.deepEqual([none.big, none.next], [null, 'İlk planlı gün: Cmt 19 Ara']);
  assert.equal(routineHead({ week: null, weekApproved: 0, weekPlanned: 0, nextPlanned: T }, T).next, 'İlk planlı gün: bugün');
});
