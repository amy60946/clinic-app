// Rapor hesabı, ikinci inceleme turu (28 Aralık 2026): her düzeltmenin tekrarını yakalayan örnekler. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDayView, buildTrend, rateDir } from '../src/lib/trendCore.ts';
import { actionPlan } from '../src/lib/reportPlan.ts';
import { dailyAlt } from '../src/lib/daily.ts';
import { addDays, isoDow } from '../src/lib/metrics.ts';

const range = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const B = (o = {}) => ({ id: 'b1', title: 'Vurma', strategies: [], parent_logging: true, log_types: ['abc'], started_at: '2026-09-01T09:00:00Z', archived: false, created_at: '2026-09-01T09:00:00Z', ...o });
const I = (d, o = {}) => ({ behavior_id: 'b1', occurred_at: `${d}T15:00:00Z`, count: null, duration_min: null, strategy: null, response: null, created_at: `${d}T15:10:00Z`, ...o });
const T = (id, start, o = {}) => ({ id, title: id, emoji: '', skill: '', start_date: start, end_date: null, recurring: true, repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, routine_id: 'r1', routine_title: 'Akşam rutini', ...o });
const ok = (task_id, date) => ({ id: `${task_id}${date}`, task_id, date, status: 'approved', reviewed_at: `${date}T18:00:00Z` });
const input = (o) => ({ today: '2026-12-28', weeks: 12, child: 'Deniz', behaviors: [], incidents: [], abc: [], tasks: [], completions: [], events: null, sessions: [], ...o });
// haftalık değerlerden olaylar: pencerenin k. haftasında n olay
const weekly = (xs, end = '2026-12-27', make = I) => xs.flatMap((n, k) => { const mon = addDays(end, -7 * (xs.length - k) + 1); return Array.from({ length: n }, (_, j) => make(addDays(mon, j % 7))); });
const lines = (c) => c.details.flatMap((d) => d.lines ?? []).join(' | ');

test('kısa görünüm: rozet, davranış ve adım sayımları aynı aralıktan (hafta ortasında başlayan izleme)', () => {
  for (const today of ['2026-12-23', '2026-12-24', '2026-12-27', '2026-12-28']) {
    const start = '2026-12-21', yday = addDays(today, -1), ds = range(start, yday);
    const t = buildTrend(input({ today, behaviors: [B({ started_at: `${start}T06:00:00Z` })], incidents: [I('2026-12-22')], tasks: [T('Diş', start)], completions: ds.map((d) => ok('Diş', d)) }));
    assert.match(t.adequacy.badges[0], /^bir olay/i, today);
    assert.match(lines(t.behaviors[0]), /\b1 olay\./, today);
    assert.deepEqual([t.routines.steps[0].approved, t.routines.steps[0].planned], [ds.length, ds.length], today);
    assert.deepEqual([t.routines.lines[0].count.a, t.routines.lines[0].count.p], [ds.length, ds.length], today);
  }
});

test('sıklık: Ayrıntı toplamı grafikle aynı, kayıt sayısı ayrıca yazar', () => {
  const t = buildTrend(input({ behaviors: [B({ log_types: ['frequency'] })], incidents: [I('2026-12-21', { count: 5 }), I('2026-12-22', { count: 3 }), I('2026-12-08', { count: 1 })] }));
  assert.equal(t.behaviors[0].values.reduce((s, v) => s + (v ?? 0), 0), 9);
  assert.match(lines(t.behaviors[0]), /9 olay, 3 kayıtta\./);
});

test('strateji yazılmamış ya da listede olmayan olaylar "sürdürülecek strateji" olmaz', () => {
  const ds = range('2026-12-01', '2026-12-27');
  for (const other of [null, 'Listede yok']) {
    const incidents = [...ds.slice(0, 10).map((d) => I(d, { strategy: 'Uyarı', response: 1 })), ...ds.slice(10, 15).map((d) => I(d, { strategy: other, response: 5 }))];
    const s = buildTrend(input({ behaviors: [B({ strategies: ['Uyarı'] })], incidents })).strategy;
    assert.ok(!s.advice.some((a) => /sürdürmeyi/.test(a)), s.advice.join(' | '));
    assert.doesNotMatch(s.evaluation.join(' '), /"Strateji yazılmadı"|"Diğer \(listede yok\)"/);
  }
});

