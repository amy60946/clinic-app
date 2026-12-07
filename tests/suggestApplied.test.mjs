// Hedef davranış formu: öneriden eklenenler ve ad değişince uyum (src/lib/suggestApplied.ts). Çalıştırma: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { record, derive, leftovers, strip, isStale, summary } from '../src/lib/suggestApplied.ts';

const entry = {
  key: 'ekran', description: 'Ekran süresi bitince ağlama.',
  strategies: ['Önceden uyar', 'Zamanlayıcı kullan'], antecedents: ['Ekran kapatıldı'], consequences: ['Ekran geri verildi', 'Görmezden gelindi'],
};
const form = (p = {}) => ({ description: '', strategies: ['', ''], antecedents: [], consequences: [], ...p });

test('record: ekler, yinelemez, anahtar değişince baştan başlar', () => {
  let a = record(null, 'ekran', { description: entry.description });
  a = record(a, 'ekran', { strategies: ['Önceden uyar'] });
  a = record(a, 'ekran', { strategies: ['önceden uyar', 'Zamanlayıcı kullan', ' '] });
  assert.deepEqual(a, { key: 'ekran', description: entry.description, strategies: ['Önceden uyar', 'Zamanlayıcı kullan'], antecedents: [], consequences: [] });
  const b = record(a, 'uyku', { antecedents: ['Yatma saati'] });
  assert.deepEqual(b, { key: 'uyku', description: null, strategies: [], antecedents: ['Yatma saati'], consequences: [] });
});

test('derive: formda öneriyle aynı duranlar (büyük / küçük harf, Türkçe İ / ı)', () => {
  const f = form({ description: ' ekran süresi bitince ağlama. ', strategies: ['ÖNCEDEN UYAR', 'Kendi stratejim'], consequences: ['görmezden gelindi'] });
  const a = derive(entry, f);
  assert.equal(a.key, 'ekran');
  assert.equal(a.description, f.description);
  assert.deepEqual(a.strategies, ['ÖNCEDEN UYAR']);
  assert.deepEqual(a.antecedents, []);
  assert.deepEqual(a.consequences, ['görmezden gelindi']);
  assert.equal(derive(entry, form({ strategies: ['Başka'] })), null);
  assert.equal(derive(null, f), null);
  const i = { ...entry, strategies: ['İyi davranışı övün'] };
  assert.deepEqual(derive(i, form({ strategies: ['iyi davranışı övün'] })).strategies, ['iyi davranışı övün']);
});

test('leftovers: düzeltilen değer artık sayılmaz', () => {
  const a = record(null, 'ekran', { description: entry.description, strategies: entry.strategies, consequences: ['Ekran geri verildi'] });
  const f = form({ description: entry.description + ' Ek not.', strategies: ['Önceden uyar', 'Zamanlayıcıyı birlikte kur', 'Kendi'], consequences: ['Ekran geri verildi'] });
  const l = leftovers(a, f);
  assert.equal(l.description, false);
  assert.deepEqual(l.strategies, ['Önceden uyar']);
  assert.deepEqual(l.consequences, ['Ekran geri verildi']);
  assert.equal(l.count, 2);
  assert.equal(leftovers(null, f).count, 0);
});

test('strip: yalnız artıklar çıkar, uzmanın yazdıkları sırasıyla kalır', () => {
  const a = record(null, 'ekran', { description: entry.description, strategies: entry.strategies, antecedents: entry.antecedents });
  const f = form({ description: entry.description, strategies: ['Kendi 1', 'Önceden uyar', '', 'Kendi 2', 'zamanlayıcı kullan'], antecedents: ['Ekran kapatıldı', 'Benim tetikleyicim'] });
  const s = strip(f, a);
  assert.equal(s.description, '');
  assert.deepEqual(s.strategies, ['Kendi 1', '', 'Kendi 2']);
  assert.deepEqual(s.antecedents, ['Benim tetikleyicim']);
  const own = form({ description: 'Benim açıklamam' });
  assert.equal(strip(own, a).description, 'Benim açıklamam');
  assert.deepEqual(strip(f, null), f);
});

test('isStale: anahtar değişti ve artık var', () => {
  const a = record(null, 'ekran', { strategies: ['Önceden uyar'] });
  const f = form({ strategies: ['Önceden uyar'] });
  assert.equal(isStale(a, 'ekran', f), false);
  assert.equal(isStale(a, 'uyku', f), true);
  assert.equal(isStale(a, null, f), true);
  assert.equal(isStale(a, 'uyku', form({ strategies: ['Önceden uyarı ver'] })), false);
  assert.equal(isStale(null, 'uyku', f), false);
});

test('summary', () => {
  const a = record(null, 'ekran', { description: entry.description, strategies: entry.strategies, antecedents: entry.antecedents, consequences: ['Görmezden gelindi'] });
  const f = form({ description: entry.description, strategies: [...entry.strategies, 'Kendi'], antecedents: entry.antecedents, consequences: ['Görmezden gelindi'] });
  assert.equal(summary(leftovers(a, f)), 'açıklama, 2 strateji, 1 tetikleyici, 1 sonuç');
  assert.equal(summary(leftovers(a, form({ strategies: ['Önceden uyar'] }))), '1 strateji');
  assert.equal(summary(leftovers(null, f)), '');
});
