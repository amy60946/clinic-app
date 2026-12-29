// Uzman tanıtım sitesinin arama ve yapay zekâ botlarına verdiği bilgi, sayfada görünenle aynı olmalı (ortak hukuk/45 1.1).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const oku = (y) => readFileSync(new URL(`../${y}`, import.meta.url), 'utf8');
const SAYFA = readdirSync(new URL('../site', import.meta.url)).filter((f) => f.endsWith('.html'));
const KOK = 'https://mercek.moyoapp.com.tr';   // kaynakta önceki adres yazar, derlemede çevrilir (tools/web/adres.mjs)
const graf = (s) => JSON.parse(s.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
const duz = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\s+/g, ' ').trim();
const meta = (s, k) => duz(s.match(new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)"`))[1]);

test('site haritası, canonical ve paylaşım bilgisi her sayfada tutarlı', () => {
  const harita = [...oku('site/sitemap.xml').matchAll(/<loc>([^<]+)/g)].map((m) => m[1]);
  assert.equal(harita.length, SAYFA.length);
  for (const f of SAYFA) {
    const s = oku(`site/${f}`), adres = `${KOK}/${f === 'index.html' ? '' : f.replace('.html', '')}`;
    assert.ok(s.includes(`<link rel="canonical" href="${adres}">`), `${f}: canonical`);
    assert.ok(harita.includes(adres), `${f}: site haritası`);
    assert.equal(meta(s, 'og:url'), adres);
    const baslik = duz(s.match(/<title>([^<]*)/)[1]);
    assert.ok(baslik.includes('Leikki Uzman') && baslik.length <= 70, `${f}: ${baslik.length} harf başlık`);
    assert.equal(meta(s, 'og:title'), baslik);
    assert.ok(meta(s, 'description').length <= 160, `${f}: açıklama ${meta(s, 'description').length} harf`);
    assert.equal(meta(s, 'og:description'), meta(s, 'description'));
    assert.equal(meta(s, 'twitter:image'), meta(s, 'og:image'));
    // paylaşım görseli var ve 1200 × 630 JPEG (WebP bazı uygulamalarda görünmez)
    const g = new URL(`../site/${meta(s, 'og:image').slice(KOK.length + 1)}`, import.meta.url);
    assert.ok(existsSync(g), `${f}: görsel yok`);
    const b = readFileSync(g), i = b.findIndex((x, n) => x === 0xff && [0xc0, 0xc2].includes(b[n + 1]));
    assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630], `${f}: görsel ölçüsü`);
  }
});

test('kurum bilgisi ana siteyle aynı', () => {
  const py = oku('tools/cati-sayfa/ai_sema.py');
  const tanim = [...py.match(/TANIM = \(([\s\S]*?)\)\n/)[1].matchAll(/'([^']*)'/g)].map((m) => m[1]).join('');
  for (const f of SAYFA) {
    const k = graf(oku(`site/${f}`)).find((x) => x['@type'] === 'Organization');
    assert.equal(k['@id'], 'https://moyoapp.com.tr/#kurum');
    assert.equal(k.description, tanim, f);
    assert.ok(py.includes(k.disambiguatingDescription), f);
  }
});

test('yapılandırılmış verideki fiyatlar sayfadaki fiyatlarla aynı', () => {
  const p = oku('site/assets/site.js').match(/solo: \{ m: ([\d.]+), y: ([\d.]+) \}, clinic: \{ m: ([\d.]+), y: ([\d.]+) \}/).slice(1).map(Number);
  const u = graf(oku('site/fiyat.html')).find((x) => x['@type'] === 'SoftwareApplication');
  assert.deepEqual(u.offers.map((o) => Number(o.price)), [0, ...p]);
  assert.ok(u.offers.every((o) => o.priceCurrency === 'TRY'));
});

test('soru ve yanıtlar sayfada yazdığı gibi', () => {
  for (const f of SAYFA) {
    const s = oku(`site/${f}`), sss = graf(s).find((x) => x['@type'] === 'FAQPage');
    if (!sss) continue;
    const yazi = duz(s.slice(s.indexOf('<body')));
    for (const q of sss.mainEntity) for (const t of [q.name, q.acceptedAnswer.text]) assert.ok(yazi.includes(duz(t)), `${f}: ${t}`);
  }
});
