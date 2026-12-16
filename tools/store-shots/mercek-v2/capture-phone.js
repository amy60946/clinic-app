// Moyo Mercek mağaza seti v3 (8 Aralık 2026, yeni görünüm): telefon düzeni 390×844 ×3. Ekran numaraları karelerin sırasıdır:
// 01 davet · 02 pano · 03 Ev Rutinleri · 04 Davranışlar ve Olaylar (hedef davranış penceresi) · 05 yeni hedef davranış · 06 rapor.
// Kabuk: alt ana menü yok; sol üstteki menü düğmesi itmeli çekmeceyi açar (drawer-*); danışan sayfasında alttaki açık cam bölüm çubuğu
// (liquid-tab-bar: Rutin · Davranış · Gelişim · Notlar), Rapor Gelişim'in içinde. Uygulama son açılan danışanla (Deniz) açılır.
const { vis, fitScroll, scrollBy } = require('./base-phone');
const tid = (p, id) => p.locator(`[data-testid="${id}"]`).filter({ visible: true });
const wait = (p, ms) => p.waitForTimeout(ms);
const E = (k, d) => (process.env[k] !== undefined ? Number(process.env[k]) : d);
// Yüzen bölüm çubuğunun üst / alt kenarı (ekranda yoksa denetim yok)
const barEdges = (p) => p.evaluate(() => { const e = [...document.querySelectorAll('[data-testid="liquid-tab-bar"]')].find((x) => x.offsetParent);
  if (!e) return null; const b = e.getBoundingClientRect(); return [Math.floor(b.top), Math.ceil(b.bottom)]; });
const fitIn = async (p, anchor, pref, span, o = {}) => { const bar = await barEdges(p);
  return fitScroll(p, anchor, { cards: true, pref, lo: pref - span, hi: pref + span, ...(bar ? { bar } : {}), ...o }); };
const menu = async (p, id) => { await tid(p, 'menu-button').click(); await wait(p, 900); await tid(p, id).first().click(); await wait(p, 2000); };
const openKid = async (p) => { if (await p.locator('[role="tab"][aria-label^="Rutin"]').filter({ visible: true }).count()) return;
  await vis(p, 'Deniz').first().click(); await wait(p, 2000); };   // 16 Aralık 2026: telefon Danışanlar listesiyle açılıyor
const section = async (p, label) => { await openKid(p); await p.locator(`[role="tab"][aria-label^="${label}"]`).filter({ visible: true }).first().click(); await wait(p, 1800); };
const B04 = () => process.env.B04 || 'Ekranı kapatırken ağlama';

const SCREENS = {
  // Çekmecedeki "+" (Aileyi davet et): form doldurulmuş, klavye kapalı
  '01': async (p) => {
    await menu(p, 'drawer-invite'); await wait(p, 500);
    await p.getByPlaceholder('Ör. Ayşe Yılmaz').fill('Ayşe Örnek');
    await p.getByPlaceholder('ornek@eposta.com').fill('ayse.ornek@eposta.com');
    await p.getByPlaceholder('Ör. Efe').fill('Deniz');
    await vis(p, '6–8').last().click();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await wait(p, 600);
  },
  // Danışanlar (pano): başlıktan başlar; alt kenarda kesilen kart yok
  '02': async (p, o = {}) => { await menu(p, 'drawer-clients');
    if (!o.explore) await fitIn(p, process.env.A02 || '7 danışan', E('D02', 0), E('R02', 0), { cards: false }); },   // son kart alt kenarda kesilir (metin değil)
  // Ev Rutinleri: kartlı tek sayfa, ilk rutin kartı açık
  '03': async (p, o = {}) => { await section(p, 'Rutin');
    if (!o.explore) await fitIn(p, process.env.A03 || 'Sabah rutini', E('D03', 0), E('R03', 40), { bar: undefined, cards: false }); },   // 14 Aralık 2026: rutin analizi önde; A03='1 rutin' rutin kartını üste alır   // ikinci kart yüzen cam çubuğun arkasına girer (bkz. README)
  // Davranışlar ve Olaylar: hedef davranışa dokununca alttan pencere (açıklama, stratejiler, dönemler, olay kartları)
  '04': async (p, o = {}) => { await section(p, 'Davranış');
    await p.getByRole('button', { name: new RegExp(`^${B04()},`) }).filter({ visible: true }).first().click(); await wait(p, 1600);
    if (!o.explore) await fitIn(p, 'Stratejiler', E('D04', 0), E('R04', 120), { bar: undefined }); },
  // Yeni hedef davranış: yüzen "+" ile form
  '05': async (p, o = {}) => { await section(p, 'Davranış');
    await tid(p, 'fab').click(); await wait(p, 1500);
    await p.getByLabel('Hedef davranış', { exact: true }).fill('Ödeve oturmayı erteleme');
    await p.getByLabel('Açıklama', { exact: true }).fill('Ödev saati söylendikten sonra masaya oturup ilk işe başlamaması. Ödev saatinin söylenmesiyle başlar, ilk işe başlayınca biter.');
    await p.getByLabel('Strateji 1', { exact: true }).fill('Her gün aynı saati ve yeri belirle');
    await p.getByLabel('Strateji 2', { exact: true }).fill('İlk adımı küçült: yalnız ilk soru');
    await p.getByRole('radio').filter({ hasText: 'Süre' }).first().click();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await wait(p, 900);
    await scrollBy(p, 'Yön', -1e5);   // seçim pencereyi aşağı kaydırıyor: başa dön
    if (!o.explore) await fitIn(p, 'Yön', E('D05', 90), E('R05', 40), { bar: undefined }); },
  // Rapor (Gelişim › Rapor): başlık, pencere seçimi, "Özet ve öneriler"
  '06': async (p, o = {}) => { await section(p, 'Gelişim');
    await vis(p, 'Rapor').first().click(); await wait(p, 2500);
    if (!o.explore) await fitIn(p, 'Yazdır / PDF', E('D06', 0), E('R06', 120), { cards: false, bar: undefined }); },   // uzun rapor: çubuğun arkasında hep metin var (03 gibi)
};
module.exports = { SCREENS };
