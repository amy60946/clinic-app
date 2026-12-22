// Okunamayan veri "yok" sayılmaz; taslak ve seans kaydı yanlışlıkla aileye gitmez ya da silinmez (sahte sunucuyla)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setServer, calls } from './yardim/sahteSunucu.mjs';

const { loadHomework, sendHomework } = await import('../src/lib/homework.ts');
const { loadPublished } = await import('../src/lib/plan.ts');
const { getTrendSource, peekTrendSource } = await import('../src/lib/trendData.ts');
const { addSuggestions, loadAbcEvents } = await import('../src/lib/clinic.ts');
const { saveRecordFields } = await import('../src/lib/sessions.ts');
const { saveTarget } = await import('../src/lib/targetStore.ts');

const NET = { code: '', message: 'TypeError: Network request failed' };
const GONE = { code: 'PGRST205', message: 'tablo yok' };
const C = { link_id: 'l1', clinic_id: 'k1', family_id: 'f1', child_id: 'c1' };
const only = (table, error) => (q) => (q.table === table ? { data: null, error } : {});

test('öneriler okunamazsa gönderim listesi hazırlanmaz (boş liste sayılmaz)', async () => {
  setServer(only('clinic_task_suggestions', NET));
  await assert.rejects(loadHomework(C, [], '2026-12-21'));
  setServer(() => ({}));
  assert.deepEqual((await loadHomework(C, [], '2026-12-21')).items, []);
});

test('gönderilmiş sürüm: sütun yoksa eski sunucu, okunamazsa hata', async () => {
  setServer(only('care_modules', { code: '42703', message: 'column pub does not exist' }));
  assert.equal(await loadPublished('l1'), null);
  setServer(only('care_modules', NET));
  await assert.rejects(loadPublished('l1'));
});

test('rapor verisi: okunamayan her parça hatadır ve bellekte kalmaz; kurulmamış tablo boştur', async () => {
  const parts = ['clinic_target_behaviors', 'behavior_incidents', 'clinic_sessions', 'completions', 'completion_events', 'clinic_behavior_phases', 'behavior_none_days', 'task_assignments'];
  for (const t of parts) {
    setServer(only(t, NET));
    await assert.rejects(getTrendSource(`l-${t}`, 'c1', '2026-12-21', []), undefined, t);
    assert.equal(peekTrendSource(`l-${t}`, '2026-12-21', []), undefined, t);
    setServer(() => ({}));
    assert.ok(await getTrendSource(`l-${t}`, 'c1', '2026-12-21', []), `${t}: yeniden deneme okur`);
  }
  for (const t of ['clinic_target_behaviors', 'behavior_incidents', 'clinic_sessions', 'completion_events', 'clinic_behavior_phases', 'behavior_none_days']) {
    setServer(only(t, GONE));
    assert.ok(await getTrendSource(`g-${t}`, 'c1', '2026-12-21', []), t);
  }
});

test('reddedilen taslak yeniden, taslak olmadan gönderilmez', async () => {
  const one = { title: 'Diş fırçala', emoji: '⭐', skill: '', category: '', description: '', template_key: null, difficulty: 'easy', coins: 5, start_date: '2026-12-21', recurring: true, repeat_kind: 'daily', repeat_days: [], end_date: null, reminder: null, requires_review: true, note: '' };
  setServer((q) => (q.op === 'insert' ? { data: null, error: { code: '42501', message: 'row-level security' } } : {}));
  await assert.rejects(addSuggestions(C, 'u1', [one], { draft: true }));
  const sent = calls.filter((q) => q.op === 'insert');
  assert.equal(sent.length, 1);
  assert.ok(sent[0].args[0].every((r) => r.status === 'draft'));
});

test('davranış kayıtları 500 ve 1000 satırda kesilmez', async () => {
  setServer((q) => ({ data: Array.from({ length: Math.max(0, Math.min(q.range[1] + 1, 1200) - q.range[0]) }, (_, i) => ({ id: q.range[0] + i })) }));
  assert.equal((await loadAbcEvents('c1')).length, 1200);
});

test('seans kaydı: kısmi yazma işlevi varsa yalnız değişen alan gider', async () => {
  setServer(() => ({ data: '2026-12-21T10:00:00Z' }));
  await saveRecordFields('s1', { worked: 'yeni' });
  assert.deepEqual(calls.map((q) => [q.rpc, q.args]), [['clinic_session_record_patch', { p_session: 's1', p: { worked: 'yeni' } }]]);
});

test('seans kaydı: hazır gündem yalnız kayıt yokken eklenir', async () => {
  const seed = { agenda: [{ text: 'hazır', done: false }] };
  setServer(() => ({ data: [] }));
  await saveRecordFields('s1', { worked: 'x' }, seed);
  assert.deepEqual(calls.at(-1).args.p, { ...seed, worked: 'x' });
  setServer((q) => (q.table ? { data: [{ session_id: 's1', agenda: [] }] } : {}));
  await saveRecordFields('s1', { worked: 'x' }, seed);
  assert.deepEqual(calls.at(-1).args.p, { worked: 'x' });
});

