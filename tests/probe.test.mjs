import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeOnce } from '../src/lib/probe.ts';

const seq = (list) => { let n = 0; const f = probeOnce(async () => { const x = list[Math.min(n, list.length - 1)]; n += 1; if (x instanceof Error) throw x; return { error: x }; }); return { f, n: () => n }; };

test('geçici hata saklanmaz: bağlantı gelince özellik açılır', async () => {
  const p = seq([{ code: '' }, new Error('ağ'), null]);
  assert.deepEqual([await p.f(), await p.f(), await p.f(), await p.f()], [false, false, true, true]);
  assert.equal(p.n(), 3);
});
test('tablo yoksa bir kez yoklanır', async () => {
  const p = seq([{ code: 'PGRST205' }]);
  assert.deepEqual([await p.f(), await p.f()], [false, false]);
  assert.equal(p.n(), 1);
});
