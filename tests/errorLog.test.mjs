import test from 'node:test';
import assert from 'node:assert/strict';
import { createErrorLog, errorClass, errorDay, errorPlace, isExpected, serverClass, serverPlace } from '../src/lib/errorCore.ts';

const GUN = 86400_000, T0 = Date.parse('2026-12-25T10:00:00Z');
const kur = ({ kayit = null, now = T0, ekran = 'clients' } = {}) => {
  const d = { kayit, yazim: 0, zaman: now, ekran, giden: [], bagli: true };
  const log = createErrorLog({
    store: { read: async () => d.kayit, write: async (v) => { d.kayit = v; d.yazim++; }, remove: async () => { d.kayit = null; } },
    env: () => ({ version: '1.0.0', build: 12, os: 26, screen: d.ekran }), now: () => d.zaman,
  });
  const bagla = () => log.connect(async (rows) => { if (!d.bagli) return false; d.giden.push(structuredClone(rows)); return true; });
  return { d, log, bagla };
};
const bekle = () => new Promise((r) => setTimeout(r, 5));

test('bayrak kapalıyken hiçbir şey birikmez, yazılmaz, gönderilmez', async () => {
  for (const kapat of [false, true]) {   // hiç yanıt gelmedi / açıkça kapalı
    const { d, log, bagla } = kur(); bagla();
    if (kapat) await log.setOn(false);
    log.record('uncaught', 'TypeError', 'saveTask'); await bekle();
    assert.equal(d.kayit, null); assert.equal(d.yazim, 0); assert.equal(d.giden.length, 0);
    if (kapat) assert.equal(log.active(), false);
  }
});

test('bayrak kapanınca bekleyen kuyruk cihazdan silinir', async () => {
  const { d, log, bagla } = kur({ kayit: '[]' });
  await log.record('screen', 'Error', 'RoutineCard');
  assert.equal(JSON.parse(d.kayit).length, 1);
  await log.setOn(false); assert.equal(d.kayit, null);
  bagla(); await log.setOn(true); await bekle(); assert.equal(d.giden.length, 0);
});

test('satırda yalnız sözleşmedeki alanlar var; ileti ve yığın gitmez', async () => {
  const { d, log, bagla } = kur(); bagla(); await log.setOn(true);
  const e = new TypeError('Deniz Yılmaz deniz@ornek.test\n    at gizliVeri (x.js:1:2)');
  log.record('uncaught', errorClass(e), errorPlace(e)); await bekle();
  assert.deepEqual(Object.keys(d.giden[0][0]).sort(), ['build', 'cls', 'day', 'kind', 'os', 'place', 'screen', 'version']);
  assert.ok(!/Deniz|deniz|ornek|gizliVeri/.test(JSON.stringify(d.giden)));
  assert.equal(d.giden[0][0].day, '2026-12-25'); assert.equal(d.kayit, '[]');   // gönderilen satır silindi
});

test('aynı hata bir açılışta bir kez; başka ekranda ayrı', async () => {
  const { d, log, bagla } = kur(); bagla(); await log.setOn(true);
  for (let i = 0; i < 3; i++) { log.record('server', 'timeout', 'client_config'); await bekle(); }
  d.ekran = 'calendar'; log.record('server', 'timeout', 'client_config'); await bekle();
  assert.deepEqual(d.giden.flat().map((r) => r.screen), ['clients', 'calendar']);
});

test('bağlantı yoksa kalır, sonraki açılışta gider; 7 günden eski satır ve 20 üstü atılır', async () => {
  const a = kur(); a.bagla(); a.d.bagli = false; await a.log.setOn(true);
  for (let i = 0; i < 25; i++) a.log.record('uncaught', 'Error', `islev${i}`);
  await bekle();
  assert.equal(a.d.giden.length, 0); assert.equal(JSON.parse(a.d.kayit).length, 20);
  const b = kur({ kayit: a.d.kayit, now: T0 + 7 * GUN }); b.bagla(); await b.log.setOn(true); await bekle();
  assert.equal(b.d.giden[0].length, 20); assert.equal(b.d.giden[0][0].day, '2026-12-25');   // olduğu günün tarihi
  const c = kur({ kayit: a.d.kayit, now: T0 + 8 * GUN }); c.bagla(); await c.log.setOn(true); await bekle();
  assert.equal(c.d.giden.length, 0);
});

