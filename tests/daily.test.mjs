// Kısa dönem görünümü: günlük (src/lib/daily.ts; ortak sozlesme/rapor.md §2.5). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyDays, behaviorDaily, routineDaily, dayLabel, dayTicks, dailyAlt, isShort, DAILY_DAYS } from '../src/lib/daily.ts';

const today = '2026-12-14';   // Pazartesi

test('günler: bugün dahil son 14 gün; yeni izlemede başladığı günden, en az 7 gün', () => {
  const all = dailyDays(today);
  assert.equal(all.length, DAILY_DAYS);
  assert.equal(all[0], '2026-12-01');
  assert.equal(all[13], today);
  assert.deepEqual(dailyDays(today, '2026-12-05').slice(0, 1), ['2026-12-05']);
  assert.equal(dailyDays(today, '2026-12-05').length, 10);
  assert.equal(dailyDays(today, '2026-12-12').length, 7);        // en az bir hafta
  assert.equal(dailyDays(today, '2026-11-01').length, 14);       // eski izlemede 14 gün
});

test('isShort: izlemenin kapsadığı hafta sütunu en çok 2 ise günlük', () => {
  assert.equal(isShort(2, 0), true);      // "son 2 hafta" seçimi
  assert.equal(isShort(12, 10), true);    // son iki sütunda başladı
  assert.equal(isShort(12, 9), false);    // 3 sütun: haftalık
  assert.equal(isShort(12, 0), false);
  assert.equal(isShort(12, 12), true);    // bu hafta başladı (pencereden sonra)
  assert.equal(isShort(4, -3), false);    // pencereden önce başladı
});

test('hedef davranış: kayıt yok (null) ile 0 ayrı; sıklık toplamı, ABC sayısı, süre toplam dakika', () => {
  const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
  const inc = [
    { day: '2026-12-11', count: 3, duration_min: 4 },
    { day: '2026-12-11', count: null, duration_min: 6 },
    { day: '2026-12-13', count: 2, duration_min: null },
  ];
  const action = new Set(['2026-12-12']);
  assert.deepEqual(behaviorDaily('frequency', inc, action, days), [null, 4, 0, 2]);
  assert.deepEqual(behaviorDaily('abc', inc, action, days), [null, 2, 0, 1]);
  assert.deepEqual(behaviorDaily('duration', inc, action, days), [null, 10, 0, null]);   // süresi yazılmamış olay 0 dk değil
  // izleme başlamadan önceki gün kayıt yok sayılır
  assert.deepEqual(behaviorDaily('abc', inc, new Set(['2026-12-10', '2026-12-12']), days, '2026-12-11'), [null, 2, 0, 1]);
});

test('rutin: onaylanan / planlanan, planlı adım yoksa boş', () => {
  const step = (id, days) => ({ id, title: id, start_date: '2026-12-01', end_date: null, recurring: true, repeat_kind: 'weekly', repeat_days: days });
  const steps = [step('a', [1, 2, 3, 4, 5]), step('b', [1, 3, 5])];
  const ok = new Set(['a|2026-12-07', 'b|2026-12-07', 'a|2026-12-08']);
  const days = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-13'];   // Paz, Pzt, Sal, Paz
  assert.deepEqual(routineDaily(steps, (id, d) => ok.has(`${id}|${d}`), days), [null, 100, 100, null]);
  assert.deepEqual(routineDaily(steps, () => false, ['2026-12-10']), [0]);
});

test('etiketler: "Pzt 7 Ara"; ilk gün, pazartesiler ve bugün; ekran okuyucu metni', () => {
  assert.equal(dayLabel('2026-12-07'), 'Pzt 7 Ara');
  assert.equal(dayLabel('2026-12-14'), 'Pzt 14 Ara');
  assert.equal(dayLabel('2026-01-04'), 'Paz 4 Oca');
  const days = dailyDays(today);   // 1 Ara Sal … 14 Ara Pzt
  assert.deepEqual(dayTicks(days).map((k) => days[k]), ['2026-12-01', '2026-12-07', '2026-12-14']);
  // ilk güne çok yakın pazartesi yazılmaz
  const d2 = dailyDays('2026-12-12');   // 29 Kas Paz … 12 Ara Cmt
  assert.deepEqual(dayTicks(d2).map((k) => d2[k]), ['2026-11-29', '2026-11-30', '2026-12-07', '2026-12-12']);
  assert.deepEqual(dayTicks(d2, 3).map((k) => d2[k]), ['2026-11-29', '2026-12-07', '2026-12-12']);   // ilk güne yakın pazartesi düşer
  assert.match(dailyAlt('Uyku', 'dk', ['2026-12-14'], [null], today), /kayıt yok ya da süre yazılmamış/);
  const alt = dailyAlt('Vurma', 'olay', ['2026-12-13', '2026-12-14'], [null, 2], today);
  assert.match(alt, /13 Aralık Pazar kayıt yok/);
  assert.match(alt, /14 Aralık Pazartesi \(bugün, gün bitmedi\) 2 olay/);
  assert.match(dailyAlt('Sabah', '%', ['2026-12-14'], [null], today), /planlı adım yok/);
});

