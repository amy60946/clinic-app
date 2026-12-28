// Adres kapısı (ad geçişi, 28 Aralık 2026; parent-app tools/ci/check-addresses.mjs ile aynı kural): src/lib/adresler.ts'teki
// adresler açık değilse derleme başlamadan durur. Yoksa uygulama ve siteler var olmayan bir adrese gönderir.
//   node tools/ci/adres-kapisi.mjs          telefon derlemesi: uzman adresi ve bağlantı dosyaları (Apple / Google yönlendirme izlemez)
//   node tools/ci/adres-kapisi.mjs --alan   site yayını: yalnız adresler yanıt veriyor mu (kilit sayfası ve 404 de yanıttır)
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { ADRES } = createRequire(import.meta.url)('../web/adresOku.js')();
const sor = (get, url) => get(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) });

export async function alanlar(get = fetch, a = ADRES) {
  const sorun = await Promise.all([a.site, a.mercek, a.uzman].map((h) => sor(get, `https://${h}/`).then(() => '', () => `https://${h}/: açılmıyor`)));
  return sorun.filter(Boolean);
}

export async function baglantilar(get = fetch, a = ADRES) {
  const dosya = (yol) => sor(get, `https://${a.uzman}/.well-known/${yol}`).then(async (r) => (r.status !== 200 ? `${yol}: yanıt ${r.status}, 200 olmalı`
    : (await r.text()).includes('com.clinicapp.uzman') ? '' : `${yol}: içinde com.clinicapp.uzman yok`), () => `${yol}: açılmıyor`);
  return (await Promise.all([alanlar(get, a), dosya('apple-app-site-association'), dosya('assetlinks.json')])).flat().filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sorun = await (process.argv.includes('--alan') ? alanlar : baglantilar)();
  for (const s of sorun) console.log(`::error::${s}`);
  if (sorun.length) { console.log('Adresler açık değil: derleme durduruldu.'); process.exit(1); }
  console.log('Adresler açık.');
}
