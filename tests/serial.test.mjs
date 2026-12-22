import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSerial, createTurn, within } from '../src/lib/serial.ts';

test('işler sırayla çalışır, hata sırayı durdurmaz', async () => {
  const run = createSerial(); const log = [];
  const slow = run(async () => { await new Promise((r) => setTimeout(r, 10)); log.push('kayıt'); });
  const bad = run(async () => { log.push('hata'); throw new Error('x'); });
  const last = run(async () => { log.push('silme'); return 7; });
  await slow; await assert.rejects(bad); assert.equal(await last, 7);
  assert.deepEqual(log, ['kayıt', 'hata', 'silme']);
});
test('geç dönen eski istek geçersizdir', () => {
  const turn = createTurn(); const a = turn(); const b = turn();
  assert.deepEqual([a(), b()], [false, true]);
});
test('yanıtsız iş sırayı bekletmez', async () => {
  const run = createSerial();
  assert.equal(await run(() => within(new Promise(() => {}), 5, 'geç')), 'geç');
  assert.equal(await run(() => within(Promise.resolve('tamam'), 1000, 'geç')), 'tamam');
});