test('rapor modeli: 2 haftalık pencerede grafikler günlük, 12 haftalıkta haftalık; ölçek karışmaz', async () => {
  const { buildTrend } = await import('../src/lib/trendCore.ts');
  const { sampleTrendInput } = await import('../src/lib/trendSample.ts');
  const { behaviorChart, dailyBehaviorChart, dailyRoutineChart } = await import('../src/lib/trendCharts.ts');
  const t12 = buildTrend(sampleTrendInput(today));
  assert.ok(t12.behaviors.length > 0);
  assert.ok(t12.behaviors.every((c) => c.daily === null));
  assert.ok(t12.routines.lines.every((l) => l.daily === null));
  const weekly = behaviorChart(t12.behaviors[0], t12.weeks, 'u').shapes.filter((s) => s.t === 'text').map((s) => s.s);
  assert.ok(weekly.includes('1. hafta'));
  const t2 = buildTrend({ ...sampleTrendInput(today), weeks: 2 });
  assert.ok(t2.behaviors.length > 0);
  for (const c of t2.behaviors) {
    assert.ok(c.daily, c.title);
    assert.equal(c.daily.days[c.daily.days.length - 1], today);
    assert.ok(c.daily.days.length <= 14);
    const ch = dailyBehaviorChart(c, c.daily, today);
    const texts = ch.shapes.filter((s) => s.t === 'text').map((s) => s.s);
    assert.ok(!texts.some((x) => /hafta/.test(x)), 'günlük grafikte hafta etiketi yok');
    assert.ok(texts.includes(c.main === 'duration' ? 'Günlük dk' : 'Günlük olay'));
    assert.match(ch.alt, /günlük/);
    // bant, ortanca ve eksik hafta çizilmez: yalnız ızgara, eksen, müdahale (kesikli INK) çizgileri
    assert.ok(!ch.shapes.some((s) => s.t === 'rect' && s.w > 8));   // süre işareti 8 px kare; bant yok
  }
  assert.ok(t2.routines.lines.length > 0);
  for (const l of t2.routines.lines) assert.equal(l.daily.length, t2.dailyDays.length);
  const rc = dailyRoutineChart(t2.routines.lines, t2.dailyDays, today);
  assert.match(rc.alt, /Rutin başına günlük onay oranı/);
  assert.ok(rc.shapes.some((s) => s.t === 'text' && s.s === 'Günlük onay %'));
});

test('günlük rutin grafiği: aralıkta eklenen adım kesikli çizgiyle, aralık dışındaki ve ilk gün çizilmez', async () => {
  const { dailyRoutineChart } = await import('../src/lib/trendCharts.ts');
  const days = dailyDays('2026-12-14');
  const line = { title: 'Sabah rutini', style: 'solid', daily: days.map(() => 50),
    addDays: [{ day: '2026-12-04', step: 'Kitap oku' }, { day: days[0], step: 'İlk' }, { day: '2026-11-20', step: 'Eski' }] };
  const ch = dailyRoutineChart([line], days, '2026-12-14');
  const labels = ch.shapes.filter((s) => s.t === 'text' && / eklendi$/.test(s.s)).map((s) => s.s);
  assert.deepEqual(labels, ['Kitap oku eklendi']);
  const lab = ch.shapes.find((s) => s.t === 'text' && s.s === 'Kitap oku eklendi');
  assert.ok(lab.x >= 84 || lab.y === 25);   // sol üstteki "Günlük onay %" başlığına binmez
  const near = dailyRoutineChart([{ ...line, addDays: [{ day: days[1], step: 'Diş fırçala' }] }], days, '2026-12-14', 320);
  const nl = near.shapes.find((s) => s.t === 'text' && / eklendi$/.test(s.s));
  assert.ok(nl.x < 84 && nl.y === 25);   // başlığın altındaki satıra iner
  const none = dailyRoutineChart([{ ...line, addDays: [] }], days, '2026-12-14');
  assert.ok(!none.shapes.some((s) => s.t === 'text' && / eklendi$/.test(s.s)));
});