test('eşikte duran yüzde farkı kaçmaz: 11/20 → 13/20', () => {
  // hafta içi 5 gün planlı: ilk 4 hafta 11/20, son 4 hafta 13/20 (ebeveyn her hafta işlem yapmış: bütün günler paydada)
  const parentWeekly = range('2026-10-05', '2026-12-27').filter((d) => isoDow(d) === 7).map((d) => ({ task_id: null, day: d, event: 'review', actor: 'parent', old_status: null, at: `${d}T10:00:00Z` }));
  const days = range('2026-10-05', '2026-12-27').filter((d) => isoDow(d) <= 5);
  const task = T('Diş', '2026-10-05', { repeat_kind: 'weekly', repeat_days: [1, 2, 3, 4, 5] });
  const pick = (from, to, n) => days.filter((d) => d >= from && d <= to).slice(0, n).map((d) => ok('Diş', d));
  const run = (a, b) => buildTrend(input({ tasks: [task], events: parentWeekly, completions: [...pick('2026-10-05', '2026-11-01', a), ...pick('2026-11-02', '2026-11-29', 12), ...pick('2026-11-30', '2026-12-27', b)] })).routines.steps[0];
  assert.deepEqual([run(11, 13).planned, run(11, 13).cls], [20, 'Gelişen']);
  assert.equal(run(11, 12).cls, 'Değişmedi');
  assert.equal(run(15, 13).cls, 'Gerileyen');
  assert.equal(rateDir(55, 60), 'up');
  assert.equal(rateDir((100 * 11) / 30, (100 * 11) / 30 + 5), 'up');
});

test('aynı gün eşleştirme davranışın yönünü bilir', () => {
  const phase = { id: 'p', behavior_id: 'b1', label: 'Kart', starts_on: '2026-11-23', kind: 'start', task_id: 'Kart', task_ids: ['Kart'] };
  const step = T('Kart', '2026-10-05'), last4 = range('2026-11-30', '2026-12-27');
  const off = last4.filter((_, k) => k % 7 === 0);                       // 4 onaysız gün
  const base = [...weekly([2, 2, 2, 2, 2, 2, 2], '2026-11-22'), ...range('2026-11-23', '2026-11-29').map((d) => I(d)), ...range('2026-11-23', '2026-11-25').map((d) => I(d))];
  const run = (direction, inc) => buildTrend(input({ behaviors: [B({ direction })], incidents: [...base, ...inc], phases: [phase], tasks: [step], completions: last4.filter((d) => !off.includes(d)).map((d) => ok('Kart', d)) })).behaviors[0];
  // artırılacak davranış, olayların tamamı onaysız günlerde: "adımı sürdürün" dayanağı yok
  const up = run('increase', off.flatMap((d) => Array.from({ length: 10 }, () => I(d))));
  assert.equal(up.result, 'good');
  assert.doesNotMatch(up.advice.join(' '), /adımını sürdürün/);
  // olayların çoğu adımın onaylandığı günlerde: dayanak var ve metin bunu söyler
  const on = run('increase', last4.filter((d) => !off.includes(d)).flatMap((d) => [I(d), I(d)]));
  assert.match(on.advice[0], /"Kart" adımını sürdürün\. Son 4 haftada olayların çoğu adımın onaylandığı günlerde/);
});

test('başlangıç aralığının üstünde kalan ama düşen davranışa "artıyor" denmez', () => {
  const t = buildTrend(input({ weeks: 8, behaviors: [B()], incidents: weekly([1, 1, 1, 1, 9, 8, 7, 6]) }));
  const bad = t.digest.find((d) => d.label === 'Olumsuz').parts.map((p) => `${p.name ?? p.text ?? ''} ${p.note ?? ''}`).join(' ');
  assert.match(bad, /5\. haftadan beri başlangıç aralığının üstünde/);
  assert.doesNotMatch(bad, /artıyor/);
});

test('aile metni ana ölçüye göre: süre aynı, sayı değişti', () => {
  const D = (d) => I(d, { duration_min: 5 });
  const c = buildTrend(input({ weeks: 8, behaviors: [B({ log_types: ['duration'] })], incidents: weekly([1, 1, 1, 1, 10, 10, 10, 10], '2026-12-27', D) })).behaviors[0];
  assert.equal(c.result, 'same');
  assert.equal(c.family, 'Süresi haftadan haftaya benzer kaldı.');
});

