import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnce } from '../src/lib/once.ts';

const later = (ms) => new Promise((r) => setTimeout(r, ms));

test('yavaş bağlantıda art arda dokunuş tek kayıt yapar; iş bitince yeniden çalışır', async () => {
  const once = createOnce(); let saved = 0;
  const save = () => once('save', async () => { await later(15); saved++; return saved; });
  assert.deepEqual(await Promise.all([save(), save(), save()]), [1, undefined, undefined]);
  assert.equal(await save(), 2);
});

test('farklı anahtarlar birbirini beklemez; hata kilidi açık bırakmaz', async () => {
  const once = createOnce();
  assert.deepEqual(await Promise.all([once('a', async () => { await later(5); return 'a'; }), once('b', () => 'b')]), ['a', 'b']);
  await assert.rejects(once('a', async () => { throw new Error('ağ yok'); }));
  assert.equal(await once('a', () => 'tamam'), 'tamam');
});
