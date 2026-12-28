// Ev Rutinleri › Rutin analizi (src/lib/routineInsights.ts; ortak sozlesme/rapor.md §3.3b). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/metrics.ts';
import { routineInsights } from '../src/lib/routineInsights.ts';

const TODAY = '2026-12-02';          // çarşamba; pencere 7 Eylül – 29 Kasım 2026
const START = '2026-09-07';
const LAST4 = '2026-11-02';
const LAST6 = '2026-10-19';
const T = (id, p = {}) => ({ id, title: id, emoji: '', skill: '', start_date: '2026-06-01', end_date: null, recurring: true,
  repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true, ...p });
const C = (task_id, date, status = 'approved', p = {}) => ({ task_id, date, status, child_done_at: null, reviewed_at: null,
  decline_reason: null, parent_note: null, ...p });
const days = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, i));
const sec = (r, key) => r.sections.find((s) => s.key === key);
const clean = (r) => {
  for (const s of r.sections) {
    for (const x of [s.headline, s.headlineNote, ...s.evaluation, ...s.advice, ...s.rows.flatMap((w) => [w.label, w.value, w.note ?? ''])]) {
      assert.ok(!/undefined|NaN|null/.test(x), `${s.key}: ${x}`);
    }
  }
};

test('boş veri: dört bölüm, hepsi az veri', () => {
  const r = routineInsights([], [], TODAY);
  assert.equal(r.weeks, 0);   // 13 Aralık 2026: başlık gerçek veri süresini yazar
  for (const s of r.sections) assert.equal(s.stage.text, 'Kayıt yok');
  assert.deepEqual(r.sections.map((s) => s.key), ['skill', 'motivation', 'decline', 'reject']);
  for (const s of r.sections) {
    assert.equal(s.enough, false);
    assert.deepEqual(s.evaluation, [s.need]);
    assert.deepEqual(s.advice, []);
  }
  assert.equal(sec(r, 'motivation').need, 'Ebeveyn incelemede bu soruyu en az 5 kez yanıtlayınca görünür.');
  assert.equal(sec(r, 'decline').need, 'En az 3 "Yapamam" kaydı olunca görünür.');
  assert.equal(sec(r, 'reject').need, 'En az 3 onaylanmayan kayıt olunca görünür.');
  clean(r);
});

test('beceri: yön, en düşük alan ve kaçan gün kümesi', () => {
  const tasks = [
    T('dis', { title: 'Diş fırçalama', skill: 'strength', reminder: '07:30', routine_id: 'r1', routine_title: 'Sabah rutini' }),
    T('canta', { title: 'Çanta hazırlama', skill: 'focus', reminder: '07:45', routine_id: 'r1', routine_title: 'Sabah rutini' }),
    T('masa', { title: 'Masa kurma', skill: 'teamwork', reminder: '19:00' }),
  ];
  const comps = [];
  // Güç: ilk 4 hafta %50, son 4 hafta %100 → arttı
  days(START, 28).forEach((d, i) => { if (i % 2 === 0) comps.push(C('dis', d)); });
  days(LAST4, 28).forEach((d) => comps.push(C('dis', d)));
  // Odak: ilk 4 hafta %50, son 4 hafta %25 → azaldı, en düşük; kaçanlar hep Sabah rutininde, sabah
  days(START, 28).forEach((d, i) => { if (i % 2 === 0) comps.push(C('canta', d)); });
  days(LAST4, 28).forEach((d, i) => { if (i % 4 === 0) comps.push(C('canta', d)); });
  // Takım Çalışması: %100 → %100 (değişmedi, ≥ 90 ve ≥ 20 gün)
  days(START, 28).forEach((d) => comps.push(C('masa', d)));
  days(LAST4, 28).forEach((d) => comps.push(C('masa', d)));
  const s = sec(routineInsights(tasks, comps, TODAY), 'skill');
  assert.equal(s.enough, true);
  assert.equal(s.headline, '%25');
  assert.equal(s.headlineNote, 'Odak');
  assert.equal(s.tag.text, '↓ Azaldı · olumsuz');
  assert.deepEqual(s.rows.map((r) => [r.label, r.value, r.note]), [
    ['Güç', '%50 → %100', '↑ Arttı · olumlu'],
    ['Odak', '%50 → %25', '↓ Azaldı · olumsuz'],
    ['Takım Çalışması', '%100 → %100', '= Değişmedi'],
  ]);
  assert.deepEqual(s.evaluation, [
    'Güç: onay oranı ilk 4 haftada %50 iken son 4 haftada %100\'e çıktı (olumlu).',
    'Odak: onay oranı ilk 4 haftada %50 iken son 4 haftada %25\'e düştü (olumsuz).',
    'En düşük onay oranı Odak alanında (%25): kaçan günlerin çoğu Sabah rutini içinde, sabah saatlerinde.',
  ]);
  assert.deepEqual(s.advice, [
    'Odak adımlarını küçültmeyi ya da saatini değiştirmeyi aileyle konuşun.',
    'Güç alanında hatırlatmayı azaltmayı konuşun.',
  ]);
});

