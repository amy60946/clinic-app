// Kısa dönem görünümü: günlük (src/lib/daily.ts; ortak sozlesme/rapor.md §2.5). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyDays, behaviorDaily, routineDaily, dayLabel, dayTicks, dailyAlt, isShort, DAILY_DAYS } from '../src/lib/daily.ts';

const today = '2026-12-14';   // Pazartesi

test('günler: tamamlanmış son 14 gün + bugün; yeni izlemede başladığı günden, en az 7 gün + bugün', () => {
  const all = dailyDays(today);
  assert.equal(all.length, DAILY_DAYS + 1);
  assert.equal(all[0], '2026-11-30');
  assert.equal(all[14], today);
  assert.deepEqual(dailyDays(today, '2026-12-05').slice(0, 1), ['2026-12-05']);
  assert.equal(dailyDays(today, '2026-12-05').length, 10);
  assert.equal(dailyDays(today, '2026-12-12').length, 8);        // en az bir hafta + bugün
  assert.equal(dailyDays(today, '2026-11-01').length, 15);       // eski izlemede 14 gün + bugün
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
  const days = dailyDays(today);   // 30 Kas Pzt … 14 Ara Pzt
  assert.deepEqual(dayTicks(days).map((k) => days[k]), ['2026-11-30', '2026-12-07', '2026-12-14']);
  // ilk güne çok yakın pazartesi yazılmaz
  const d2 = dailyDays('2026-12-12');   // 28 Kas Cmt … 12 Ara Cmt
  assert.deepEqual(dayTicks(d2).map((k) => d2[k]), ['2026-11-28', '2026-11-30', '2026-12-07', '2026-12-12']);
  assert.deepEqual(dayTicks(d2, 3).map((k) => d2[k]), ['2026-11-28', '2026-12-07', '2026-12-12']);   // ilk güne yakın pazartesi düşer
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
  assert.ok(weekly.includes('Hafta') && weekly.includes('1') && weekly.includes('12'));
  const t2 = buildTrend({ ...sampleTrendInput(today), weeks: 2 });
  assert.ok(t2.behaviors.length > 0);
  for (const c of t2.behaviors) {
    assert.ok(c.daily, c.title);
    assert.equal(c.daily.days[c.daily.days.length - 1], today);
    assert.ok(c.daily.days.length <= 15);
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

test('Gün görünümü: yeni danışanda tam rapor, uzun izlenende yalnız verisi 4 haftadan az konular', async () => {
  const { buildDayView, dataAge, buildTrend } = await import('../src/lib/trendCore.ts');
  const { sampleTrendInput } = await import('../src/lib/trendSample.ts');
  const today = '2026-12-15', since = '2026-12-05';
  const inp = sampleTrendInput(today);
  // uzun izlenen örnek aile: az verili konu yok
  const age = dataAge(inp);
  assert.equal(age.weeklyOk, true);
  const none = buildDayView(inp);
  assert.equal(none.trend, null); assert.equal(none.partial, true);
  // yeni danışan: bütün konular 10 günlük
  const fresh = { ...inp,
    behaviors: inp.behaviors.map((b) => ({ ...b, started_at: since + 'T09:00:00+03:00' })),
    incidents: inp.incidents.filter((i) => i.occurred_at.slice(0, 10) >= since),
    tasks: inp.tasks.map((t) => ({ ...t, start_date: t.start_date < since ? since : t.start_date })) };
  const fa = dataAge(fresh);
  assert.deepEqual(fa, { days: 10, weeklyOk: false, left: 18 });
  const f = buildDayView(fresh);
  assert.equal(f.partial, false); assert.equal(f.trend.mode, 'days'); assert.equal(f.trend.short, true);
  assert.match(f.trend.period, /, 10 gün$/);
  // uzun izlenen danışana yeni bir hedef davranış: yalnız o listelenir
  const nb = { ...inp.behaviors[0], id: 'yeni', title: 'Yeni davranış', started_at: since + 'T09:00:00+03:00', created_at: since + 'T09:00:00+03:00' };
  const mixed = { ...inp, behaviors: [...inp.behaviors, nb],
    incidents: [...inp.incidents, { ...inp.incidents.find((i) => i.behavior_id === inp.behaviors[0].id), id: 'yi', behavior_id: 'yeni', occurred_at: '2026-12-10T18:00:00+03:00', created_at: '2026-12-10T18:05:00+03:00' }] };
  const m = buildDayView(mixed);
  assert.equal(m.partial, true);
  assert.deepEqual(m.trend.behaviors.map((c) => c.id), ['yeni']);
  assert.equal(m.trend.routines, null);
  // haftalık pencere verinin süresine göre kısalmaz (örnek aile 12 hafta), seçilen dönem kaydedilir
  const w = buildTrend({ ...inp, weeks: 26 });
  assert.equal(w.requested, 26); assert.ok(w.n <= 26 && w.n >= 12);
});

test('rutin kartı G1: şerit, önceki / son 7 gün, izlenen haftalar, ilk planlı gün', async () => {
  const { buildTrend } = await import('../src/lib/trendCore.ts');
  const { routineBoard } = await import('../src/lib/routineCards.ts');
  const { sampleTrendInput } = await import('../src/lib/trendSample.ts');
  const today = '2026-12-15';
  const inp = sampleTrendInput(today);
  const t = buildTrend({ ...inp, weeks: 12 });
  const b = routineBoard(inp.tasks, inp.completions, t, today);
  for (const c of b.cards) {
    assert.equal(c.strip.length, 15); assert.equal(c.strip[14].date, today);
    assert.equal(c.short, false);
    assert.ok(c.weekAP.length >= 1 && c.weekAP.length <= t.n);
    assert.equal(c.prevAP.a + c.lastAP.a <= c.prevAP.p + c.lastAP.p, true);
    for (const s of c.steps) { assert.equal(s.marks.length, 15); assert.ok(s.count14.a <= s.count14.p); }
  }
  // haftada bir gün ve son 7 günde planlı gün yok: ilk planlı gün
  const once = { ...inp.tasks[0], id: 'tek', title: 'Ailece', routine_id: 'r-tek', routine_title: 'Ailece bir hafta', start_date: '2026-12-14', recurring: true, repeat_kind: 'weekly', repeat_days: [6] };
  const b2 = routineBoard([...inp.tasks, once], inp.completions, t, today);
  const c2 = b2.cards.find((c) => c.id === 'r-tek');
  assert.equal(c2.week, null); assert.equal(c2.nextPlanned, '2026-12-19'); assert.equal(c2.short, true);
});

test('rapor şeritleri yalnız 15–27 tamamlanmış günde iki satırdır', async () => {
  const { reportPreviousDays, reportRows } = await import('../src/lib/daily.ts');
  const { addDays } = await import('../src/lib/metrics.ts');
  for (const n of [10, 14, 15, 20, 27, 28, 40]) {
    const start = addDays(today, -n);
    const rows = reportRows(reportPreviousDays(today, start), dailyDays(today, start));
    const split = n > 14 && n < 28;
    assert.deepEqual(rows.map((r) => r.days.length), split ? [n - 14, 15] : [Math.min(n, 14) + 1]);
    const dates = rows.flatMap((r) => r.days);
    assert.deepEqual(dates, dates.map((_, i) => addDays(today, i + 1 - dates.length)));
  }
});

test('Yazdır: HD1 ve G1 bütün 20 günü gösterir, son 14 günü sayar', async () => {
  const { buildDayView, buildTrend } = await import('../src/lib/trendCore.ts');
  const { sampleTrendInput } = await import('../src/lib/trendSample.ts');
  const { buildTrendHtml } = await import('../src/lib/trendHtml.ts');
  const sample = sampleTrendInput(today);
  const start = '2026-11-24';
  const b = { ...sample.behaviors[0], started_at: start + 'T12:00:00Z', log_types: ['frequency'] };
  const task = { ...sample.tasks[0], start_date: start, repeat_kind: 'daily', recurring: true, end_date: null };
  const incidents = [start, '2026-12-10', today].map((date) => ({ ...sample.incidents[0], behavior_id: b.id,
    occurred_at: date + 'T12:00:00Z', created_at: date + 'T12:00:00Z', count: 6, duration_min: 45 }));
  const input = { ...sample, today, behaviors: [b], tasks: [task], incidents, completions: [], events: [], noneDays: [], abc: [] };
  const print = (t) => buildTrendHtml(t, { view: 'u', child: 'Ada', age: '', clinician: '', prepared: today });
  const { trend } = buildDayView(input);
  assert.equal(trend.behaviors[0].daily.count.events, 6);
  assert.equal(trend.routines.lines[0].count.days, 14);
  assert.equal(trend.routines.steps[0].previous.length, 6);
  const html = print(trend);
  assert.equal(html.match(/class="hd1"/g)?.length, 2);
  assert.doesNotMatch(html, /<polyline/);
  assert.match(html, /Son 20 gün · günlük/);
  assert.match(html, /Önceki 6 gün/);
  assert.match(html, /Son 14 gün/);
  assert.match(html, /13 gün kayıt yok · son 14 gün/);
  assert.match(html, /bugün, sayılmaz/);
  const sparse = buildTrend({ ...input, weeks: 4, tasks: [], behaviors: [{ ...b, log_types: ['duration'] }], incidents: [incidents[1]] });
  const weekly = print(sparse);
  assert.match(weekly, /class="hd1"/);
  assert.match(weekly, /height="32"/);
  assert.match(weekly, /45 dk/);
});