test('Türkçe ek ve nicelik sözleri', () => {
  const dec = buildTrend(input({ weeks: 8, behaviors: [B({ direction: 'increase' })], incidents: weekly([8, 8, 8, 8, 4, 4, 4, 4]) })).behaviors[0];
  assert.match(dec.advice.join(' '), /Azalmanın başladığı haftalarda|Azalma \d+\. haftada başladı/);
  assert.doesNotMatch(dec.advice.join(' '), /Azalmaın/);
});

test('zaman bölümü: "çoğu" yalnız yarıdan fazlaysa; artırılacak davranış "zorlanma" değildir', () => {
  // 20 olay: 8'i hafta içi akşam, kalanı dağınık
  const at = (d, h) => I(d, { occurred_at: `${d}T${h}:00:00Z` });
  const wd = range('2026-11-02', '2026-12-25').filter((d) => isoDow(d) <= 5), we = range('2026-11-02', '2026-12-25').filter((d) => isoDow(d) >= 6);
  const inc = [...wd.slice(0, 8).map((d) => at(d, '16')), ...wd.slice(8, 11).map((d) => at(d, '05')), ...wd.slice(-3).map((d) => at(d, '10')), ...we.slice(0, 3).map((d) => at(d, '05')), ...we.slice(-3).map((d) => at(d, '20'))];
  const run = (o) => buildTrend(input({ behaviors: [B(o)], incidents: inc })).time.family;
  assert.match(run({}), /^Zorlanmalar en çok hafta içi akşamları kaydedildi \(20 kaydın sekizi\)/);
  assert.match(run({ direction: 'increase' }), /^Kayıtlar en çok hafta içi akşamları girildi/);
});

test('eylem planı: birleşik satır tek davranışın hedefini taşımaz; tek adımın hedefi kendi satırına bağlanır', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const target = (o) => ({ id: 't', behavior_id: null, routine_id: null, task_id: null, measure: 'abc', bound: 'max', value: 2, streak_weeks: 3, review_on: '2027-01-05', ...o });
  const t = buildTrend(input({ behaviors: ids.map((id) => B({ id, title: id })), incidents: ids.flatMap((id) => weekly([2, 2, 2, 2, 2, 2, 9, 9, 9, 9, 9, 9]).map((i) => ({ ...i, behavior_id: id }))),
    targets: ids.map((id, k) => target({ id: `t${id}`, behavior_id: id, value: k + 2 })) }));
  const plan = actionPlan(t);
  const merged = plan.find((p) => /"?f"? ve "?g"?|f ve g/.test(p.topic));
  assert.ok(merged, plan.map((p) => p.topic).join(' | '));
  assert.doesNotMatch(merged.check, /Hedef:/);
  assert.match(plan[0].check, /^Hedef:/);
  // adım
  const days = range('2026-10-05', '2026-12-27');
  const s = buildTrend(input({ tasks: [T('Diş', '2026-10-05')], completions: days.filter((_, k) => k % 3 === 0).map((d) => ok('Diş', d)), targets: [target({ task_id: 'Diş', measure: 'rate', bound: 'min', value: 80 })] }));
  const row = actionPlan(s).find((p) => p.topic === 'Diş adımı');
  assert.equal(row.on, '2027-01-05');
  assert.match(row.check, /^Hedef: .*80/);
});

test('kısmi gün görünümü: süzülen davranışın kaydı da işlem günüdür (0 ile "kayıt yok" karışmaz)', () => {
  const old = B({ id: 'eski', title: 'Eski' }), yeni = B({ id: 'yeni', title: 'Yeni', started_at: '2026-12-15T06:00:00Z' });
  const inc = [...weekly([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]).map((i) => ({ ...i, behavior_id: 'eski' })), { ...I('2026-12-22'), behavior_id: 'eski' }, { ...I('2026-12-16'), behavior_id: 'yeni' }];
  const v = buildDayView(input({ behaviors: [old, yeni], incidents: inc }));
  assert.equal(v.partial, true);
  const d = v.trend.behaviors[0].daily;
  assert.equal(d.values[d.days.indexOf('2026-12-22')], 0);
  assert.equal(d.values[d.days.indexOf('2026-12-23')], null);
});

test('ekran okuyucu: bugünün rutin yüzdesi okunmaz', () => {
  const alt = dailyAlt('Akşam', '%', ['2026-12-27', '2026-12-28'], [100, 50], '2026-12-28');
  assert.match(alt, /yüzde 100/);
  assert.match(alt, /\(bugün, gün bitmedi\)\.$/);
  assert.doesNotMatch(alt, /yüzde 50/);
});