test('girişten önceki hata: bayrak son açılışta açıksa cihazda bekler, girişten sonra gider', async () => {
  const { d, log, bagla } = kur({ kayit: '[]', ekran: 'auth' });
  await log.record('uncaught', 'Error', 'signIn'); assert.equal(d.giden.length, 0);
  bagla(); await log.setOn(true); await bekle();
  assert.equal(d.giden[0][0].screen, 'auth');
});

test('yer: kendi işlevimiz; React, yerleşik ve adsız satırlar atlanır', () => {
  const y = (stack, message = 'x', cs) => errorPlace({ stack, message }, cs);
  assert.equal(y('TypeError: x\n    at Array.map (<anonymous>)\n    at anonymous (index.bundle:1:2)\n    at RoutineCard (index.bundle:1:23)\n    at renderWithHooks (index.bundle:1:9)'), 'RoutineCard');
  assert.equal(y('Error: x\n    at useState (a.js:1:2)\n    at async saveTask (https://u/a.js:1:2)'), 'saveTask');
  assert.equal(y('map@[native code]\nsaveTask@https://u/a.js:1:2'), 'saveTask');
  assert.equal(y('Error: x\n    at ?anon_0_saveTask (address at main.jsbundle:1:55)'), 'saveTask');
  assert.equal(y('Error: x\n    at Kart.render (a.js:1:2)'), 'Kart');
  assert.equal(y('Error: x\n    at beginWork (a.js:1:2)', 'x', '\n    at View (a.js:1:1)\n    at WeekGrid (a.js:1:2)'), 'WeekGrid');
  assert.equal(y('Error: x\n    at beginWork (a.js:1:2)'), 'other');
  assert.equal(errorPlace('düz metin'), 'other'); assert.equal(errorClass('düz metin'), 'other');
  assert.equal(errorClass({ name: 'Invariant Violation' }), 'Invariant');
});

test('bağlantı yokluğu ve sunucunun bilerek döndürdüğü ileti hata sayılmaz', () => {
  for (const m of ['Network request failed', 'Failed to fetch', 'Load failed']) assert.ok(isExpected(new TypeError(m)));
  assert.ok(isExpected({ code: 'P0001', message: 'Kota doldu' })); assert.ok(!isExpected(new TypeError('x is undefined')));
  assert.ok(isExpected({ code: '22023', message: 'Geçersiz tarih' })); assert.ok(isExpected({ name: 'PostgrestError', message: 'x' }));
});

test('sunucu çağrısı: adresten yalnız ad; sınıf koddan ve durumdan', () => {
  const u = 'https://p.supabase.co';
  assert.equal(serverPlace(`${u}/rest/v1/rpc/client_config?x=1`), 'client_config');
  assert.equal(serverPlace(`${u}/rest/v1/clinic_notes?child_id=eq.123`), 'clinic_notes');
  assert.equal(serverPlace(`${u}/functions/v1/invite-email`), 'edge_invite_email');
  assert.equal(serverPlace(`${u}/auth/v1/token?grant_type=password`), null); assert.equal(serverPlace(`${u}/storage/v1/object/verify/a.pdf`), null);
  for (const [s, c, k] of [[500, '57014', 'timeout'], [504, undefined, 'timeout'], [403, '42501', 'permission'], [404, 'PGRST202', 'missing'],
    [409, '23505', 'invalid'], [400, undefined, 'invalid'], [429, undefined, 'rate_limit'], [503, undefined, 'server']]) assert.equal(serverClass(s, { code: c, message: 'boom' }), k);
  for (const [s, b, edge] of [[400, { code: 'P0001', message: 'kota' }], [400, { code: 'P0002', message: 'x' }], [403, { code: '42501', message: 'Giriş gerekli' }],
    [400, { code: '22023', message: 'Geçersiz tarih' }], [400, { code: '22023', message: 'session_in_past' }], [422, null, true], [400, { error: 'x' }, true]]) assert.equal(serverClass(s, b, edge), null);
  assert.equal(serverClass(500, null, true), 'server'); assert.equal(serverClass(502, 'html'), 'server');
  assert.equal(errorDay(Date.parse('2026-12-25T21:30:00Z')), '2026-12-26');
});
