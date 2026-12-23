// Rutin satırları (A4) ve haftalık sütun (B2): ortak sozlesme/rapor.md §16
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrend } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { routineGroups } from '../src/lib/routineGroups.ts';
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
  const l = R.lines[0], many = { ...R, lines: ['a', 'b', 'c', 'd'].map((id) => ({ ...l, id })), hidden: [{ ...l, id: 'e' }] };
  assert.deepEqual(routineGroups(many).map((g) => g.color), [...ROUTINE_HUES, INK, INK]);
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
  assert.equal(nums(wide).length, 10); assert.deepEqual(nums(at(200)), ['12', '4']);
  assert.ok(!behaviorChart(c, t.weeks, 'a').shapes.some((s) => s.t === 'path' && s.d.endsWith('Z')));
});

test('sütun ve değer yazıları grafiğin içinde kalır (4–26 hafta, dar ve geniş)', () => {
  for (const weeks of [4, 8, 12, 16, 26]) for (const W of [260, 320, 640]) for (const b of trend({}, weeks).behaviors.filter((x) => !x.daily)) {
    for (const goal of [null, { value: 12.5 }]) for (const s of behaviorChart({ ...b, target: goal }, trend({}, weeks).weeks, 'u', W).shapes) {
      if (s.t !== 'text' || !(s.halo || s.s.startsWith('Hedef '))) continue;
      const w = s.s.length * 5.9; const [l, r] = s.anchor === 'middle' ? [s.x - w / 2, s.x + w / 2] : [s.x, s.x + w];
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
