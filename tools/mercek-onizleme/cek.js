// Mercek sitesinin durağan ekran görüntüleri (24 Kasım 2026, ebeveyn eğitimi kapalıyken yeniden; 8 Aralık 2026 yeni görünümle): uydurma veri, imleç yok.
// Önce: `bash preview/build.sh`. Kullanım: node tools/mercek-onizleme/cek.js [neden-oneri neden-kayit neden-seans pano]
// Çıktı (site/assets): neden-oneri.webp, neden-kayit.webp, neden-seans.webp (640 × 250 nokta, ×2 → 1280 × 500; "Neden Moyo Mercek"
// kartları) ve pano-2x.webp (1440 × 900, ×2 → 2880 × 1800; danışan panosu). Pano için renkli işaretlerin 1440 × 900 düzlemindeki
// konumları da yazılır (index.html "pn-o" --x/--y/--w/--h; site.css "Pano: renkli başlıklar").
// Oturum, veri ve ipuçlarının kapatılması tools/landing-motion/kit.js ile aynı (kit.open).
const path = require('path');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const kit = require('../landing-motion/kit');
const { vis, openClient } = require('../landing-motion/scenes/_common');

const OUT = path.resolve(__dirname, '../../site/assets');
const TMP = path.join(os.tmpdir(), 'mercek-cek');
fs.mkdirSync(TMP, { recursive: true });
const only = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);

