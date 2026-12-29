// Seans planlama yardımcıları (src/lib/sessionCore.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepTasks, stripSummary, splitThisMonth, trDay, trTime, trToIso, layoutDay, canMarkDone, noteDue, attendance, weeklyCells, prepSummary, STATUS_META, outcomeOf, isOfferLeftover,
         seriesDates, weekdayOf, mondayOfDay, sessionWhen } from '../src/lib/sessionCore.ts';

const S = (p = {}) => ({ id: 's', clinic_id: 'k', clinician_id: 'd1', link_id: 'L', title: null, series_id: null, starts_at: '2026-11-11T12:00:00.000Z',
  duration_min: 45, kind: 'individual', mode: 'in_person', status: 'planned', cancel_reason: null, visible_to_family: true,
  booked_by: 'clinic', family_response: null, family_note: null, family_responded_at: null, package_id: null, waitlist_id: null,
  offer_expires_at: null, external_uid: null, created_at: '', updated_at: '', ...p });

test('Türkiye saati: gün ve saat, geri çevirme', () => {
  assert.equal(trDay('2026-11-11T22:30:00Z'), '2026-11-12');
  assert.equal(trTime('2026-11-11T12:00:00Z'), '15:00');
  assert.equal(trToIso('2026-11-11', '15:00'), '2026-11-11T12:00:00.000Z');
  assert.equal(weekdayOf('2026-11-11'), 3);
  assert.equal(mondayOfDay('2026-11-15'), '2026-11-09');
  assert.equal(sessionWhen(S()), '11 Kas Çar · 15:00–15:45');
});

test('gün düzeni: çakışanlar yan yana, ayrık olan tek sütun', () => {
  const a = S({ id: 'a', starts_at: trToIso('2026-11-11', '10:00'), duration_min: 60 });
  const b = S({ id: 'b', starts_at: trToIso('2026-11-11', '10:30'), duration_min: 45 });
  const c = S({ id: 'c', starts_at: trToIso('2026-11-11', '13:00'), duration_min: 45 });
  const p = layoutDay([c, b, a], 9 * 60, 1);
  const by = Object.fromEntries(p.map((x) => [x.item.id, x]));
  assert.deepEqual([by.a.col, by.a.cols, by.b.col, by.b.cols, by.c.col, by.c.cols], [0, 2, 1, 2, 0, 1]);
  assert.equal(by.a.top, 60);
  assert.equal(by.c.top, 240);
});

test('işaretleme seans saatinden sonra; not bekleyenler', () => {
  const now = new Date('2026-11-11T08:00:00Z');
  assert.equal(canMarkDone('2026-11-11T12:00:00Z', now), false);
  assert.equal(canMarkDone('2026-11-11T08:20:00Z', now), true);   // en çok 30 dk önce
  assert.equal(canMarkDone('2026-11-10T12:00:00Z', now), true);
  const done = [S({ id: 'd1', status: 'done', starts_at: '2026-11-09T12:00:00Z' }), S({ id: 'd2', status: 'done', starts_at: '2026-11-10T12:00:00Z' }),
                S({ id: 'old', status: 'done', starts_at: '2026-10-01T12:00:00Z' }), S({ id: 'blk', status: 'done', link_id: null, starts_at: '2026-11-10T09:00:00Z' })];
  const recs = { d1: { session_id: 'd1', attendees: [], observation: 'x', worked: null, next_step: null, agenda: [], homework: [], author_id: null, updated_at: '' } };
  assert.deepEqual(noteDue(done, recs, now).map((s) => s.id), ['d2']);
});

test('iki sayaç: yapıldı ve yapılmadı (eski geç iptal ve iptal yapılmadı, ertelenen ve teklif kalıntısı sayılmaz)', () => {
  const now = new Date('2026-11-20T00:00:00Z');
  const ss = [S({ id: '1', status: 'done' }), S({ id: '2', status: 'done', starts_at: '2026-11-04T12:00:00Z' }), S({ id: '3', status: 'no_show' }),
              S({ id: '4', status: 'late_cancel' }), S({ id: '5', status: 'cancelled' }), S({ id: '6', status: 'postponed' }),
              S({ id: '7', status: 'planned' }),                                                    // geçmişte işaretlenmemiş: sayılmaz
              S({ id: '8', status: 'cancelled', waitlist_id: 'w' }), S({ id: '9', status: 'offered', starts_at: '2026-11-21T12:00:00Z' }),
              S({ id: '10', status: 'cancelled', starts_at: '2026-11-27T12:00:00Z' }),            // gelecekte: sayılmaz
              S({ id: '11', status: 'planned', starts_at: '2026-11-25T12:00:00Z' }), S({ id: '12', status: 'planned', starts_at: '2026-11-22T12:00:00Z' })];
  const a = attendance(ss, now);
  assert.deepEqual([a.done, a.missed, a.next?.id], [2, 3, '12']);
  assert.deepEqual(Object.keys(a).sort(), ['done', 'missed', 'next']);
});

