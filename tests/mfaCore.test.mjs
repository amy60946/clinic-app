import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCode, cleanRecovery, halfTotp, isWrongCode, readMfaState, tokenAal, verifiedTotp } from '../src/lib/mfaCore.ts';

test('sunucuda işlev yoksa bugünkü akış; başka hatada panel açılmaz', () => {
  assert.equal(readMfaState({ data: null, error: { code: 'PGRST202' } }).kind, 'absent');
  assert.equal(readMfaState({ data: null, error: { code: '42501' } }).kind, 'error');
  assert.equal(readMfaState({ data: null, error: {} }).kind, 'error');
  assert.equal(readMfaState({ data: null, error: null }).kind, 'error', 'boş yanıt "geçti" sayılmaz');
  assert.deepEqual(readMfaState({ data: { available: false, enabled: true, ok: false, aal2: false, recovery_left: 3 }, error: null }),
    { kind: 'state', state: { ok: false, offer: true, recoveryLeft: 3 } });
  assert.equal(readMfaState({ data: { available: false, enabled: false, ok: true }, error: null }).state.offer, false, 'bayrak kapalı, kurulu değil: satır yok');
});

test('oturum düzeyi anahtardan okunur, okunamazsa birinci adım', () => {
  const t = (o) => `a.${Buffer.from(JSON.stringify(o)).toString('base64url')}.c`;
  assert.equal(tokenAal(t({ aal: 'aal2', ad: 'Çağrı ÖĞÜŞ?>' })), 'aal2');
  assert.equal(tokenAal(t({ aal: 'aal1' })), 'aal1');
  for (const x of [null, '', 'bozuk', 'a.%%%.c']) assert.equal(tokenAal(x), 'aal1');
});

test('kayıtlar ve kodlar', () => {
  const all = [{ id: '1', factor_type: 'totp', status: 'verified' }, { id: '2', factor_type: 'totp', status: 'unverified' }, { id: '3', factor_type: 'phone', status: 'verified' }];
  assert.deepEqual(verifiedTotp(all).map((f) => f.id), ['1']);
  assert.deepEqual(halfTotp(all).map((f) => f.id), ['2']);
  assert.equal(cleanCode('123 456 7'), '123456');
  assert.equal(cleanRecovery('abcde-fgh23'), 'ABCDEFGH23');
  assert.ok(isWrongCode({ code: 'mfa_verification_failed' }) && !isWrongCode(new Error('ağ')));
});
