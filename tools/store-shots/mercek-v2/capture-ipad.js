// Moyo Mercek mağaza seti v3 (8 Aralık 2026, yeni görünüm), iPad: 900×1000 ×1,5, "Web görünümü" (yan panel; pencere 1180'den dar
// olduğu için simge şeridi), danışan sayfasında bölüm menüsü kartı. Ekran numaraları karelerin sırasıdır (capture-phone.js ile aynı).
const { vis, fitScroll, scrollBy } = require('./base-ipad');
const wait = (p, ms) => p.waitForTimeout(ms);
const E = (k, d) => (process.env[k] !== undefined ? Number(process.env[k]) : d);
const fitIn = (p, anchor, pref, span, o = {}) => fitScroll(p, anchor, { cards: true, pref, lo: pref - span, hi: pref + span, ...o });
const openDeniz = async (p) => { await vis(p, 'Deniz').first().click(); await wait(p, 2000); };
const section = async (p, label) => { await vis(p, label).first().click(); await wait(p, 2000); };

const SCREENS = {
  // Danışanlar başlığındaki yuvarlak düğme: davet penceresi doldurulmuş
  '01': async (p) => {
    await p.getByRole('button', { name: 'Aileyi davet et' }).filter({ visible: true }).last().click(); await wait(p, 1500);
    await p.getByPlaceholder('Ör. Ayşe Yılmaz').fill('Ayşe Örnek');
    await p.getByPlaceholder('ornek@eposta.com').fill('ayse.ornek@eposta.com');
    await p.getByPlaceholder('Ör. Efe').fill('Deniz');
    await vis(p, '6–8').last().click();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await wait(p, 600);
  },
  '02': async () => {},   // pano ekrana sığıyor: kaydırma yok
  '03': async (p, o = {}) => { await openDeniz(p); await section(p, 'Rutin');
    if (!o.explore) await fitIn(p, 'Sabah rutini', E('D03', 0), E('R03', 40)); },
  // Davranışlar ve Olaylar: liste + seçilen davranışın ayrıntısı (ilk davranış seçili)
  '04': async (p, o = {}) => { await openDeniz(p); await section(p, 'Davranış');
    // 16 Aralık 2026: "Önerilen" bloğu karede olay kayıtlarının yerini alıyordu; öneriler kapatılır (yalnız bu çekimde)
    for (let i = 0; i < 4; i++) { const x = p.getByRole('button', { name: /^Bu öneriyi gösterme/ }).filter({ visible: true }); if (!(await x.count())) break; await x.first().click(); await wait(p, 500); }
    if (!o.explore) await fitIn(p, 'Hedef davranışlar', E('D04', 0), E('R04', 80)); },
  '05': async (p, o = {}) => { await openDeniz(p); await section(p, 'Davranış');
    await p.getByText('+ Hedef davranış ekle').filter({ visible: true }).first().click(); await wait(p, 1500);
    await p.getByLabel('Hedef davranış', { exact: true }).fill('Ödeve oturmayı erteleme');
    await p.getByLabel('Açıklama', { exact: true }).fill('Ödev saati söylendikten sonra masaya oturup ilk işe başlamaması. Ödev saatinin söylenmesiyle başlar, ilk işe başlayınca biter.');
    await p.getByLabel('Strateji 1', { exact: true }).fill('Her gün aynı saati ve yeri belirle');
    await p.getByLabel('Strateji 2', { exact: true }).fill('İlk adımı küçült: yalnız ilk soru');
    await p.getByRole('radio').filter({ hasText: 'Süre' }).first().click();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await wait(p, 900);
    await scrollBy(p, 'Yön', -1e5);   // seçim pencereyi aşağı kaydırıyor: başa dön
    if (!o.explore) await fitIn(p, 'Yön', E('D05', 0), E('R05', 60));
    // 16 Aralık 2026: altta yarım görünen "Öneri" kutusu boş duruyordu; form, kutunun içeriği görünecek kadar kaydırılır
    if (!o.explore && E('S05', 170)) { await scrollBy(p, 'Yön', E('S05', 170)); await wait(p, 600); } },
  // Rapor (sol menüde Planla › Rapor): başlık, pencere seçimi, "Özet ve öneriler", ilk bölüm
  '06': async (p, o = {}) => { await openDeniz(p); await section(p, 'Rapor'); await wait(p, 800);
    if (!o.explore) await fitIn(p, 'Yazdır / PDF', E('D06', 0), E('R06', 60)); },
};
module.exports = { SCREENS };
