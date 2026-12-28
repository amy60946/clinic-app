// Kayıtsız hafta (Oguz kararı 28 Aralık 2026; ortak rapor.md §18): ebeveynin hiç işlem yapmadığı bitmiş hafta rutin onay oranına girmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend, buildDayView, markQuiet, quietWeeks } from '../src/lib/trendCore.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';
import { routineBoard } from '../src/lib/routineCards.ts';
import { routineInsights } from '../src/lib/routineInsights.ts';
import { addDays, instances } from '../src/lib/metrics.ts';
import { weekCells, markCells, routineHead } from '../src/lib/g1.ts';

const today = '2026-12-30';   // çarşamba; son bitmiş hafta 21–27 Aralık
const task = { id: 't', title: 'Diş', emoji: '', skill: '', start_date: '2026-10-05', end_date: null, recurring: true, repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, routine_id: 'r', routine_title: 'Sabah' };
const ok = (date, at = `${date}T18:00:00Z`) => ({ id: date, task_id: 't', date, status: 'approved', reviewed_at: at });
const week = (mon, f = ok) => Array.from({ length: 7 }, (_, k) => f(addDays(mon, k)));
const input = (completions, o = {}) => ({ today, weeks: 12, child: 'Deniz', behaviors: [], incidents: [], abc: [], tasks: [task], completions, events: null, sessions: [], phases: [], noneDays: [], ...o });
const mondays = Array.from({ length: 12 }, (_, k) => addDays('2026-10-05', 7 * k));
const except = (...gone) => mondays.filter((m) => !gone.includes(m)).flatMap((m) => week(m));

test('hiç işlem yapılmayan hafta orana girmez, grafikte boş kalır', () => {
  const r = input(except('2026-12-14'));
  const { steps, lines } = buildTrend(r).routines;
  assert.deepEqual([steps[0].approved, steps[0].planned, steps[0].last], [21, 21, 100]);
  assert.equal(lines[0].rates[10], null);
  assert.equal(weekCells([{ ...lines[0].weekAP[10], start: '2026-12-14' }])[0].label, '14 Aralık haftası, kayıt yok');
});

test('işlem yapılan haftada onaysız gün paydada kalır; süren hafta kayıtsız sayılmaz', () => {
  const one = input([...except('2026-12-14'), ok('2026-12-15')]);
  assert.deepEqual([buildTrend(one).routines.steps[0].approved, buildTrend(one).routines.steps[0].planned], [22, 28]);
  assert.ok(!quietWeeks(input(except())).has('2026-12-28'));
});

test('olay, "Bugün olmadı" ve geç gelen onay haftayı kayıtlı yapar', () => {
  const gone = except('2026-12-14');
  assert.deepEqual([...quietWeeks(input(gone))], ['2026-12-14']);
  assert.equal(quietWeeks(input(gone, { incidents: [{ occurred_at: '2026-12-16T10:00:00Z', created_at: '2026-12-16T10:00:00Z' }] })).size, 0);
  assert.equal(quietWeeks(input(gone, { noneDays: [{ behavior_id: null, day: '2026-12-16' }] })).size, 0);
  assert.equal(quietWeeks(input([...gone, ok('2026-12-20', '2026-12-21T08:00:00Z')])).size, 0);
  assert.equal(quietWeeks(input([...gone, { ...ok('2026-12-16', null), status: 'pending' }])).size, 1, 'yalnız çocuğun işareti ebeveyn işlemi değildir');
});

test('ebeveyn hiç işlem yapmadıysa oran yoktur, %0 yazılmaz; rapor ve baskı kurulur', () => {
  const r = input([], { today: '2026-12-28' }), t = buildTrend(r);   // pazartesi: süren haftada bitmiş gün yok
  assert.ok(!t.routines || t.routines.lines.every((l) => l.rates.every((x) => x === null)));
  for (const view of ['u', 'a']) {
    const html = buildTrendHtml(t, { view, child: 'Deniz', age: '', clinician: '', prepared: r.today });
    assert.doesNotMatch(html, /NaN|undefined|0 \/ 0/);
    if (view === 'u') { assert.match(html, /Kayıt yok/); assert.match(html, /hiçbirinde işlem yapmadı/); }
  }
  buildDayView(r);
  const card = routineBoard(markQuiet(r), [], t, r.today).cards[0];
  assert.deepEqual([card.quiet, card.nextPlanned, routineHead(card, r.today).none], [true, null, 'Kayıt yok']);
});

test('rutin kartı, analiz ve öteki oranlar aynı paydayı kullanır', () => {
  const r = input(except('2026-12-21')), tasks = markQuiet(r), t = buildTrend({ ...r, tasks });
  const card = routineBoard(tasks, r.completions, t, today).cards[0];
  assert.deepEqual([card.steps[0].count14.a, card.steps[0].count14.p], [5, 7]);   // 16–20 Ara onaylı, 21–27 kayıtsız, 28–29 bekler
  assert.equal(markCells(card.steps[0].marks, card.strip.map((x) => x.date), today).filter((c) => /kayıt yok/.test(c.label)).length, 7);
  assert.equal(instances(tasks, r.completions, '2026-12-21', '2026-12-27').length, 0);
  assert.match(JSON.stringify(routineInsights(tasks, r.completions, today)), /%100/);
});
