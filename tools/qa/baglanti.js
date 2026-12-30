// İnternetsiz açılış (29 Aralık 2026): saklı oturum yenilenemezse giriş ekranı değil "Şu an bağlanılamıyor" görünür, bağlantı gelince
// kendiliğinden açılır. Önizleme derlemesinde çalışır:  W=393 node tools/qa/baglanti.js   (W=1440 geniş ekran)
const path = require('path');
const { chromium } = require('playwright');
const W = +(process.env.W || 393), URL_ = 'file://' + path.join(__dirname, '../../preview/out/clinic.html');
let kotu = 0;
const ok = (i, ad, ek = '') => { if (!i) kotu++; console.log(`${i ? '✓' : '✖'} ${ad}${i ? '' : ` ${ek}`}`); };
(async () => {
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const p = await (await b.newContext({ viewport: { width: W, height: 852 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' })).newPage();
  const hata = []; p.on('pageerror', (e) => hata.push(String(e).slice(0, 200)));
  const metin = () => p.evaluate(() => document.body.innerText);
  const bekle = async (re, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (re.test(await metin())) return Date.now() - t; await p.waitForTimeout(100); } return -1; };
  const ag = (v) => p.evaluate((x) => (x ? localStorage.setItem('demo.oturum_ag', x) : localStorage.removeItem('demo.oturum_ag')), v);
  const ic = /Danışanlar|Rutin/;

  await p.goto(URL_); await bekle(/Leikki Uzman/, 15000);
  // örnek uzman hazır gelir: önce oturumsuz başla
  await p.evaluate(() => { const K = 'pofi-onizleme-v4'; localStorage.setItem('clinicapp.cookie-notice.v1', '1'); const db = JSON.parse(localStorage.getItem(K)); db.sessions = {}; localStorage.setItem(K, JSON.stringify(db)); });
  // oturum yokken internet de yoksa giriş ekranı (bekleme yok)
  await ag('yok'); await p.reload();
  ok(await bekle(/Uzman girişi/, 6000) >= 0, 'hesap yoksa giriş ekranı', (await metin()).slice(0, 200)); await ag(null);
  await p.reload(); await bekle(/Uzman girişi/, 6000);
  await p.locator('input').nth(0).fill('uzman@clinicapp.app'); await p.locator('input').nth(1).fill('12345678'); await p.keyboard.press('Enter');
  ok(await bekle(ic, 15000) >= 0, 'giriş', (await metin()).slice(0, 200));

  await ag('yok'); await p.reload();
  ok(await bekle(/Şu an bağlanılamıyor/, 6000) >= 0, 'internet yok: bağlantı ekranı', (await metin()).slice(0, 200));
  ok(!/Uzman girişi|Şifre/.test(await metin()), 'giriş istenmez');
  await p.getByText('Tekrar dene').click(); await p.waitForTimeout(700);
  ok(/Şu an bağlanılamıyor/.test(await metin()), 'hâlâ yoksa ekran durur');
  await ag(null); await p.getByText('Tekrar dene').click();
  ok(await bekle(ic, 8000) >= 0, 'Tekrar dene ile açılır', (await metin()).slice(0, 200));

  await ag('yavas'); await p.reload();
  const t = await bekle(/Şu an bağlanılamıyor/, 12000);
  ok(t >= 6000 && t < 11000, `yanıt gelmezse 8 saniyede ekran (${t} ms)`);
  await ag(null);
  ok(await bekle(ic, 6000) >= 0, 'yanıt gelince kendiliğinden açılır', (await metin()).slice(0, 200));
  // Bağlantı beklenirken otomatik kilit atlanmaz: uzun aradan sonra oturum gelince önce kilit
  await p.evaluate(() => { localStorage.setItem('demo.guvenlik', '1'); localStorage.setItem('demo.oturum_ag', 'yok'); });
  await p.reload();
  ok(await bekle(/Şu an bağlanılamıyor/, 6000) >= 0, 'süresi dolmuş hesapta internet yok: bağlantı ekranı');
  await p.evaluate(() => {
    const K = 'pofi-onizleme-v4', db = JSON.parse(localStorage.getItem(K)), once = Date.now() - 20 * 60e3;
    db.sessions.clinic.user.last_sign_in_at = new Date(once).toISOString(); localStorage.setItem(K, JSON.stringify(db));
    localStorage.setItem('clinic.lock.last.v1.demo-clinician', String(once)); localStorage.setItem('clinic.lock.on.v1', '1');
  });
  await ag(null); await p.getByText('Tekrar dene').click();
  ok(await bekle(/kilitli/i, 8000) >= 0 && !(await p.getByText('Sessiz kalanlar').isVisible().catch(() => false)), 'oturum gelince kilit ekranı', (await metin()).slice(0, 200));

  ok(!hata.length, 'sayfa hatası yok', hata.join(' | '));
  await b.close(); console.log(kotu ? `${kotu} sorun` : 'sorun yok'); process.exit(kotu ? 1 : 0);
})();
