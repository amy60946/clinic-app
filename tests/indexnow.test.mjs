import test from 'node:test';
import assert from 'node:assert/strict';
import { calistir, fark, ozet, adresler } from '../tools/web/indexnow.mjs';

const S = 'https://ornek.test', K = 'abcdef0123456789';
const sahte = (sayfa, { anahtar = K, durum = 202, harita } = {}) => {
  const giden = [];
  const getir = async (u, o = {}) => {
    if (o.method === 'POST') { giden.push({ u, ...JSON.parse(o.body) }); return new Response('', { status: durum }); }
    if (u === `${S}/${K}.txt`) return anahtar ? new Response(anahtar) : new Response('', { status: 404 });
    if (u === `${S}/sitemap.xml`) return new Response(harita ?? Object.keys(sayfa).map((x) => `<url><loc>${x}</loc></url>`).join(''));
    return u in sayfa ? new Response(sayfa[u]) : new Response('', { status: 404 });
  };
  return { getir, giden };
};
const cal = (o) => calistir({ site: S, anahtar: K, once: null, gonder: true, yaz: () => {}, ...o });

test('ilk sefer yalnız başlangıç kaydı; sonra yalnız eklenen, değişen ve silinen adres gider', async () => {
  const a = sahte({ [`${S}/`]: '<title>Bir</title>', [`${S}/iki`]: '<p>iki</p>' });
  const kayit = await cal({ getir: a.getir });
  assert.equal(a.giden.length, 0); assert.deepEqual(Object.keys(kayit), [`${S}/`, `${S}/iki`]);
  const ayni = sahte({ [`${S}/`]: '<title>Bir</title>', [`${S}/iki`]: '<p>iki</p>' });
  assert.equal(await cal({ getir: ayni.getir, once: kayit }), null); assert.equal(ayni.giden.length, 0);
  const b = sahte({ [`${S}/`]: '<title>Yeni</title>', [`${S}/uc`]: '<p>üç</p>' });
  await cal({ getir: b.getir, once: kayit });
  assert.deepEqual(b.giden[0].urlList, [`${S}/uc`, `${S}/`, `${S}/iki`]);
  assert.equal(b.giden[0].host, 'ornek.test'); assert.equal(b.giden[0].keyLocation, `${S}/${K}.txt`);
});

test('--gonder yoksa ve bildirim kabul edilmezse kayıt değişmez', async () => {
  const a = sahte({ [`${S}/`]: 'x' });
  assert.equal(await cal({ getir: a.getir, once: {}, gonder: false }), null); assert.equal(a.giden.length, 0);
  await assert.rejects(cal({ getir: sahte({ [`${S}/`]: 'x' }, { durum: 403 }).getir, once: {} }), /403/);
});

test('anahtar canlıda yoksa, sitemap boşsa, sayfa açılmıyorsa ya da başka alan adı varsa hiçbir şey gitmez', async () => {
  for (const [ayar, hata] of [[{ anahtar: null }, /Anahtar/], [{ anahtar: 'baska' }, /Anahtar/], [{ harita: '<urlset/>' }, /Sitemap/],
    [{ harita: `<loc>${S}/yok</loc>` }, /açılmıyor/], [{ harita: '<loc>https://ornek.test.kotu/</loc>' }, /başka alan/]]) {
    const a = sahte({ [`${S}/`]: 'x' }, ayar);
    await assert.rejects(cal({ getir: a.getir, once: { [`${S}/`]: 'eski' } }), hata); assert.equal(a.giden.length, 0);
  }
});

test('özet: stil ve betik değişikliği sayılmaz; yazı ve açıklama sayılır', () => {
  const h = (d, m, s) => `<head><meta name="description" content="${d}"><style>${s}</style></head><p class="${s}">${m}</p><script>${s}</script>`;
  assert.equal(ozet(h('a', 'b', '1')), ozet(h('a', 'b', '2')));
  assert.notEqual(ozet(h('a', 'b', '1')), ozet(h('a', 'c', '1'))); assert.notEqual(ozet(h('a', 'b', '1')), ozet(h('z', 'b', '1')));
  assert.deepEqual(adresler('<loc> https://a.b/?x=1&amp;y=2 </loc><loc>https://a.b/?x=1&amp;y=2</loc>'), ['https://a.b/?x=1&y=2']);
  assert.deepEqual(fark({ a: 1, b: 1 }, { b: 2, c: 1 }), { eklenen: ['c'], degisen: ['b'], silinen: ['a'] });
});