test('durum etiketleri ve seçim: yalnız Yapıldı / Yapılmadı, gelecekteki seans Planlandı', () => {
  assert.equal(STATUS_META.done.label, 'Yapıldı');
  for (const st of ['no_show', 'late_cancel', 'cancelled']) assert.equal(STATUS_META[st].label, 'Yapılmadı');
  assert.equal(STATUS_META.planned.label, 'Planlandı');
  assert.ok(!Object.values(STATUS_META).some((m) => /Gelmedi|Geç iptal|İptal/.test(m.label)));
  assert.deepEqual(['done', 'no_show', 'late_cancel', 'cancelled', 'postponed', 'planned', 'offered'].map(outcomeOf),
    ['done', 'no_show', 'no_show', 'no_show', null, null, null]);
  assert.equal(isOfferLeftover(S({ status: 'offered' })), true);
  assert.equal(isOfferLeftover(S({ status: 'cancelled', waitlist_id: 'w' })), true);
  assert.equal(isOfferLeftover(S({ status: 'planned', waitlist_id: 'w' })), false);   // aile kabul etti: görünür
  assert.equal(isOfferLeftover(S({ status: 'cancelled' })), false);
});

test('haftalık hücreler: yapıldı > yapılmadı > planlandı; ertelenen ve teklif kalıntısı yok sayılır', () => {
  const cells = weeklyCells([S({ status: 'cancelled', starts_at: '2026-11-03T12:00:00Z' }), S({ status: 'done', starts_at: '2026-11-04T12:00:00Z' }),
                             S({ status: 'late_cancel', starts_at: '2026-11-11T12:00:00Z' }), S({ status: 'planned', starts_at: '2026-11-12T12:00:00Z' }),
                             S({ status: 'postponed', starts_at: '2026-10-27T12:00:00Z' }), S({ status: 'offered', starts_at: '2026-10-28T12:00:00Z' }),
                             S({ status: 'planned', starts_at: '2026-11-19T12:00:00Z' })], '2026-11-19', 4);
  assert.deepEqual(cells.map((c) => [c.start, c.status, c.count]),
    [['2026-10-26', null, 0], ['2026-11-02', 'done', 2], ['2026-11-09', 'no_show', 2], ['2026-11-16', 'planned', 1]]);
});

test('seans öncesi özet: son yapılan seanstan bu yana, gündem', () => {
  const task = { id: 't', title: 'Dişlerini fırçala', emoji: '', skill: 'focus', start_date: '2026-10-01', end_date: null, recurring: true,
                 repeat_kind: 'daily', repeat_days: [], reminder: null, requires_review: true };
  const comps = [];
  for (let d = 1; d <= 9; d++) comps.push({ task_id: 't', date: `2026-11-0${d}`, status: d <= 3 ? 'approved' : d % 2 ? 'declined' : 'approved', child_done_at: null, reviewed_at: null, decline_reason: 'no_time', parent_note: null });
  const abc = [{ id: 'a', occurred_at: '2026-11-06T17:00:00Z', antecedent: 'Tablet süresi bitti', behavior: 'İtiraz', consequence: 'Zamanlayıcı', intensity: 2 }];
  const target = S({ id: 'now', starts_at: '2026-11-11T12:00:00Z' });
  const prev = S({ id: 'prev', status: 'done', starts_at: '2026-11-04T12:00:00Z' });
  const p = prepSummary(target, [prev, target], { tasks: [task], completions: comps, abc },
    { pending: [{ title: 'Kıyafetini akşamdan hazırla' }], declineTop: 'Zaman yetmedi' }, new Date('2026-11-11T08:00:00Z'));
  assert.equal(p.since, '2026-11-04');
  assert.equal(p.sinceSession, true);
  assert.equal(p.abc.length, 1);
  assert.equal(p.pending, 1);
  assert.ok(p.agenda.some((x) => x.text.startsWith('"Yapamam"')));
  assert.ok(p.declined > 0);
});

