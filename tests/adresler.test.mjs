// Yayın adresleri tek yerde (src/lib/adresler.ts); ad geçişinde yalnız o dosya değişir, eski bağlantılar çalışmaya devam eder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { ADRES, ESKI } from '../src/lib/adresler.ts';
import { AUTH_WEB_URL } from '../src/lib/authLink.ts';
import { cevir, adDili } from '../tools/web/adres.mjs';

const require = createRequire(import.meta.url);

test('derleme betikleri uygulamayla aynı adresleri okur', () => {
  assert.deepEqual(require('../tools/web/adresOku.js')(), { ADRES, ESKI });
  assert.equal(AUTH_WEB_URL, `https://${ADRES.uzman}/auth`);
});

test('site adresleri tek geçişte çevrilir; e-posta alan adı ayrı', () => {
  const yeni = { ESKI, ADRES: { site: 'yeni.test', mercek: 'm.yeni.test', uzman: 'u.yeni.test', ebeveyn: 'e.yeni.test', eposta: 'posta.test' } };
  assert.equal(cevir('https://mercek.moyoapp.com.tr/a https://uzman.moyoapp.com.tr/?kayit //moyoapp.com.tr/ www.moyoapp.com.tr domain=.moyoapp.com.tr destek@moyoapp.com.tr', yeni),
    'https://m.yeni.test/a https://u.yeni.test/?kayit //yeni.test/ www.yeni.test domain=.yeni.test destek@posta.test');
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
