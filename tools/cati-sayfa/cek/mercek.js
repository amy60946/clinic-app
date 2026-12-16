// Çatı sayfa için gerçek Moyo Mercek ekranları (uydurma veri; tam pencere, kırpma yok).
// Önce: clinic-app'te `bash preview/build.sh`. Kullanım: node tools/cati-sayfa/cek/mercek.js [yalnız-ad …]
// Çıktı: tools/cati-sayfa/img/mercek-{pano,rutin,davranis}.webp (1440×900), mercek-rutin-tel.webp (600×1298) ve e-nz-uzman.webp (780×1688);
// 8 Aralık 2026'dan beri kırpımlar da burada: c-davranis (407×353), k-uzman (940×273), k-uzman-dar (356×273), k-h-uzman (880×561).
// mercek-pano hiçbir sayfada kullanılmıyor: adı verilmezse de çekilir, gerekmiyorsa adlarla çalıştır.
// Ebeveyn eğitimi kapalı (24 Kasım 2026): eğitim ekranı çekilmez; danışan Ev Rutinleri'yle açılır, menü Planla / Takip.
// Oturum, uydurma veri ve bir kez görünen ipuçlarının kapatılması tools/landing-motion/kit.js ile aynı (kit.open).
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');
const kit = require('../../landing-motion/kit');
const { vis, card, openClient } = require('../../landing-motion/scenes/_common');

const IMG = path.resolve(__dirname, '../img');
const TMP = path.join(os.tmpdir(), 'cati-cek');
fs.mkdirSync(TMP, { recursive: true });
// Telefon: 390×844 nokta ×2 (çatı sayfadaki öteki telefon görselleriyle aynı oran)
// CEK_H=700 CEK_EK=-m: telefon sürümü (23 Kasım 2026) → mercek-*-tel-m.webp, 820 genişlik
const CEK_H = +(process.env.CEK_H || 844), CEK_EK = process.env.CEK_EK || '';
kit.DEVICES.tel = { viewport: { width: 390, height: CEK_H }, deviceScaleFactor: CEK_EK ? 2.2 : 2, isMobile: true, hasTouch: true, cursor: 'touch', out: [CEK_EK ? 858 : 780, Math.round(CEK_H * (CEK_EK ? 2.2 : 2))],
  userAgent: kit.DEVICES.phone.userAgent };
const only = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);