test('seri tarihleri', () => {
  assert.deepEqual(seriesDates('2026-11-11T12:00:00.000Z', 'biweekly', 3), ['2026-11-11T12:00:00.000Z', '2026-11-25T12:00:00.000Z', '2026-12-09T12:00:00.000Z']);
  assert.equal(seriesDates('2026-11-11T12:00:00.000Z', 'none', 8).length, 1);
});

// Seans ücreti (ortak akislar 27.1, 23 Kasım 2026)
test('ücret: Türkçe yazımı sunucu biçimine çevirir, geçersizi reddeder', async () => {
  const { parseFee, feeText, feeInput } = await import('../src/lib/sessionCore.ts');
  assert.equal(parseFee(''), null);
  assert.equal(parseFee('450'), '450.00');
  assert.equal(parseFee('450,5'), '450.50');
  assert.equal(parseFee('1.200'), '1200.00');
  assert.equal(parseFee('1.200,75 TL'), '1200.75');
  assert.equal(parseFee('-5'), undefined);
  assert.equal(parseFee('12,345'), undefined);
  assert.equal(parseFee('1000001'), undefined);
  assert.equal(feeText(450), '450 TL');
  assert.equal(feeText('450.50'), '450,50 TL');
  assert.equal(feeText(1200), '1.200 TL');
  assert.equal(feeText(null), null);
  assert.equal(feeInput(1200.5), '1200,50');
});

// Ailenin saat önerisi, aile iptali, silme kuralı (ortak akislar 20.1; Moyo Mercek 2.a, 1 Aralık 2026)
test('öneri seçenekleri, kalan süre, aile iptali, silme', async () => {
  const { optionText, optionStart, leftText, statusMetaOf, canDelete } = await import('../src/lib/sessionCore.ts');
  assert.equal(optionText({ date: '2026-12-05', part: 'afternoon' }), '5 Ara Cmt · Öğleden sonra');
  assert.equal(optionText({ date: '2026-12-06', time: '16:30' }), '6 Ara Paz · 16:30');
  assert.equal(optionStart({ date: '2026-12-05', part: 'morning' }), '10:00');
  assert.equal(optionStart({ date: '2026-12-05', time: '16:30' }), '16:30');
  const now = new Date('2026-12-01T10:00:00Z');
  assert.equal(leftText('2026-12-02T12:30:00Z', now), '26 sa kaldı');
  assert.equal(leftText('2026-12-01T10:40:00Z', now), '40 dk kaldı');
  assert.equal(statusMetaOf({ status: 'cancelled', cancelled_by: 'family' }).label, 'Aile iptal etti');
  assert.equal(statusMetaOf({ status: 'cancelled', cancelled_by: 'clinic' }).label, 'Yapılmadı');
  assert.equal(statusMetaOf({ status: 'planned' }).label, 'Planlandı');
  const later = '2026-12-02T10:00:00Z', before = '2026-11-30T10:00:00Z';
  assert.equal(canDelete('planned', true, later, now), true);     // gelecekteki planlı seans notu olsa da silinir
  assert.equal(canDelete('planned', true, before, now), false);   // saati geçmiş, işaretlenmemiş seansın notu silinerek kaybolmaz
  assert.equal(canDelete('planned', false, before, now), true);
  assert.equal(canDelete('done', true, before, now), false);      // yapılmış seansın kaydı varsa silinmez
  assert.equal(canDelete('done', false, before, now), true);
  assert.equal(canDelete('cancelled', true, later, now), false);
});

test('prepTasks: dönemdeki adımlar, en düşük oran üstte', () => {
  const tasks = [
    { id: 'a', title: 'Diş fırçala', recurring: true, repeat_kind: 'daily', repeat_days: [], start_date: '2026-11-01', end_date: null },
    { id: 'b', title: 'Çanta hazırla', recurring: true, repeat_kind: 'daily', repeat_days: [], start_date: '2026-11-01', end_date: null },
  ];
  const completions = [
    { task_id: 'a', date: '2026-11-20', status: 'approved' }, { task_id: 'a', date: '2026-11-21', status: 'approved' },
    { task_id: 'b', date: '2026-11-20', status: 'declined' },
  ];
  const r = prepTasks({ tasks, completions }, '2026-11-20', '2026-11-21');
  assert.equal(r.length, 2);
  assert.equal(r[0].id, 'b');
  assert.deepEqual([r[0].planned, r[0].approved, r[0].declined, r[0].rate], [2, 0, 1, 0]);
  assert.equal(r[1].rate, 100);
  assert.deepEqual(prepTasks({ tasks, completions }, '2026-11-22', '2026-11-21'), []);
});