test('beceri: ilk 4 hafta yetersizse karşılaştırma ve etiket yok; son 4 hafta da yetersizse az veri', () => {
  // ilk 4 haftada planlı değil (adım son 4 haftada başladı) → yön yok, "Diğer" adı
  const tasks = [T('a', { start_date: LAST4 })];
  const comps = days(LAST4, 28).map((d) => C('a', d));
  const s = sec(routineInsights(tasks, comps, TODAY), 'skill');
  assert.equal(s.enough, true);
  assert.deepEqual(s.rows.map((r) => ({ label: r.label, value: r.value, note: r.note })), [{ label: 'Diğer', value: '%100', note: '' }]);
  assert.deepEqual(s.evaluation, ['İlk 4 haftayla karşılaştırmak için yeterli planlı gün yok; son 4 haftanın oranları aşağıda.']);
  assert.equal(s.tag, null);
  // ilk 4 haftada birkaç planlı gün olsa da (10'dan az) "%0 → %100" yazılmaz
  const part = sec(routineInsights([T('c', { start_date: addDays(LAST4, -3) })], days(LAST4, 28).map((d) => C('c', d)), TODAY), 'skill');
  assert.deepEqual(part.rows.map((r) => ({ label: r.label, value: r.value, note: r.note })), [{ label: 'Diğer', value: '%100', note: '' }]);
  // son 4 haftada 10'dan az planlı gün → bölüm az veri
  const few = sec(routineInsights([T('b', { start_date: addDays(LAST4, 20) })], [], TODAY), 'skill');
  assert.equal(few.enough, false);
  assert.deepEqual(few.advice, []);
});

test('motivasyon: sayılar, kolaylaşma ve adım kümesi', () => {
  const tasks = [T('canta', { title: 'Çanta hazırlama', reminder: '07:45' }), T('dis', { title: 'Diş fırçalama', reminder: '20:00' })];
  const comps = [
    ...days(START, 6).map((d, i) => C(i < 3 ? 'canta' : 'dis', d, 'approved', { motivation: 5 })),   // ilk 6 hafta: zor
    ...days(LAST6, 6).map((d) => C('dis', d, 'approved', { motivation: 1 })),                          // son 6 hafta: kolay
    C('dis', addDays(LAST6, 10), 'approved', { motivation: 3 }),
  ];
  const s = sec(routineInsights(tasks, comps, TODAY), 'motivation');
  assert.equal(s.enough, true);
  assert.equal(s.headline, '6 / 13');
  assert.equal(s.headlineNote, 'zor yanıt');
  assert.deepEqual(s.rows.map((r) => r.value), ['6', '1', '6']);
  assert.equal(s.tag.text, '↓ Kolaylaşıyor · olumlu');
  assert.equal(s.tag.good, true);
  assert.deepEqual(s.evaluation, [
    'Ebeveyn 13 incelemede yanıt verdi: 6 kolay, 1 orta, 6 zor.',
    'Son 6 haftada motive etmek kolaylaşıyor (olumlu).',
    'Zor yanıtların 3 tanesi "Çanta hazırlama" adımında.',
  ]);
  assert.deepEqual(s.advice, ['"Çanta hazırlama" adımına başlamayı kolaylaştıran bir ilk hareketi (ör. birlikte başlamak) aileyle konuşun.']);
});

test('motivasyon: zorlaşma, gün bölümü kümesi; az yanıtta az veri', () => {
  const tasks = [T('canta', { title: 'Çanta hazırlama', reminder: '07:45' })];
  const comps = [
    ...days(START, 5).map((d) => C('canta', d, 'approved', { motivation: 1 })),
    ...days(LAST6, 5).map((d) => C('canta', d, 'approved', { motivation: 5 })),
  ];
  const s = sec(routineInsights(tasks, comps, TODAY), 'motivation');
  assert.equal(s.tag.text, '↑ Zorlaşıyor · olumsuz');
  assert.equal(s.tag.good, false);
  assert.ok(s.evaluation.includes('Son 6 haftada motive etmek zorlaşıyor (olumsuz).'));
  assert.ok(s.evaluation.includes('Zor yanıtların 5 tanesi "Çanta hazırlama" adımında, çoğu sabah saatlerinde.'));
  const few = sec(routineInsights(tasks, comps.slice(0, 4), TODAY), 'motivation');
  assert.equal(few.enough, false);
  assert.equal(few.headline, '0 / 4');
});

