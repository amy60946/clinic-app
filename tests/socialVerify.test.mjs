import test from 'node:test';
import assert from 'node:assert/strict';
import { verifiedFor } from '../src/lib/accountKind.ts';
import { readFileSync } from 'node:fs';

// AsyncStorage taklidiyle aynı kaynak çalıştırılır (yalnız içe aktarma satırları değişir)
const store = new Map();
const AsyncStorage = {
  getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); },
  removeItem: async (k) => { store.delete(k); }, multiRemove: async (a) => { a.forEach((k) => store.delete(k)); },
};
const { stripTypeScriptTypes } = await import('node:module');
const js = stripTypeScriptTypes(readFileSync(new URL('../src/lib/socialVerify.ts', import.meta.url), 'utf8').replace(/^import .*$/gm, '')).replace(/export /g, '');
const v = new Function('AsyncStorage', 'verifiedFor', `${js}; return { markSocialDone, isSocialVerified, onSocialDone, askDelete, clearDeleteAsk, takeDeleteAsk };`)(AsyncStorage, verifiedFor);

test('sıradan giriş silme doğrulaması sayılmaz', async () => {
  await v.markSocialDone('a');
  assert.equal(await v.isSocialVerified('a'), false);
});

test('web dönüşü: pencere giriş çözülmeden açılsa da doğrulama ulaşır', async () => {
  await v.askDelete('a');
  assert.equal(await v.takeDeleteAsk('a'), 'ok');
  let told = 0; const off = v.onSocialDone(() => { told++; });
  await v.markSocialDone('a'); off();
  assert.equal(told, 1);
  assert.equal(await v.isSocialVerified('a'), true);
  await v.clearDeleteAsk();
  assert.equal(await v.isSocialVerified('a'), false);
});

test('başka hesap seçilirse doğrulanmaz ve not silinir', async () => {
  await v.askDelete('a'); await v.markSocialDone('b');
  assert.equal(await v.isSocialVerified('a'), false);
  assert.equal(await v.takeDeleteAsk('b'), 'other');
  assert.equal(await v.takeDeleteAsk('b'), 'none');
});
