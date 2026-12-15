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

// Rapor kısa dönem kararları (kullanıcı, 15 Aralık 2026): veriye göre kısa görünüm, R2 / L1, eşik altında sayı
test('sayım satırı ve adım işaretleri: bugün sayılmaz, başlangıçtan önceki gün yok', async () => {
  const { behaviorDayCount, stepMarks, markCount } = await import('../src/lib/daily.ts');
  const days = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'];
  const inc = [{ day: '2026-12-11', count: 3, duration_min: null }, { day: '2026-12-14', count: 1, duration_min: null }];
  const c = behaviorDayCount('frequency', inc, new Set(['2026-12-12']), days, '2026-12-14', '2026-12-11');
  assert.deepEqual(c, { events: 3, recorded: 2, empty: 1 });   // 10 Ara başlamadan önce; 13 Ara kayıtsız; bugün sayılmaz
  assert.equal(behaviorDayCount('abc', inc, new Set(), days, '2026-12-14').events, 1);
  const t = { id: 'a', start_date: '2026-12-10', end_date: null, recurring: true, repeat_kind: 'daily', repeat_days: [] };
  const ok = new Set(['a|2026-12-10', 'a|2026-12-14']);
  const m = stepMarks(t, (id, d) => ok.has(`${id}|${d}`), days);
  assert.deepEqual(m, ['ok', 'miss', 'miss', 'miss', 'ok']);
  assert.deepEqual(markCount(m, days, '2026-12-14'), { a: 1, p: 4 });
});

test('rapor veriye göre: 2 hafta seçenekte yok; kısa görünümde R2, uzunda L1; eşik altında sayı ve taslak cümle', async () => {
  const { buildTrend, WEEK_OPTIONS, KIT_NOTE } = await import('../src/lib/trendCore.ts');
  const { sampleTrendInput } = await import('../src/lib/trendSample.ts');
  assert.ok(!WEEK_OPTIONS.includes(2) && WEEK_OPTIONS[0] === 4);
  const today = '2026-12-14';
  const inp = sampleTrendInput(today);
  const long2 = buildTrend({ ...inp, weeks: 2 });   // Gelişim › Özet'in açılan kartı bu pencereyi kullanır
  assert.equal(long2.short, false);   // uzun izlenen danışan 2 haftalık pencerede "yeni" sayılmaz
  assert.match(long2.time.early.evaluation[0], /^Bu dönemde /);
  const since = '2026-12-04';   // yeni danışan: izleme son iki hafta sütununda başladı
  const fresh = { ...inp,
    behaviors: inp.behaviors.map((b) => ({ ...b, started_at: since + 'T09:00:00+03:00' })),
    tasks: inp.tasks.map((t) => ({ ...t, start_date: t.start_date < since ? since : t.start_date })) };
  const s = buildTrend({ ...fresh, weeks: 2 });
  assert.equal(s.short, true);
  for (const c of s.behaviors) assert.ok(c.daily.count.recorded + c.daily.count.empty <= c.daily.days.length - 1);
  for (const l of s.routines.lines) assert.ok(l.count && l.count.a <= l.count.p);
  for (const st of s.routines.steps) {
    assert.equal(st.marks.length, s.dailyDays.length);
    assert.ok(st.markCount.p <= s.dailyDays.length - 1);
  }
  assert.equal(s.time.enough, false);
  assert.match(s.time.early.evaluation[0], /^İlk izlenim: /);
  assert.match(s.strategy.line, /kayıt az/);   // baskı aynı
  assert.ok(s.strategy.early.rows.every((r) => r.pct === null && r.tag === null));
  assert.equal(s.strategy.kitNote, KIT_NOTE);
  const l = buildTrend({ ...sampleTrendInput(today), weeks: 12 });
  assert.equal(l.short, false);
  for (const st of l.routines.steps) { assert.equal(st.marks, null); assert.equal(st.weekRates.length, 12); }
  assert.equal(l.time.early, null);
  const f = buildTrend({ ...sampleTrendInput(today), weeks: 4 });
  assert.match(f.time.early.evaluation[0], /^Bu dönemde /);   // uzun izlenen danışanda "İlk izlenim" yazılmaz
});

test('kısa görünümde dönem, rozetler ve özet izlemenin başladığı günden düne kadar', async () => {
  const { buildTrend } = await import('../src/lib/trendCore.ts');
  const { sampleTrendInput } = await import('../src/lib/trendSample.ts');
  const today = '2026-12-15', since = '2026-12-05';
  const inp = sampleTrendInput(today);
  const fresh = { ...inp,
    behaviors: inp.behaviors.map((b) => ({ ...b, started_at: since + 'T09:00:00+03:00' })),
    incidents: inp.incidents.filter((i) => i.occurred_at.slice(0, 10) >= since),
    tasks: inp.tasks.map((t) => ({ ...t, start_date: t.start_date < since ? since : t.start_date })) };
  const s = buildTrend({ ...fresh, weeks: 12 });
  assert.equal(s.short, true);
  assert.match(s.period, /, 10 gün$/);
  assert.match(s.adequacy.badges[1], /^Ebeveyn 10 günün /);
  const few = s.digest.find((x) => x.key === 'few');
  assert.equal(few.parts.map((p) => p.text).join(''), 'Kayıt 10 gün; karşılaştırma yok, ilk sayımlar gösteriliyor.');
  assert.ok(!s.adequacy.warnings.includes('Haftaların yarısından çoğunda kayıt az'));
  assert.ok(!s.routines.stepEvaluation.some((x) => /Adım sınıfı için kayıt az/.test(x)));
  // zaman bölümü kartlarla aynı aralıktan sayar: izlemenin başladığı günden düne kadar
  const ids = new Set(fresh.behaviors.filter((b) => !b.archived).map((b) => b.id));
  const want = fresh.incidents.filter((i) => ids.has(i.behavior_id) && i.occurred_at.slice(0, 10) < today).length;
  assert.equal(s.time.total, want);
});
