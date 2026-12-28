// Derlenmiş sitedeki eski adresleri src/lib/adresler.ts'teki güncel adreslere çevirir. Adres değişmediyse hiçbir şey yazmaz.
//   node tools/web/adres.mjs <klasör ya da dosya> […]
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const oku = createRequire(import.meta.url)('./adresOku.js');
const kacis = (s) => s.replace(/[.]/g, '\\.');
export function cevir(metin, { ADRES, ESKI } = oku()) {
  let s = metin.replace(new RegExp(`@${kacis(ESKI.eposta)}(?![\\w-])`, 'g'), '\u0000');
  // tek geçiş: uzun adres önce, çevrilen metin yeniden çevrilmez
  const alt = ['mercek', 'uzman', 'ebeveyn', 'site'];
  s = s.replace(new RegExp(alt.map((k) => `(?<![\\w-])${kacis(ESKI[k])}(?![\\w-])`).join('|'), 'g'),
    (m) => ADRES[alt.find((k) => ESKI[k] === m)]);
  // Uzman sitesinin alt alanı değişirse site betiklerindeki alan adı denetimi yeni adı da tanır (eskisi de kalır)
  const alt2 = ADRES.mercek.split('.')[0];
  if (alt2 !== 'mercek') s = s.replace(/mercek\\\./g, `(?:mercek|${kacis(alt2)})\\.`);
  return s.replace(/\u0000/g, `@${ADRES.eposta}`);
}
// Büyük harfle basılan etiketlerde ad "LEİKKİ" değil "LEIKKI" yazılsın: tarayıcı Türkçe sayfada i'yi İ yapar, adın kendi dili farklı
const ETIKET = /(<(?:p|span) class="(?:alt-etiket|eyebrow|k-etiket|b-moyo-bas)"[^>]*>[^<]*?|<span[^>]*>(?=Leikki (?:Ebeveyn · (?:rutin planı|davranış kaydı)|Uzman · isteğe bağlı)<))Leikki/g;
export const adDili = (s) => s.replace(ETIKET, '$1<span lang="en">Leikki</span>');
if (process.argv[1]?.endsWith('adres.mjs')) {
  let n = 0;
  for (const kok of process.argv.slice(2)) for (const f of statSync(kok).isDirectory() ? readdirSync(kok, { recursive: true }) : ['']) {
    const p = join(kok, f);
    if (!/\.(html|js|css|xml|txt|json|webmanifest)$/.test(p)) continue;
    const s = readFileSync(p, 'utf8'), t = p.endsWith('.html') ? adDili(cevir(s)) : cevir(s);
    if (t !== s) { writeFileSync(p, t); n++; }
  }
  console.log(`adres: ${n} dosya çevrildi`);
}