test('"Yapamam": baskın neden, adım kümesi ve nedene göre öneri', () => {
  const tasks = [T('giy', { title: 'Giyinme', reminder: '07:30' }), T('dis', { title: 'Diş fırçalama', reminder: '20:00' })];
  const mk = (reason, ids) => ids.map(([id, d]) => C(id, d, 'declined', { decline_reason: reason }));
  const comps = [
    ...mk('no_time', [['giy', '2026-11-02'], ['giy', '2026-11-03'], ['giy', '2026-11-04'], ['giy', '2026-11-05']]),
    ...mk('hard', [['dis', '2026-11-10']]),
    ...mk(null, [['dis', '2026-11-11']]),
  ];
  const s = sec(routineInsights(tasks, comps, TODAY), 'decline');
  assert.equal(s.enough, true);
  assert.equal(s.headline, '6 kez');
  assert.equal(s.headlineNote, '"Yapamam"');
  assert.equal(s.tag.text, 'az veri');
  assert.deepEqual(s.rows.map((r) => `${r.label}: ${r.value}`), ['Vaktim yok: 4 kez', 'Zor geldi: 1 kez', 'Neden belirtilmedi: 1 kez']);
  assert.deepEqual(s.evaluation, [
    'Çocuk 6 kez "Yapamam" dedi; en sık neden: vaktim yok (4).',
    '4 tanesi "Giyinme" adımında.',
    'Çoğu sabah saatlerinde.',
    'Çoğu hafta içinde.',
  ]);
  assert.deepEqual(s.advice, ['"Giyinme": adımın saatini ya da gününü değiştirmeyi aileyle konuşun.']);

  // dağınık nedenler, adım kümesi yok → seansta sor; hafta sonu kümesi
  const spread = [
    C('giy', '2026-11-07', 'declined', { decline_reason: 'hard' }), C('dis', '2026-11-08', 'declined', { decline_reason: 'no_time' }),
    C('giy', '2026-11-14', 'declined', { decline_reason: 'did_not_want' }), C('dis', '2026-11-15', 'declined', { decline_reason: 'other' }),
  ];
  const d = sec(routineInsights(tasks, spread, TODAY), 'decline');
  assert.deepEqual(d.evaluation, ['Çocuk 4 kez "Yapamam" dedi; nedenler dağınık.', 'Çoğu hafta sonunda.']);
  assert.deepEqual(d.advice, ['Nedenini seansta sorun.']);

  const hard = sec(routineInsights(tasks, mk('hard', [['giy', '2026-11-02'], ['dis', '2026-11-03'], ['giy', '2026-11-07']]), TODAY), 'decline');
  assert.deepEqual(hard.advice, ['Adımı küçültmeyi (ör. ilk hareketi ayrı adım yapmak) aileyle konuşun.']);
  const want = sec(routineInsights(tasks, mk('did_not_want', [['giy', '2026-11-02'], ['dis', '2026-11-03'], ['giy', '2026-11-07']]), TODAY), 'decline');
  assert.deepEqual(want.advice, ['Adımın sırasını ya da zamanını çocuğun seçmesini aileyle konuşun.']);
  // pencere dışı kayıt sayılmaz
  assert.equal(sec(routineInsights(tasks, mk('hard', [['giy', '2026-12-01'], ['giy', '2026-09-01']]), TODAY), 'decline').headline, '0 kez');
});

test('"Yapamam" yönü: en az 10 kayıtta ilk 6 / son 6 hafta', () => {
  const tasks = [T('giy', { title: 'Giyinme' })];
  const comps = [...days(START, 8), ...days(LAST6, 2)].map((d) => C('giy', d, 'declined', { decline_reason: 'hard' }));
  const s = sec(routineInsights(tasks, comps, TODAY), 'decline');
  assert.equal(s.tag.text, '↓ Azaldı · olumlu');
});

