// Çerez penceresi, iki tanıtım sitesinin adresiyle, ağa çıkmadan (bütün istekler sahte). Kullanım: node tools/qa/cerez.js [başka cerez.js]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const DOSYA = process.argv[2] || path.join(__dirname, '../../site/assets/cerez.js');
const GUN = Math.floor(Date.now() / 864e5), YERLER = ['https://leikki.com.tr/', 'https://leikki.com.tr/uzman/'];
let n = 0, hata = 0;
const esit = (a, b, ad) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { hata++; console.log('✖', ad, JSON.stringify(a), '≠', JSON.stringify(b)); } };

(async () => {
  const b = await chromium.launch({ channel: process.env.PW_CHANNEL });
  const dene = async (url, ga, eski, is) => {
    const c = await b.newContext({ viewport: { width: +process.env.W || 393, height: 800 } }), p = await c.newPage(), dis = [], sorun = [];
    p.on('pageerror', (e) => sorun.push(String(e)));
    await c.route('**/*', (r) => {
      const u = r.request().url();
      if (u.endsWith('/cerez.js')) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(DOSYA, 'utf8').replace('__GA_ID__', ga) });
      if (YERLER.includes(u)) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body><button data-cerez-ayar>Çerez ayarları</button><script src="/cerez.js"></script>' });
      dis.push(new URL(u).hostname); return r.fulfill({ contentType: 'text/javascript', body: '' });
    });
    if (eski) await c.addCookies([{ name: 'moyo_cerez', value: `${eski}.${GUN}`, domain: '.leikki.com.tr', path: '/', secure: true }, { name: '_ga', value: 'x', domain: '.leikki.com.tr', path: '/' }]);
    await p.goto(url);
    await is({ p, dis, bant: () => p.locator('.mc-bant').count(), bas: (k) => p.locator(`[data-mc=${k}]`).click(), ayar: () => p.locator('[data-cerez-ayar]').click(),
      kutular: () => p.$$eval('.mc-kat input', (l) => l.map((i) => [i.name, i.checked])), metin: () => p.locator('.mc-bant').innerText(),
      cerez: async (ad) => (await c.cookies()).find((x) => x.name === ad)?.value ?? null });
    esit(sorun, [], 'sayfa hatası'); esit(dis.filter((h) => !/googletagmanager\.com$/.test(h)), [], 'başka araca istek yok');
    await c.close();
  };
  for (const url of YERLER) for (const [ga, s] of [['', '1'], ['G-DENEME1234', '1g']]) {
    const y = `${url} ${s}: `;
    await dene(url, ga, null, async (h) => {   // ilk ziyaret: bant, Analiz işaretsiz, pazarlama sözü yok
      esit(await h.bant(), 1, y + 'ilk ziyarette bant'); await h.bas('ayar');
      esit(await h.kutular(), [['z', true], ['a', false]], y + 'yalnız Zorunlu ve işaretsiz Analiz');
      esit(/pazarlama|meta|facebook|instagram|reklam/i.test(await h.metin()), false, y + 'pazarlama sözü yok');
      await h.bas('kaydet'); esit(await h.cerez('moyo_cerez'), `${s}.0.0.${GUN}`, y + 'dokunmadan kaydet = ret'); esit(h.dis.length, 0, y + 'onaysız istek yok');
      await h.ayar(); await h.bas('kabul'); esit(await h.cerez('moyo_cerez'), `${s}.1.0.${GUN}`, y + 'kabulde pazarlama yazılmaz'); await h.p.waitForTimeout(100);
      esit(h.dis.length, ga ? 1 : 0, y + 'kabulden sonra yalnız Google');
    });
    for (const [a, m] of [[0, 1], [1, 1], [1, 0], [0, 0]]) await dene(url, ga, `${s}.${a}.${m}`, async (h) => {   // eski kayıtlar
      const e = `${y}eski kayıt ${a}.${m}: `; await h.p.waitForTimeout(80);
      esit(await h.bant(), 0, e + 'yeniden sorulmaz'); esit(h.dis.length, a && ga ? 1 : 0, e + 'istek');
      await h.ayar(); esit(await h.kutular(), [['z', true], ['a', !!a]], e + 'Analiz seçimi korunur');
      if (a) { const yeni = h.p.waitForEvent('load'); await h.p.locator('input[name=a]').uncheck(); await h.bas('kaydet'); await yeni; }
      else await h.bas('kaydet');
      esit(await h.cerez('moyo_cerez'), `${s}.0.0.${GUN}`, e + 'kaydedince pazarlama izi kalmaz'); esit(await h.bant(), 0, e + 'pencere kapanır');
      if (a) esit(await h.cerez('_ga'), null, e + 'geri alınca Google çerezi silinir');
    });
    await dene(url, ga, `${s}m.1.1`, async (h) => { esit(await h.bant(), 1, y + 'başka araç kümesinin kaydı yeniden sorulur'); await h.bas('ret'); esit(await h.cerez('moyo_cerez'), `${s}.0.0.${GUN}`, y + 'ret'); });
  }
  await b.close(); console.log(`${n} denetim, ${hata} sorun`); process.exit(hata ? 1 : 0);
})();