test('seans kaydı: işlev yoksa kayıt okunup tam yazılır; okunamazsa hiçbir şey yazılmaz', async () => {
  const rec = { session_id: 's1', attendees: ['Çocuk'], observation: 'eski', worked: 'w', next_step: null, agenda: [], homework: [] };
  const server = (read) => (q) => (q.rpc === 'clinic_session_record_patch' ? { data: null, error: { code: 'PGRST202', message: 'yok' } } : q.table ? read : {});
  setServer(server({ data: null, error: NET }));
  await assert.rejects(saveRecordFields('s1', { worked: 'yeni' }));
  assert.ok(!calls.some((q) => q.rpc === 'clinic_session_record_save'));
  setServer(server({ data: [rec] }));
  await saveRecordFields('s1', { worked: 'yeni' });
  assert.deepEqual(calls.at(-1).args.p, { attendees: ['Çocuk'], observation: 'eski', worked: 'yeni', next_step: '', agenda: [], homework: [] });
});

test('öneriler sayfa sayfa okunur: eski taslak gönderim özetinin dışında kalmaz', async () => {
  setServer((q) => (q.table === 'clinic_task_suggestions' ? { data: Array.from({ length: Math.max(0, Math.min(q.range[1] + 1, 1100) - q.range[0]) }, (_, i) => ({ id: `s${q.range[0] + i}`, status: 'draft' })) } : {}));
  assert.equal((await loadHomework(C, [], '2026-12-21')).seen.drafts.length, 1100);
});

test('eski sunucuda tam yazma, kısmi deneme sürerken öteki cihazın yazdığını da korur', async () => {
  let obs = 'ilk';
  setServer((q) => {
    if (q.rpc === 'clinic_session_record_patch') return { data: null, error: { code: 'PGRST202', message: 'yok' } };
    if (q.table) { const r = { data: [{ session_id: 's2', attendees: [], observation: obs, worked: null, next_step: null, agenda: [], homework: [] }] }; obs = 'öteki cihaz'; return r; }
    return {};
  });
  await saveRecordFields('s2', { worked: 'ben' }, { agenda: [{ text: 'hazır', done: false }] });
  assert.equal(calls.at(-1).args.p.observation, 'öteki cihaz');
  assert.deepEqual(calls.at(-1).args.p.agenda, []);
});

test('gönderirken ekranda görülmemiş taslak varsa aileye hiçbir şey gitmez', async () => {
  setServer((q) => (q.table === 'clinic_task_suggestions' ? { data: [{ id: 's1', status: 'draft', updated_at: 'b' }, { id: 'yeni', status: 'draft' }] } : {}));
  await assert.rejects(sendHomework('l1', [], false, { token: null, drafts: ['s1|b'] }), /taslaklar değişmiş/);
  await assert.rejects(sendHomework('l1', [], false, { token: null, drafts: ['s1|a', 'yeni|'] }), /taslaklar değişmiş/);
  assert.ok(!calls.some((q) => q.rpc));
  await sendHomework('l1', [], false, { token: null, drafts: ['s1|b', 'yeni|'] });
  assert.ok(calls.some((q) => q.rpc === 'care_plan_publish_selected'));
});

test('eski sunucuda hazır gündem, bu arada öteki cihazın yazdığı gündemi ezmez', async () => {
  let n = 0; const theirs = [{ text: 'öteki', done: true }];
  setServer((q) => (q.table ? { data: n++ ? [{ session_id: 's3', attendees: [], agenda: theirs, homework: [] }] : [] } : {}));
  await saveRecordFields('s3', { worked: 'ben' }, { agenda: [{ text: 'hazır', done: false }] });
  assert.deepEqual(calls.at(-1).args.p.agenda, theirs);
});

test('imza: okumadan önce alınır, gönderirken verilir; değiştiyse hiçbir şey gitmez, işlev yoksa eski yol', async () => {
  let reply = {};
  setServer((q) => (q.rpc === 'care_plan_draft_token' ? { data: 'imza1' } : q.rpc === 'care_plan_publish_selected' ? (q.args.p_expected ? reply : {}) : {}));
  const hw = await loadHomework(C, [], '2026-12-21');
  assert.equal(calls[0].rpc, 'care_plan_draft_token');
  assert.equal(hw.seen.token, 'imza1');
  await sendHomework('l1', ['h'], false, hw.seen);
  assert.deepEqual(calls.at(-1).args, { p_link_id: 'l1', p_hold: ['h'], p_expected: 'imza1' });
  reply = { error: { code: 'P0001', message: 'x', hint: 'drafts_changed' } };
  let n = calls.length;
  await assert.rejects(sendHomework('l1', [], false, hw.seen), /taslaklar değişmiş/);
  assert.equal(calls.length, n + 1);
  reply = { error: { code: 'PGRST202', message: 'yok' } };
  await sendHomework('l1', [], false, hw.seen);
  assert.deepEqual(calls.at(-1).args, { p_link_id: 'l1', p_hold: [] });
});

test('sayısal hedef: yeni hedef var olanı ezmez, silinmiş hedef kaydedildi sayılmaz', async () => {
  const link = { clinic_id: 'c', link_id: 'l' }, topic = { kind: 'task', id: 'a1', title: 'x', measure: 'rate', bound: 'min' };
  const d = { value: 80, streak_weeks: 3, review_on: '2027-01-31' };
  setServer(() => ({ data: [{ id: 'g' }] }));
  await saveTarget(link, topic, d);
  assert.equal(calls[0].op, 'insert');
  assert.equal(calls[0].args[0].task_id, 'a1');
  setServer(() => ({ data: null, error: { code: '23505' } }));
  await assert.rejects(saveTarget(link, topic, d), /ekibinden biri/);
  setServer(() => ({ data: [] }));
  await assert.rejects(saveTarget(link, topic, d, 'g'), /silinmiş/);
});
