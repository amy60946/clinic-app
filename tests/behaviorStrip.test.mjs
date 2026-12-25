import test from 'node:test';
import assert from 'node:assert/strict';
import { behaviorStrip, stripValue, stripUnit, stripCaption, stripAlt, stripDayText } from '../src/lib/behaviorStrip.ts';
import { behaviorPill } from '../src/lib/behaviorPill.ts';
import { addDays } from '../src/lib/metrics.ts';

const today = '2026-12-15';
const d = (k) => addDays(today, -k);
const inc = (k, count = 1, duration_min = null) => ({ day: d(k), count, duration_min });

test('HD1: tamamlanmış son 14 gün ↔ önceki 14 gün; bugün sayılmaz; sıklıkta sayı toplamı', () => {
  const incs = [inc(0, 4), inc(1, 2), inc(14, 1), inc(15, 3), inc(20, 2), inc(28, 5), inc(29, 9)];
  const action = new Set([d(2), d(3)]);
  const s = behaviorStrip('frequency', incs, action, d(60), today, true);
  assert.equal(s.days.length, 15); assert.equal(s.days.at(-1).date, today);
  assert.equal(s.last, 3);             // 1 + 14 gün önce (bugünkü 4 sayılmaz)
  assert.equal(s.prev, 10);            // 15, 20, 28 gün önce: 3 + 2 + 5 (29 gün önce dışarıda)
  assert.equal(s.hasPrev, true);
  assert.equal(s.days.find((x) => x.date === d(2)).v, 0);     // işlem var, olay yok
  assert.equal(s.days.find((x) => x.date === d(5)).v, null);  // kayıt yok
  assert.equal(s.recorded, 4); assert.equal(s.missing, 10);
  assert.equal(stripValue(s), '3'); assert.equal(stripUnit(s), 'olay · 14 gün');
  assert.match(stripCaption(s), /önceki 14 gün 10 → son 14 gün 3 · 10 gün kayıt yok/);
  assert.equal(s.tone, 'neutral'); assert.equal(s.tag, 'Belirgin değişim yok');   // %70 fark ama 3 ↔ 10 rastlantıyla açıklanabilir
  assert.match(stripAlt('Vurma', s), /bugün, sayılmaz/);
  const es = behaviorStrip('frequency', [inc(1, 5), inc(4, 1), inc(6, 1), inc(15, 5), inc(18, 1), inc(20, 1)], action, d(60), today, true);
  assert.equal(es.last, es.prev); assert.equal(es.tag, 'Değişmedi');   // sayılar eşit
});

test('HD1: karşılaştırma yalnız izleme iki dönemi kapsıyorsa; az veride etiket yok', () => {
  const s = behaviorStrip('abc', [inc(2), inc(4), inc(6), inc(9)], new Set(), d(10), today, true);
  assert.equal(s.hasPrev, false); assert.equal(s.prev, null); assert.equal(s.tag, null);
  assert.equal(s.span, 10); assert.equal(stripCaption(s), '10 günde 4 olay · 6 gün kayıt yok');
  assert.equal(s.weekly, false);
  const t = behaviorStrip('abc', [inc(2), inc(4), inc(16), inc(18), inc(20)], new Set(), d(40), today, true);
  assert.equal(t.tag, null);           // son 14 günde 2 olay (< 3)
  assert.equal(t.weekly, true);
});

test('HD1: süre türünde olay başına ortalama dakika; artırılacak davranışta yön tersine', () => {
  const incs = [inc(2, 1, 10), inc(5, 1, 14), inc(9, 1, 12), inc(12, 1, null), inc(16, 1, 20), inc(19, 1, 24), inc(22, 1, 22)];
  const s = behaviorStrip('duration', incs, new Set(), d(50), today, true);
  assert.equal(s.kind, 'dk'); assert.equal(s.last, 12); assert.equal(s.prev, 22); assert.equal(s.lastEvents, 4); assert.equal(s.lastTimed, 3);
  assert.match(stripCaption(s), /\(4 olay, 3 tanesinde süre\)/);
  // süresi yazılmamış olayın günü "kayıt yok" sayılmaz: 14 günün 4'ünde kayıt var, 10'u boş
  assert.equal(s.missing, 10); assert.match(stripCaption(s), / · 10 gün kayıt yok$/);
  assert.match(stripAlt('Yatma', s), /3 Aralık Perşembe: olay var, süre yazılmamış/);
  assert.match(stripAlt('Yatma', s), /4 Aralık Cuma: kayıt yok/);
  assert.equal(stripValue(s), '12 dk'); assert.equal(s.tag, 'Olumlu · kısalıyor');
  const u = behaviorStrip('abc', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 18, 20].map((k) => inc(k)), new Set(), d(40), today, false);
  assert.equal(u.tag, 'Olumlu · artıyor');
});

test('HD1: Davranış menüsünün özeti kartla aynı sayıyı söyler', () => {
  const raw = [[1, 2], [3, 1], [15, 1], [17, 1], [19, 1], [0, 3]];
  const s = behaviorStrip('frequency', raw.map(([k, c]) => inc(k, c)), new Set(), d(60), today, true);
  const p = behaviorPill(raw.map(([k]) => ({ occurred_at: `${d(k)}T12:00:00Z`, response: 4, strategy: 'Ayırma' })), today, true, true, s);
  assert.match(p.line, /^Son 14 gün: 3 olay \(önceki 14 gün 3\)/);
  assert.match(p.evaluation[0], /Son 14 günde 3 olay; önceki 14 günde 3\./);
});

test('HD1: uzun süredir izlenen davranışta "birkaç hafta daha kayıt gerekiyor" denmez', () => {
  const raw = [[2, 1], [20, 1]];
  const run = (start) => { const s = behaviorStrip('frequency', raw.map(([k, c]) => inc(k, c)), new Set(), d(start), today, true);
    return behaviorPill(raw.map(([k]) => ({ occurred_at: `${d(k)}T12:00:00Z`, response: 4, strategy: '' })), today, true, true, s).advice.join(' '); };
  assert.match(run(77), /Son 4 haftada karşılaştırmaya yetecek kadar olay yok; uzun dönem için rapora bakın\./);
  assert.match(run(21), /birkaç hafta daha kayıt gerekiyor/);
});

test('sıklıkta gün, "kaç kez" toplamını ve kaç kayıttan geldiğini ayrı söyler', () => {
  const s = behaviorStrip('frequency', [inc(4, 6), inc(2, 1), inc(2, 2)], new Set(), d(60), today, true);
  const day = (k) => s.days.find((x) => x.date === d(k));
  assert.deepEqual([day(4).v, day(4).rec, day(2).v, day(2).rec], [6, 1, 3, 2]);
  assert.match(stripDayText(s, day(4)), /6 kez \(ebeveynin 1 kaydında\)/);
  const a = behaviorStrip('abc', [inc(4), inc(4)], new Set(), d(60), today, true);
  assert.match(stripDayText(a, a.days.find((x) => x.date === d(4))), /2 olay/);
});
