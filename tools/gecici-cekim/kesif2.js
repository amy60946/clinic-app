// GEÇİCİ keşif 2: hedef davranış formu (öneri kutusu) ve dikey çerçevede Davranış
const path = require('path'); const fs = require('fs');
const kit = require('../landing-motion/kit');
const OUT = path.join(__dirname, 'out/kesif2'); fs.mkdirSync(OUT, { recursive: true });
async function dump(p, name) { await p.waitForTimeout(1200);
  try { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), await p.locator('body').ariaSnapshot()); } catch (e) { fs.writeFileSync(path.join(OUT, name + '.aria.txt'), 'HATA ' + e); }
  await p.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 60, scale: 'css' }); console.log('kesif2', name); }
const v = (p, t) => p.getByText(t, { exact: true }).filter({ visible: true }).first();
(async () => {
  for (const dev of ['desktop', 'dikey']) {
    const s = await kit.open(dev, { more: true }); const p = s.page;
    try {
      await v(p, 'Mira').click(); await p.waitForTimeout(1800);
      await v(p, 'Davranış').click(); await p.waitForTimeout(1500); await dump(p, dev + '-davranis');
      if (dev === 'dikey') { try { await p.getByRole('button', { name: 'Menüyü kapat', exact: true }).click({ timeout: 4000 }); await dump(p, dev + '-davranis-menusuz'); } catch (e) { console.log('menü kapat yok'); } }
      await v(p, '+ Hedef davranış ekle').click(); await p.waitForTimeout(1200);
      await p.getByPlaceholder('ör. Ekranı kapatırken ağlama').filter({ visible: true }).fill('Ödeve oturmayı erteleme'); await p.waitForTimeout(1500);
      await dump(p, dev + '-form');
    } catch (e) { console.log('HATA', dev, e.message.slice(0, 300)); await dump(p, dev + '-hata'); } finally { await s.browser.close(); }
  }
})();
