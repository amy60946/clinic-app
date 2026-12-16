// GEÇİCİ keşif 4: yeni hedef davranışı kaydettikten sonraki ekran ve Rapor'a geçiş
const path = require('path'); const fs = require('fs');
const kit = require('../landing-motion/kit');
const OUT = path.join(__dirname, 'out/kesif4'); fs.mkdirSync(OUT, { recursive: true });
async function dump(p, name) { await p.waitForTimeout(1200);
  try { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), await p.locator('body').ariaSnapshot()); } catch (e) { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), 'HATA ' + e); }
  await p.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 60, scale: 'css' }); console.log('kesif4', name); }
const v = (p, t) => (typeof t === 'string' ? p.getByText(t, { exact: true }) : p.getByText(t)).filter({ visible: true }).first();
(async () => {
  const s = await kit.open('desktop', { more: true }); const p = s.page;
  try {
    await v(p, 'Mira').click(); await p.waitForTimeout(1800);
    await v(p, 'Davranış').click(); await p.waitForTimeout(1500);
    await v(p, '+ Hedef davranış ekle').click(); await p.waitForTimeout(1200);
    await p.getByPlaceholder('ör. Ekranı kapatırken ağlama').filter({ visible: true }).fill('Ödeve oturmayı erteleme'); await p.waitForTimeout(1500);
    await p.getByRole('radio', { name: /^Azaltılacak/ }).filter({ visible: true }).first().click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Açıklamayı ekle', exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Strateji ekle: Görsel zamanlayıcı kullan', exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(500);
    await v(p, 'Kaydet').click(); await p.waitForTimeout(2000); await dump(p, 'kaydet-sonrasi');
    await v(p, 'Rapor').click(); await p.waitForTimeout(2000); await dump(p, 'rapor');
  } catch (e) { console.log('HATA', e.message.slice(0, 300)); await dump(p, 'hata'); } finally { await s.browser.close(); }
})();
