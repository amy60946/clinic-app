// Moyo Mercek mağaza seti v3 (8 Aralık 2026, yeni görünüm), iPad: 900×1000 ×1,5, "Web görünümü" (yan panel; pencere 1180'den dar
// olduğu için simge şeridi), danışan sayfasında bölüm menüsü kartı. Ekran numaraları karelerin sırasıdır (capture-phone.js ile aynı).
const { vis, fitScroll } = require('./base-ipad');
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
  '02': async (p, o = {}) => { if (!o.explore) await fitIn(p, '6 danışan', E('D02', 0), E('R02', 0)); },
  '03': async (p, o = {}) => { await openDeniz(p); await section(p, 'Ev Rutinleri');
    if (!o.explore) await fitIn(p, 'Sabah rutini', E('D03', 0), E('R03', 40)); },
  // Davranışlar ve Olaylar: liste + seçilen davranışın ayrıntısı (ilk davranış seçili)
  '04': async (p, o = {}) => { await openDeniz(p); await section(p, 'Davranışlar ve Olaylar');
    if (!o.explore) await fitIn(p, 'Hedef davranışlar', E('D04', 0), E('R04', 80)); },
  '05': async (p, o = {}) => { await openDeniz(p); await section(p, 'Davranışlar ve Olaylar');
    await p.getByText('+ Hedef davranış ekle').filter({ visible: true }).first().click(); await wait(p, 1500);
    await p.getByLabel('Hedef davranış', { exact: true }).fill('Ödev başında masadan kalkma');
    await p.getByLabel('Açıklama', { exact: true }).fill('Ödev sırasında izin almadan masadan kalkıp başka bir işe geçiyor. Her seferinde hemen öncesinde ne olduğunu ve sonrasında ne yaptığınızı yazın.');
    await p.getByLabel('Strateji 1', { exact: true }).fill('Ödevi 10 dakikalık parçalara bölün');
    await p.getByLabel('Strateji 2', { exact: true }).fill('Molayı zamanlayıcıyla önceden gösterin');
    await p.getByRole('radio').filter({ hasText: 'ABC' }).first().click();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await wait(p, 900);
    if (!o.explore) await fitIn(p, 'Yön', E('D05', 0), E('R05', 200)); },
  // Rapor (sol menüde Planla › Rapor): başlık, pencere seçimi, "Özet ve öneriler", ilk bölüm
  '06': async (p, o = {}) => { await openDeniz(p); await section(p, 'Rapor'); await wait(p, 800);
    if (!o.explore) await fitIn(p, 'Davranış trendi', E('D06', 0), E('R06', 60)); },
};
module.exports = { SCREENS };
