import test from 'node:test';
import assert from 'node:assert/strict';
import { readConsent, consentStore } from '../src/lib/consentCore.ts';

const C = { on: false, version: 'v1', title: 'Başlık', body: 'Açıklama' };
const later = () => { let ok, no; const p = new Promise((a, b) => { ok = a; no = b; }); return { p, ok, no }; };

test('kart yalnız sunucu gösterilsin derse; belirsiz izin kapalıdır', () => {
  assert.equal(readConsent(null), null);
  assert.equal(readConsent({ ...C, available: false }), null);
  assert.equal(readConsent({ available: true, version: 'v1', title: 'x' }), null);
  assert.deepEqual(readConsent({ ...C, available: true, on: 'true' }), C);
  assert.equal(readConsent({ ...C, available: true, on: true }).on, true);
});

test('açma, sunucu kaydedene kadar açık görünmez; okunan sürüm gönderilir', async () => {
  const w = later(); let st, sent;
  const s = consentStore({ load: async () => C, save: (...a) => { sent = a; return w.p; } }, (x) => { st = x; });
  await s.load();
  const run = s.save(true);
  assert.deepEqual([st.consent.on, st.busy, sent], [false, true, [true, 'v1']]);
  assert.equal(await s.save(true), false);
  w.ok({ ...C, on: true }); assert.equal(await run, true);
  assert.deepEqual([st.consent.on, st.busy], [true, false]);
});

test('geciken eski okuma yeni durumu ezmez', async () => {
  const slow = later(); let n = 0, st;
  const s = consentStore({ load: () => (n++ ? slow.p : Promise.resolve(C)), save: async () => ({ ...C, on: true }) }, (x) => { st = x; });
  await s.load(); const old = s.load();
  await s.save(true); slow.ok(C); await old;
  assert.equal(st.consent.on, true);
});

test('hata: eski durum kalır, güncel metin yeniden okunur', async () => {
  let text = C, st;
  const s = consentStore({ load: async () => text, save: async () => { throw new Error('İzin metni güncellendi'); } }, (x) => { st = x; });
  await s.load(); text = { ...C, version: 'v2' };
  await assert.rejects(s.save(true), /güncellendi/);
  assert.deepEqual([st.consent.on, st.consent.version, st.busy], [false, 'v2', false]);
});

test('bayrak kapalıyken kapatınca kart kapalı hâliyle kalır', async () => {
  let st;
  const s = consentStore({ load: async () => ({ ...C, on: true }), save: async () => null }, (x) => { st = x; });
  await s.load(); await s.save(false);
  assert.deepEqual(st.consent, C);
});
