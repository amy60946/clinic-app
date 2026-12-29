// Mercek sitesinin kayıtlarında kısmi istek (tools/web/mercek-worker.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../tools/web/mercek-worker.js';

const env = { ASSETS: { fetch: async (r) => {
  if (r.headers.get('if-none-match') === '"e1"') return new Response(null, { status: 304 });
  return new URL(r.url).pathname.includes('yok') ? new Response('yok', { status: 404 })
    : new Response(r.method === 'HEAD' ? null : '0123456789', { headers: { etag: '"e1"', 'content-type': 'video/mp4', 'x-content-type-options': 'nosniff' } });
} } };
const get = (h = {}, p = '/uzman/assets/motion/a.mp4', method = 'GET') => worker.fetch(new Request(`https://x.test${p}`, { headers: h, method }), env);

test('aralık ayrıştırma', async () => {
  for (const [r, cr] of [['bytes=0-1', '0-1'], ['bytes=4-', '4-9'], ['bytes=-3', '7-9'], ['bytes=8-99', '8-9']]) assert.equal((await get({ range: r })).headers.get('content-range'), `bytes ${cr}/10`, r);
  assert.equal((await get({ range: 'bytes=10-' })).status, 416);
  for (const x of ['bytes=0-1,4-5', 'bytes=5-2', 'bytes=-', 'satir=0-1']) assert.equal((await get({ range: x })).status, 200, x);
});

test('kısmi istek 206 ve istenen parça; güvenlik başlıkları kalır', async () => {
  const r = await get({ range: 'bytes=2-4' });
  assert.equal(r.status, 206); assert.equal(await r.text(), '234');
  assert.equal(r.headers.get('content-range'), 'bytes 2-4/10');
  assert.equal(r.headers.get('content-type'), 'video/mp4'); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});

test('aralık yoksa, etiket eskiyse, HEAD ve 304 olduğu gibi; dosya dışı 416; öteki yollar dokunulmaz', async () => {
  assert.equal((await get()).status, 200); assert.equal((await get()).headers.get('accept-ranges'), 'bytes');
  assert.equal((await get({ range: 'bytes=2-4', 'if-range': '"eski"' })).status, 200);
  assert.equal((await get({ range: 'bytes=2-4', 'if-range': '"e1"' })).status, 206);
  assert.equal((await get({ range: 'bytes=0-1' }, undefined, 'HEAD')).status, 200);
  assert.equal((await get({ 'if-none-match': '"e1"' })).status, 304);
  const d = await get({ range: 'bytes=50-' }); assert.equal(d.status, 416); assert.equal(d.headers.get('content-range'), 'bytes */10');
  assert.equal((await get({ range: 'bytes=0-1' }, '/uzman/assets/motion/yok.mp4')).status, 404);
  assert.equal((await get({ range: 'bytes=0-1' }, '/uzman/index.html')).status, 200);
});

test('önceki adres aynı dosyayı yönlendirmeden sunar; yeni adreste yol değişmez', async () => {
  let yol; const gor = { ASSETS: { fetch: async (r) => { yol = new URL(r.url).pathname + new URL(r.url).search; return new Response('0123456789'); } } };
  const git = (u, h) => worker.fetch(new Request(u, { headers: h }), gor);
  for (const [u, y] of [['https://mercek.moyoapp.com.tr/', '/uzman/'], ['https://mercek.moyoapp.com.tr/fiyat?utm_source=a', '/uzman/fiyat?utm_source=a'],
    ['https://mercek.moyoapp.com.tr/assets/icon.png', '/uzman/assets/icon.png'], ['https://mercek.moyoapp.com.tr/uzman/fiyat', '/uzman/fiyat'],
    ['https://mercek.moyoapp.com.tr/uzmanlik', '/uzman/uzmanlik'], ['https://leikki.com.tr/uzman/yok', '/uzman/yok']]) { await git(u); assert.equal(yol, y); }
  assert.equal((await git('https://mercek.moyoapp.com.tr/assets/motion/a.mp4', { range: 'bytes=0-1' })).status, 206);
});
