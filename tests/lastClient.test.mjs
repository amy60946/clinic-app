// Son açılan danışan ve hızlı erişim sırası (src/lib/lastClient.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickLaunch, pushRecent, quickOrder, initialsOf, saveOpened, readRecent, readLast } from '../src/lib/lastClient.ts';

const c = (id, name) => ({ link_id: id, child_name: name });
const list = [c('a', 'Zeynep'), c('b', 'Ege'), c('c', 'Çınar'), c('d', 'Defne')];

test('açılış: son açılan listede varsa o, yoksa tek danışan, birden çoksa liste, yoksa örnek aile', () => {
  assert.deepEqual(pickLaunch(list, 'c'), { to: 'client', client: list[2] });
  assert.deepEqual(pickLaunch(list, 'x'), { to: 'clients' });
  assert.deepEqual(pickLaunch(list, null), { to: 'clients' });
  assert.deepEqual(pickLaunch([list[1]], 'x'), { to: 'client', client: list[1] });
  assert.deepEqual(pickLaunch([], 'a'), { to: 'sample' });
});

test('son açılanlar: en yeni başta, tekrar yok, sınırlı', () => {
  assert.deepEqual(pushRecent(['a', 'b', 'c'], 'b'), ['b', 'a', 'c']);
  assert.deepEqual(pushRecent(['a', 'b'], 'c', 2), ['c', 'a']);
});

test('hızlı erişim: önce son açılanlar, sonra ada göre (Türkçe sıra), en çok 6', () => {
  assert.deepEqual(quickOrder(list, ['d', 'gone', 'a']).map((x) => x.link_id), ['d', 'a', 'c', 'b']);
  const many = Array.from({ length: 9 }, (_, i) => c(String(i), `Ad ${i}`));
  assert.equal(quickOrder(many, []).length, 6);
});

test('baş harfler', () => {
  assert.equal(initialsOf('nazlı yılmaz'), 'NY');
  assert.equal(initialsOf('  '), '?');
  assert.equal(initialsOf('İpek'), 'İ');
});

test('depo: kaydet ve oku (uzman + alan başına)', async () => {
  const m = new Map();
  const kv = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); } };
  const r1 = await saveOpened(kv, 'u', 'k1', 'a', []);
  const r2 = await saveOpened(kv, 'u', 'k1', 'b', r1);
  assert.deepEqual(r2, ['b', 'a']);
  assert.deepEqual(await readRecent(kv, 'u', 'k1'), ['b', 'a']);
  assert.equal(await readLast(kv, 'u', 'k1'), 'b');
  assert.equal(await readLast(kv, 'u', 'k2'), null);
  m.set('clinic.recent.v1.u.k3', '{bozuk');
  assert.deepEqual(await readRecent(kv, 'u', 'k3'), []);
});

test('bildirimle açılan danışan, ekrandaki liste daha okunmadan yazılırsa eski sıra silinmez', async () => {
  const m = new Map([['clinic.recent.v1.u.k1', JSON.stringify(['b', 'c', 'a'])]]);
  const kv = { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); } };
  assert.deepEqual(await saveOpened(kv, 'u', 'k1', 'a', []), ['a', 'b', 'c']);
  assert.deepEqual(await readRecent(kv, 'u', 'k1'), ['a', 'b', 'c']);
});
