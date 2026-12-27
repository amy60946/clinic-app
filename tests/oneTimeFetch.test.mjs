// Tek kullanımlık giriş istekleri: gerçek Supabase istemcisi, sahte ağ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { noResponse, oneTimeFetch, whenActive } from '../src/lib/oneTimeFetch.ts';

const app = (state = 'active') => {
  const fs = new Set();
  return { currentState: state, addEventListener: (_t, f) => { fs.add(f); return { remove: () => fs.delete(f) }; },
    set(s) { this.currentState = s; [...fs].forEach((f) => f(s)); }, listeners: () => fs.size };
};
const user = { id: 'u1', aud: 'authenticated', email: 'ayse@ornek.com', app_metadata: {}, user_metadata: {}, created_at: '2026-12-26T00:00:00Z' };
const session = () => Response.json({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user });
const lost = () => { throw new TypeError('Network request failed'); };
const expired = () => Response.json({ code: 'otp_expired', msg: 'Token has expired or is invalid' }, { status: 403, headers: { 'x-supabase-api-version': '2024-01-01' } });

function client(answers, a = app(), store = new Map()) {
  const calls = [], waits = [];
  const net = async (url) => { calls.push(String(url)); return answers[Math.min(calls.length, answers.length) - 1](); };
  const storage = { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); }, removeItem: async (k) => { store.delete(k); } };
  const c = createClient('https://ornek.supabase.co', 'anahtar', {
    global: { fetch: oneTimeFetch(net, a, { wait: async (ms) => { waits.push(ms); }, activeMs: 1000 }) },
    auth: { storage, flowType: 'pkce', autoRefreshToken: false, persistSession: true, detectSessionInUrl: false },
  });
  return { c, calls, waits, store };
}
const verify = (c) => c.auth.verifyOtp({ token_hash: 'abcdef0123', type: 'recovery' });

test('e-posta bağlantısı: ağ hatasından sonra kendiliğinden yeniden denenir', async () => {
  const { c, calls, waits } = client([lost, lost, session]);
  const { data, error } = await verify(c);
  assert.equal(error, null);
  assert.equal(data.user.email, 'ayse@ornek.com');
  assert.deepEqual([calls.length, waits], [3, [500, 1500]]);
});

test('süresi dolmuş bağlantıda ve sunucu hatasında tek istek', async () => {
  const a = client([expired, session]);
  assert.equal((await verify(a.c)).error.code, 'otp_expired');
  assert.equal(a.calls.length, 1);
  const b = client([() => Response.json({ msg: 'x' }, { status: 503 }), session]);
  const { error } = await verify(b.c);
  assert.deepEqual([b.calls.length, noResponse(error)], [1, false]);
});

test('ağ hep yoksa üç denemede durur; kişi aynı bağlantıyı yeniden deneyebilir', async () => {
  const { c, calls } = client([lost, lost, lost, session]);
  const { error } = await verify(c);
  assert.deepEqual([calls.length, noResponse(error)], [3, true]);
  assert.equal((await verify(c)).error, null);
});

test('Google dönüşü ve eski biçim: ağ hatası cihazdaki doğrulayıcıyı tüketmez', async () => {
  const { c, calls, store } = client([lost, session]);
  const { error: e1 } = await c.auth.signInWithOAuth({ provider: 'google', options: { skipBrowserRedirect: true } });
  assert.equal(e1, null);
  assert.ok([...store.keys()].some((k) => k.includes('code-verifier')));
  const { data, error } = await c.auth.exchangeCodeForSession('0123456789abcdef');
  assert.deepEqual([error, data.user?.id, calls.length], [null, 'u1', 2]);
});

test('uygulama öne gelmeden istek atılmaz; gelmezse üst sınırda yine denenir', async () => {
  const a = app('background'), { c, calls } = client([session], a);
  const run = verify(c);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls.length, 0);
  a.set('inactive');
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls.length, 0);
  a.set('active');
  assert.equal((await run).error, null);
  assert.deepEqual([calls.length, a.listeners()], [1, 0]);
  const b = app('background');
  await whenActive(b, 10);
  assert.equal(b.listeners(), 0);
});

test('öteki istekler, iptal ve uzun süren düşüş yinelenmez', async () => {
  let n = 0, t = 0;
  const f = (e, ms = 0) => oneTimeFetch(async () => { n++; t += ms; throw e; }, app(), { wait: async () => {}, now: () => t });
  const net = new TypeError('Network request failed');
  for (const u of ['/rest/v1/rpc/x', '/auth/v1/token?grant_type=password', '/auth/v1/token?grant_type=refresh_token', '/auth/v1/signup', '/auth/v1/recover']) {
    n = 0; await assert.rejects(f(net)(`https://ornek.supabase.co${u}`)); assert.equal(n, 1, u);
  }
  n = 0; await assert.rejects(f(Object.assign(new Error('x'), { name: 'AbortError' }))('https://ornek.supabase.co/auth/v1/verify')); assert.equal(n, 1);
  n = 0; await assert.rejects(f(net, 60_000)('https://ornek.supabase.co/auth/v1/verify')); assert.equal(n, 1);
  n = 0; await assert.rejects(f(net)('https://ornek.supabase.co/auth/v1/token?grant_type=id_token')); assert.equal(n, 3);
});
