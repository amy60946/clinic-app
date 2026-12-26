import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { isLinkRequest, isNoAnswer, sendWithRetry, whenActive } from '../src/lib/linkRetry.ts';

const now = async () => {};
const net = () => { throw new TypeError('Network request failed'); };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const USER = { id: 'u1', aud: 'authenticated', email: 'a@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const SESSION = { access_token: 'x.y.z', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER };

// Gerçek supabase-js; ilk `fails` istek ağda düşer
function client({ fails, answer = () => json(200, SESSION), retry = true }) {
  const store = new Map([['k-code-verifier', JSON.stringify('v'.repeat(50))]]);
  const c = { calls: 0 };
  const raw = async () => { c.calls++; return c.calls <= fails ? net() : answer(); };
  c.sb = createClient('https://ornek.supabase.co', 'k', {
    global: { fetch: (u) => (retry && isLinkRequest(String(u)) ? sendWithRetry(raw, now, [1, 1]) : raw()) },
    auth: { flowType: 'pkce', autoRefreshToken: false, persistSession: true, detectSessionInUrl: false, storageKey: 'k',
      storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); }, removeItem: (k) => { store.delete(k); } } },
  });
  return c;
}
const otp = (c) => c.sb.auth.verifyOtp({ token_hash: 'abcdefgh1234', type: 'recovery' });
const code = (c) => c.sb.auth.exchangeCodeForSession('kod-12345678');

test('yalnız bağlantı istekleri yeniden denenir', () => {
  for (const u of ['/auth/v1/verify', '/auth/v1/verify?redirect_to=x', '/auth/v1/token?grant_type=pkce']) assert.ok(isLinkRequest('https://a.co' + u), u);
  for (const u of ['/auth/v1/token?grant_type=password', '/auth/v1/token?grant_type=refresh_token', '/auth/v1/signup', '/rest/v1/verify']) assert.ok(!isLinkRequest('https://a.co' + u), u);
});

test('hata yeniden üretilir: denemesiz ilk ağ hatası bağlantıyı düşürür, Google anahtarı da silinir', async () => {
  const a = client({ fails: 1, retry: false });
  assert.ok(isNoAnswer((await otp(a)).error));
  const b = client({ fails: 1, retry: false });
  assert.ok(isNoAnswer((await code(b)).error));
  assert.equal((await code(b)).error?.name, 'AuthPKCECodeVerifierMissingError');
});

test('ağ iki kez düşse de bağlantı ve Google dönüşü açılır', async () => {
  for (const f of [otp, code]) {
    const c = client({ fails: 2 });
    const { data, error } = await f(c);
    assert.equal(error, null); assert.equal(data.user.id, 'u1'); assert.equal(c.calls, 3);
  }
});

test('ağ hiç gelmezse üç denemede durur', async () => {
  const c = client({ fails: 99 });
  assert.ok(isNoAnswer((await otp(c)).error)); assert.equal(c.calls, 3);
});

test('sunucu yanıt verdiyse yeniden denenmez', async () => {
  for (const [s, b] of [[403, { code: 'otp_expired', message: 'x' }], [503, { message: 'x' }]]) {
    const c = client({ fails: 0, answer: () => json(s, b) });
    const { error } = await otp(c);
    assert.ok(error && !isNoAnswer(error)); assert.equal(c.calls, 1);
  }
});

test('iptal edilen istek yeniden denenmez', async () => {
  let n = 0;
  await assert.rejects(sendWithRetry(async () => { n++; throw Object.assign(new Error('x'), { name: 'AbortError' }); }, now, [1]));
  assert.equal(n, 1);
});

test('öne gelince gönderilir; olay gelmezse üst sınırda sürer', async () => {
  const mk = (s) => { const L = new Set(); return { currentState: s, L, addEventListener: (_, f) => { L.add(f); return { remove: () => L.delete(f) }; } }; };
  await whenActive(mk('active'));
  const a = mk('background'); let ok = false;
  const p = whenActive(a, 5_000).then(() => { ok = true; });
  for (const f of a.L) f('inactive');
  await Promise.resolve(); assert.equal(ok, false);
  for (const f of [...a.L]) f('active');
  await p; assert.equal(a.L.size, 0);
  const b = mk('inactive'); await whenActive(b, 10); assert.equal(b.L.size, 0);
});