async function shot(p, name, width) {
  await p.evaluate(() => { const c = document.getElementById('__lm-cursor'); if (c) c.remove(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.waitForTimeout(700);
  const png = path.join(TMP, name + '.png');
  await p.screenshot({ path: png });
  console.log(execFileSync('python3', [path.join(__dirname, 'kucult.py'), png, path.join(IMG, name + '.webp'), String(width)], { encoding: 'utf8' }).trim());
}
const park = async (p, tel) => { if (!tel) { await p.mouse.move(1436, 560); await p.waitForTimeout(250); } };
const section = async (p, name) => { await vis(p, name).first().click(); await p.waitForTimeout(1800); };

// 2x ekran görüntüsünden nokta cinsinden kırpım, tam ölçüye (w × h piksel) küçültülür (Hakkımızda ve çatı sayfa kırpımları; 8 Aralık 2026)
async function kirp(p, name, c, w, h) {
  await p.evaluate(() => { const k = document.getElementById('__lm-cursor'); if (k) k.remove(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await p.waitForTimeout(600);
  const png = path.join(TMP, name + '.png');
  await p.screenshot({ path: png, clip: { x: Math.round(c.x), y: Math.round(c.y), width: Math.round(c.w), height: Math.round(c.h) } });
  execFileSync('python3', ['-c', `from PIL import Image; Image.open('${png}').convert('RGB').resize((${w}, ${h}), Image.LANCZOS).save('${path.join(IMG, name + '.webp')}', 'WEBP', quality=86, method=6)`]);
  console.log('ok', name, `${w}x${h}`, JSON.stringify({ x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.w), h: Math.round(c.h) }));
}
// yazıdan (düzenli ifade) yukarı çıkıp beyaz zeminli ilk geniş kutu (kart)
const kart = (p, text, minW = 300) => p.evaluate(([t, mw]) => {
  // aynı yazı birden çok yerdeyse (liste + ayrıntı) en sağdaki
  const leaf = [...document.querySelectorAll('div,span')].filter((e) => e.childElementCount === 0 && new RegExp(t).test(e.textContent.trim()) && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().left >= 0)
    .sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left)[0];
  for (let c = leaf; c; c = c.parentElement) { const r = c.getBoundingClientRect(); if (r.width >= mw && getComputedStyle(c).backgroundColor === 'rgb(255, 255, 255)') return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  return null;
}, [text, minW]);
const CHILD = 'Mira';   // çekimdeki uydurma çocuk adı (tools/landing-motion/data.js, 8 Aralık 2026)

async function run(device, tel) {
  const s = await kit.open(device, { more: true });
  const p = s.page;
  try {
    if (!tel && want('mercek-pano')) { await park(p, tel); await shot(p, 'mercek-pano', 1440); }
    // yeni görünüm (7 Aralık 2026): web'de solda yan panel, danışan Ev Rutinleri'yle açılır; telefonda uygulama son açılan danışanla açılır
    if (!tel) await openClient(p, CHILD);
    else if (!(await p.locator('[role="tab"][aria-label^="Rutin"]').filter({ visible: true }).count())) {
      await openClient(p, CHILD);   // 16 Aralık 2026: telefon artık Danışanlar listesiyle açılıyor
      if (!(await p.locator('[role="tab"][aria-label^="Rutin"]').filter({ visible: true }).count())) throw new Error('telefonda danışan sayfası açılmadı');
    }
    if (want(tel ? 'mercek-rutin-tel' : 'mercek-rutin')) {
      if (tel) {   // 16 Aralık 2026: telefonda rutin analizi kartları önde; rutin kartı üste alınır
        const sb = await p.getByText('Sabah rutini', { exact: true }).filter({ visible: true }).first().boundingBox();
        if (sb) { await p.mouse.move(195, 400); await p.mouse.wheel(0, sb.y - 130); await p.waitForTimeout(900); }
      }
      await park(p, tel); await shot(p, tel ? 'mercek-rutin-tel' + CEK_EK : 'mercek-rutin', tel ? (CEK_EK ? 820 : 600) : 1440);
    }
    // Hakkımızda açılış kolajı: Ev Rutinleri'nin sağ bölümü (seans şeridi, düğmeler, iki rutin kartının başı), 880 × 561
    if (!tel && want('k-h-uzman')) {
      const k = await kart(p, '^Sabah rutini$');
      if (!k) throw new Error('rutin kartı yok');
      const sag = await p.getByText('Aileye öner', { exact: true }).filter({ visible: true }).last().boundingBox();
      const w = sag.x + sag.width + 26 - (k.x - 8);   // kartın solundan "Aileye öner" düğmesinin sağına (iki yanda 8 nokta zemin)
      // 16 Aralık 2026: rutin analizi kartları önde; sayfa rutin kartı üste gelecek kadar kaydırılır, kırpım karttan başlar
      await p.mouse.move(k.x + 200, 500); await p.mouse.wheel(0, Math.max(0, k.y - 90)); await p.waitForTimeout(900);
      const k2 = await kart(p, '^Sabah rutini$');
      await park(p, tel); await kirp(p, 'k-h-uzman', { x: k.x - 8, y: Math.max(8, k2.y - 8), w, h: w * 561 / 880 }, 880, 561);
      await p.mouse.move(k.x + 200, 500); await p.mouse.wheel(0, -1e5); await p.waitForTimeout(700);
    }
    // Moyo Ebeveyn sayfası "Neden Moyo" uzman paneli: telefon ekranı 780 × 1688 (yap_m.py NZ "uzman"; çıkma şeridi "Yatağını topla" satırı).
    // Satır "Rutin dışı adımlar" kartında; sayfa satırın üstü 492 noktaya gelecek kadar kaydırılır, son yeri yazılır.
    if (tel && !CEK_EK && want('e-nz-uzman')) {
      const satir = () => p.evaluate(() => {
        const t = [...document.querySelectorAll('div,span')].find((e) => e.childElementCount === 0 && /Yatağını topla$/.test(e.textContent.trim()) && e.getBoundingClientRect().width > 0);
        if (!t) return null;
        let a = t; while (a.parentElement && a.parentElement.getBoundingClientRect().height < 100) a = a.parentElement;
        const b = a.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)];
      });
      // telefonda yalnız ilk rutin kartı açık gelir: "Rutin dışı adımlar" kartı açılır
      if (!(await satir())) { await p.getByText('Rutin dışı adımlar', { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(1200); }
      const r0 = await satir(); if (!r0) throw new Error('"Yatağını topla" satırı yok');
      await p.mouse.move(195, 400); await p.mouse.wheel(0, r0[0] - 492); await p.waitForTimeout(900);
      await shot(p, 'e-nz-uzman', 780);
      console.log('e-nz-uzman "Yatağını topla" satırı (nokta: y, yükseklik):', JSON.stringify(await satir()));
    }
    if (!tel && (want('mercek-davranis') || want('c-davranis') || want('k-uzman'))) {
      await section(p, 'Davranış');   // genişte ilk hedef davranış seçili gelir, ayrıntısı sağda
      if (want('mercek-davranis')) { await park(p, tel); await shot(p, 'mercek-davranis', 1440); }
      // çatı 3. kart: seçili davranışın ayrıntı kartının sol üstü (ad, başlangıç, açıklama, stratejiler), 407 × 353
      if (want('c-davranis')) {
        const k = await kart(p, '^Başlangıç:', 500);   // ayrıntı kartındaki "Başlangıç: …" satırı
        if (!k) throw new Error('ayrıntı kartı yok');
        await park(p, tel); await kirp(p, 'c-davranis', { x: k.x, y: k.y, w: 407, h: 353 }, 407, 353);
      }
      // Hakkımızda: olay tablosu (k-uzman 940 × 273) ve yalnız Öncül + Sonuç (k-uzman-dar 356 × 273). Tablonun bütün sütunları görünsün diye
      // yan panel daraltılır ve bölüm menüsü kapatılır; tabloda ilk iki olay kalır (ölçü oranı daha fazlasına yetmiyor).
      if (want('k-uzman')) {
        await p.locator('[data-testid="panel-toggle"]').filter({ visible: true }).click(); await p.waitForTimeout(600);
        await p.locator('[aria-label="Menüyü kapat"]').filter({ visible: true }).click(); await p.waitForTimeout(1200);
        const t0 = await p.getByText('Tarih', { exact: true }).filter({ visible: true }).first().boundingBox();
        await p.mouse.move(1000, 600); await p.mouse.wheel(0, t0.y - 200); await p.waitForTimeout(900);
        const g = await p.evaluate(() => {
          const th = [...document.querySelectorAll('div')].find((e) => e.childElementCount === 0 && e.textContent.trim() === 'Tarih' && e.getBoundingClientRect().width > 0);
          let tab = th; while (tab.parentElement && tab.parentElement.getBoundingClientRect().width - th.getBoundingClientRect().width < 500) tab = tab.parentElement;
          // tablo: başlık satırını içeren, genişliği başlık satırına eşit en üst kutu
          let row = th; while (row.parentElement && row.parentElement.getBoundingClientRect().height < 80) row = row.parentElement;
          let body = row.parentElement; while (body.parentElement && Math.abs(body.parentElement.getBoundingClientRect().width - row.getBoundingClientRect().width) < 4) body = body.parentElement;
          const rows = [...row.parentElement.children];
          rows.slice(3).forEach((e) => { e.style.display = 'none'; });
          const col = (t) => { const e = [...row.querySelectorAll('div')].find((x) => x.childElementCount === 0 && x.textContent.trim() === t); return e.getBoundingClientRect(); };
          const b = body.getBoundingClientRect();
          return { x: b.left, y: b.top, w: b.width, alt: rows[2].getBoundingClientRect().bottom, oncul: col('Öncül').left, sure: col('Süre').left };
        });
        await park(p, tel);
        // 16 Aralık 2026: satırlar uzadı; kırpım iki olayın sonunda biter, çıktı yüksekliği buna göre (sayfada kutuya sığdırılır)
        const W = g.w + 2, H = Math.round(g.alt - g.y + 2);
        await kirp(p, 'k-uzman', { x: g.x - 1, y: g.y - 1, w: W, h: H }, 940, Math.round(940 * H / W));
        const w2 = g.sure - g.oncul + 2;
        await kirp(p, 'k-uzman-dar', { x: g.oncul - 14, y: g.y - 1, w: w2, h: H }, 356, Math.round(356 * H / w2));
      }
    }
    if (p.errors.length) console.log('sayfa hataları:', JSON.stringify(p.errors.slice(0, 3)));
  } finally { await s.browser.close(); }
}

(async () => {
  if (!only.length || only.some((n) => !n.endsWith('-tel') && n !== 'e-nz-uzman')) await run('desktop', false);
  if (!only.length || only.some((n) => n.endsWith('-tel') || n === 'e-nz-uzman')) await run('tel', true);
})().catch((e) => { console.error(e); process.exit(1); });
