// Yayın adresleri tek yerde (src/lib/adresler.ts); ad geçişinde yalnız o dosya değişir, eski bağlantılar çalışmaya devam eder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { ADRES, ESKI } from '../src/lib/adresler.ts';
import { AUTH_WEB_URL } from '../src/lib/authLink.ts';
import { alanlar, baglantilar } from '../tools/ci/adres-kapisi.mjs';
import { cevir, adDili } from '../tools/web/adres.mjs';

const require = createRequire(import.meta.url);

test('derleme betikleri uygulamayla aynı adresleri okur', () => {
  assert.deepEqual(require('../tools/web/adresOku.js')(), { ADRES, ESKI });
  assert.equal(AUTH_WEB_URL, `https://${ADRES.uzman}/auth`);
});

test('site adresleri tek geçişte çevrilir; e-posta alan adı ayrı', () => {
  const yeni = { ESKI, ADRES: { site: 'yeni.test', mercek: 'yeni.test/uzman', uzman: 'u.yeni.test', ebeveyn: 'e.yeni.test', eposta: 'posta.test' } };
  assert.equal(cevir('https://mercek.moyoapp.com.tr/a https://uzman.moyoapp.com.tr/?kayit //moyoapp.com.tr/ www.moyoapp.com.tr domain=.moyoapp.com.tr destek@moyoapp.com.tr', yeni),
    'https://yeni.test/uzman/a https://u.yeni.test/?kayit //yeni.test/ www.yeni.test domain=.yeni.test destek@posta.test');
  assert.equal(cevir('/^(www\\.|mercek\\.)?leikki/', yeni), '/^(www\\.|mercek\\.)?leikki/'); // site betiklerindeki denetim aynı kalır
  assert.equal(cevir('https://moyoapp.com.tr/', { ADRES: ESKI, ESKI }), 'https://moyoapp.com.tr/');
});

test('büyük harfli etikette ad LEIKKI kalır', () => {
  assert.equal(adDili('<p class="eyebrow">Neden Leikki</p><p>Leikki</p>'), '<p class="eyebrow">Neden <span lang="en">Leikki</span></p><p>Leikki</p>');
});

test('uygulama eski adresteki bağlantıları açmayı sürdürür', () => {
  const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url))).expo;
  const c = require('../app.config.js')({ config: app });
  for (const h of [ESKI.uzman, ADRES.uzman]) {
    assert.ok(c.ios.associatedDomains.includes(`applinks:${h}`));
    assert.ok(c.android.intentFilters.some((f) => f.data.some((d) => d.host === h && d.pathPrefix === '/auth')));
  }
  assert.deepEqual([c.ios.bundleIdentifier, c.scheme], ['com.clinicapp.uzman', 'clinicapp']);
});

test('uygulama kodunda sabit adres ve eski ad kalmaz', () => {
  const kok = new URL('../src/', import.meta.url);
  for (const f of readdirSync(kok, { recursive: true })) {
    if (!/\.(ts|tsx|json)$/.test(f) || f.endsWith('adresler.ts')) continue;
    const s = readFileSync(new URL(f, kok), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l)).map((l) => l.replace(/\s\/\/ .*$/, '')).join('\n');
    assert.doesNotMatch(s, /moyoapp|\bMoyo\b/, f);
  }
});

test('adres kapısı: adres açık değilse ya da bağlantı dosyası yoksa durur', async () => {
  const yanit = (status, govde = '') => ({ status, text: async () => govde });
  assert.deepEqual(await alanlar(async () => yanit(302)), []);
  assert.equal((await alanlar(async () => { throw new Error('ad çözülmedi'); })).length, 3);
  assert.deepEqual(await baglantilar(async () => yanit(200, 'com.clinicapp.uzman')), []);
  assert.equal((await baglantilar(async (u) => (u.includes('.well-known') ? yanit(302) : yanit(200)))).length, 2);
  assert.equal((await baglantilar(async () => yanit(200, 'başka uygulama'))).length, 2);
});

test('site betikleri iki alan adında da çalışır', () => {
  for (const f of ['olcum.js', 'cerez.js']) {
    const s = readFileSync(new URL(`../site/assets/${f}`, import.meta.url), 'utf8');
    const SITE = new RegExp(s.match(/var SITE = \/(.+)\/;/)[1]);
    for (const h of ['moyoapp.com.tr', 'www.moyoapp.com.tr', 'mercek.moyoapp.com.tr', ADRES.site, `www.${ADRES.site}`]) assert.ok(SITE.test(h), `${f} ${h}`);
    for (const h of ['uzman.leikki.com.tr', 'moyoapp.com.tr.ornek.com', 'localhost']) assert.ok(!SITE.test(h), `${f} ${h}`);
  }
});

// Uzman sitesi ana sitenin altında (leikki.com.tr/uzman): ölçüm betiği iki siteyi yoldan ayırır (ortak site-beacon siteOf ile aynı)
const olcum = (adres, { ref = '', tikla = [] } = {}) => {
  const giden = [], l = new URL(adres);
  let dinle;
  const window = { location: l, innerWidth: 390, navigator: { sendBeacon: (_, b) => giden.push(JSON.parse(b)) } };
  const document = { referrer: ref, addEventListener: (_, f) => { dinle = f; }, dispatchEvent() {} };
  runInNewContext(readFileSync(new URL('../site/assets/olcum.js', import.meta.url), 'utf8'), { window, document, URL, URLSearchParams, CustomEvent: class {} });
  for (const h of tikla) dinle({ target: { closest: () => ({ getAttribute: () => h }) } });
  return { yol: giden[0]?.p, giris: giden.find((x) => x.k === 'entry')?.r, dugme: giden.filter((x) => x.k === 'cta').map((x) => x.n) };
};
test('ölçüm: uzman sitesi yoldan tanınır, önceki adresi aynı sayılır', () => {
  const T = ['/uzman/fiyat', 'https://leikki.com.tr/uzman/', 'https://leikki.com.tr/', 'https://leikki.com.tr/ebeveyn/', 'https://uzman.leikki.com.tr/?kayit', '#sss', 'https://ornek.com/uzman/'];
  // uzman sitesinin içinde: kendi sayfaları düğme değil, ana siteye geçiş düğme
  assert.deepEqual(olcum('https://leikki.com.tr/uzman/guvenlik', { ref: 'https://leikki.com.tr/uzman/', tikla: T }),
    { yol: '/uzman/guvenlik', giris: undefined, dugme: ['moyo', 'ebeveyn', 'mercek-kayit'] });
  // ana siteden uzman sitesine geçiş: düğme + giriş
  assert.deepEqual(olcum('https://leikki.com.tr/blog/', { ref: 'https://leikki.com.tr/', tikla: T }), { yol: '/blog/', giris: undefined, dugme: ['mercek', 'mercek', 'mercek-kayit'] });
  assert.equal(olcum('https://leikki.com.tr/uzman/', { ref: 'https://leikki.com.tr/blog/' }).giris, 'leikki.com.tr');
  assert.equal(olcum('https://leikki.com.tr/', { ref: 'https://leikki.com.tr/uzman/' }).giris, 'leikki.com.tr');
  // önceki adres: /fiyat ve /uzman/fiyat aynı sayfa
  for (const y of ['fiyat', 'uzman/fiyat']) assert.equal(olcum(`https://mercek.moyoapp.com.tr/${y}`).yol, '/fiyat');
  assert.equal(olcum('https://mercek.moyoapp.com.tr/').giris, '');
  assert.deepEqual(olcum('https://uzmanlar.leikki.com.tr/uzman/'), { yol: undefined, giris: undefined, dugme: [] });
});
