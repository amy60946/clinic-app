import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockState, startAt, webWay, LOCK_MS } from '../src/lib/lockCore.ts';

test('kilit süresi saatten hesaplanır', () => {
  const t = 1e12;
  assert.equal(lockState(t, null, true), 'open');
  assert.equal(lockState(t + LOCK_MS - 1, t, true), 'open');
  assert.equal(lockState(t + LOCK_MS, t, true), 'locked');
  assert.equal(lockState(t + 100 * 3600e3, t, true), 'locked', 'uzun aradan sonra da yalnız kilit: oturum kapanmaz');
  assert.equal(lockState(t - 3600e3, t, true), 'locked', 'saat geri alınınca kilit kalkmaz');
  assert.equal(lockState(t - 5e3, t, true), 'open', 'küçük saat eşitlemesi kilitlemez');
});

test('kapalı kilit hiç kilitlemez', () => {
  const t = 1e12;
  for (const now of [t, t + LOCK_MS, t + 100 * 3600e3, t - 3600e3]) assert.equal(lockState(now, t, false), 'open');
});

test("web'de kilidi doğrulama kodu, yoksa şifre açar", () => {
  assert.equal(webWay(true, true), 'code');
  assert.equal(webWay(false, true), 'password');
  assert.equal(webWay(false, false), 'signin');
});

test('açılışta son hareket: kayıt, yeni giriş, geri kalmış saat', () => {
  const H = 3600e3, now = 100 * H;
  assert.equal(startAt(null, NaN, now), now, 'ilk açılış');
  assert.equal(startAt(now - 20 * H, now - 30 * H, now), now - 20 * H, 'eski oturum: kayıt geçer, kilitli kalır');
  assert.equal(startAt(now - 20 * H, now - 1000, now), now - 1000, 'yeniden girildi');
  assert.equal(startAt(now - 20 * H, now + 5 * 60e3, now), now, 'cihaz saati geride: çıkış döngüsü olmaz');
  assert.equal(startAt(now + 2 * H, now - H, now), now + 2 * H, 'saat geri alındı: kayıt ileride, kilit kalkmaz');
  assert.equal(startAt(now - H, NaN, now), now - H);
});
