// Önce eldeki veri, arkada yenileme ("Moyo Mercek: G2"): yalnız bellek, tek istek, hesap değişince boşalır.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cacheOwner, cachedAge, dropCached, fetchCached, hasCached, mutateCached, peekCached, prefetch, refreshCached, reloadCached, setCached, snapshot,
  staleCached, subscribe,
} from '../src/lib/cacheCore.ts';

const later = (v, ms = 5) => new Promise((r) => setTimeout(() => r(v), ms));
const fresh = (id) => { cacheOwner(null); cacheOwner(id); };

test('ilk okuma: veri yokken undefined, gelince yazılır; aboneler haber alır', async () => {
  fresh('a');
  let calls = 0;
  const off = subscribe('k', () => { calls++; });
  assert.equal(peekCached('k'), undefined);
  assert.equal(hasCached('k'), false);
  const p = refreshCached('k', () => later([1, 2]));
  assert.equal(snapshot('k').refreshing, true);
  assert.deepEqual(await p, [1, 2]);
  assert.deepEqual(peekCached('k'), [1, 2]);
  assert.equal(snapshot('k').refreshing, false);
  assert.equal(hasCached('k'), true);
  assert.ok(calls >= 2);
  off();
});

test('aynı anda iki istek tek okuma yapar', async () => {
  fresh('a');
  let n = 0;
  const load = () => { n++; return later('x'); };
  const [a, b] = await Promise.all([refreshCached('k', load), refreshCached('k', load)]);
  assert.equal(n, 1);
  assert.equal(a, 'x'); assert.equal(b, 'x');
});

test('fetchCached: yeni veri yeniden okunmaz, eski veri okunur', async () => {
  fresh('a');
  let n = 0;
  const load = () => { n++; return later(n); };
  assert.equal(await fetchCached('k', load, 60_000), 1);
  assert.equal(await fetchCached('k', load, 60_000), 1);
  assert.equal(n, 1);
  assert.equal(await fetchCached('k', load, 0), 2);
  staleCached('k');
  assert.equal(cachedAge('k') > 60_000, true);
  assert.equal(await fetchCached('k', load, 60_000), 3);
});

test('hata: eldeki veri durur, error dolar; ilk okumada veri undefined kalır', async () => {
  fresh('a');
  await refreshCached('k', () => later('eski'));
  await assert.rejects(refreshCached('k', async () => { throw new Error('ağ yok'); }));
  assert.equal(peekCached('k'), 'eski');
  assert.equal(snapshot('k').error.message, 'ağ yok');
  assert.equal(snapshot('k').refreshing, false);
  await assert.rejects(refreshCached('yeni', async () => { throw new Error('ağ yok'); }));
  assert.equal(hasCached('yeni'), false);
  // sonraki başarılı okuma hatayı siler
  await refreshCached('k', () => later('yeni'));
  assert.equal(snapshot('k').error, null);
});

test('elle yazılan veri, o sırada süren okumanın eski yanıtıyla ezilmez', async () => {
  fresh('a');
  await refreshCached('k', () => later(['a']));
  const slow = refreshCached('k', () => later(['a'], 30));
  mutateCached('k', (x) => [...x, 'b']);
  assert.deepEqual(peekCached('k'), ['a', 'b']);
  assert.equal(snapshot('k').refreshing, false);
  await slow;
  assert.deepEqual(peekCached('k'), ['a', 'b']);
  // veri yokken mutate bir şey yazmaz
  mutateCached('yok', () => 1);
  assert.equal(hasCached('yok'), false);
});

test('hesap değişince bellek boşalır; eski hesabın yoldaki yanıtı yeni hesaba yazılmaz', async () => {
  fresh('a');
  await refreshCached('k', () => later('a-verisi'));
  let told = 0;
  const off = subscribe('k', () => { told++; });
  const slow = refreshCached('k', () => later('a-gecikmis', 30));
  cacheOwner('b');
  assert.equal(peekCached('k'), undefined);
  assert.equal(hasCached('k'), false);
  await slow;
  assert.equal(peekCached('k'), undefined);
  await later(null, 1);
  assert.ok(told >= 1, 'açık ekrana haber gider');
  // yeni hesabın okuması aynı aboneye ulaşır
  told = 0;
  await refreshCached('k', () => later('b-verisi'));
  assert.equal(peekCached('k'), 'b-verisi');
  assert.ok(told >= 1);
  off();
});

test('prefetch hata fırlatmaz; dropCached veriyi siler ve haber verir', async () => {
  fresh('a');
  prefetch('p', async () => { throw new Error('x'); });
  await later(null, 5);
  assert.equal(hasCached('p'), false);
  setCached('aile:1', 1); setCached('aile:2', 2); setCached('baska', 3);
  let told = 0;
  const off = subscribe('aile:1', () => { told++; });
  dropCached('aile:');
  assert.equal(peekCached('aile:1'), undefined);
  assert.equal(peekCached('aile:2'), undefined);
  assert.equal(peekCached('baska'), 3);
  assert.equal(told, 1);
  off();
});

// Kayıttan önce başlayan okuma sürerken kayıt biter ve ekran yenilenirse, eski okumaya katılınca kayıt ekrana gelmiyordu
test('kayıttan sonra yenileme süren eski okumaya katılmaz, eskinin geç gelen yanıtı yok sayılır', async () => {
  fresh('yaris');
  let server = 'eski';
  const read = (ms) => () => { const v = server; return new Promise((r) => setTimeout(() => r(v), ms)); };
  const first = refreshCached('y', read(30));
  await later(null, 2);
  server = 'yeni';
  await reloadCached('y', read(5));
  assert.equal(peekCached('y'), 'yeni');
  await first;
  assert.equal(peekCached('y'), 'yeni');
});
test('okuma sürerken "eski" sayılan veri taze sayılmaz: sonraki okuma sunucuya gider', async () => {
  fresh('yaris2');
  let server = 1, n = 0;
  const read = (ms) => () => { n++; const v = server; return new Promise((r) => setTimeout(() => r(v), ms)); };
  const first = fetchCached('trend:a|1', read(20), 60_000);
  await later(null, 2);
  server = 2; staleCached('trend:a|');
  assert.equal(await fetchCached('trend:a|1', read(2), 60_000), 2);
  await first;
  assert.equal(peekCached('trend:a|1'), 2);
  const again = refreshCached('trend:a|1', read(10));
  await later(null, 2);
  staleCached('trend:a|');
  await again;
  await fetchCached('trend:a|1', read(1), 60_000);
  assert.equal(n, 4);
});
