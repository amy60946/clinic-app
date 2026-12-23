import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAuthLink } from '../src/lib/authLink.ts';
import { accountKind, hasPassword, googleName, socialVisible, appleName, hasProvider, verifiedFor, VERIFY_MS } from '../src/lib/accountKind.ts';

const ok = (data) => ({ data, error: null });
const bad = { data: null, error: { message: 'x' } };

test('hesap türü: okunamayan yanıt yeni hesap sayılmaz', () => {
  for (const k of ['clinician', 'parent', 'none']) assert.equal(accountKind(ok(k)), k);
  assert.equal(accountKind(bad), 'unknown');
  assert.equal(accountKind(ok(null)), 'unknown');
});

test('düğmeler: iOS\'ta Google ve Apple birlikte ya da hiç; web ve Android\'de yalnız Google', () => {
  const no = { google: false, apple: false }, on = { mailer_autoconfirm: false };
  const g = { ...on, external: { google: true } }, both = { ...on, external: { google: true, apple: true } };
  assert.deepEqual(socialVisible(g, 'web', false), { google: true, apple: false });
  assert.deepEqual(socialVisible(both, 'android', false), { google: true, apple: false });
  assert.deepEqual(socialVisible(g, 'ios', true), no);
  assert.deepEqual(socialVisible(both, 'ios', false), no);
  assert.deepEqual(socialVisible(both, 'ios', true), { google: true, apple: true });
  assert.deepEqual(socialVisible(null, 'web', true), no);
  for (const v of [true, undefined, null, 'false']) for (const os of ['web', 'android', 'ios']) {
    assert.deepEqual(socialVisible({ ...both, mailer_autoconfirm: v }, os, true), no);
  }
  assert.deepEqual(socialVisible({ external: both.external }, 'web', true), no);
});

test('Apple adı ve sağlayıcı', () => {
  assert.equal(appleName({ givenName: 'Ada', familyName: ' Yılmaz ' }), 'Ada Yılmaz');
  assert.equal(appleName({ givenName: null, familyName: null }), '');
  assert.equal(hasProvider({ app_metadata: { providers: ['apple'] } }, 'apple'), true);
  assert.equal(hasProvider({ app_metadata: { providers: ['google'] } }, 'apple'), false);
});

test('silme doğrulaması başka hesapla ya da eski girişle geçmez', () => {
  const v = JSON.stringify({ uid: 'a', at: 1000 });
  assert.equal(verifiedFor(v, 'a', 2000), 'ok');
  assert.equal(verifiedFor(v, 'b', 2000), 'other');
  assert.equal(verifiedFor(v, 'a', 1001 + VERIFY_MS), 'none');
  assert.equal(verifiedFor(v, 'a', 0), 'none');
  assert.equal(verifiedFor('{', 'a', 2000), 'none');
  assert.equal(verifiedFor(null, 'a', 2000), 'none');
});

test('şifresi olmayan hesap yalnız Google ile açılmış olandır', () => {
  assert.equal(hasPassword({ identities: [{ provider: 'google' }] }), false);
  assert.equal(hasPassword({ identities: [{ provider: 'email' }, { provider: 'google' }] }), true);
  assert.equal(hasPassword({ app_metadata: { provider: 'google', providers: ['google'] } }), false);
  assert.equal(hasPassword({}), true);
  assert.equal(hasPassword(null), true);
});

test('Google adı kayıt formuna gelir, sınırı aşmaz', () => {
  assert.equal(googleName({ full_name: ' Ada Yılmaz ' }), 'Ada Yılmaz');
  assert.equal(googleName({ name: 5 }), '');
  assert.equal(googleName({ name: 'a'.repeat(100) }).length, 80);
});

test('Google dönüşü: vazgeçme sessiz, hata Google hatası, kod eski yoldan çözülür', () => {
  const u = 'clinicapp://auth?google=1';
  assert.deepEqual(parseAuthLink(`${u}&error=access_denied`), { kind: 'google_error', cancelled: true });
  assert.deepEqual(parseAuthLink(`${u}&error=server_error&error_description=x`), { kind: 'google_error', cancelled: false });
  assert.equal(parseAuthLink(`${u}&code=0b1c2d3e-1111-2222-3333-444455556666`).kind, 'code');
  assert.equal(parseAuthLink('clinicapp://auth?error=access_denied&error_code=otp_expired').kind, 'error');
});
