// Rutin satırları (A4) ve haftalık sütun (B2): ortak sozlesme/rapor.md §16
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend, buildDayView } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { routineGroups, backLines } from '../src/lib/routineGroups.ts';
import { behaviorChart, routineChart, routineSpark, BAR, INK, ROUTINE_HUES, ROUTINE_NONE, ROUTINE_REST } from '../src/lib/trendCharts.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';

const TODAY = '2026-12-22';
const input = sampleTrendInput(TODAY, 'Deniz', { phase2: true });
const trend = (over = {}, weeks = 12) => buildTrend({ ...input, ...over, today: TODAY, weeks, child: 'Deniz' });
const split = (n) => {   // adımlar n ayrı rutine dağılır; ilk adım rutin dışı
  const tasks = input.tasks.map((s, i) => (i === 0 ? { ...s, routine_id: null, routine_title: null } : { ...s, routine_id: `r${i % n}`, routine_title: i % n ? 'Aynı ad' : 'Sabah' }));
  return trend({ tasks });
};

test('her adım bir kez, kendi rutininin altında; rutin dışı en sonda ve gri', () => {
  const t = split(2), g = routineGroups(t.routines);
  assert.equal(g.at(-1).none, true); assert.equal(g.at(-1).color, ROUTINE_NONE);
  assert.deepEqual(g.flatMap((x) => x.steps.map((s) => s.id)).sort(), t.routines.steps.map((s) => s.id).sort());
  for (const x of g) for (const s of x.steps) assert.equal(s.routineId, x.line.id);
});

