// 27 Aralık 2026 hata taraması, ikinci tur. Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observations, windowStarts, addDays } from '../src/lib/metrics.ts';
import { progressNote } from '../src/lib/progressNote.ts';
import { routineBoard } from '../src/lib/routineCards.ts';
import { agesText } from '../src/lib/routineCore.ts';
import { behaviorPill } from '../src/lib/behaviorPill.ts';
import { buildTrend } from '../src/lib/trendCore.ts';
import { sampleTrendInput } from '../src/lib/trendSample.ts';
import { trendContent } from '../src/lib/trendShare.ts';
import { buildTrendHtml } from '../src/lib/trendHtml.ts';
import { mergeReload, isoStamp } from '../src/lib/mergeReload.ts';

const T = (id, p = {}) => ({ id, title: id, emoji: '', skill: '', start_date: '2026-06-01', end_date: null, recurring: true,
  repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, ...p });
const C = (task_id, date) => ({ task_id, date, status: 'approved', child_done_at: null, reviewed_at: null, decline_reason: null, parent_note: null });

test('ilerleme notu: önceki 8 hafta, okunan veriyle (16 hafta) tam sayılır', () => {
  const today = '2026-12-27', from = windowStarts(today, 16)[0];
  const comps = [];
  for (let d = from; d < today; d = addDays(d, 1)) comps.push(C('t', d));
  const note = progressNote({ childLabel: 'D.', tasks: [T('t')], completions: comps, abc: [], goals: [], today, weeks: 8 });
  assert.match(note, /önceki 8 haftada %100/);
  const prev = addDays(windowStarts(today, 8)[0], -56);
  assert.ok(prev >= from);
  assert.equal(observations([T('t')], comps, prev, addDays(prev, 55)).rate, 100);
});

test('ayda bir gelen adım ay sonunda karttan düşmez; biten adım düşer', () => {
  const m = T('kira', { repeat_kind: 'monthly', repeat_days: [1], start_date: '2026-10-01' });
  for (const today of ['2026-12-30', '2026-12-31']) {
    assert.equal(routineBoard([m], [], null, today).cards.flatMap((c) => c.steps).length, 1, today);
    assert.equal(routineBoard([{ ...m, end_date: '2026-12-01' }], [], null, today).cards.flatMap((c) => c.steps).length, 0, today);
  }
});

test('yaş metni: K içeren ve aralıklı seçimler', () => {
  assert.equal(agesText(['K', 'A']), '8 ve altı yaş');
  assert.equal(agesText(['K', 'A', 'B']), '12 ve altı yaş');
  assert.equal(agesText(['A', 'C']), '6–8, 13+ yaş');
  assert.equal(agesText(['A', 'B', 'C']), '6+ yaş');
});

test('gece yarısından sonraki olay Türkiye gününe yazılır', () => {
  const today = '2026-12-27';
  // Şerit bugünü saymaz: Türkiye'de 27 Aralık 01.30'daki olay "olumlu tepki" payına da girmez, 25.'sindeki girer
  const strip = { days: [], main: 'freq', lastEvents: 1, prevEvents: 0, last: 1, prev: null, compare: false, weekly: false, tag: null };
  const inc = [{ occurred_at: '2026-12-26T22:30:00Z', response: 5, strategy: '' }, { occurred_at: '2026-12-25T15:00:00Z', response: 2, strategy: '' }];
  const p = behaviorPill(inc, today, true, true, strip);
  assert.match(p.resp ?? p.line, /1 olayın (hiçbirinde|0'ında|0)/);
});

test('çok hedefli raporda uzmanın notu kalır', () => {
  const t = buildTrend({ ...sampleTrendInput('2026-12-26', 'Deniz', { phase2: true, latest: true }), weeks: 12 });
  const many = { ...t, behaviors: Array.from({ length: 25 }, () => t.behaviors[0]) };
  for (const v2 of [false, true]) {
    const s = trendContent(many, { child: 'Deniz', familyNote: 'Not', v2 }).sections;
    assert.equal(s.length, 40);
    assert.equal(s.at(-1).title, 'Uzmanınızın notu');
  }
});

test('aile görünümünde yeni konu da haftalık çizilir', () => {
  const t = buildTrend({ ...sampleTrendInput('2026-12-26', 'Deniz', { phase2: true, latest: true }), weeks: 12 });
  assert.ok(t.behaviors.some((c) => c.daily));
  const o = { child: 'Deniz', age: '8 yaş', clinician: 'X', prepared: '2026-12-26', partial: false };
  assert.match(buildTrendHtml(t, { ...o, view: 'u' }), /kayıtlı gün/);
  // bütün hedef davranışlar ailede haftalık grafikle (class="grafik"), gün sütunu yalnız uzmanda
  const n = (h) => (h.match(/<figure class="grafik">/g) ?? []).length;
  assert.ok(n(buildTrendHtml(t, { ...o, view: 'a' })) >= t.behaviors.length);
  assert.doesNotMatch(buildTrendHtml(t, { ...o, view: 'a' }), /NaN|undefined|Bugün olmadı/);
});

test('liste okunurken canlı gelen, okunan ve silinen bildirim eski yanıtla ezilmez', () => {
  const a = { id: 1, r: 0 }, b = { id: 2, r: 0 }, d = { id: 4, r: 0 };
  const initial = [d, b, a];
  const loaded = [{ ...d }, { ...b }, { ...a }];
  assert.equal(mergeReload(loaded, initial, initial), loaded);
  const out = mergeReload(loaded, initial, [{ id: 5, r: 0 }, { ...b, r: 1 }, a]);   // 5 geldi, 2 okundu, 4 silindi
  assert.deepEqual(out.map((x) => [x.id, x.r]).sort(), [[1, 0], [2, 1], [5, 0]]);
  assert.equal(isoStamp('2026-12-27 10:05:00.12+00'), '2026-12-27T10:05:00.12+00:00');
  assert.equal(isoStamp('2026-12-27T10:05:00+00:00'), '2026-12-27T10:05:00+00:00');
  assert.equal(isoStamp('2026-12-27'), '2026-12-27');
});

test('bildirim izni oturum açılır açılmaz değil, uzman hesabı doğrulanınca istenir', async () => {
  const { readFileSync } = await import('node:fs');
  const oku = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  // sağlayıcı izni kendiliğinden istemez: izinli çağrı yalnız enablePush içinde
  assert.equal(oku('lib/notificationsContext.tsx').match(/registerForPush\(\)/g).length, 1);
  assert.match(oku('lib/notificationsContext.tsx'), /const enablePush = useCallback\([^]*?registerForPush\(\);\n {2}\}, \[userId\]\);/);
  assert.match(oku('screens/HomeScreen.tsx'), /if \(state\.kind === 'ready'\) enablePush\(\)/);
});
