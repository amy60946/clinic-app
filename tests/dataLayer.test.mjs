// Okunamayan veri "yok" sayılmaz; seans kaydı yanlışlıkla silinmez (sahte sunucuyla)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setServer, calls } from './yardim/sahteSunucu.mjs';

const { getTrendSource, peekTrendSource } = await import('../src/lib/trendData.ts');
const { listSuggestions, loadAbcEvents } = await import('../src/lib/clinic.ts');
const { saveRecordFields } = await import('../src/lib/sessions.ts');
const { saveTarget } = await import('../src/lib/targetStore.ts');

const NET = { code: '', message: 'TypeError: Network request failed' };
const GONE = { code: 'PGRST205', message: 'tablo yok' };
const only = (table, error) => (q) => (q.table === table ? { data: null, error } : {});

test('öneriler okunamazsa boş liste sayılmaz', async () => {
  setServer(only('clinic_task_suggestions', NET));
  await assert.rejects(listSuggestions('l1'));
  setServer(() => ({}));
  assert.deepEqual(await listSuggestions('l1'), []);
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

test('öneriler sayfa sayfa okunur: satır sınırının dışındaki öneri de listede', async () => {
  setServer((q) => (q.table === 'clinic_task_suggestions' ? { data: Array.from({ length: Math.max(0, Math.min(q.range[1] + 1, 1100) - q.range[0]) }, (_, i) => ({ id: `s${q.range[0] + i}`, status: 'draft' })) } : {}));
  assert.equal((await listSuggestions('l1')).length, 1100);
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

test('eski sunucuda hazır gündem, bu arada öteki cihazın yazdığı gündemi ezmez', async () => {
  let n = 0; const theirs = [{ text: 'öteki', done: true }];
  setServer((q) => (q.table ? { data: n++ ? [{ session_id: 's3', attendees: [], agenda: theirs, homework: [] }] : [] } : {}));
  await saveRecordFields('s3', { worked: 'ben' }, { agenda: [{ text: 'hazır', done: false }] });
  assert.deepEqual(calls.at(-1).args.p.agenda, theirs);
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

// 27 Aralık 2026 taraması: okunamayan veri "yok" sayılmaz; yalnız işlev / tablo sunucuda yoksa boş döner
test('okuma hatası boş liste olarak dönmez', async () => {
  const { loadAttention, listClients } = await import('../src/lib/clinic.ts');
  const { loadOpenRequests, loadBusyElsewhere } = await import('../src/lib/sessions.ts');
  const { loadInherited } = await import('../src/lib/inherited.ts');
  const { loadPlanStatus } = await import('../src/lib/billing.ts');
  const okur = { loadAttention, listClients, loadBusyElsewhere: () => loadBusyElsewhere('a', 'b'), loadInherited: () => loadInherited('l'), loadPlanStatus };
  setServer(() => ({ data: null, error: { code: '', message: 'Failed to fetch' } }));
  for (const [ad, oku] of Object.entries(okur)) await assert.rejects(oku(), undefined, ad);
  setServer((q) => (q.filters.some((f) => f[0] === 'eq') ? { data: null, error: { code: '', message: 'Failed to fetch' } } : { data: [] }));   // yoklama geçti, okuma düştü
  await assert.rejects(loadOpenRequests(['s']));
  setServer((q) => (q.rpc ? { data: null, error: { code: 'PGRST202', message: 'yok' } } : { data: [] }));   // eski sunucu
  assert.equal(await loadAttention(), null);
  assert.deepEqual(await loadBusyElsewhere('a', 'b'), []);
  assert.deepEqual(await loadInherited('l'), []);
  assert.deepEqual(await listClients(), []);
});

test('takvim ve danışan seansları 1000 satırda kesilmez', async () => {
  const { loadSessions, loadLinkSessions } = await import('../src/lib/sessions.ts');
  const hepsi = Array.from({ length: 1230 }, (_, i) => ({ id: `s${i}` }));
  setServer((q) => ({ data: hepsi.slice(q.range?.[0] ?? 0, Math.min((q.range?.[1] ?? 1e9) + 1, (q.range?.[0] ?? 0) + 1000)) }));
  assert.equal((await loadSessions('a', 'b')).length, 1230);
  assert.equal((await loadLinkSessions('l')).length, 1230);
});

// 28 Aralık 2026: sessiz kalan hatalar
test('ailenin saat isteği: 200\'den çok seansta hiçbiri dışarıda kalmaz; ağ hatası "istek yok" değildir; tablo yoksa boş', async () => {
  const { loadOpenRequests } = await import('../src/lib/sessions.ts');
  const ids = Array.from({ length: 260 }, (_, i) => `s${i}`);
  setServer((q) => { const f = q.filters.find((x) => x[0] === 'in'); return { data: f && f[2].includes('s259') ? [{ id: 'r', session_id: 's259' }] : [] }; });
  assert.deepEqual((await loadOpenRequests(ids)).map((r) => r.session_id), ['s259']);
  assert.ok(calls.every((c) => c.filters.find((x) => x[0] === 'in')[2].length <= 100));
  setServer(() => ({ data: null, error: NET }));
  await assert.rejects(loadOpenRequests(ids));
  setServer(() => ({ data: null, error: GONE }));
  assert.deepEqual(await loadOpenRequests(ids), []);
  setServer(() => ({}));
  assert.deepEqual(await loadOpenRequests([]), []);
  assert.equal(calls.length, 0);
});
test('hiçbir satırı değiştirmeyen kayıt "kaydedildi" sayılmaz', async () => {
  const b = await import('../src/lib/behaviors.ts'), c = await import('../src/lib/clinic.ts');
  const draft = { title: 'Vurma', description: '', strategies: [], parent_logging: true, log_types: ['abc'], status: 'baseline' };
  const own = { title: 'Akşam', icon: '', repeat: 'daily', ages: [], shared: false, items: [] };
  const go = [() => b.saveBehavior({ id: 'x', clinic_id: 'c', link_id: 'l', ...draft }), () => b.archiveBehavior('x'), () => b.restoreBehavior('x'),
    () => b.savePhase({ id: 'p', clinic_id: 'c', link_id: 'l', behavior_id: 'x', starts_on: '2026-12-01', label: '', kind: 'start', task_ids: [] }),
    () => c.saveOwnRoutine({ id: 'u', clinic_id: 'c' }, own, 'r'), () => c.withdrawSuggestion('s')];
  for (const f of go) {
    setServer(() => ({ data: [] })); await assert.rejects(f(), /Sayfayı yenileyip bak/);
    setServer(() => ({ data: [{ id: 'x' }] })); await f();
  }
});
test('davranışın yönü yazılamıyorsa sessizce düşürülmez; yönü göstermeyen eski sunucuda kayıt sürer', async () => {
  const { saveBehavior } = await import('../src/lib/behaviors.ts');
  const base = { clinic_id: 'c', link_id: 'l', title: 'Rica', description: '', strategies: [], parent_logging: true, log_types: ['frequency', 'duration'] };
  const old = (q) => ('direction' in q.args[0] || 'log_types' in q.args[0] ? { data: null, error: { code: 'PGRST204', message: 'x' } } : { data: [{ id: '1' }] });
  setServer(old); await assert.rejects(saveBehavior({ ...base, direction: 'increase' }), /kaydedilemedi/);
  assert.equal(calls.length, 1);
  setServer(old); await saveBehavior(base);
  assert.equal(calls.at(-1).args[0].log_type, 'frequency');
});
test('paketsiz yeniden denenen öneri paket sayılmaz; ekleyen okunamadıysa "Ebeveyn" denmez', async () => {
  const { addSuggestions } = await import('../src/lib/clinic.ts');
  const s = { title: 'Diş', description: '', detail: '', emoji: '', skill: 'self', category: 'health', template_key: null, difficulty: 1, coins: 5, start_date: '', recurring: true, repeat_kind: 'daily',
    repeat_days: [], end_date: null, reminder: null, requires_review: true, note: '', routine: { group: 'g', title: 'Akşam', icon: '', position: 0, key: 'k' } };
  const client = { link_id: 'l', clinic_id: 'c', family_id: 'f', child_id: 'ch' };
  setServer((q) => ('routine_group' in q.args[0][0] ? { data: null, error: { code: 'PGRST204', message: 'x' } }
    : q.args[0][0].category === 'health' ? { data: null, error: { code: '23514', message: 'cts_category_check' } } : {}));
  assert.deepEqual(await addSuggestions(client, 'u', [s]), { grouped: false });
  setServer(() => ({})); assert.deepEqual(await addSuggestions(client, 'u', [s]), { grouped: true });
});
