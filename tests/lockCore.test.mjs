import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockState, unlockWays, LOCK_MS, SHARED_LOCK_MS, LOCK_EXPIRE_MS } from '../src/lib/lockCore.ts';

test('kilit süresi saatten hesaplanır', () => {
  const t = 1e12;
  assert.equal(lockState(t, null, false), 'open');
  assert.equal(lockState(t + LOCK_MS - 1, t, false), 'open');
  assert.equal(lockState(t + LOCK_MS, t, false), 'locked');
  assert.equal(lockState(t + SHARED_LOCK_MS, t, true), 'locked');
  assert.equal(lockState(t + SHARED_LOCK_MS, t, false), 'open');
  assert.equal(lockState(t + LOCK_MS + LOCK_EXPIRE_MS - 1, t, false), 'locked');
  assert.equal(lockState(t + LOCK_MS + LOCK_EXPIRE_MS, t, false), 'expired');
  assert.equal(lockState(t - 3600e3, t, false), 'locked', 'saat geri alınınca kilit kalkmaz');
  assert.equal(lockState(t - 5e3, t, false), 'open', 'küçük saat eşitlemesi kilitlemez');
});

test('paylaşılan cihazda cihaz kilidi önerilmez', () => {
  const b = { web: false, shared: false, deviceLock: true, factor: true, password: true };
  assert.deepEqual(unlockWays(b), { device: true, code: true, password: false });
  assert.deepEqual(unlockWays({ ...b, shared: true }), { device: false, code: true, password: false });
  assert.deepEqual(unlockWays({ ...b, web: true }), { device: false, code: true, password: false });
  assert.deepEqual(unlockWays({ ...b, web: true, factor: false }), { device: false, code: false, password: true });
  assert.deepEqual(unlockWays({ ...b, web: true, factor: false, password: false }), { device: false, code: false, password: false });
});
