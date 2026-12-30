// Uzman güvenliği uçtan uca, önizlemede: ikinci adım, uygulamasına erişemeyen uzman, otomatik kilit, erişim kaydı ve sunucu güncellemesi yokken eski akış.
//   bash preview/build.sh && node tools/qa/guvenlik.js [senaryo …]     W=393 dar ekran, OUT=<klasör> görüntü
const { chromium } = require('playwright'), path = require('path');
const URL_ = 'file://' + path.join(__dirname, '../../preview/out/clinic.html');
const KEY = require('fs').readFileSync(path.join(__dirname, 'islemler.js'), 'utf8').match(/KEY = '([^']+)'/)[1];
let n = 0; const sorun = [];
const S = {
  // sunucu güncellemesi yok: doğrudan panel, Güvenlik satırı yok, kilit yok
  async eski(h) { await h.gir(); await h.var('Danışanlar'); h.esit(await h.p.evaluate(() => (window.__erisim || []).length), 0, 'erişim çağrısı yok'); await h.hesap(); h.esit(await h.p.getByTestId('account-row-security').count(), 0, 'Güvenlik satırı yok'); await h.ileri(30); await h.yok('Leikki Uzman kilitli'); },
  // isteğe bağlı: açmayan bugünkü gibi girer; Hesap › Güvenlik'ten açılır, sonraki girişte kod sorulur, kapatılır
  async kurulum(h) {
    await h.p.evaluate((K) => { for (const u of JSON.parse(localStorage.getItem(K)).users) localStorage.setItem(`clinic.lock.last.v1.${u.id}`, String(Date.now() - 20 * 3600e3)); }, KEY);   // uzun aradan sonra giriş: kilit hemen kapanmaz
    await h.gir(); await h.var('Danışanlar'); await h.yok('Leikki Uzman kilitli');
    await h.hesap(); await h.p.getByTestId('account-row-security').click(); await h.var('İki adımlı doğrulama'); await h.var('Kapalı'); await h.foto('kapali');
    await h.bas('Aç'); await h.bekle(500); await h.foto('kurulum');
    await h.kod('111111', 'Doğrula'); await h.var(/Kod doğru değil/); await h.foto('yanlis');
    await h.kod('123456', 'Doğrula'); await h.var('Açık'); await h.foto('ayar');
    await h.p.reload(); await h.bekle(2500); await h.var('Danışanlar'); await h.yok('Doğrulama kodu');   // açık kalan oturumda yeniden sorulmaz
    await h.hesap(); await h.bas('Çıkış yap'); const son = h.p.getByText('Çıkış yap', { exact: true }).filter({ visible: true }).last(); if (await son.count()) await son.click(); await h.bekle(600);
    await h.p.evaluate(() => { window.__apiLog = []; });
    await h.gir(); await h.var('Doğrulama kodu');
    const once = await h.p.evaluate(() => window.__apiLog.map((x) => x.rpc || x.table).filter((x) => x && !/^(account_mfa_|clinician_me$|client_config|track_)/.test(x)));
    h.esit(JSON.stringify(once), '[]', 'kod girilmeden klinik çağrısı yok');
    await h.kod('123456', 'Devam et'); await h.hesap(); await h.p.getByTestId('account-row-security').click();
    await h.bas('İki adımlı doğrulamayı kapat'); await h.var('İki adımlı doğrulama kapansın mı?'); await h.bas('Kapat'); await h.var('Kapalı');
  },
  async kurtarma(h) {
    await h.ikinci(); await h.gir(); await h.var('Doğrulama kodu'); await h.foto('kod'); await h.bas('Doğrulama uygulamama erişemiyorum'); await h.var(/adresine kayıtlı e-postandan yaz/); await h.var('E-posta yaz'); await h.yok('Kurtarma kodu'); await h.foto('erisemiyor');
    await h.p.getByLabel('Geri').filter({ visible: true }).first().click(); await h.kod('123456', 'Devam et'); await h.var('Danışanlar');
  },
  async kilit(h) {
    await h.ikinci(); await h.gir(); await h.kod('123456', 'Devam et'); await h.var('Danışanlar');
    await h.danisan(); h.esit(await h.p.evaluate(() => window.__erisim?.[0]?.name), 'clinic_child_open', 'dosya açma bildirildi');
    await h.bas('Notlar'); const alan = h.p.locator('textarea').filter({ visible: true }).first(); await alan.fill('yarım kalan deneme notu');
    await h.ileri(4); await h.yok('Leikki Uzman kilitli'); await h.ileri(2); await h.var('Leikki Uzman kilitli'); await h.foto('kilitli');
    const ic = await h.p.evaluate(() => document.body.innerText); h.esit(/Nazlı|yarım kalan/.test(ic), false, 'kilitliyken çocuk adı ve not okunmaz');
    await h.p.keyboard.press('Escape'); await h.p.mouse.click(20, 20); await h.var('Leikki Uzman kilitli');
    await h.kod('000000', 'Kilidi aç'); await h.var(/Kod doğru değil/); await h.kod('123456', 'Kilidi aç'); await h.yok('Leikki Uzman kilitli');
    h.esit(await h.p.locator('textarea').filter({ visible: true }).first().inputValue(), 'yarım kalan deneme notu', 'yarım not duruyor');
    await h.ileri(6); await h.var('Leikki Uzman kilitli'); await h.bekle(1200); await h.p.reload(); await h.bekle(2500); await h.var('Leikki Uzman kilitli');
    // uzun aradan sonra da oturum kapanmaz, yalnız kilit
    await h.p.evaluate(() => { window.__apiLog = []; }); await h.ileri(60 * 13); await h.bekle(500); await h.var('Leikki Uzman kilitli'); await h.yok('Uzman girişi');
    h.esit(await h.p.evaluate(() => window.__apiLog.filter((x) => x.signOut).length), 0, 'kilit oturumu kapatmaz'); await h.kod('123456', 'Kilidi aç'); await h.yok('Leikki Uzman kilitli');
  },
  async silinen(h) {   // ailesi silinen danışandan kalan notlar: yalnız okunur, yazdırılır; Notlar'dan da döküm alınır
    await h.p.evaluate(() => localStorage.setItem('demo.silinen', '1')); await h.gir(); await h.var('Danışanlar');
    await h.var('Silinen ailelerden notların (1)'); await h.var('12 gün kaldı'); await h.var('2 not · 2 seans · 1 davranış hedefi'); await h.p.getByTestId('kept-section').scrollIntoViewIfNeeded(); await h.foto('silinen-liste');
    await h.p.getByTestId('kept-row').click(); await h.bekle(900); await h.var(/Kendi notların .* yalnız okunur/); await h.var(/· Yapılmadı/); await h.foto('silinen');
    const kutu = h.p.getByTestId('kept-sheet'); h.esit(await kutu.locator('input, textarea').count(), 0, 'yazılacak alan yok');
    await h.bas('Yazdır / PDF kaydet'); await h.bekle(600);
    const metin = () => h.p.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => f.srcdoc).join(''));
    const m = await metin(); h.esit(/Notların dökümü/.test(m) && /çizelge dört adıma/.test(m) && /Oyunda sırasını bekler/.test(m), true, 'dökümde notlar var'); await h.foto('silinen-dokum');
    h.esit(await h.p.evaluate(() => window.__apiLog.some((x) => x.rpc === 'clinic_kept_export')), true, 'yazdırma bildirildi');
    await h.p.reload(); await h.bekle(2500); await h.danisan(); await h.bas('Notlar'); await h.var('Yazdır / PDF'); await h.foto('notlar');
    await h.bas('Yazdır / PDF'); await h.bekle(900); h.esit(/Notların dökümü/.test(await metin()), true, 'Notlar dökümü açıldı');
  },
  async silinenhata(h) {   // liste okunamadı: sessiz kalmaz, yeniden denenir
    await h.p.addInitScript(() => { window.__fail = ['clinic_kept_list']; }); await h.p.evaluate(() => localStorage.setItem('demo.silinen', '1')); await h.p.reload(); await h.p.locator('input').filter({ visible: true }).first().waitFor({ timeout: 20000 });
    await h.gir(); await h.var('Silinen ailelerden kalan notların okunamadı.'); await h.p.getByTestId('kept-error').scrollIntoViewIfNeeded(); await h.foto('silinen-hata');
    await h.p.evaluate(() => { window.__fail = []; }); await h.p.getByTestId('kept-error').getByText('Yeniden dene').click(); await h.var('Silinen ailelerden notların (1)');
  },
  async yanitsiz(h) {   // sunucu hiç yanıt vermezse kapı ve kilit ekranı boş beklemez
    await h.ikinci(); await h.gir(); await h.kod('123456', 'Devam et'); await h.var('Danışanlar');
    await h.p.evaluate(() => { window.__fail = ['bekle:listFactors']; }); await h.ileri(6); await h.ileri(1); await h.var('Leikki Uzman kilitli'); await h.var('İnternet bağlantısı gerekli.'); await h.foto('yanitsiz-kilit');
    await h.p.evaluate(() => { window.__fail = []; }); await h.bas('Tekrar dene'); await h.kod('123456', 'Kilidi aç'); await h.yok('Leikki Uzman kilitli');
    await h.p.evaluate((K) => { const db = JSON.parse(localStorage.getItem(K)); db.sessions = {}; localStorage.setItem(K, JSON.stringify(db)); }, KEY);
    await h.p.addInitScript(() => { window.__fail = ['bekle:account_mfa_state']; }); await h.p.reload(); await h.bekle(1500);
    await h.gir(); await h.ileri(1); await h.var('Bağlantı kurulamadı'); await h.foto('yanitsiz-kapi');
    await h.p.evaluate(() => { window.__fail = []; }); await h.bas('Tekrar dene'); await h.var('Doğrulama kodu');
  },
  async ses(h) {   // ses kaydı açılamazsa ekran çökmez
    await h.gir(); await h.danisan(); await h.p.evaluate(() => { window.__fail = ['storage']; }); await h.bas('Davranış');
    await h.p.getByText(/^Diğer olaylar/).filter({ visible: true }).first().click(); await h.var(/^Ses kaydı açılamadı/); await h.var(/^Diğer olaylar/); await h.foto('ses');
  },
  async kapali(h) {   // genel bayrak kapalı: satır yok, kilit ayarı durur
    await h.p.evaluate(() => localStorage.setItem('demo.guvenlik_kapali', '1')); await h.gir(); await h.hesap(); await h.p.getByTestId('account-row-security').click(); await h.var('Otomatik kilit'); await h.yok('İki adımlı doğrulama');
    h.esit(await h.p.getByRole('switch', { name: 'Otomatik kilit' }).isChecked(), false, "web'de kilit kapalı gelir"); await h.foto('kilit-kapali'); await h.ileri(30); await h.yok('Leikki Uzman kilitli');
  },
  async sifre(h) {   // doğrulaması olmayan uzman: kilit şifreyle açılır
    await h.gir(); await h.var('Danışanlar'); await h.ileri(6); await h.var('Devam etmek için şifreni yaz.'); await h.foto('sifre');
    const i = h.p.locator('input').filter({ visible: true }).first(); await i.fill('yanlis12'); await h.bas('Kilidi aç'); await h.var('Şifre yanlış.');
    await i.fill('12345678'); await h.bas('Kilidi aç'); await h.yok('Leikki Uzman kilitli'); await h.var('Danışanlar');
    await h.ileri(6); await h.bas('Çıkış yap'); await h.bas('Yine de çıkış yap'); await h.var('Uzman girişi');
  },
  async pencere(h) {   // açık pencere varken kilit: pencere de gizlenir
    await h.gir(); await h.bekle(500); await h.p.getByLabel('Aileyi davet et').filter({ visible: true }).first().click(); await h.bekle(700);
    const alan = h.p.locator('input').filter({ visible: true }).first(); await alan.fill('Deneme Ebeveyn'); await h.ileri(6); await h.var('Leikki Uzman kilitli');
    h.esit(await alan.inputValue().catch(() => 'yok') === 'Deneme Ebeveyn', false, 'pencere görünmez');
    await h.p.locator('input').filter({ visible: true }).first().fill('12345678'); await h.bas('Kilidi aç'); await h.bekle(400);
    h.esit(await h.p.locator('input').filter({ visible: true }).first().inputValue(), 'Deneme Ebeveyn', 'penceredeki yazı duruyor');
  },
  async sil(h) {   // geri alınamaz: kod silmeden ÖNCE istenir
    const silme = () => h.p.evaluate(() => (window.__silme || []).join());
    await h.ikinci(); await h.gir(); await h.kod('123456', 'Devam et'); await h.hesap(); await h.bas('Hesabı sil'); await h.bas('Devam et');
    const sifre = h.p.getByLabel('Şifre', { exact: true }).filter({ visible: true }).last(); await sifre.fill('12345678'); await h.foto('sil');
    await h.bas('Hesabı sil'); await h.var(/6 haneli kodu da yaz/); h.esit(await silme(), '', 'kodsuz silme çağrılmaz');
    await h.kod('000000', 'Hesabı sil'); await h.var(/Kod doğru değil/); h.esit(await silme(), '', 'yanlış kodla silme çağrılmaz'); await h.foto('sil-yanlis');
    await h.bas('Vazgeç'); await h.var('Doğrulama kodu'); await h.kod('123456', 'Devam et'); await h.hesap(); await h.bas('Hesabı sil'); await h.bas('Devam et');
    await sifre.fill('12345678'); await h.kod('123456', 'Hesabı sil'); await h.bekle(1500); h.esit(await silme(), 'aal2', 'silme ikinci adımdan sonra');
  },
  async ayar(h) {
    await h.ikinci(); await h.gir(); await h.kod('123456', 'Devam et'); await h.hesap(); await h.p.getByTestId('account-row-security').click(); await h.var('İki adımlı doğrulama');
    await h.yok('Kaldır'); await h.bas('Doğrulama uygulaması ekle'); await h.kod('123456', 'Doğrula'); await h.var(/Doğrulama uygulaması 2/); await h.var('Kaldır');
    await h.var('Telefonunu kaybedersen'); await h.yok('Bu cihazı başkaları da kullanıyor'); await h.yok('Yeni kurtarma kodu al');
    const kilit = h.p.getByRole('switch', { name: 'Otomatik kilit' }); h.esit(await kilit.isChecked(), true, 'kilit açık görünür');
    await kilit.click(); await h.ileri(30); await h.yok('Leikki Uzman kilitli');
    await kilit.click(); await h.ileri(4); await h.yok('Leikki Uzman kilitli'); await h.ileri(2); await h.var('Leikki Uzman kilitli'); await h.kod('123456', 'Kilidi aç'); await h.var('Otomatik kilit');
  },
};
const MODE = { yanitsiz: '1', eski: null, silinen: null, kilit: '1', kurulum: '1', kurtarma: '1', ayar: '1', kapali: '1', sil: '1', sifre: 'lock', pencere: 'lock' };
(async () => {
  const b = await chromium.launch({ channel: process.env.PW_CHANNEL }), W = +process.env.W || 1440, istek = process.argv.slice(2);
  const calis = async (ad) => {
    const ctx = await b.newContext({ viewport: { width: W, height: 860 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    await ctx.addInitScript(() => { window.__apiLog = []; });
    // Web'de kilit kapalı gelir; kilit senaryoları açık başlar. Ayarlar sayfadan önce yazılır: yenilemeden hemen önce yazılan, makine yoğunken kaybolabiliyor
    await ctx.addInitScript(([m, kilit]) => {
      if (m && localStorage.getItem('demo.guvenlik') === null) localStorage.setItem('demo.guvenlik', m);
      if (kilit && localStorage.getItem('clinic.lock.on.v1') === null) localStorage.setItem('clinic.lock.on.v1', '1');
    }, [MODE[ad], ad !== 'kapali']);
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); await p.clock.install(); const hata = []; p.on('pageerror', (e) => hata.push(String(e).slice(0, 160)));
    const de = (ok, m) => { n += 1; if (!ok) { sorun.push(`${ad}: ${m}`); } };
    const gor = (t) => (typeof t === 'string' ? p.getByText(t, { exact: true }) : p.getByText(t)).filter({ visible: true });
    const h = { p, bekle: (ms) => p.waitForTimeout(ms), esit: (a, c, m) => de(a === c, `${m} (${a})`),
      var: async (t) => de(await gor(t).first().waitFor({ timeout: 6000 }).then(() => true, () => false), `görünmedi: ${t}`),
      yok: async (t) => { await p.waitForTimeout(400); de(await gor(t).count() === 0, `görünmemeliydi: ${t}`); },
      bas: async (t) => { await gor(t).last().click(); await p.waitForTimeout(450); },
      kod: async (k, dugme) => { await p.getByTestId('mfa-code').filter({ visible: true }).fill(k); await h.bas(dugme); await p.waitForTimeout(500); },
      gir: async () => { const i = p.locator('input').filter({ visible: true }); await i.nth(0).fill('uzman@clinicapp.app'); await i.nth(1).fill('12345678'); await h.bas('Giriş yap'); await p.waitForTimeout(2300); },
      ileri: async (dk) => { await p.clock.fastForward(dk * 60_000); await p.waitForTimeout(700); },
      foto: async (x) => { if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/${x}-${W}.png` }); },
      ikinci: () => p.evaluate((K) => { const db = JSON.parse(localStorage.getItem(K)); const u = db.users.find((x) => x.email === 'uzman@clinicapp.app'); u.factors = [{ id: 'f1', factor_type: 'totp', status: 'verified', created_at: new Date().toISOString() }]; localStorage.setItem(K, JSON.stringify(db)); }, KEY).then(() => p.reload()).then(() => p.waitForTimeout(1500)),
      hesap: async () => { if (await gor('Hesabı sil').count()) return; if (W < 900) { await p.getByTestId('menu-button').filter({ visible: true }).first().click(); await p.waitForTimeout(700); await gor(/Dr\. Elif Kaya/).last().click(); } else await h.bas('Hesap'); await p.waitForTimeout(900); },
      danisan: async () => { if (await gor('Notlar').count()) return; await gor('Nazlı').last().click(); await p.waitForTimeout(1200); } };
    try {
      await p.goto(URL_); await p.waitForTimeout(1300);
      await p.evaluate(([K]) => { localStorage.setItem('clinicapp.cookie-notice.v1', '1'); const db = JSON.parse(localStorage.getItem(K)); db.sessions = {}; localStorage.setItem(K, JSON.stringify(db)); for (const u of db.users) for (const f of ['onboarding', 'start.hidden', 'sample.hidden']) localStorage.setItem(`clinic.${f}.v1.${u.id}`, '1'); }, [KEY, MODE[ad]]);
      // Kapanan sayfa bellekteki örnek oturumu geri yazabilir (makine yoğunken): giriş ekranı gelene dek yeniden boşaltılır
      for (let k = 0; k < 4; k += 1) {
        await p.reload(); await p.waitForTimeout(1500);
        if (await p.locator('input').filter({ visible: true }).count()) break;
        await p.evaluate((K) => { const db = JSON.parse(localStorage.getItem(K)); db.sessions = {}; localStorage.setItem(K, JSON.stringify(db)); }, KEY);
      }
      await S[ad](h);
    } catch (e) { sorun.push(`${ad}: ${String(e).split('\n').slice(0, 3).join(' ').slice(0, 260)}`); if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}/HATA-${ad}-${W}.png` }).catch(() => {}); }
    if (hata.length) sorun.push(`${ad}: sayfa hatası ${hata[0]}`);
    await ctx.close();
  };
  await Promise.all((istek.length ? istek : Object.keys(S)).map(calis));
  await b.close(); sorun.forEach((x) => console.log('✖', x)); console.log(`${n} denetim, ${sorun.length} sorun`); process.exit(sorun.length ? 1 : 0);
})();
