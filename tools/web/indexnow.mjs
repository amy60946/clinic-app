#!/usr/bin/env node
// Değişen sayfaları IndexNow ile arama motorlarına bildirir (Bing, Yandex, Seznam, Naver, Yep; Google katılmıyor).
// Kural: https://www.indexnow.org/documentation. Site yayına girdikten SONRA elle çalıştırılır; zamanlanmış iş yok.
//
//   node tools/web/indexnow.mjs https://alan.adi yol/<anahtar>.txt            yalnız gösterir, hiçbir şey göndermez
//   node tools/web/indexnow.mjs https://alan.adi yol/<anahtar>.txt --gonder   bildirir
//
// Canlı sitemap'teki sayfaların başlığını, açıklamasını ve yazısını son bildirimdekiyle karşılaştırır; yalnız eklenen, değişen
// ve silinen adresler gider. İlk çalıştırma yalnız başlangıç kaydını alır, hiçbir şey bildirmez: IndexNow, kurulumdan önceki
// değişikliklerin bildirilmemesini ister (https://www.indexnow.org/faq). Kayıt bu bilgisayarda: ~/.moyo-indexnow/<alan adı>.json.
// Uzman sitesi ana sitenin altında ayrı çalıştırılır (https://alan.adi/uzman): kendi anahtarı, haritası ve kaydı var.
// Anahtar gizli değildir: aynı adlı dosya sitenin kökünde herkese açıktır. Bu dosya clinic-app ve parent-app'te aynıdır.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const UC = 'https://api.indexnow.org/indexnow';   // buraya gönderilen bildirim katılan bütün arama motorlarıyla paylaşılır

export const adresler = (xml) => [...new Set([...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&')))];

// Sayfanın arama motorunu ilgilendiren yanı: başlık, meta açıklaması ve görünen yazı. Stil ya da betik değişince bildirim gitmez.
export function ozet(html) {
  const etiket = (html.match(/<meta\b[^>]*>/gi) ?? []).filter((m) => /name=["']?(description|robots)\b/i.test(m)).join('');
  const yazi = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(`${etiket}\n${yazi}`).digest('hex').slice(0, 16);
}

export function fark(once, simdi) {
  const o = Object.keys(once), s = Object.keys(simdi);
  return { eklenen: s.filter((u) => !(u in once)), degisen: s.filter((u) => u in once && once[u] !== simdi[u]), silinen: o.filter((u) => !(u in simdi)) };
}

// getir: fetch (testte sahte). once null: başlangıç kaydı yok. Dönen kayıt yazılır; bildirimde yalnız bildirim kabul edilince (200 / 202) döner.
export async function calistir({ site, anahtar, once, gonder, getir = fetch, yaz = console.log }) {
  if (!/^https:\/\/[^/]+(\/[a-z0-9-]+)?$/.test(site)) throw new Error('Site adresi https://alan.adi ya da https://alan.adi/klasör biçiminde olmalı.');
  if (!/^[A-Za-z0-9-]{8,128}$/.test(anahtar)) throw new Error('Anahtar 8-128 harf, rakam ya da tire olmalı.');
  const al = (u) => getir(u, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(20000) });
  const k = await al(`${site}/${anahtar}.txt`);
  const canli = k.status === 200 && (await k.text()).trim() === anahtar;
  if (!canli) {
    if (gonder) throw new Error(`Anahtar dosyası canlıda yok (${k.status}); önce siteyi yayına al.`);
    yaz(`Uyarı: anahtar dosyası henüz canlıda değil (${k.status}).`);
  }
  const harita = await al(`${site}/sitemap.xml`);
  const liste = harita.status === 200 ? adresler(await harita.text()) : [];
  if (!liste.length) throw new Error(`Sitemap okunamadı (${harita.status}).`);   // boş liste "hepsi silindi" sayılmasın
  const yabanci = liste.filter((u) => !u.startsWith(`${site}/`));
  if (yabanci.length) throw new Error(`Sitemap'te başka alan adı var: ${yabanci[0]}`);
  const simdi = {};
  for (let i = 0; i < liste.length; i += 8) {
    await Promise.all(liste.slice(i, i + 8).map(async (u) => {
      const r = await al(u);
      if (r.status !== 200) throw new Error(`Sitemap'teki sayfa açılmıyor (${r.status}): ${u}`);
      simdi[u] = ozet(await r.text());
    }));
  }
  if (!once) { yaz(`Başlangıç kaydı alındı: ${liste.length} sayfa. Hiçbir şey bildirilmedi; bundan sonraki değişiklikler bildirilir.`); return simdi; }
  const f = fark(once, simdi), hepsi = [...f.eklenen, ...f.degisen, ...f.silinen];
  for (const [ad, xs] of Object.entries({ Eklenen: f.eklenen, Değişen: f.degisen, Silinen: f.silinen })) for (const u of xs) yaz(`${ad}: ${u}`);
  if (!hepsi.length) { yaz('Bildirilecek değişiklik yok.'); return null; }
  if (!gonder) { yaz(`${hepsi.length} adres. Göndermek için sonuna --gonder ekle.`); return null; }
  const r = await getir(UC, {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ host: new URL(site).host, key: anahtar, keyLocation: `${site}/${anahtar}.txt`, urlList: hepsi }),
  });
  if (r.status !== 200 && r.status !== 202) throw new Error(`Bildirim kabul edilmedi (${r.status}): ${(await r.text()).slice(0, 200)}`);
  yaz(`${hepsi.length} adres bildirildi (${r.status}).`);
  return simdi;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [site, dosya] = process.argv.slice(2).filter((a) => !a.startsWith('--')), gonder = process.argv.includes('--gonder');
  try {
    if (!site || !dosya) throw new Error('Kullanım: node tools/web/indexnow.mjs https://alan.adi yol/<anahtar>.txt [--gonder]');
    const anahtar = basename(dosya, '.txt');
    if (readFileSync(dosya, 'utf8').trim() !== anahtar) throw new Error('Anahtar dosyasının içi adıyla aynı olmalı.');
    const klasor = join(homedir(), '.moyo-indexnow'), kayit = join(klasor, `${site.replace(/^https:\/\//, '').replace('/', '_')}.json`);
    let once = null;
    try { once = JSON.parse(readFileSync(kayit, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const yeni = await calistir({ site, anahtar, once, gonder });
    if (yeni) { mkdirSync(klasor, { recursive: true }); writeFileSync(kayit, JSON.stringify(yeni, null, 1)); }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
