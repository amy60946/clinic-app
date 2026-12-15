// Moyo Mercek App Store seti v3 (8 Aralık 2026, yeni tasarım dili: docs/tasarim/tanitim-sayfalari-dil.md "Mağaza görselleri"): 6 kare panorama → slice.py.
// iPhone 6,3": 6×402×874 @3 → 1206×2622 kare; iPhone 6,9" (iphone69): aynı yerleşim @3,28 → 1320×2868; iPad 13": 6×1032×1376 @2 → 2064×2752 kare.
// Girdi: SHOTS_DIR/iphone|ipad/01–06.png (run.js), STORE_FONTS/poppins-latin(-ext)-700|800-normal.woff2 (npm @fontsource/poppins@5).
// Çıktı: OUT_DIR/pano-<cihaz>.png (+ .html); varsayılan bu klasör. Zemin #F7F7F8, başlık #171717, alt satır #5C5C5C, nötr cihaz çerçevesi;
// lacivert zemin, renkli leke ve şerit yok. Metinler ve yerleşim v2 ile aynı.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FONTS = path.resolve(process.env.STORE_FONTS || path.join(__dirname, 'out/fonts'));
const SHOTS_DIR = path.resolve(process.env.SHOTS_DIR || path.join(__dirname, 'out/shots'));
const SHOTS = { iphone: path.join(SHOTS_DIR, 'iphone'), iphone69: path.join(SHOTS_DIR, 'iphone'), ipad: path.join(SHOTS_DIR, 'ipad') };
const OUT_DIR = path.resolve(process.env.OUT_DIR || __dirname);
const { execFileSync } = require('child_process');
// iPhone ekranının üstüne durum çubuğu (Moyo setiyle aynı çizim): renk ekranın üst renginden
const topColor = (file) => execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;r,g,b=Image.open(sys.argv[1]).convert("RGB").getpixel((10,4));print("#%02X%02X%02X"%(r,g,b))', file]).toString().trim();
const statusBar = (k, bg, fg = '#171717') => `<div class="sb" style="height:${54 * k}px;background:${bg};color:${fg};padding:0 ${30 * k}px 0 ${44 * k}px"><span style="font-size:${17 * k}px">9:41</span><svg viewBox="0 0 76 13" style="width:${76 * k}px;height:${13 * k}px" fill="${fg}"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="4.6" y="5.6" width="3" height="6.4" rx=".8"/><rect x="9.2" y="3" width="3" height="9" rx=".8"/><rect x="13.8" y=".4" width="3" height="11.6" rx=".8"/><path d="M30.5 3.1a10.6 10.6 0 0 1 14.6 0l1.2-1.2a12.3 12.3 0 0 0-17 0zM33 5.6a7 7 0 0 1 9.6 0l1.2-1.2a8.7 8.7 0 0 0-12 0zM35.4 8.1a3.5 3.5 0 0 1 4.8 0l-2.4 2.5z"/><rect x="50.5" y=".9" width="22" height="11.2" rx="3.2" fill="none" stroke="${fg}" stroke-opacity=".4" stroke-width="1"/><rect x="52.3" y="2.7" width="18.4" height="7.6" rx="1.8"/><path d="M74 4.6v3.8a2 2 0 0 0 0-3.8z" fill-opacity=".45"/></svg></div>`;
const T = [
  ['Ebeveyni davet edin', 'Onaylayınca çocuğun takibi için paylaşım başlar.'],
  ['Seans dışı zamanda süreci takip edin', 'Danışanlarınızı tek ekrandan takip edin: Ebeveynden gelenler ve sessiz kalanlar.'],
  ['Çocuğun rutinlerini kolayca görün', 'Rutinler ve sorumluluklar, haftalık tabloda takip edilebilir.'],
  ['Ebeveynden gelen kayıtları görün', 'Ebeveynin bildirdiği davranışları, tarih ve olay örgüsüyle takip edin.'],
  ['Takip edilecek hedef davranış belirleyin', 'Ebeveyn önerilerinizi uygulasın, gözlemlesin, size bildirsin.'],
  ['Süreç gözlem raporunu ebeveynle paylaşın', 'Kolay takip edilebilir bir rapor özeti paylaşın, sonuçları görünür kılın.'],
];
const DEV = {
  // v6 (6 kare): iPhone başlık kutusu 370 px ("Süreç gözlem raporunu" 366 px), iPad başlık bloğu 4 px yukarıdan başlar (2+2 satır sığsın); yazı boyutları aynı
  // iPhone: telefon düzeni ekranı 390×844 nokta + 54 noktalık durum çubuğu, 276 px genişlikte; iPad: 900×1000 ekran 840 px
  iphone: { FW: 402, FH: 874, dpr: 3, h: 31, s: 15, sMax: 330, hMax: 370, scrW: 276, bw: 6, rad: 32, scrY: 190, top: 30, phone: true },
  // iPhone 6,9" (App Store'un zorunlu iPhone boyu, 14 Aralık 2026): aynı yerleşim, 1320/402 ölçekle → 1320×2870, slice.py 1320×2868'e kırpar (alttaki 2 px zemin)
  iphone69: { FW: 402, FH: 874, dpr: 1320 / 402, h: 31, s: 15, sMax: 330, hMax: 370, scrW: 276, bw: 6, rad: 32, scrY: 190, top: 30, phone: true },
  ipad: { FW: 1032, FH: 1376, dpr: 2, h: 60, s: 27, sMax: 860, scrW: 840, bw: 10, rad: 40, scrY: 300, top: 40 },
};
const font = (w) => ['latin', 'latin-ext'].map((sub) => `@font-face{font-family:Poppins;font-weight:${w};src:url('file://${FONTS}/poppins-${sub}-${w}-normal.woff2') format('woff2')${sub === 'latin' ? ';unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F' : ';unicode-range:U+0100-0130,U+0132-02FF,U+1E00-1EFF'}}`).join('\n');
function page(dev) {
  const d = DEV[dev], n = T.length, PW = d.FW * n;
  const frames = T.map(([h, s], i) => {
    const file = `${SHOTS[dev]}/${String(i + 1).padStart(2, '0')}.png`;
    const sb = d.phone ? statusBar(d.scrW / 390, topColor(file)) : '';
    return `<div class="fr"><div class="blk"><p class="h">${h}</p><p class="s">${s}</p></div><div class="scr">${sb}<img src="file://${file}"></div></div>`;
  }).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${[700, 800].map(font).join('\n')}
*{box-sizing:border-box}html,body{margin:0}
body{width:${PW}px;height:${d.FH}px;overflow:hidden;font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;background:#F7F7F8}
.pano{display:flex;position:relative;overflow:hidden;width:${PW}px;height:${d.FH}px;background:#F7F7F8}
.fr{width:${d.FW}px;height:${d.FH}px;flex:none;position:relative}
.blk{position:absolute;left:0;right:0;top:${d.top}px;height:${d.scrY - d.top - d.FH * 0.022}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${d.h * 0.32}px;z-index:2}
.h{margin:0;font-family:Poppins,sans-serif;font-weight:800;font-size:${d.h}px;line-height:1.1;letter-spacing:-0.015em;text-align:center;color:#171717;max-width:${d.hMax || d.sMax + 20}px;text-wrap:balance}
.s{margin:0;font-size:${d.s}px;line-height:1.42;text-align:center;max-width:${d.sMax}px;color:#5C5C5C;text-wrap:balance}
.scr{position:absolute;top:${d.scrY}px;left:${(d.FW - d.scrW - 2 * d.bw) / 2}px;z-index:2;width:${d.scrW + 2 * d.bw}px;border-radius:${d.rad}px;overflow:hidden;border:${d.bw}px solid #1C1C1E;background:#FFFFFF;box-shadow:0 ${d.FH * 0.02}px ${d.FH * 0.05}px rgba(0,0,0,.10),0 2px 6px rgba(0,0,0,.05)}
.scr img{display:block;width:100%;height:auto}
.nw{white-space:nowrap}
.sb{display:flex;align-items:center;justify-content:space-between;font-weight:600;letter-spacing:-.2px}
</style></head><body><div class="pano">${frames}</div></body></html>`;
}
(async () => {
  const b = await chromium.launch();
  for (const dev of process.argv.slice(2).length ? process.argv.slice(2) : ['iphone', 'ipad']) {
    const d = DEV[dev], html = path.join(OUT_DIR, `pano-${dev}.html`);
    fs.writeFileSync(html, page(dev));
    const pg = await b.newPage({ viewport: { width: d.FW * T.length, height: d.FH }, deviceScaleFactor: d.dpr });
    await pg.goto('file://' + html); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(600);
    const over = await pg.evaluate((FH) => [...document.querySelectorAll('.fr')].map((f, i) => {
      const b = f.querySelector('.blk'), h = b.scrollHeight, sc = f.querySelector('.scr').getBoundingClientRect();
      return h > b.clientHeight || sc.bottom > FH - 20 ? `${i + 1}: başlık ${h}/${b.clientHeight}, ekran altı ${Math.round(sc.bottom)}` : null; }).filter(Boolean), d.FH);
    if (over.length) console.log('TAŞIYOR', dev, over.join(', '));
    await pg.screenshot({ path: path.join(OUT_DIR, `pano-${dev}.png`) });
    console.log('ok', dev);
  }
  await b.close();
})();