const temiz = (p) => p.evaluate(() => { const c = document.getElementById('__lm-cursor'); if (c) c.remove(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
const box = async (loc) => { const b = await loc.first().boundingBox(); if (!b) throw new Error('kutu yok'); return b; };
async function kirp(p, name, x, y, w = 640, h = 250) {
  await temiz(p); await p.mouse.move(1439, 899); await p.waitForTimeout(600);
  const png = path.join(TMP, name + '.png');
  await p.screenshot({ path: png, clip: { x: Math.round(x), y: Math.round(y), width: w, height: h } });
  execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').convert('RGB').save('${path.join(OUT, name + '.webp')}', 'WEBP', quality=86, method=6)`]);
  console.log('ok', name);
}

(async () => {
  const s = await kit.open('desktop', { more: true });
  const p = s.page;
  try {
    if (want('pano')) {
      // 8 Aralık 2026 (yeni görünüm): web'de solda yan panel, sağda "Danışanlar" sayfası; sayfa ekranı zaten doldurduğu için kaydırılmaz.
      // Eski sürümdeki açıklama paragrafı (ve onu gizleme adımı) uygulamada yok.
      await temiz(p); await p.mouse.move(1439, 899); await p.waitForTimeout(900);
      const png = path.join(TMP, 'pano.png');
      await p.screenshot({ path: png });
      execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').convert('RGB').save('${path.join(OUT, 'pano-2x.webp')}', 'WEBP', quality=84, method=6)`]);
      // işaret konumları: süzgeç çipleri (n1), iki bölümün başlığı ve kart grubu (n2 Ebeveynden yeni, n3 Sessiz kalanlar)
      const r = await p.evaluate(() => {
        const leaf = (re) => [...document.querySelectorAll('div,span')].find((e) => e.childElementCount === 0 && re.test(e.textContent.trim()) && e.getBoundingClientRect().width > 0);
        const rect = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
        const hepsi = leaf(/^Hepsi$/), mert = leaf(/^Mert Örnek$/);
        const chip = (e) => { let c = e; while (c.parentElement && c.parentElement.getBoundingClientRect().height < 60 && c.parentElement.getBoundingClientRect().width < 300) c = c.parentElement; return c; };
        const a = rect(chip(hepsi)), b = rect(chip(mert));
        const sec = (re) => {
          const h = leaf(re); const hb = rect(h);
          // başlığın altındaki ilk geniş beyaz kutu: kart grubu
          const cards = [...document.querySelectorAll('div')].filter((d) => { const q = d.getBoundingClientRect(); return q.top > hb.y + hb.h && q.top < hb.y + hb.h + 30 && q.width > 600 && getComputedStyle(d).backgroundColor === 'rgb(255, 255, 255)'; })[0];
          return { baslik: hb, kartlar: cards ? rect(cards) : null };
        };
        return { cipler: { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h }, yeni: sec(/^Ebeveynden yeni/i), sessiz: sec(/^Sessiz kalanlar/i) };
      });
      console.log('pano işaretleri (1440 × 900):', JSON.stringify(r));
    }
    // Çekimdeki çocuğun adı 8 Aralık 2026'dan beri uydurma "Mira" (tools/landing-motion/data.js). Web'de danışan Ev Rutinleri'yle açılır.
    await openClient(p, 'Mira');
    if (want('neden-kayit')) {
      // adım ayrıntısı: "Son 12 hafta, gün gün" listesi (adın başında simge var, bu yüzden sondan eşleşir)
      await p.getByRole('button', { name: /^Kahvaltını (yap|bitir),/ }).filter({ visible: true }).first().click(); await p.waitForTimeout(1500);
      const b = await box(p.getByText(/^Son \d+ hafta, gün gün$/).filter({ visible: true }));
      await kirp(p, 'neden-kayit', b.x - 6, b.y - 4);              // başlık + dört gün, alt kenar satır sınırında
      await p.locator('[aria-label="Kapat"]').filter({ visible: true }).last().click(); await p.waitForTimeout(900);
    }
    if (want('neden-oneri')) {
      await p.getByText(/Aileye öner$/).filter({ visible: true }).first().click(); await p.waitForTimeout(1500);
      const c = await vis(p, 'Sabah rutini').last().boundingBox();   // pencerenin içindeki kart (arkadaki Ev Rutinleri'nde de aynı ad var)
      await kirp(p, 'neden-oneri', c.x - 34, c.y - 68);             // iki sıra rutin kartı tam, üçüncü sütun taşar
      await p.locator('[aria-label="Kapat"]').filter({ visible: true }).last().click(); await p.waitForTimeout(900);
    }
    if (want('neden-seans')) {
      // seans › Hazırlık "Bak" bloğu: yaklaşan ikinci seans (ilkinde ailenin saat önerisi kartı en üstte durur)
      await vis(p, 'Seanslar').first().click(); await p.waitForTimeout(1500);
      await p.getByText(/^\d{1,2} (Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara) (Pzt|Sal|Çar|Per|Cum|Cmt|Paz)$/).filter({ visible: true }).nth(1).click(); await p.waitForTimeout(1800);
      if (await p.getByText('Aile yeni saat öneriyor').filter({ visible: true }).count()) throw new Error('seçilen seansta saat önerisi kartı var');
      // kırpım: "BAK" başlığından başlar, ilk iki konu; yatayda kart ortada (iki yanda 30 nokta zemin)
      const bak = await box(p.getByText(/^BAK/).filter({ visible: true }));
      const kart = await p.evaluate((y) => {
        const d = [...document.querySelectorAll('div')].filter((e) => { const r = e.getBoundingClientRect(); return r.top > y && r.top < y + 40 && r.width > 400 && r.height > 150 && getComputedStyle(e).backgroundColor === 'rgb(255, 255, 255)'; })
          .sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
        if (!d) return null;
        // görselde yalnız ilk iki konu: kartın kalan satırları (ve "+ n konu" satırı) gizlenir, kart ikinci satırda kapanır
        [...d.children].slice(2).forEach((c) => { c.style.display = 'none'; });
        // kart, sitede görünen alana (kırpımın solundaki 428 nokta) sığacak kadar daralır: değerler kesilmez (29 Aralık 2026)
        const kap = d.parentElement; kap.style.width = '400px'; kap.style.alignSelf = 'flex-start';
        const r = d.getBoundingClientRect();
        return { x: r.left, w: r.width };
      }, bak.y);
      if (!kart) throw new Error('Bak kartı bulunamadı');
      await p.waitForTimeout(700);   // çizgi yeni genişliğe göre çizilir
      await kirp(p, 'neden-seans', kart.x - 16, bak.y - 14);
    }
    if (p.errors.length) console.log('sayfa hataları:', JSON.stringify(p.errors.slice(0, 3)));
  } finally { await s.browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