test('stripSummary: sıradaki planlı seans, yapılan sayısı, notu bekleyen', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const mk = (id, iso, status) => ({ id, link_id: 'l', starts_at: iso, duration_min: 45, status });
  const ss = [
    mk('a', '2026-11-25T12:00:00Z', 'done'), mk('b', '2026-11-18T12:00:00Z', 'done'),
    mk('c', '2026-12-02T12:00:00Z', 'planned'), mk('d', '2026-12-09T12:00:00Z', 'planned'), mk('e', '2026-11-28T12:00:00Z', 'postponed'),
  ];
  const r = stripSummary(ss, { a: { observation: 'not' } }, now);
  assert.equal(r.next.id, 'c');
  assert.equal(r.past, 2);
  assert.equal(r.due, 1);
  assert.equal(stripSummary([], {}, now).next, null);
  // seans kayıtları okunamadıysa "notu bekliyor" denmez
  assert.equal(stripSummary(ss, null, now).due, 0);
  assert.equal(stripSummary(ss, null, now).past, r.past);
});

test('Yaklaşan seanslar: bu ay görünür, kalanı "Dahasını göster"de', () => {
  const at = (iso) => S({ id: iso, starts_at: iso });
  const now = new Date('2026-12-07T09:00:00Z');
  const up = [at('2026-12-10T12:00:00Z'), at('2026-12-31T20:30:00Z'), at('2026-12-31T21:30:00Z'), at('2027-01-07T12:00:00Z')];
  const r = splitThisMonth(up, (x) => x.starts_at, now);
  // 31 Aralık 21:30 UTC Türkiye'de 1 Ocak'tır
  assert.deepEqual(r.shown.map((x) => x.id), ['2026-12-10T12:00:00Z', '2026-12-31T20:30:00Z']);
  assert.deepEqual(r.more.map((x) => x.id), ['2026-12-31T21:30:00Z', '2027-01-07T12:00:00Z']);
  // bu ay seans yoksa en yakın tek seans
  const r2 = splitThisMonth(up.slice(3).concat(at('2027-02-01T12:00:00Z')), (x) => x.starts_at, now);
  assert.deepEqual(r2.shown.map((x) => x.id), ['2027-01-07T12:00:00Z']);
  assert.equal(r2.more.length, 1);
  // hepsi bu ay
  assert.equal(splitThisMonth(up.slice(0, 2), (x) => x.starts_at, now).more.length, 0);
  assert.deepEqual(splitThisMonth([], (x) => x.starts_at, now), { shown: [], more: [] });
  // yanıt bekleyen saat önerisi sonraki aydaysa da görünür
  const r4 = splitThisMonth(up.concat(at('2027-02-01T12:00:00Z')), (x) => x.starts_at, now, (x) => x.id === '2027-01-07T12:00:00Z');
  assert.equal(r4.shown.length, 4); assert.equal(r4.more.length, 1);
  // ay sonu gecesi: Türkiye'de artık Ocak
  const r3 = splitThisMonth(up.slice(2), (x) => x.starts_at, new Date('2026-12-31T21:10:00Z'));
  assert.equal(r3.shown.length, 2);
  assert.equal(r3.more.length, 0);
});