test('renk sıraya değil kimliğe bağlı; dörtten çok rutin de satır olur, renk yinelenmez', () => {
  const R = split(2).routines, c = (r) => Object.fromEntries(routineGroups(r).map((g) => [g.line.id, g.color]));
  assert.deepEqual(c({ ...R, lines: [...R.lines].reverse() }), c(R));
  const l = R.lines[0], many = { ...R, order: ['a', 'b', 'c', 'd', 'e'], lines: ['a', 'b', '__none', 'c'].map((id) => ({ ...l, id })), hidden: [{ ...l, id: 'd' }, { ...l, id: 'e' }] };
  assert.deepEqual(backLines(routineGroups(many)).map((x) => x.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(routineGroups(many).map((g) => g.color), [...ROUTINE_HUES, INK, INK, ROUTINE_NONE]);
  // dönem değişince renk değişmez: yeni başlayan rutin kısa dönemde de uzun dönemde de aynı renkte
  const at = (weeks) => c(buildTrend({ ...input, tasks: input.tasks.map((s, i) => ({ ...s, routine_id: `r${3 - (i % 3)}`, routine_title: `R${i % 3}`, end_date: i % 3 === 0 ? '2026-10-20' : null })), today: TODAY, weeks, child: 'Deniz' }).routines);
  const short = at(4), long = at(12);
  assert.ok(Object.keys(long).length > Object.keys(short).length);
  for (const id of Object.keys(short)) assert.equal(short[id], long[id]);
});

test('oran çifti Bulgu ile aynı karşılaştırma; kısa dönemde yok', () => {
  const R = trend().routines;
  for (const g of routineGroups(R)) { const c = R.compare.find((x) => x.id === g.line.id); assert.equal(g.ab?.[1] ?? null, c.b === null ? null : `%${Math.round(c.b)}`); }
  for (const g of routineGroups(trend({}, 4).routines)) assert.equal(g.ab, null);
});

test('vurgu: tek renkli çizgi, ötekiler gri ve desensiz', () => {
  const t = trend(), R = t.routines, line = R.lines[0], f = { line, color: ROUTINE_HUES[0] };
  for (const c of [routineChart(R.lines, t.weeks, 320, f), routineSpark(R.lines, f)]) {
    const p = c.shapes.filter((s) => s.t === 'path');
    assert.equal(p.filter((s) => s.stroke === ROUTINE_HUES[0]).length, 1);
    assert.equal(p.filter((s) => s.stroke === ROUTINE_REST).length, R.lines.length - 1);
    assert.equal(p.at(-1).stroke, ROUTINE_HUES[0]); assert.ok(p.every((s) => !s.dash));
  }
});

test('haftalık sütun: 0 nokta, kayıt yok kısa çizgi, eksik hafta taralı; değerler sığınca hepsi, sığmayınca en yüksek ve son', () => {
  const t = trend(), c = { ...t.behaviors.find((b) => !b.daily), values: [3, 0, null, 12, 5, 6, 7, 8, 9, 10, 11, 4], hollow: Array.from({ length: 12 }, (_, k) => k === 4) };
  const at = (W) => behaviorChart(c, t.weeks, 'u', W).shapes, wide = at(640);
  assert.equal(wide.filter((s) => s.t === 'circle' && s.fill === BAR).length, 1);
  assert.equal(wide.filter((s) => s.t === 'path' && s.d.endsWith('Z')).length, 10);
  assert.equal(wide.filter((s) => s.t === 'path' && s.d.endsWith('Z') && s.fill === '#FFFFFF').length, 1);
  const nums = (s) => s.filter((x) => x.t === 'text' && x.halo).map((x) => x.s);
  assert.equal(nums(wide).length, 10); assert.deepEqual(nums(at(200)).sort(), ['12', '4']);
  const zero = behaviorChart({ ...c, hollow: c.values.map((v) => v === 0) }, t.weeks, 'u').shapes.find((s) => s.t === 'circle' && s.r === 3.2);
  assert.equal(zero.fill, '#FFFFFF'); assert.equal(zero.stroke, BAR);
  // en yüksek ve son değer yan yana ve yakınsa yazılar üst üste binmez
  const near = behaviorChart({ ...c, values: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 100, 99] }, t.weeks, 'u', 200).shapes.filter((x) => x.halo);
  assert.equal(near.length, 2); assert.ok(Math.abs(near[1].y - near[0].y) >= 11);
  for (const value of [null, 15, 18, 20, 21, 22, 24]) {
    const w = trend({}, 26), v = w.weeks.map((_, k) => (k >= w.weeks.length - 2 ? 20 - (k === w.weeks.length - 1 ? 1 : 0) : 3));
    const l = behaviorChart({ ...c, values: v, hollow: v.map(() => false), medians: null, periods: [], phases: [], sessions: v.map(() => false), target: value === null ? null : { value } }, w.weeks, 'u', 260).shapes.filter((x) => x.halo);
    assert.equal(l.length, 2); assert.ok(Math.abs(l[0].y - l[1].y) >= 11 && l.every((x) => x.y > 8), `hedef ${value}`);
  }
});

test('aile sürümünde de haftalık sütun: uzmanla aynı sütunlar, çizgi yok; ortanca sütunların arkasında (rapor.md §16.3)', () => {
  const t = trend(), c = t.behaviors.find((b) => b.medians || b.periods.length);
  const u = behaviorChart(c, t.weeks, 'u').shapes, a = behaviorChart(c, t.weeks, 'a').shapes;
  const cols = (s) => s.filter((x) => x.t === 'path' && x.d.endsWith('Z')).length;
  assert.equal(cols(a), c.values.filter((v) => v > 0).length); assert.equal(cols(a), cols(u));
  assert.ok(a.filter((x) => x.t === 'path').every((x) => x.stroke === BAR), 'veri çizgisi yok');
  const med = a.findIndex((x) => x.t === 'line' && x.w === 2 && !x.dash);
  assert.ok(med >= 0 && med < a.findIndex((x) => x.t === 'path'), 'ortanca arkada');
});

test('sütun ve değer yazıları grafiğin içinde kalır (4–26 hafta, dar ve geniş)', () => {
  for (const weeks of [4, 8, 12, 16, 26]) for (const W of [260, 320, 640]) for (const b of trend({}, weeks).behaviors.filter((x) => !x.daily)) {
    for (const goal of [null, { value: 12.5 }]) for (const s of behaviorChart({ ...b, target: goal }, trend({}, weeks).weeks, 'u', W).shapes) {
      if (s.t !== 'text' || !(s.halo || s.s.startsWith('Hedef ') || /^\d+ \S+$/.test(s.s))) continue;
      const w = s.s.length * 5.4; const [l, r] = s.anchor === 'middle' ? [s.x - w / 2, s.x + w / 2] : s.anchor === 'end' ? [s.x - w, s.x] : [s.x, s.x + w];
      assert.ok(l >= 0 && r <= W + 1 && s.y > 8, `${weeks} ${W} ${s.s} ${l} ${r} ${s.y}`);
    }
  }
});

test('uzman baskısında rutin kartları, ailede dambıl', () => {
  const o = { child: 'Deniz', age: '7 yaş', clinician: 'Dr.', prepared: TODAY }, t = trend();
  const u = buildTrendHtml(t, { ...o, view: 'u' }), a = buildTrendHtml(t, { ...o, view: 'a' });
  assert.equal(u.split('class="g1k rg"').length - 1, routineGroups(t.routines).length);
  assert.ok(!u.includes('İlk 4 hafta ○')); assert.ok(a.includes('İlk 4 hafta ○') && !a.includes('class="g1k rg"'));
});

test('gün görünümü baskısı: beşten çok rutinde bütün adımlar uzmanda; rutin dışı en sonda', () => {
  const tasks = Array.from({ length: 6 }, (_, i) => ({ ...input.tasks[0], id: `x${i}`, title: `Adım ${i}`, start_date: '2026-12-10', routine_id: i ? `r${i}` : null, routine_title: i ? 'Aynı ad' : null }));
  const t = buildDayView({ ...input, tasks, completions: [], today: TODAY, child: 'Deniz' }).trend;
  assert.equal(t.mode, 'days');
  const html = buildTrendHtml(t, { child: 'Deniz', age: '7 yaş', clinician: 'Dr.', prepared: TODAY, view: 'u' });
  for (let i = 0; i < 6; i++) assert.equal(html.split(`<div class="ad">Adım ${i}</div>`).length - 1, 1, `Adım ${i}`);
  assert.ok(html.lastIndexOf('Aynı ad</h4>') < html.indexOf('Rutin dışı adımlar</h4>'));
});

test('"eklendi" yazıları tek rutinin grafiğinde birbirine ve eksen başlığına binmez', () => {
  const t = trend(), l = t.routines.lines[0];
  for (const W of [240, 320, 640]) for (const wk of [[3, 10], [1, 2, 3], [9, 10, 11], [5]]) {
    const line = { ...l, adds: wk.map((week) => ({ week, step: '10 dakika kitap oku' })) };
    const c = routineChart([line], t.weeks, W, { line, color: ROUTINE_HUES[0] });
    const box = c.shapes.filter((s) => s.t === 'text' && (s.s.endsWith('eklendi') || s.s.startsWith('Haftalık onay'))).map((s) => { const w = s.s.length * 5.3; return { y: s.y, l: s.anchor === 'end' ? s.x - w : s.x, r: s.anchor === 'end' ? s.x : s.x + w }; });
    box.forEach((a, i) => { assert.ok(a.l >= 0 && a.r <= W, `${W} ${wk}`); box.slice(i + 1).forEach((b) => assert.ok(Math.abs(a.y - b.y) >= 11 || a.r <= b.l || b.r <= a.l, `${W} ${wk}`)); });
  }
});

test('Gerileyen: son 4 hafta %60–79 ve en az 10 puan düşüş; %80 üstü yerleşen, %60 altı desteğe ihtiyaç duyan kalır', () => {
  const w = trend().weeks, task = { ...input.tasks[0], start_date: w[0].start, end_date: null };
  // ilk 8 haftada 28 günün a tanesi, son 4 haftada b tanesi onaylı
  const cls = (a, b) => {
    const days = w.flatMap((x, k) => Array.from({ length: 7 }, (_, i) => ({ k, i, d: new Date(Date.parse(x.start + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10) })));
    const done = days.filter(({ k, i }) => ((k % 4) * 7 + i) < (k < 8 ? a : b));
    const t = trend({ tasks: [task], completions: done.map(({ d }) => ({ ...input.completions[0], task_id: task.id, date: d, status: 'approved' })) });
    return { t, cls: t.routines.steps[0].cls };
  };
  assert.equal(cls(25, 20).cls, 'Gerileyen');              // %89 → %71
  assert.equal(cls(21, 19).cls, 'Değişmedi');              // %75 → %68
  assert.equal(cls(28, 23).cls, 'Yerleşen');               // %100 → %82
  assert.equal(cls(25, 14).cls, 'Desteğe ihtiyaç duyan');  // %89 → %50
  const low = cls(25, 14).t.digest;
  assert.ok(low.find((d) => d.key === 'bad').parts.some((x) => x.text === task.title));
  assert.ok(!low.find((d) => d.key === 'same')?.parts.some((x) => x.text === task.title));
  assert.ok(!cls(25, 14).t.routines.stepEvaluation.join(' ').includes('belirgin değişim yok'));
  const { t } = cls(25, 20), title = task.title;
  assert.ok(t.routines.stepEvaluation[0].includes(`Gerileyen adım: "${title}".`));
  assert.ok(t.digest.find((d) => d.key === 'bad').parts.some((x) => x.text === title));
});