test('onaylanmayanlar: sayım, en çok üç adım, notlar yeniden eskiye', () => {
  const tasks = ['a', 'b', 'c', 'd'].map((id) => T(id, { title: `Adım ${id}`, reminder: id === 'a' ? '19:00' : null }));
  const comps = [
    C('a', '2026-11-02', 'rejected', { parent_note: 'Yarım kaldı' }),
    C('a', '2026-11-03', 'retry'),
    C('a', '2026-11-04', 'rejected', { parent_note: ' Acele etti ' }),
    C('b', '2026-11-05', 'rejected', { parent_note: 'Unuttu' }),
    C('c', '2026-11-06', 'rejected'),
    C('d', '2026-10-01', 'rejected', { parent_note: 'Eski not' }),
    C('a', '2026-11-09', 'approved', { parent_note: 'Onaylandı, sayılmaz' }),
  ];
  const s = sec(routineInsights(tasks, comps, TODAY), 'reject');
  assert.equal(s.enough, true);
  assert.equal(s.headline, '6 kez');
  assert.equal(s.headlineNote, 'onaylanmadı');
  assert.deepEqual(s.rows.map((r) => `${r.label}: ${r.value}`), ['Adım a: 3 kez', 'Adım b: 1 kez', 'Adım c: 1 kez']);
  assert.deepEqual(s.notes.map((n) => `${n.date} ${n.step}: ${n.text}`), [
    '2026-11-05 Adım b: Unuttu', '2026-11-04 Adım a: Acele etti', '2026-11-02 Adım a: Yarım kaldı', '2026-10-01 Adım d: Eski not',
  ]);
  assert.deepEqual(s.evaluation, ['Ebeveyn 6 kez onaylamadı; 4 tanesinde not yazdı.', '3 tanesi "Adım a" adımında.', '3 tanesi akşam saatlerinde.', 'Çoğu hafta içinde.']);
  assert.deepEqual(s.advice, ['"Adım a" adımında neyin "yapıldı" sayılacağını aileyle netleştirin.']);

  const plain = sec(routineInsights(tasks, [C('b', '2026-11-02', 'rejected'), C('c', '2026-11-03', 'rejected'), C('d', '2026-11-07', 'retry')], TODAY), 'reject');
  assert.deepEqual(plain.evaluation, ['Ebeveyn 3 kez onaylamadı; hiç not yazmadı.']);
  assert.deepEqual(plain.advice, ['Onaylanmayan adımlarda beklentiyi seansta netleştirin.']);
  assert.equal(sec(routineInsights(tasks, comps.slice(0, 2), TODAY), 'reject').enough, false);
});

test('veri süresi etiketi: kart başına hafta ve kademe', async () => {
  const { dataStage, spanWeeks } = await import('../src/lib/dataStage.ts');
  assert.deepEqual(dataStage(1, 5), { label: 'İlk izlenim', weeks: 1, text: 'İlk kayıtlar · 1 hafta', early: true });
  assert.equal(dataStage(3, 5).text, 'İlk kayıtlar · 3 hafta');
  assert.equal(dataStage(8, 5).text, 'Eğilim · 8 hafta');
  assert.equal(dataStage(5, 6).label, 'Erken sinyal');
  assert.equal(spanWeeks('2026-12-01', '2026-12-06', 12), 1);
  assert.equal(spanWeeks('2026-11-23', '2026-12-06', 12), 2);
  assert.equal(spanWeeks('2025-01-01', '2026-12-06', 12), 12);
});

test('"Yapamam" önerisi: neden adımın kendi kayıtlarından; "çoğu" yalnız yarıdan fazlaysa', () => {
  // A: 4 kez zaman yok; B ve C: 3'er kez zor. Genel baskın neden "zor", A'nın nedeni zaman
  const tasks = [T('A', { reminder: '08:00' }), T('B', { reminder: '13:00' }), T('C', { reminder: '19:00' })];
  const d = days('2026-11-02', 28);
  const no = (id, day, r) => C(id, day, 'declined', { decline_reason: r });
  const list = [...[0, 1, 2, 3].map((k) => no('A', d[k], 'no_time')), ...[7, 8, 9].map((k) => no('B', d[k], 'hard')), ...[14, 15, 16].map((k) => no('C', d[k], 'hard'))];
  const s = sec(routineInsights(tasks, list, TODAY), 'decline');
  assert.match(s.evaluation[0], /en sık neden: .*\(6\)/);
  assert.match(s.advice[0], /^"A": adımın saatini ya da gününü değiştirmeyi/);
  assert.ok(s.evaluation.includes('4 tanesi sabah saatlerinde.'), s.evaluation.join(' | '));
  assert.ok(!s.evaluation.some((x) => /Çoğu sabah/.test(x)));
});