test('takvim görünümleri: ay ızgarası pazartesiyle başlar, ayı kapsar', async () => {
  const { monthGrid, monthRange, addMonths, monthStart, multiDays, dayTitle, monthTitle, rangeTitle, firstName, weekDaysOf } = await import('../src/lib/sessionCore.ts');
  const dec = monthGrid('2026-12-07');
  assert.equal(dec.length, 5);
  assert.equal(dec[0][0].day, '2026-11-30');
  assert.equal(dec[0][0].inMonth, false);
  assert.equal(dec[0][1].day, '2026-12-01');
  assert.equal(dec[4][6].day, '2027-01-03');
  assert.deepEqual(monthRange('2026-12-31'), { first: '2026-11-30', last: '2027-01-03' });
  // her hafta günüyle başlayan bir ay: ilk hücre pazartesi, ayın 1'i doğru sütunda, her satır 7 gün
  for (const m of ['2026-06', '2026-09', '2026-04', '2027-01', '2026-05', '2026-08', '2026-03']) {
    const g = monthGrid(`${m}-15`);
    const flat = g.flat();
    assert.ok(g.every((w) => w.length === 7));
    assert.equal(new Date(`${g[0][0].day}T12:00:00Z`).getUTCDay(), 1);
    assert.equal(flat.filter((c) => c.inMonth).length, new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate());
    assert.ok(flat.find((c) => c.day === `${m}-01`).inMonth);
  }
  assert.equal(monthGrid('2027-02-10').length, 4);          // Şubat 2027 pazartesi başlar, 28 gün: 4 satır
  assert.equal(monthGrid('2026-03-10').length, 6);          // Mart 2026 pazar başlar: 6 satır
  assert.equal(addMonths('2026-12-07', 1), '2027-01-01');
  assert.equal(addMonths('2027-01-31', -1), '2026-12-01');
  assert.equal(addMonths('2026-01-15', -13), '2024-12-01');
  assert.equal(monthStart('2026-12-31'), '2026-12-01');
  assert.deepEqual(multiDays('2026-12-31', 2), ['2026-12-31', '2027-01-01']);
  assert.equal(weekDaysOf('2026-12-09')[0], '2026-12-07');
  assert.equal(dayTitle('2026-12-07'), '7 Aralık Pazartesi');
  assert.equal(monthTitle('2026-12-07'), 'Aralık 2026');
  assert.equal(rangeTitle('2026-12-07', '2026-12-13'), '7–13 Aralık');
  assert.equal(rangeTitle('2026-12-07', '2026-12-13', true), '7–13 Aralık 2026');
  assert.equal(rangeTitle('2026-11-30', '2026-12-06'), '30 Kasım – 6 Aralık');
  assert.equal(rangeTitle('2026-12-28', '2027-01-03'), '28 Aralık 2026 – 3 Ocak 2027');
  assert.equal(firstName('Ege Kaya'), 'Ege');
  const { dayHead, countable } = await import('../src/lib/sessionCore.ts');
  assert.equal(dayHead('2026-12-07'), 'Pzt 7 Ara');
  assert.equal(countable({ link_id: null, status: 'planned' }), false);
  assert.equal(countable({ link_id: 'L', status: 'postponed' }), false);
  assert.equal(countable({ link_id: 'L', status: 'done' }), true);
});

test('takvim görünümleri: Türkiye saatiyle gün sınırı (gece yarısından sonraki seans ertesi güne düşer)', async () => {
  const { monthRange, trToIso, trDay } = await import('../src/lib/sessionCore.ts');
  const { first, last } = monthRange('2026-12-01');
  assert.equal(trToIso(first, '00:00'), '2026-11-29T21:00:00.000Z');
  assert.equal(trDay('2027-01-03T21:30:00Z'), '2027-01-04');   // ızgaranın dışı
  assert.equal(trDay(trToIso(last, '23:30')), '2027-01-03');
});

test('takvim aralıkları: örtüşen tek istek, uzak ay ayrı istek', async () => {
  const { sessionWindows } = await import('../src/lib/sessionCore.ts');
  const side = ['2026-12-12T09:00:00.000Z', '2026-12-27T21:00:00.000Z'];
  assert.deepEqual(sessionWindows(['2026-12-20T21:00:00.000Z', '2026-12-27T21:00:00.000Z'], side), [side]);
  assert.deepEqual(sessionWindows(['2026-12-27T21:00:00.000Z', '2027-01-03T21:00:00.000Z'], side), [[side[0], '2027-01-03T21:00:00.000Z']]);
  const far = ['2027-03-31T21:00:00.000Z', '2027-04-30T21:00:00.000Z'];
  assert.deepEqual(sessionWindows(far, side), [side, far]);
  const past = ['2026-08-31T21:00:00.000Z', '2026-09-30T21:00:00.000Z'];
  assert.deepEqual(sessionWindows(past, side), [side, past]);
});

test('Takvim başlığı: telefonda yıl değişen hafta kesilmeden sığar', async () => {
  const { rangeTitle } = await import('../src/lib/sessionCore.ts');
  assert.equal(rangeTitle('2026-12-28', '2027-01-03', true, true), '28 Ara – 3 Oca 2027');
  assert.equal(rangeTitle('2026-12-28', '2027-01-03', true), '28 Aralık 2026 – 3 Ocak 2027');
  assert.equal(rangeTitle('2027-08-30', '2027-09-05', true, true), '30 Ağu – 5 Eyl 2027');
  assert.equal(rangeTitle('2026-08-31', '2026-09-06', false, true), '31 Ağustos – 6 Eylül');
  assert.equal(rangeTitle('2027-01-04', '2027-01-10', true, true), '4–10 Ocak 2027');
});
