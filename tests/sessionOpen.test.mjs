// Açılışta saklı oturum: internet yokken giriş ekranı istenmez
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { waitingForConnection } from '../src/lib/sessionOpen.ts';

test('bağlantı yok ya da sunucu yanıt vermiyor: oturum bekletilir', () => {
  assert.equal(waitingForConnection({ session: null, error: new AuthRetryableFetchError('Network request failed', 0) }), true);
  assert.equal(waitingForConnection({ session: null, error: new AuthRetryableFetchError('Bad gateway', 502) }), true);
});
test('oturum yok, reddedildi ya da açıldı: beklenmez', () => {
  assert.equal(waitingForConnection({ session: null, error: null }), false);
  assert.equal(waitingForConnection({ session: null, error: new AuthApiError('x', 400, 'refresh_token_not_found') }), false);
  assert.equal(waitingForConnection({ session: { access_token: 'a' }, error: null }), false);
});
