// Ev Rutinleri › rutin kartları (src/lib/routineCards.ts; ortak sozlesme/rapor.md §3.3a). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/metrics.ts';
import { buildTrend } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { routineBoard, routineSub, sparkPath } from '../src/lib/routineCards.ts';

const TODAY = '2026-12-02';   // çarşamba
const T = (id, p = {}) => ({ id, title: id, emoji: '', skill: '', start_date: '2026-06-01', end_date: null, recurring: true,
  repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, ...p });
const C = (task_id, date, status = 'approved') => ({ task_id, date, status, child_done_at: null, reviewed_at: null, decline_reason: null, parent_note: null });

test('örnek aile: iki rutin kartı, sayılar raporla aynı', () => {
  const input = sampleTrendInput(TODAY);
  const trend = buildTrend(input);
  const b = routineBoard(input.tasks, input.completions, trend, TODAY);
  assert.deepEqual(b.dates, ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']);
  assert.equal(b.weeks, 12);
  assert.deepEqual(b.cards.map((c) => c.title), ['Sabah rutini', 'Akşam rutini']);
  const [sabah, aksam] = b.cards;
  assert.equal(sabah.sub, '3 adım, her gün');
  assert.equal(aksam.sub, '2 adım, her gün');
  assert.deepEqual(sabah.steps.map((s) => s.task.title), ['Diş fırçalama', 'Giyinme', 'Çanta hazırlama']);   // hatırlatma saatine göre
  // çizgi ve "ilk 4 hafta → son 4 hafta" raporun rutin karşılaştırmasıyla aynı
  const R = trend.routines;
  assert.equal(sabah.rates.length, 12);
  assert.equal(sabah.first, Math.floor(R.compare[0].a + 0.5));
  assert.equal(sabah.last, Math.floor(R.compare[0].b + 0.5));
  // adım sınıfı ve 4 haftalık oran raporun adım satırından
  for (const s of [...sabah.steps, ...aksam.steps]) {
    const row = R.steps.find((x) => x.id === s.task.id);
    assert.equal(s.cls, row.cls);
    assert.equal(s.rate4, Math.floor((row.approved / row.planned) * 100 + 0.5));
    assert.equal(s.cells.length, 7);
  }
  // dikkat satırı: yalnız "Desteğe ihtiyaç duyan" sınıfı, kart sırasıyla
  assert.deepEqual(b.support.map((s) => `${s.task.title} (${s.routine})`), ['Çanta hazırlama (Sabah rutini)']);
  // son 7 günün oranı kutulardan sayılır
  const approved = sabah.steps.flatMap((s) => s.cells).filter((c) => c.state === 'approved').length;
  assert.equal(sabah.weekPlanned, 21);
  assert.equal(sabah.weekApproved, approved);
  assert.equal(sabah.week, Math.floor((approved / 21) * 100 + 0.5));
});

test('bugün sayılmaz; biten adım kartta yok; rutin dışı adımlar sonda', () => {
  const tasks = [
    T('serbest'),
    T('a', { routine_id: 'r1', routine_title: 'Sabah rutini', reminder: '08:00' }),
    T('b', { routine_id: 'r1', routine_title: 'Sabah rutini', reminder: '07:30' }),
    T('eski', { routine_id: 'r1', routine_title: 'Sabah rutini', end_date: '2026-10-01' }),
  ];
  const comps = [C('a', TODAY), C('a', addDays(TODAY, -1)), C('a', addDays(TODAY, -2), 'pending'), C('b', addDays(TODAY, -1), 'declined')];
  const b = routineBoard(tasks, comps, null, TODAY);
  assert.deepEqual(b.cards.map((c) => c.title), ['Sabah rutini', 'Rutin dışı adımlar']);
  const r1 = b.cards[0];
  assert.deepEqual(r1.steps.map((s) => s.task.id), ['b', 'a']);
  assert.equal(r1.weekPlanned, 14);
  assert.equal(r1.weekApproved, 1);            // bugünün onayı sayılmaz
  assert.equal(r1.week, 7);
  const a = r1.steps[1].cells;
  assert.equal(a[6].state, 'approved');
  assert.equal(a[5].state, 'waiting');
  assert.equal(a[4].state, 'missed');
  assert.equal(r1.steps[0].cells[6].state, 'declined');
  // rapor yokken sınıf, çizgi ve karşılaştırma boş; dikkat satırı yok
  assert.equal(r1.steps[0].cls, null);
  assert.equal(r1.steps[0].rate4, null);
  assert.deepEqual(r1.rates, []);
  assert.equal(r1.first, null);
  assert.deepEqual(b.support, []);
});

test('alt satır: tekrar aynıysa yazılır', () => {
  assert.equal(routineSub([T('a'), T('b')]), '2 adım, her gün');
  assert.equal(routineSub([T('a', { repeat_kind: 'weekly', repeat_days: [1, 2, 3, 4, 5] }), T('b', { repeat_kind: 'weekly', repeat_days: [5, 4, 3, 2, 1] })]), '2 adım, hafta içi');
  assert.equal(routineSub([T('a', { repeat_kind: 'weekly', repeat_days: [6, 7] })]), '1 adım, hafta sonu');
  assert.equal(routineSub([T('a', { repeat_kind: 'weekly', repeat_days: [1, 3, 5] })]), '1 adım, haftada 3 gün');
  assert.equal(routineSub([T('a'), T('b', { repeat_kind: 'weekly', repeat_days: [1] })]), '2 adım');
  assert.equal(routineSub([T('a', { recurring: false })]), '1 adım');
});

test('kıvılcım çizgi: boş haftada kopar, tek hafta nokta olur, 0–100 dışına çıkmaz', () => {
  const s = sparkPath([50, 100, null, 0, null, 75], 104, 24, 2);
  assert.equal(s.d, 'M2 12L22 2M62 22M102 7');
  assert.deepEqual(s.dots, [{ x: 62, y: 22 }, { x: 102, y: 7 }]);
  assert.deepEqual(s.last, { x: 102, y: 7 });
  assert.equal(s.mid, 12);
  assert.equal(sparkPath([], 100, 20).d, '');
  assert.equal(sparkPath([null, null], 100, 20).last, null);
});

test('kısa veri: 3 haftadan az haftalık değerde çizgi son 14 günden, tek seferlik adım tek durum', async () => {
  const { routineTopics, hasLine } = await import('../src/lib/topics.ts');
  // rutin 16 gün önce başladı: rapor penceresinde en çok 2 tam hafta
  const start = addDays(TODAY, -16);
  const tasks = [T('a', { routine_id: 'r1', routine_title: 'Sakin bir akşam', start_date: start }), T('b', { routine_id: 'r1', routine_title: 'Sakin bir akşam', start_date: start }),
    T('tek', { recurring: false, repeat_kind: null, start_date: addDays(TODAY, -3) })];
  const comps = [];
  for (let i = 1; i <= 14; i++) { comps.push(C('a', addDays(TODAY, -i))); if (i <= 5) comps.push(C('b', addDays(TODAY, -i))); }
  comps.push(C('tek', addDays(TODAY, -3)));
  const trend = buildTrend({ ...sampleTrendInput(TODAY), tasks, completions: comps, behaviors: [], incidents: [] });
  const b = routineBoard(tasks, comps, trend, TODAY);
  const card = b.cards.find((c) => c.id === 'r1');
  assert.equal(card.days.length, 14);
  assert.equal(card.days[13], 100);           // dün: iki adım da onaylı
  assert.equal(card.days[0], 50);             // 14 gün önce: yalnız a
  assert.equal(card.prev7, 50);
  assert.equal(card.last7, Math.floor((7 + 5) / 14 * 100 + 0.5));
  const topic = routineTopics(trend, b).find((t) => t.ref === 'r1');
  assert.equal(topic.span, '14 gün · günlük');   // §2.5 kısa dönem: başlıkta ölçek
  // günlük çizgi bugün dahil: dün sondan bir önceki gün, bugün (onay yok, adımlar planlı) %0 ve içi boş
  assert.equal(card.daily.length, 14);
  assert.equal(card.daily[12], 100);
  assert.equal(card.daily[13], 0);
  assert.equal(topic.hollowLast, true);
  assert.equal(topic.tag, null);
  assert.ok(hasLine(topic));
  const once = b.cards.find((c) => c.id === '__none').steps[0].once;
  assert.deepEqual(once, { date: addDays(TODAY, -3), state: 'approved' });
  assert.equal(card.steps[0].once, null);
  // rapor: "karşılaştırma yapılamadı" yerine kademeli ön bilgi (12 Aralık 2026)
  assert.match(trend.routines.evaluation[0], /^(Erken sinyal \(ön bulgu\)|İlk izlenim): /);
  assert.ok(!trend.routines.evaluation.some((e) => e.includes('karşılaştırma yapılamadı')));
});
