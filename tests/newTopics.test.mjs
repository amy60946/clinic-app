// Yeni başlayan konular (hata düzeltmeleri 27 Aralık 2026): bu hafta başlayan konu gün görünümünde görünür; seans hazırlığı
// izlenmeyen dönemi 0 olay saymaz, ara günlere planlı adımı atlamaz, "Bugün olmadı"yı kayıt sayar.
import { actionPlan } from '../src/lib/reportPlan.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDayView, buildTrend } from '../src/lib/trendCore.ts';
import { buildPrep } from '../src/lib/prepCore.ts';
import { addDays } from '../src/lib/metrics.ts';

const TODAY = '2026-12-27';   // pazar; son hafta sütunu 20 Aralık'ta biter
const behavior = (start, o = {}) => ({ id: 'b1', title: 'Vurma', strategies: [], parent_logging: true, log_types: ['frequency'], started_at: `${start}T09:00:00Z`, archived: false, created_at: `${start}T09:00:00Z`, ...o });
const incident = (d, count = 1) => ({ behavior_id: 'b1', occurred_at: `${d}T12:00:00Z`, count, duration_min: null, strategy: null, response: null, created_at: `${d}T12:10:00Z` });
const step = (id, title, start, o = {}) => ({ id, title, emoji: '', skill: '', start_date: start, end_date: null, recurring: true, repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, routine_id: 'r1', routine_title: 'Akşam rutini', ...o });
const ok = (task_id, date) => ({ id: `${task_id}${date}`, task_id, date, status: 'approved', reviewed_at: `${date}T18:00:00Z` });
const range = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const input = (o) => ({ today: TODAY, weeks: 12, child: 'Deniz', behaviors: [], incidents: [], abc: [], tasks: [], completions: [], events: null, sessions: [], ...o });
const X = (o = {}) => ({ now: `${TODAY}T09:00:00Z`, session: null, lastNote: null, pendingSuggestions: [], pendingRequest: false, lastReport: null, ...o });

test('bu hafta başlayan davranış ve rutin: rozet kadar kayıt bölümlerde de var', () => {
  const start = '2026-12-21';
  const i = input({ behaviors: [behavior(start)], incidents: range(start, '2026-12-25').map((d) => incident(d)), tasks: [step('t1', 'Pijama giyme', start)], completions: range(start, '2026-12-26').map((d) => ok('t1', d)) });
  for (const t of [buildDayView(i).trend, buildTrend(i)]) {
    assert.equal(t.period.replace(/\s/g, ' '), '21 Aralık – 26 Aralık 2026, 6 gün');
    assert.deepEqual(t.emptyBehaviors, []);
    assert.equal(t.behaviors[0].daily.count.events, 5);
    assert.match(t.behaviors[0].evaluation[0], /^İlk izlenim: altı günde beş olay\./);
    assert.match(t.routines.evaluation[0], /planlanan altı adımın altısı onaylandı \(%100\)/);
    assert.deepEqual(t.routines.lines[0].count, { a: 6, p: 6, days: 6 });
  }
});

test('eski konunun yanında bu hafta başlayan davranış haftalık raporda yine dönem dışıdır', () => {
  const old = behavior('2026-09-01', { id: 'b0', title: 'Bağırma' });
  const t = buildTrend(input({ behaviors: [old, behavior('2026-12-21')], incidents: [incident('2026-12-22'), { ...incident('2026-12-10'), behavior_id: 'b0' }] }));
  assert.deepEqual(t.behaviors.map((b) => b.id), ['b0']);
  assert.equal(t.emptyBehaviors[0], "Vurma: 21 Aralık'ta eklendi; bu dönem 20 Aralık'ta bitiyor");
  assert.equal(t.emptyAsk, 0);
});

test('kaydı olmayan hedef davranış: yalnız kaydı olabilecek olan sorulur', () => {
  const old = behavior('2026-09-01', { id: 'b0', title: 'Bağırma' });
  const ask = (b) => { const t = buildTrend(input({ behaviors: [old, b], incidents: [{ ...incident('2026-12-10'), behavior_id: 'b0' }] })); return [t.emptyAsk, actionPlan(t).some((x) => /kaydedilmedi mi, sorun/.test(x.todo ?? JSON.stringify(x)))]; };
  assert.deepEqual(ask(behavior('2026-10-01')), [1, true]);
  assert.deepEqual(ask(behavior('2026-10-01', { parent_logging: false })), [0, false]);   // ebeveyn kaydı kapalı: aile yazamaz
  assert.deepEqual(ask(behavior('2026-12-18')), [0, false]);   // dönemin son üç gününde eklendi
  assert.deepEqual(ask(behavior('2026-12-24')), [0, false]);   // dönemden sonra eklendi
});

test('hazırlık: önceki dönemde izlenmeyen yeni davranış "arttı" olmaz', () => {
  const i = input({ behaviors: [behavior('2026-12-14')], incidents: range('2026-12-14', '2026-12-23').map((d) => incident(d)) });
  const p = buildPrep(i, X());
  assert.equal(p.days, 14);
  assert.deepEqual(p.cards.filter((c) => c.kind === 'behavior'), []);
  const row = p.others.find((r) => r.label.startsWith('Vurma'));
  assert.deepEqual([row.now, row.prev, row.tag.text], ['10', '—', 'az veri']);
  assert.equal(p.look.find((l) => l.name === 'Vurma').change, 'az veri');
  // iki dönem de izlendiyse artış yine öne çıkar
  const q = buildPrep({ ...i, behaviors: [behavior('2026-11-01')] }, X());
  assert.equal(q.cards[0].kind, 'behavior');
  assert.equal(q.look[0].good, false);
});

test('hazırlık: hiç yapılmayan hafta sonu adımı rutinin oranına girer', () => {
  // dönem 15 Aralık salı – 21 Aralık pazartesi: ne ilk ne son gün hafta sonu
  const days = range('2026-12-15', '2026-12-21');
  const i = input({ today: '2026-12-22', tasks: [step('t1', 'Pijama giyme', '2026-10-01'), step('t2', 'Odayı toplama', '2026-10-01', { repeat_kind: 'weekly', repeat_days: [6, 7] })],
    completions: days.map((d) => ok('t1', d)), sessions: [{ id: 's', starts_at: '2026-12-15T12:00:00Z', status: 'done' }] });
  const p = buildPrep(i, X({ now: '2026-12-22T09:00:00Z' }));
  assert.deepEqual([p.start, p.end], ['2026-12-15', '2026-12-21']);
  const row = p.others.find((r) => r.label.startsWith('Akşam rutini'));
  assert.equal(row.now, '%78');   // 7 / 9
});

test('hazırlık: yalnız "Bugün olmadı" işaretlenen dönem boş değildir', () => {
  const i = input({ behaviors: [behavior('2026-10-01')], incidents: range('2026-11-29', '2026-12-10').map((d) => incident(d)), noneDays: range('2026-12-13', '2026-12-26').map((day) => ({ behavior_id: 'b1', day })) });
  const p = buildPrep(i, X());
  assert.equal(p.empty, false);
  assert.equal(p.look.find((l) => l.name === 'Vurma').good, true);
  assert.equal(buildPrep({ ...i, noneDays: [] }, X()).empty, true);
});

test('hazırlık: gece gönderilen raporun günü Türkiye günüdür', () => {
  const p = buildPrep(input({}), X({ lastReport: { created_at: '2026-12-10T22:15:00Z', seen_at: null } }));
  assert.ok(p.reminders.some((r) => r.text.startsWith('11 Aralık tarihinde gönderilen rapor')), JSON.stringify(p.reminders));
});
